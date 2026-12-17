import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { PERSONALITY, PROVIDERS, pickOrder, completeOnce, type ProviderId } from '../server/providers';

const ProviderEnum = z.enum(['auto', 'openai', 'grok', 'gemini', 'deepseek', 'groq', 'cerebras', 'openrouter', 'mistral', 'free']);

export default createEndpoint({
  description: 'Public ONE AI API: other apps and websites send a message and get ONE\'s reply (needs an API key)',
  webhook: {},
  inputSchema: z.object({
    message: z.string(),
    history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() })).optional(),
    system: z.string().optional(),
    provider: ProviderEnum.optional(),
    json: z.boolean().optional(),
  }),
  outputSchema: z.object({ reply: z.string(), provider: z.string() }),
  execute: async ({ input }) => {
    const raw = input as Record<string, unknown> & { __webhook?: { headers?: Record<string, string> } };
    const key = raw.__webhook?.headers?.['x-api-key'] ?? (raw.apiKey as string | undefined);
    if (!key || key !== process.env.ZITE_ONE_API_KEY) {
      throw new ZiteError({ code: 'UNAUTHORIZED', message: 'Bad API key', userFacingMessage: 'Invalid or missing API key. Send it in the x-api-key header.' });
    }
    const message = typeof input.message === 'string' ? input.message.slice(0, 100000) : '';
    if (!message) throw new ZiteError({ code: 'BAD_REQUEST', message: 'No message', userFacingMessage: '"message" is required.' });
    const history = Array.isArray(input.history) ? input.history.slice(-20) : [];
    const provider = (ProviderEnum.safeParse(input.provider).data ?? 'auto') as ProviderId | 'auto';
    const json = input.json === true;
    const sys = `${PERSONALITY}${input.system ? `\n\n${String(input.system).slice(0, 8000)}` : ''}${json ? '\nRespond ONLY with a valid JSON object.' : ''}`;

    const errors: string[] = [];
    for (const p of pickOrder(provider, message, false)) {
      try {
        const reply = await completeOnce(p, undefined, [{ role: 'system', content: sys }, ...history, { role: 'user', content: message }], json);
        return { reply, provider: PROVIDERS[p].name };
      } catch (e) {
        errors.push((e as Error).message);
      }
    }
    throw new Error(`All providers failed. ${errors.join(' | ')}`);
  },
});
