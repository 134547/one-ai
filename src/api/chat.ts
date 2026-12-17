import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { PERSONALITY, PROVIDERS, pickOrder, openStream, type ProviderId } from '../server/providers';

export default createEndpoint({
  description: 'Streams a friendly AI chat reply from the chosen or auto-selected provider, with fallback',
  stream: true,
  inputSchema: z.object({
    provider: z.enum(['auto', 'openai', 'grok', 'gemini', 'deepseek', 'groq', 'cerebras', 'openrouter', 'mistral', 'free']),
    model: z.string().optional(),
    instructions: z.string().max(60000).optional(),
    messages: z.array(z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string().max(200000),
      images: z.array(z.string()).max(4).optional(),
    })).min(1).max(60),
  }),
  outputSchema: z.object({ text: z.string(), provider: z.string(), model: z.string() }),
  execute: async ({ input, stream }) => {
    const last = input.messages[input.messages.length - 1];
    const hasImages = input.messages.some((m) => m.images?.length);
    const order = pickOrder(input.provider as ProviderId | 'auto', last.content, hasImages);
    if (!order.length) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'No provider available', userFacingMessage: hasImages ? 'No vision-capable provider (ChatGPT or Gemini) is connected for images.' : 'No AI provider is connected yet. Add an API key in Settings.' });
    }
    const now = new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
    const system = PERSONALITY + `\n\nCurrent date/time (IST): ${now}.` + (input.instructions ? `\n\nTask instructions:\n${input.instructions}` : '');
    const msgs = [{ role: 'system' as const, content: system }, ...input.messages];
    const errors: string[] = [];
    for (const p of order) {
      const model = p === input.provider ? input.model : undefined;
      try {
        const it = await openStream(p, model, msgs);
        const text = await stream.forward(it);
        return { text, provider: PROVIDERS[p].name, model: model || PROVIDERS[p].defaultModel };
      } catch (e) {
        errors.push((e as Error).message);
        console.error(e);
      }
    }
    const reason = (e: string) => {
      const name = e.split(':')[0];
      if (/quota|429|rate.?limit/i.test(e)) return `${name}: usage limit reached`;
      if (/credit|billing|balance/i.test(e)) return `${name}: out of credits`;
      if (/key|auth|401|403/i.test(e)) return `${name}: API key invalid`;
      return `${name}: unavailable`;
    };
    throw new Error(`Sorry, I couldn't reach any AI provider right now 😕\n${errors.map(reason).join(' · ')}.\nUpdate the API keys or billing, then check Settings → Test all.`);
  },
});
