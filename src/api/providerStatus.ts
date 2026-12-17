import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { PROVIDERS, testProvider, type ProviderId } from '../server/providers';

export default createEndpoint({
  description: 'Tests each AI provider with a live API call and lists its available models',
  inputSchema: z.object({ only: z.enum(['openai', 'grok', 'gemini', 'deepseek', 'groq', 'cerebras', 'openrouter', 'mistral', 'free']).optional() }),
  outputSchema: z.object({
    providers: z.array(z.object({ id: z.string(), name: z.string(), ok: z.boolean(), error: z.string().nullable(), models: z.array(z.string()), defaultModel: z.string(), latencyMs: z.number() })),
  }),
  execute: async ({ input }) => {
    const ids = (input.only ? [input.only] : Object.keys(PROVIDERS)) as ProviderId[];
    const providers = await Promise.all(ids.map(async (id) => {
      const t = Date.now();
      const r = await testProvider(id);
      return { id, name: PROVIDERS[id].name, defaultModel: PROVIDERS[id].defaultModel, latencyMs: Date.now() - t, ...r };
    }));
    return { providers };
  },
});
