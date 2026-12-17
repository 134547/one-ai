import { complete } from 'zitejs/api';

export async function genJson<T>(provider: string, system: string, prompt: string): Promise<T> {
  // JSON mode is most reliable on ChatGPT/Gemini/DeepSeek; Auto picks a connected one.
  const r = await complete({ provider: provider as 'auto', system, prompt, json: true });
  const raw = r.text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  try {
    return JSON.parse(raw) as T;
  } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]) as T;
    throw new Error('The AI returned an unexpected format. Please try again.');
  }
}
