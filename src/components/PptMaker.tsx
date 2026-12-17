import { useState } from 'react';
import { ArrowDown, ArrowUp, BarChart3, Download, ImageIcon, Loader2, Plus, Trash2, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { generateImage } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Switch } from '@project/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { useSession } from '../store';
import { genJson } from '../lib/genJson';
import { downloadPptx, THEMES, type Slide } from '../lib/exporters';

type Gen = { title: string; slides: (Slide & { imagePrompt?: string | null })[] };

const Sel = ({ v, set, opts }: { v: string; set: (s: string) => void; opts: string[] }) => (
  <Select value={v} onValueChange={set}><SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger><SelectContent>{opts.map((o) => <SelectItem key={o} value={o} className="text-xs">{o}</SelectItem>)}</SelectContent></Select>
);

export default function PptMaker() {
  const { provider } = useSession();
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState('8');
  const [lang, setLang] = useState('English');
  const [theme, setTheme] = useState<keyof typeof THEMES>('Royal');
  const [charts, setCharts] = useState(true);
  const [aiImages, setAiImages] = useState(false);
  const [deck, setDeck] = useState<Gen | null>(null);
  const [busy, setBusy] = useState('');

  const generate = async () => {
    if (topic.trim().length < 3) { toast.error('Enter a presentation topic'); return; }
    setBusy('Writing slide outline…');
    try {
      const d = await genJson<Gen>(provider,
        'You design presentations. JSON: {"title":string,"slides":[{"title":string,"bullets":[3-5 concise strings],"notes":string,"chart":{"label":string,"values":[{"name":string,"value":number}]}|null,"imagePrompt":string|null}]}. Only add a chart when real, well-known figures fit; otherwise null. Never invent statistics.',
        `Topic: ${topic}\nSlides: ${count}\nLanguage: ${lang}\nCharts: ${charts ? 'where genuinely useful (max 2)' : 'none'}\nImage prompts: ${aiImages ? 'for up to 3 slides' : 'none'}`);
      if (!d.slides?.length) throw new Error('No slides returned');
      if (aiImages) {
        const targets = d.slides.filter((s) => s.imagePrompt).slice(0, 3);
        for (const [i, s] of targets.entries()) {
          setBusy(`Creating slide image ${i + 1}/${targets.length}…`);
          try { s.image = (await generateImage({ prompt: `${s.imagePrompt}. Clean presentation illustration, no text.`, ratio: '3:2', provider: 'openai' })).image; } catch (e) { toast.error(`Image skipped: ${(e as Error).message}`); }
        }
      }
      setDeck(d);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(''); }
  };
  const upd = (i: number, patch: Partial<Slide>) => setDeck((d) => d && { ...d, slides: d.slides.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const move = (i: number, dir: number) => setDeck((d) => { if (!d) return d; const s = [...d.slides]; [s[i], s[i + dir]] = [s[i + dir], s[i]]; return { ...d, slides: s }; });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-card p-3 md:grid-cols-[1fr_80px_110px_100px_auto_auto_auto]">
        <Input dir="auto" className="col-span-2 h-8 text-sm md:col-span-1" placeholder="Presentation topic, e.g. Climate change for Class 10" value={topic} onChange={(e) => setTopic(e.target.value)} />
        <Sel v={count} set={setCount} opts={['5', '8', '10', '12', '15']} />
        <Sel v={lang} set={setLang} opts={['English', 'Hindi', 'Urdu', 'Arabic']} />
        <Sel v={theme} set={(v) => setTheme(v as keyof typeof THEMES)} opts={Object.keys(THEMES)} />
        <label className="flex items-center gap-1.5 text-xs"><Switch checked={charts} onCheckedChange={setCharts} />Charts</label>
        <label className="flex items-center gap-1.5 text-xs"><Switch checked={aiImages} onCheckedChange={setAiImages} />AI images</label>
        <Button size="sm" className="col-span-2 h-8 gap-1 md:col-span-1" disabled={!!busy} onClick={generate}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}Generate</Button>
      </div>
      {busy && <div className="text-xs text-muted-foreground">{busy}</div>}
      {deck && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Input className="h-8 max-w-md text-sm font-semibold" value={deck.title} onChange={(e) => setDeck({ ...deck, title: e.target.value })} />
            <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={() => setDeck({ ...deck, slides: [...deck.slides, { title: 'New slide', bullets: ['Point one'] }] })}><Plus className="h-3.5 w-3.5" />Add slide</Button>
            <Button size="sm" className="h-8 gap-1 text-xs" onClick={() => downloadPptx(deck.title, deck.slides, theme).then(() => toast.success('PPTX downloaded')).catch((e) => toast.error(e.message))}><Download className="h-3.5 w-3.5" />Download PPTX</Button>
          </div>
          <div className="grid flex-1 content-start gap-2 overflow-y-auto md:grid-cols-2">
            {deck.slides.map((s, i) => (
              <div key={i} className="rounded-lg border border-border bg-card p-2.5">
                <div className="mb-1.5 flex items-center gap-1">
                  <span className="grid h-5 w-5 place-items-center rounded bg-primary text-[10px] font-bold text-primary-foreground">{i + 1}</span>
                  <Input dir="auto" className="h-7 flex-1 text-xs font-semibold" value={s.title} onChange={(e) => upd(i, { title: e.target.value })} />
                  {s.chart && <BarChart3 className="h-3.5 w-3.5 text-primary" />}
                  {s.image && <ImageIcon className="h-3.5 w-3.5 text-primary" />}
                  <button disabled={i === 0} className="rounded p-1 hover:bg-muted disabled:opacity-30" onClick={() => move(i, -1)}><ArrowUp className="h-3 w-3" /></button>
                  <button disabled={i === deck.slides.length - 1} className="rounded p-1 hover:bg-muted disabled:opacity-30" onClick={() => move(i, 1)}><ArrowDown className="h-3 w-3" /></button>
                  <button className="rounded p-1 text-destructive hover:bg-muted" onClick={() => setDeck({ ...deck, slides: deck.slides.filter((_, j) => j !== i) })}><Trash2 className="h-3 w-3" /></button>
                </div>
                <Textarea dir="auto" className="min-h-[84px] text-xs" value={s.bullets.join('\n')} onChange={(e) => upd(i, { bullets: e.target.value.split('\n') })} />
              </div>
            ))}
          </div>
        </>
      )}
      {!deck && !busy && <div className="grid flex-1 place-items-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">Enter a topic to get an editable slide deck. Download it as a real .pptx file for PowerPoint or Google Slides.</div>}
    </div>
  );
}
