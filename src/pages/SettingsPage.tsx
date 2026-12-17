import { CheckCircle2, Loader2, Moon, RefreshCw, Sun, Volume2, XCircle } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Slider } from '@project/components/ui/slider';
import { Switch } from '@project/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { cn } from '@project/components/lib/utils';
import { useSession, type ProviderChoice } from '../store';
import { speak, sttSupported, ttsSupported, VOICE_LANGS } from '../lib/voice';

export default function SettingsPage() {
  const { settings, setSettings, statuses, testing, testProviders, provider, setProvider, models, setModels } = useSession();
  const set = (p: Partial<typeof settings>) => setSettings({ ...settings, ...p });
  return (
    <div className="h-full overflow-y-auto p-2 sm:p-3">
      <div className="mx-auto grid max-w-5xl gap-2 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-3">
          <div className="text-sm font-bold">Appearance</div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {(['light', 'dark'] as const).map((t) => (
              <button key={t} onClick={() => set({ theme: t })} className={cn('flex items-center justify-center gap-1.5 rounded-md border py-2 text-xs font-semibold capitalize', settings.theme === t ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted')}>
                {t === 'light' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}{t} mode
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3">
          <div className="text-sm font-bold">Voice</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Select value={settings.voiceLang} onValueChange={(v) => set({ voiceLang: v })}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>{VOICE_LANGS.map((l) => <SelectItem key={l.code} value={l.code} className="text-xs">{l.label}</SelectItem>)}</SelectContent>
            </Select>
            <label className="flex items-center justify-between gap-2 text-xs">Auto-speak replies<Switch checked={settings.autoSpeak} onCheckedChange={(v) => set({ autoSpeak: v })} /></label>
            <div className="flex items-center gap-2 text-xs"><span className="w-16 shrink-0">Speed {settings.voiceRate.toFixed(1)}×</span><Slider min={0.5} max={2} step={0.1} value={[settings.voiceRate]} onValueChange={([v]) => set({ voiceRate: v })} /></div>
            <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={() => speak('Hey! This is how I sound. Ready when you are!', settings)} disabled={!ttsSupported()}><Volume2 className="h-3.5 w-3.5" />Test voice</Button>
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">Voice input: {sttSupported() ? 'supported' : 'not supported in this browser (use Chrome/Edge)'} · Speech: {ttsSupported() ? 'supported' : 'not supported'}. The voices available depend on your device.</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-3 md:col-span-2">
          <div className="flex items-center justify-between">
            <div className="text-sm font-bold">AI providers <span className="font-normal text-muted-foreground">· live connection test</span></div>
            <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" disabled={testing} onClick={testProviders}>{testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}Test all</Button>
          </div>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {(statuses ?? []).map((s) => (
              <div key={s.id} className={cn('rounded-md border p-2', provider === s.id ? 'border-primary' : 'border-border')}>
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  {s.ok ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> : <XCircle className="h-3.5 w-3.5 text-destructive" />}{s.name}
                  <span className="ml-auto font-normal text-muted-foreground">{s.ok ? `${s.latencyMs}ms · ${s.models.length} models` : 'offline'}</span>
                </div>
                {s.ok ? (
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    <Select value={models[s.id] ?? s.defaultModel} onValueChange={(v) => setModels({ ...models, [s.id]: v })}>
                      <SelectTrigger className="h-7 text-[11px]"><SelectValue /></SelectTrigger>
                      <SelectContent>{[...new Set([s.defaultModel, ...s.models])].map((m) => <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>)}</SelectContent>
                    </Select>
                    <Button size="sm" variant={provider === s.id ? 'default' : 'outline'} className="h-7 text-[11px]" onClick={() => setProvider(s.id as ProviderChoice)}>{provider === s.id ? 'Selected' : 'Use this'}</Button>
                  </div>
                ) : <p className="mt-1 line-clamp-2 text-[11px] text-destructive">{s.error}</p>}
              </div>
            ))}
            {!statuses && <p className="text-xs text-muted-foreground">Testing providers…</p>}
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">"ONE Free" (Pollinations.ai) needs no key and is always the last fallback for chat and images; free web search uses Wikipedia, Google News and Hacker News. Keys are stored as server secrets (OpenAI, Grok, Gemini, DeepSeek) and never reach the browser. "Auto" uses ultra-fast Groq first (answers in about 1 second), sends images to Gemini, and falls back to the next working provider if one fails.</p>
        </div>
      </div>
    </div>
  );
}
