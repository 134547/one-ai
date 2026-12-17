import { Sparkles } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@project/components/ui/tooltip';
import { cn } from '@project/components/lib/utils';
import { useSession, type ProviderChoice } from '../store';

const OPTS: { id: ProviderChoice; label: string }[] = [
  { id: 'auto', label: 'Auto ⚡' }, { id: 'groq', label: 'Groq ⚡' }, { id: 'cerebras', label: 'Cerebras ⚡' }, { id: 'openrouter', label: 'OpenRouter' }, { id: 'mistral', label: 'Mistral' }, { id: 'grok', label: 'Grok' }, { id: 'openai', label: 'ChatGPT' }, { id: 'gemini', label: 'Gemini' }, { id: 'deepseek', label: 'DeepSeek' }, { id: 'free', label: 'Free' },
];

export default function ProviderBar() {
  const { provider, setProvider, statuses, models, setModels } = useSession();
  const st = statuses?.find((s) => s.id === provider);
  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex min-w-0 items-center gap-1.5">
        <div className="flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-lg border border-border bg-card p-0.5">
          {OPTS.map((o) => {
            const s = statuses?.find((x) => x.id === o.id);
            const dot = o.id === 'auto' ? null : !statuses ? 'bg-muted-foreground/40 animate-pulse' : s?.ok ? 'bg-emerald-500' : 'bg-red-400';
            return (
              <Tooltip key={o.id}>
                <TooltipTrigger asChild>
                  <button onClick={() => setProvider(o.id)} className={cn('flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors',
                    provider === o.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                    {o.id === 'auto' ? <Sparkles className="h-3 w-3" /> : <span className={cn('h-1.5 w-1.5 rounded-full', dot)} />}
                    {o.label}
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs text-xs">
                  {o.id === 'auto' ? 'Picks the best connected provider for your message, with automatic fallback' : s ? (s.ok ? `Connected · ${s.latencyMs}ms` : `Not connected: ${s.error}`) : 'Checking…'}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
        {provider !== 'auto' && st?.ok && (
          <Select value={models[provider] ?? st.defaultModel} onValueChange={(v) => setModels({ ...models, [provider]: v })}>
            <SelectTrigger className="hidden h-8 w-40 text-xs sm:flex"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[...new Set([st.defaultModel, ...st.models])].map((m) => <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>
    </TooltipProvider>
  );
}
