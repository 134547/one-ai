import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { PROVIDERS, pickOrder, completeOnce, type ProviderId } from '../server/providers';

export default createEndpoint({
  description: 'Generates a single non-streaming AI result, optionally as JSON (quizzes, slides, plans)',
  inputSchema: z.object({
    provider: z.enum(['auto', 'openai', 'grok', 'gemini', 'deepseek', 'groq', 'cerebras', 'openrouter', 'mistral', 'free']),
    system: z.string().max(8000),
    prompt: z.string().min(1).max(200000),
    json: z.boolean(),
  }),
  outputSchema: z.object({ text: z.string(), provider: z.string() }),
  execute: async ({ input }) => {
    const order = pickOrder(input.provider as ProviderId | 'auto', '', false);
    if (!order.length) throw new ZiteError({ code: 'BAD_REQUEST', message: 'No provider', userFacingMessage: 'No AI provider is connected yet.' });
    const errors: string[] = [];
    for (const p of order) {
      try {
        const sys = input.json ? `${input.system}\nRespond ONLY with a valid JSON object.` : input.system;
        const text = await completeOnce(p, undefined, [{ role: 'system', content: sys }, { role: 'user', content: input.prompt }], input.json);
        return { text, provider: PROVIDERS[p].name };
      } catch (e) {
        errors.push((e as Error).message);
      }
    }
    throw new Error(`All providers failed. ${errors.join(' | ')}`);
  },
});
