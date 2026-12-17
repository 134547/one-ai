import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';

const SIZES = { '1:1': '1024x1024', '3:2': '1536x1024', '2:3': '1024x1536', '16:9': '1536x1024', '9:16': '1024x1536' } as const;

async function viaOpenAI(prompt: string, ratio: keyof typeof SIZES) {
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ZITE_OPENAI_API_KEY}` },
    body: JSON.stringify({ model: 'gpt-image-1', prompt, size: SIZES[ratio], n: 1 }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`ChatGPT images: ${j.error?.message ?? res.statusText}`);
  const b64 = j.data?.[0]?.b64_json;
  if (!b64) throw new Error('ChatGPT images: empty response');
  return `data:image/png;base64,${b64}`;
}

async function viaGemini(prompt: string, ratio: string, source?: string) {
  const parts: unknown[] = [{ text: source ? prompt : `${prompt}\n(Aspect ratio ${ratio})` }];
  if (source) {
    const m = source.match(/^data:(.+?);base64,(.+)$/);
    if (m) parts.push({ inlineData: { mimeType: m[1], data: m[2] } });
  }
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent?key=${process.env.ZITE_GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE', 'TEXT'], imageConfig: { aspectRatio: ratio } } }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Gemini images: ${j.error?.message ?? res.statusText}`);
  const img = (j.candidates?.[0]?.content?.parts ?? []).find((p: { inlineData?: unknown }) => p.inlineData)?.inlineData;
  if (!img) throw new Error('Gemini images: no image returned (prompt may have been blocked)');
  return `data:${img.mimeType};base64,${img.data}`;
}

const DIMS = { '1:1': [1024, 1024], '3:2': [1344, 896], '2:3': [896, 1344], '16:9': [1366, 768], '9:16': [768, 1366] } as const;
async function viaFree(prompt: string, ratio: keyof typeof DIMS) {
  const [w, h] = DIMS[ratio];
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 1500))}?width=${w}&height=${h}&nologo=true&seed=${Math.floor(Math.random() * 1e9)}`;
  let res = await fetch(url);
  for (let i = 0; i < 2 && res.status === 402; i++) {
    const wait = Number((await res.text()).match(/Retry after (\d+)s/)?.[1] ?? 99);
    if (wait > 45) break;
    await new Promise((r) => setTimeout(r, (wait + 1) * 1000));
    res = await fetch(url);
  }
  const type = res.headers.get('content-type') ?? '';
  if (!res.ok || !type.startsWith('image/')) throw new Error(res.status === 402 ? 'Free image engine is busy (1 image per ~45s). Please try again in a minute.' : `ONE Free images: ${res.status} ${res.statusText}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${type};base64,${btoa(bin)}`;
}

export default createEndpoint({
  description: 'Generates or edits an image with OpenAI or Gemini image models',
  inputSchema: z.object({
    prompt: z.string().min(3).max(4000),
    ratio: z.enum(['1:1', '3:2', '2:3', '16:9', '9:16']),
    provider: z.enum(['openai', 'gemini', 'free']),
    sourceImage: z.string().optional(),
  }),
  outputSchema: z.object({ image: z.string(), provider: z.string() }),
  execute: async ({ input }) => {
    type P = 'openai' | 'gemini' | 'free';
    const order: P[] = input.sourceImage ? ['gemini'] : [input.provider, ...(['openai', 'gemini', 'free'] as P[]).filter((p) => p !== input.provider)];
    const avail = order.filter((p) => (p === 'free' ? true : p === 'openai' ? process.env.ZITE_OPENAI_API_KEY : process.env.ZITE_GEMINI_API_KEY));
    if (!avail.length) throw new ZiteError({ code: 'BAD_REQUEST', message: 'No image provider', userFacingMessage: input.sourceImage ? 'Image editing needs a Gemini key.' : 'Image generation needs an OpenAI or Gemini key.' });
    const errors: string[] = [];
    for (const p of avail) {
      try {
        if (p === 'free') return { image: await viaFree(input.prompt, input.ratio), provider: 'ONE Free (Pollinations)' };
        const image = p === 'openai' ? await viaOpenAI(input.prompt, input.ratio) : await viaGemini(input.prompt, input.ratio, input.sourceImage);
        return { image, provider: p === 'openai' ? 'ChatGPT (gpt-image-1)' : 'Gemini (3.1 Flash Image)' };
      } catch (e) {
        errors.push((e as Error).message);
      }
    }
    throw new Error(errors.join(' | '));
  },
});
