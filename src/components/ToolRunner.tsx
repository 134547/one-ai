import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2, MessageCircle, RefreshCw, Square, Volume2, Wand2, Globe, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { chat, webSearch } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { cn } from '@project/components/lib/utils';
import { useSession } from '../store';
import Md from './Md';
import { DownloadMenu } from './MessageBubble';
import { speak } from '../lib/voice';

export type Field = { key: string; label: string; type?: 'text' | 'textarea' | 'select'; options?: string[]; placeholder?: string; optional?: boolean; def?: string };
export type Tool = { id: string; label: string; desc?: string; fields: Field[]; instructions: string; build: (v: Record<string, string>) => string; search?: 'search' | 'research' | 'news' };

export const LANG: Field = { key: 'language', label: 'Language', type: 'select', options: ['English', 'Hindi', 'Urdu', 'Roman Urdu', 'Arabic'], def: 'English' };
export const TONE: Field = { key: 'tone', label: 'Tone', type: 'select', options: ['Friendly', 'Formal', 'Professional', 'Academic', 'Persuasive', 'Creative', 'Simple'], def: 'Friendly' };
export const LENGTH: Field = { key: 'length', label: 'Length', type: 'select', options: ['Short', 'Medium', 'Long', 'Very detailed'], def: 'Medium' };

function FieldInput({ f, value, onChange }: { f: Field; value: string; onChange: (v: string) => void }) {
  if (f.type === 'select') return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder={f.label} /></SelectTrigger>
      <SelectContent>{f.options!.map((o) => <SelectItem key={o} value={o} className="text-xs">{o}</SelectItem>)}</SelectContent>
    </Select>
  );
  if (f.type === 'textarea') return <Textarea dir="auto" value={value} onChange={(e) => onChange(e.target.value)} placeholder={f.placeholder} className="min-h-[90px] text-sm" />;
  return <Input dir="auto" value={value} onChange={(e) => onChange(e.target.value)} placeholder={f.placeholder} className="h-8 text-sm" />;
}

export function ToolRunner({ tool }: { tool: Tool }) {
  const { provider, models, askInChat, settings } = useSession();
  const init = () => Object.fromEntries(tool.fields.map((f) => [f.key, f.def ?? '']));
  const [vals, setVals] = useState<Record<string, string>>(init);
  const [out, setOut] = useState('');
  const [sources, setSources] = useState<{ title: string; url: string }[]>([]);
  const [meta, setMeta] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const stopRef = useRef(false);
  useEffect(() => { setVals(init()); setOut(''); setErr(''); setSources([]); setMeta(''); }, [tool.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const missing = tool.fields.filter((f) => !f.optional && f.type !== 'select' && !vals[f.key]?.trim());
  const run = async () => {
    if (missing.length) { setErr(`Please fill in: ${missing.map((m) => m.label).join(', ')}`); return; }
    setErr(''); setOut(''); setSources([]); setBusy(true); stopRef.current = false;
    const prompt = tool.build(vals);
    try {
      if (tool.search) {
        const r = await webSearch({ query: `${tool.instructions}\n\n${prompt}`, mode: tool.search, terms: (vals.q ?? prompt).slice(0, 200) });
        setOut(r.text); setSources(r.sources); setMeta(r.provider);
      } else {
        const s = chat({ provider, model: provider !== 'auto' ? models[provider] : undefined, instructions: tool.instructions, messages: [{ role: 'user', content: prompt }] });
        let t = '';
        for await (const c of s) { if (stopRef.current) break; t += c; setOut(t); }
        if (!stopRef.current) { const r = await s.result; setMeta(`${r.provider} · ${r.model}`); }
      }
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="grid min-h-0 flex-1 gap-2 lg:grid-cols-[minmax(260px,340px)_1fr]">
      <div className="space-y-2 rounded-lg border border-border bg-card p-3">
        <div>
          <div className="text-sm font-bold">{tool.label}</div>
          {tool.desc && <div className="text-[11px] text-muted-foreground">{tool.desc}</div>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {tool.fields.map((f) => (
            <label key={f.key} className={cn('space-y-0.5', f.type !== 'select' && 'col-span-2')}>
              <span className="text-[11px] font-medium text-muted-foreground">{f.label}{f.optional && ' (optional)'}</span>
              <FieldInput f={f} value={vals[f.key] ?? ''} onChange={(v) => setVals({ ...vals, [f.key]: v })} />
            </label>
          ))}
        </div>
        {err && <p className="text-xs text-destructive">{err}</p>}
        {busy && !tool.search ? (
          <Button size="sm" variant="destructive" className="w-full gap-1.5" onClick={() => { stopRef.current = true; }}><Square className="h-3.5 w-3.5" />Stop</Button>
        ) : (
          <Button size="sm" className="w-full gap-1.5" onClick={run} disabled={busy}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : tool.search ? <Globe className="h-3.5 w-3.5" /> : <Wand2 className="h-3.5 w-3.5" />}
            {busy ? (tool.search ? 'Searching the web…' : 'Generating…') : tool.search ? 'Search & analyze' : 'Generate'}
          </Button>
        )}
      </div>
      <div className="flex min-h-[260px] flex-col rounded-lg border border-border bg-card">
        <div className="flex items-center gap-0.5 border-b border-border px-2 py-1 text-[11px] text-muted-foreground">
          <span className="mr-auto truncate pl-1">{meta || 'Output'}</span>
          {out && <>
            <button className="rounded p-1 hover:bg-muted" title="Copy" onClick={() => { navigator.clipboard.writeText(out); setCopied(true); setTimeout(() => setCopied(false), 1200); }}>{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}</button>
            <button className="rounded p-1 hover:bg-muted" title="Read aloud" onClick={() => speak(out, settings) || toast.error('Text-to-speech unsupported')}><Volume2 className="h-3.5 w-3.5" /></button>
            <DownloadMenu text={sources.length ? `${out}\n\n## Sources\n${sources.map((s, i) => `${i + 1}. ${s.title} — ${s.url}`).join('\n')}` : out} base={`one-ai-${tool.id}`} />
            {!busy && <button className="rounded p-1 hover:bg-muted" title="Regenerate" onClick={run}><RefreshCw className="h-3.5 w-3.5" /></button>}
            {!busy && <button className="flex items-center gap-1 rounded px-1.5 py-1 hover:bg-muted" onClick={() => askInChat(`About this ${tool.label} result, I have a follow-up:\n\n${out.slice(0, 6000)}\n\nPlease continue helping me with it.`)}><MessageCircle className="h-3.5 w-3.5" />Continue in chat</button>}
          </>}
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          {out ? <Md>{out}</Md> : busy ? <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Working on it…</div>
            : <div className="grid h-full place-items-center text-center text-xs text-muted-foreground">Fill the form and hit {tool.search ? 'Search' : 'Generate'}.<br />Results appear here, ready to copy or download.</div>}
          {sources.length > 0 && (
            <div className="mt-3 border-t border-border pt-2">
              <div className="mb-1 text-xs font-bold">Sources ({sources.length})</div>
              <div className="grid gap-1 sm:grid-cols-2">
                {sources.map((s, i) => (
                  <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 truncate rounded border border-border px-2 py-1 text-[11px] hover:bg-muted">
                    <span className="font-semibold text-primary">{i + 1}</span><span className="truncate">{s.title}</span><ExternalLink className="ml-auto h-3 w-3 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export type CustomTool = { id: string; label: string; custom: React.ComponentType };
type AnyTool = Tool | CustomTool;

export function ToolWorkspace({ groups }: { groups: { name: string; tools: AnyTool[] }[] }) {
  const all = groups.flatMap((g) => g.tools);
  const [id, setId] = useState(all[0].id);
  const tool = all.find((t) => t.id === id);
  return (
    <div className="flex h-full flex-col gap-2 p-2 sm:p-3">
      <div className="space-y-1.5 rounded-lg border border-border bg-card p-2">
        {groups.map((g) => (
          <div key={g.name} className="flex flex-wrap items-center gap-1">
            <span className="w-full text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:w-28">{g.name}</span>
            {g.tools.map((t) => (
              <button key={t.id} onClick={() => setId(t.id)} className={cn('rounded-md px-2 py-1 text-xs font-medium transition-colors',
                id === t.id ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground hover:bg-primary/15')}>{t.label}</button>
            ))}
          </div>
        ))}
      </div>
      {tool && ('custom' in tool ? <tool.custom key={tool.id} /> : <ToolRunner tool={tool} />)}
    </div>
  );
}
