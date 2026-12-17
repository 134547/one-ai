import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';

const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; ONE-AI-Reader/1.0)' };
const decode = (s: string) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

function htmlToText(html: string) {
  const title = html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? '';
  const metas = [...html.matchAll(/<meta[^>]+(?:name|property)="(description|og:title|og:description|author)"[^>]+content="([^"]*)"/gi)].map((m) => `${m[1]}: ${m[2]}`);
  const links = [...html.matchAll(/<a[^>]+href="([^"#][^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => `${m[2].replace(/<[^>]+>/g, '').trim()} → ${m[1]}`).filter((l) => l.length > 4).slice(0, 40);
  const body = html
    .replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|h\d|li|tr|section|header|footer|article|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  const text = decode(body).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  return { title: decode(title), text: [metas.join('\n'), text, links.length ? `\nLinks:\n${links.join('\n')}` : ''].filter(Boolean).join('\n\n') };
}

async function viaReader(url: string) {
  for (let i = 0; i < 2; i++) {
    const r = await fetch(`https://r.jina.ai/${url}`, { headers: UA });
    if (r.ok) return r.text();
    if (r.status !== 429) break;
    await new Promise((res) => setTimeout(res, 2500));
  }
  return '';
}

/** For JavaScript apps (React/Vue) whose HTML is empty: pull readable text strings out of the main JS bundle. */
async function fromBundle(url: string, html: string) {
  const srcs = [...html.matchAll(/<script[^>]+src="([^"]+\.js)"/gi)].map((m) => new URL(m[1], url).href).slice(0, 2);
  const out = new Set<string>();
  for (const s of srcs) {
    const js = await fetch(s, { headers: UA }).then((r) => r.text()).catch(() => '');
    for (const m of js.matchAll(/(["'`])((?:(?!\1)[^\\\n]|\\.){12,400}?)\1/g)) {
      const t = m[2];
      if (/\s/.test(t) && /[A-Za-z\u0600-\u06FF\u0900-\u097F]{3}/.test(t) && !/[{};=<>]|function|return |\b(px|rem|var\(|rgba|flex|grid|hover:|text-|bg-)\b|https?:|\.(js|css)/.test(t)) out.add(t);
      if (out.size > 600) break;
    }
  }
  return [...out].join('\n');
}

export default createEndpoint({
  description: 'Reads any public web page and returns its readable text (also works for JavaScript apps)',
  inputSchema: z.object({ url: z.string().url() }),
  outputSchema: z.object({ url: z.string(), title: z.string(), text: z.string(), method: z.string() }),
  execute: async ({ input }) => {
    const res = await fetch(input.url, { headers: UA, redirect: 'follow' });
    if (!res.ok) throw new Error(`Could not open ${input.url} (${res.status})`);
    const type = res.headers.get('content-type') ?? '';
    const raw = await res.text();
    if (!type.includes('html')) return { url: input.url, title: input.url, text: raw.slice(0, 60000), method: 'raw' };
    const { title, text } = htmlToText(raw);
    if (text.length > 800) return { url: input.url, title, text: text.slice(0, 60000), method: 'html' };
    const reader = await viaReader(input.url).catch(() => '');
    if (reader.length > 300) return { url: input.url, title, text: reader.slice(0, 60000), method: 'reader' };
    const bundle = await fromBundle(input.url, raw);
    return { url: input.url, title, text: `${text}\n\n[Text found inside the site's app code]\n${bundle}`.slice(0, 60000), method: 'app-code' };
  },
});
