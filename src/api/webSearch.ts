import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { pickOrder, completeOnce, PROVIDERS } from '../server/providers';

type Source = { title: string; url: string };

async function viaOpenAI(prompt: string) {
  const res = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ZITE_OPENAI_API_KEY}` },
    body: JSON.stringify({ model: 'gpt-4.1-mini', tools: [{ type: 'web_search' }], input: prompt }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`ChatGPT web search: ${j.error?.message ?? res.statusText}`);
  let text = '';
  const sources: Source[] = [];
  for (const item of j.output ?? []) {
    if (item.type !== 'message') continue;
    for (const c of item.content ?? []) {
      if (c.type !== 'output_text') continue;
      text += c.text;
      for (const a of c.annotations ?? []) if (a.type === 'url_citation') sources.push({ title: a.title || a.url, url: a.url });
    }
  }
  return { text, sources, provider: 'ChatGPT web search' };
}

async function viaGemini(prompt: string) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${process.env.ZITE_GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], tools: [{ google_search: {} }] }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Gemini search: ${j.error?.message ?? res.statusText}`);
  const cand = j.candidates?.[0];
  const text = (cand?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
  const sources: Source[] = (cand?.groundingMetadata?.groundingChunks ?? [])
    .filter((c: { web?: Source & { uri: string } }) => c.web)
    .map((c: { web: { uri: string; title: string } }) => ({ title: c.web.title, url: c.web.uri }));
  return { text, sources, provider: 'Gemini + Google Search' };
}

const UA = { 'User-Agent': 'ONE-AI/1.0 (educational assistant)' };
const dec = (x: string) => x.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

type Doc = Source & { snippet: string; meta?: string };
async function wikipedia(q: string): Promise<Doc[]> {
  const r = await fetch(`https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=4&prop=extracts|info&exintro=1&explaintext=1&exchars=900&inprop=url&format=json`, { headers: UA });
  const j = await r.json().catch(() => ({}));
  return Object.values(j.query?.pages ?? {}).map((p: any) => ({ title: `${p.title} — Wikipedia`, url: p.fullurl, snippet: p.extract ?? '' }));
}
async function googleNews(q: string): Promise<Doc[]> {
  const r = await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`, { headers: UA });
  const xml = await r.text();
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 10).map(([, it]) => {
    const g = (t: string) => dec(it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] ?? '');
    return { title: g('title'), url: g('link'), snippet: '', meta: `${g('source')} · ${g('pubDate')}` };
  });
}
async function hackerNews(q: string): Promise<Doc[]> {
  const j = await fetch(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=4`).then((r) => r.json()).catch(() => ({}));
  return (j.hits ?? []).filter((h: any) => h.url).map((h: any) => ({ title: h.title, url: h.url, snippet: '', meta: `Hacker News · ${h.created_at?.slice(0, 10)} · ${h.points} points` }));
}

async function viaFree(prompt: string, terms: string, mode: string) {
  const tech = /\b(ai|tech|software|programming|startup|code)\b/i.test(terms);
  const sets = await Promise.all([
    mode === 'news' ? Promise.resolve([]) : wikipedia(terms).catch(() => []),
    googleNews(terms).catch(() => []),
    tech ? hackerNews(terms).catch(() => []) : Promise.resolve([]),
  ]);
  const docs = sets.flat().filter((d) => d.url).slice(0, 16);
  if (!docs.length) throw new Error('Free search: no results found');
  const ctx = docs.map((d, i) => `[${i + 1}] ${d.title}${d.meta ? ` (${d.meta})` : ''}\n${d.url}\n${d.snippet}`).join('\n\n');
  const sys = 'Use ONLY the numbered sources below. Cite them inline like [1]. If sources are insufficient, say so. Never invent facts, sources or dates.';
  const errors: string[] = [];
  for (const p of pickOrder('auto', '', false)) {
    try {
      const text = await completeOnce(p, undefined, [{ role: 'system', content: sys }, { role: 'user', content: `${prompt}\n\nSOURCES:\n${ctx}` }], false);
      return { text, sources: docs.map(({ title, url }) => ({ title, url })), provider: `Free web search (Wikipedia, Google News) + ${PROVIDERS[p].name}` };
    } catch (e) { errors.push((e as Error).message); }
  }
  throw new Error(errors.join(' | '));
}

export default createEndpoint({
  description: 'Searches the live web and returns an AI summary with real source links',
  inputSchema: z.object({ query: z.string().min(2).max(6000), mode: z.enum(['search', 'research', 'news']), terms: z.string().max(300).optional() }),
  outputSchema: z.object({ text: z.string(), sources: z.array(z.object({ title: z.string(), url: z.string() })), provider: z.string() }),
  execute: async ({ input }) => {
    const today = new Date().toISOString().slice(0, 10);
    const guide = {
      search: 'Answer using live web results. Be concise and friendly.',
      news: `Today is ${today}. Find the latest real news. For each story give: a bold headline, publisher, publication date, and 1-2 sentence key finding. Only include stories you actually found; never invent news.`,
      research: `Today is ${today}. Act as a rigorous research assistant. Search widely, then write a structured report with sections: Summary, Key Findings, Evidence & Source Comparison, Conflicting Claims, Verified vs. Uncertain, Conclusion, References (APA style, only for sources you actually found). Never invent references, authors or quotations.`,
    }[input.mode];
    const prompt = `${guide}\nReply in the same language as the query.\n\nQuery: ${input.query}`;
    const terms = (input.terms || input.query).slice(0, 200);
    const order = [process.env.ZITE_OPENAI_API_KEY && viaOpenAI, process.env.ZITE_GEMINI_API_KEY && viaGemini, (p: string) => viaFree(p, terms, input.mode)].filter(Boolean) as ((p: string) => Promise<{ text: string; sources: Source[]; provider: string }>)[];
    const errors: string[] = [];
    for (const fn of order) {
      try {
        const r = await fn(prompt);
        const seen = new Set<string>();
        r.sources = r.sources.filter((s) => !seen.has(s.url) && seen.add(s.url));
        return r;
      } catch (e) {
        errors.push((e as Error).message);
      }
    }
    throw new Error(errors.join(' | '));
  },
});
