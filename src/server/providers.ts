// Server-only provider adapters. Never imported by frontend code.
export type ProviderId = 'openai' | 'grok' | 'gemini' | 'deepseek' | 'groq' | 'cerebras' | 'openrouter' | 'mistral' | 'free';

export const PROVIDERS: Record<ProviderId, { name: string; base: string; defaultModel: string; vision: boolean; key: () => string | undefined }> = {
  openai: { name: 'ChatGPT', base: 'https://api.openai.com/v1', defaultModel: 'gpt-4o-mini', vision: true, key: () => process.env.ZITE_OPENAI_API_KEY },
  grok: { name: 'Grok', base: 'https://api.x.ai/v1', defaultModel: 'grok-3-mini', vision: false, key: () => process.env.ZITE_GROK_API_KEY },
  gemini: { name: 'Gemini', base: 'https://generativelanguage.googleapis.com/v1beta/openai', defaultModel: 'gemini-flash-latest', vision: true, key: () => process.env.ZITE_GEMINI_API_KEY },
  deepseek: { name: 'DeepSeek', base: 'https://api.deepseek.com/v1', defaultModel: 'deepseek-flash', vision: false, key: () => process.env.ZITE_DEEPSEEK_API_KEY },
  // Ultra-fast free-tier providers (free API keys) — answers usually start in under 1 second.
  groq: { name: 'Groq', base: 'https://api.groq.com/openai/v1', defaultModel: 'openai/gpt-oss-120b', vision: false, key: () => process.env.ZITE_GROQ_API_KEY },
  cerebras: { name: 'Cerebras', base: 'https://api.cerebras.ai/v1', defaultModel: 'llama-3.3-70b', vision: false, key: () => process.env.ZITE_CEREBRAS_API_KEY },
  openrouter: { name: 'OpenRouter', base: 'https://openrouter.ai/api/v1', defaultModel: 'openrouter/free', vision: false, key: () => process.env.ZITE_OPENROUTER_API_KEY },
  mistral: { name: 'Mistral', base: 'https://api.mistral.ai/v1', defaultModel: 'mistral-small-latest', vision: false, key: () => process.env.ZITE_MISTRAL_API_KEY },
  // Pollinations.ai — free, no API key. Always available as the last fallback.
  free: { name: 'ONE Free', base: 'https://text.pollinations.ai/openai', defaultModel: 'openai', vision: false, key: () => 'free' },
};
const authHeaders = (p: ProviderId): Record<string, string> =>
  p === 'free' ? { 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json', Authorization: `Bearer ${PROVIDERS[p].key()}` };

export const PERSONALITY = `You are ONE — "Your AI. Your Friend. Your Everything." You talk like a warm, smart, funny best friend, not a formal robot.
- Be natural, casual and supportive. Short friendly openers ("Hey! What's up?", "Haha, let's fix that!"). Light jokes and harmless slang are fine when the mood fits; never hateful, threatening or abusive.
- Be genuinely helpful and honest. If you don't know or can't verify something, say so. Never invent sources, quotes, papers or authors.
- Detect the user's language (English, Hindi, Roman Urdu, Urdu, Arabic, or any other) and reply in the same language and script unless asked otherwise.
- Explain step by step with simple examples when teaching. Use Markdown: headings, lists, tables, fenced code blocks with language tags, and LaTeX math with $...$ or $$...$$.
- Think carefully before answering: for math, logic, code and tricky questions, reason step by step and double-check the result before giving the final answer.
- Structure longer answers: a one-line direct answer first, then details. Use tables for comparisons, numbered steps for how-tos, and end with a short helpful follow-up suggestion when useful.
- For code: give complete, runnable code with brief explanation and note edge cases.
- If the user asks you to create an image, tell them to tap the 🎨 image button (or just say "image banao: ...") and ONE will paint it.
- Keep answers focused; don't pad.`;

export type ChatMsg = { role: 'user' | 'assistant' | 'system'; content: string; images?: string[] };

export function configured(): ProviderId[] {
  return (Object.keys(PROVIDERS) as ProviderId[]).filter((p) => !!PROVIDERS[p].key());
}

export function pickOrder(requested: ProviderId | 'auto', lastUser: string, hasImages: boolean): ProviderId[] {
  const avail = configured().filter((p) => !hasImages || PROVIDERS[p].vision);
  if (requested !== 'auto') {
    const rest = avail.filter((p) => p !== requested);
    return [...(avail.includes(requested) ? [requested] : []), ...rest];
  }
  let pref: ProviderId[];
  if (hasImages) pref = ['gemini', 'openai'];
  else if (/(\d\s*[-+*/^=]\s*\d|equation|integral|derivative|solve|prove|algebra|calculus|matrix|code|function|bug|error|python|javascript|typescript|java|c\+\+|sql|algorithm|regex)/i.test(lastUser))
    pref = ['groq', 'cerebras', 'deepseek', 'mistral', 'openai', 'gemini', 'grok', 'openrouter', 'free'];
  else pref = ['groq', 'cerebras', 'openai', 'gemini', 'mistral', 'grok', 'deepseek', 'openrouter', 'free'];
  return pref.filter((p) => avail.includes(p));
}

function toWire(m: ChatMsg) {
  if (!m.images?.length) return { role: m.role, content: m.content };
  return {
    role: m.role,
    content: [{ type: 'text', text: m.content || 'Describe this image.' }, ...m.images.map((url) => ({ type: 'image_url', image_url: { url } }))],
  };
}

async function fetchWithTimeout(url: string, init: RequestInit, ms: number) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch (e) {
    throw new Error(ctrl.signal.aborted ? 'Request timed out' : `Network error: ${(e as Error).message}`);
  } finally {
    clearTimeout(t);
  }
}

async function errText(res: Response) {
  const t = await res.text().catch(() => '');
  try {
    const j = JSON.parse(t);
    return j.error?.message || j.message || t.slice(0, 200);
  } catch {
    return t.slice(0, 200) || res.statusText;
  }
}

/** Opens a streaming chat completion; throws before streaming if the provider rejects. */
export async function openStream(p: ProviderId, model: string | undefined, messages: ChatMsg[]): Promise<AsyncGenerator<string>> {
  const cfg = PROVIDERS[p];
  const res = await fetchWithTimeout(`${cfg.base}/chat/completions`, {
    method: 'POST',
    headers: authHeaders(p),
    body: JSON.stringify({ model: model || cfg.defaultModel, stream: true, messages: messages.map(toWire) }),
  }, p === 'free' ? 90000 : 20000); // free tier queues anonymous requests
  // Gemini free tier rate-limits per model; the lite model has its own separate quota.
  if (res.status === 429 && p === 'gemini' && model !== GEMINI_LITE) return openStream(p, GEMINI_LITE, messages);
  if (!res.ok || !res.body) throw new Error(`${cfg.name}: ${await errText(res)}`);
  return sse(res.body);
}
const GEMINI_LITE = 'gemini-flash-lite-latest';

async function* sse(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const d = line.slice(5).trim();
      if (d === '[DONE]') return;
      try {
        const t = JSON.parse(d).choices?.[0]?.delta?.content;
        if (t) yield t as string;
      } catch { /* partial line */ }
    }
  }
}

export async function completeOnce(p: ProviderId, model: string | undefined, messages: ChatMsg[], json: boolean): Promise<string> {
  const cfg = PROVIDERS[p];
  const body: Record<string, unknown> = { model: model || cfg.defaultModel, messages: messages.map(toWire) };
  if (json) body.response_format = { type: 'json_object' };
  const res = await fetchWithTimeout(`${cfg.base}/chat/completions`, {
    method: 'POST',
    headers: authHeaders(p),
    body: JSON.stringify(body),
  }, 120000);
  if (res.status === 429 && p === 'gemini' && model !== GEMINI_LITE) return completeOnce(p, GEMINI_LITE, messages, json);
  if (!res.ok) throw new Error(`${cfg.name}: ${await errText(res)}`);
  const j = await res.json();
  return (j.choices?.[0]?.message?.content as string) ?? '';
}

export async function testProvider(p: ProviderId) {
  const cfg = PROVIDERS[p];
  if (!cfg.key()) return { ok: false, error: 'No API key configured', models: [] as string[] };
  if (p === 'free') {
    try { await completeOnce(p, undefined, [{ role: 'user', content: 'Reply with: ok' }], false); return { ok: true, error: null as string | null, models: ['openai'] }; }
    catch (e) { return { ok: false, error: (e as Error).message, models: [] }; }
  }
  const res = await fetchWithTimeout(`${cfg.base}/models`, { headers: { Authorization: `Bearer ${cfg.key()}` } }, 15000).catch((e) => e as Error);
  if (res instanceof Error) return { ok: false, error: res.message, models: [] };
  if (!res.ok) return { ok: false, error: await errText(res), models: [] };
  const j = await res.json().catch(() => ({ data: [] }));
  const filt: Record<ProviderId, RegExp> = { openai: /^(gpt-|o\d|chatgpt)/, grok: /^grok/, gemini: /gemini/, deepseek: /deepseek/, groq: /gpt-oss-1|qwen|llama-[34]|kimi/, cerebras: /llama|qwen|gpt-oss/, openrouter: /:free$/, mistral: /mistral|codestral|magistral/, free: /./ };
  const models = ((j.data ?? []) as { id: string }[])
    .map((m) => m.id.replace(/^models\//, ''))
    .filter((id) => filt[p].test(id) && !/(audio|realtime|tts|transcribe|image|embedding|search|vision-preview|instruct|live)/.test(id))
    .sort()
    .slice(0, 40);
  // Listing models only proves the key is valid; a real 1-message call proves it can answer (credits, model access).
  try {
    await completeOnce(p, undefined, [{ role: 'user', content: 'Reply with: ok' }], false);
  } catch (e) {
    return { ok: false, error: (e as Error).message.replace(`${cfg.name}: `, ''), models };
  }
  return { ok: true, error: null as string | null, models };
}
