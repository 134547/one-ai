import { useRef, useState } from 'react';
import { Dices, Download, ImagePlus, Loader2, Maximize2, Pencil, RefreshCw, Sparkles, Wand2, X } from 'lucide-react';
import { toast } from 'sonner';
import { complete, generateImage } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Input } from '@project/components/ui/input';
import { Dialog, DialogContent } from '@project/components/ui/dialog';
import { cn } from '@project/components/lib/utils';
import { downscale } from '../lib/files';
import { saveBlob } from '../lib/exporters';

const STYLES: Record<string, string> = {
  None: '',
  Photorealistic: 'ultra photorealistic, 8k, sharp focus, natural lighting, DSLR photo',
  Cinematic: 'cinematic film still, dramatic lighting, shallow depth of field, color graded',
  Anime: 'anime art style, vibrant colors, clean line art, detailed background',
  '3D render': '3D render, Pixar style, soft global illumination, octane render',
  Illustration: 'digital illustration, rich colors, detailed, trending on artstation',
  Watercolor: 'soft watercolor painting, paper texture, gentle colors',
  'Oil painting': 'classical oil painting, visible brush strokes, museum quality',
  Cyberpunk: 'cyberpunk, neon lights, futuristic city, rain reflections',
  Fantasy: 'epic fantasy art, magical atmosphere, glowing light, highly detailed',
  'Pixel art': '16-bit pixel art, retro game style',
  Sketch: 'pencil sketch, detailed hatching, black and white',
  Logo: 'minimal modern vector logo, flat design, centered, clean background',
  Poster: 'bold graphic poster design, striking typography space, high contrast',
  'Social post': 'eye-catching social media post graphic, modern, vibrant',
  'Edu diagram': 'clear educational diagram, labeled, simple flat infographic style',
};
const RATIOS = ['1:1', '16:9', '9:16', '3:2', '2:3'] as const;
const IDEAS = ['A cute robot astronaut riding a bicycle on the moon', 'Taj Mahal at sunrise in a futuristic neon city', 'A cozy tea stall in the rain, Mumbai streets, warm lights', 'A majestic lion made of galaxy stars', 'A floating island library with waterfalls', 'A tiger wearing sunglasses on a cricket field', 'Ancient Arabic calligraphy glowing in golden light', 'A child and a friendly dragon flying over mountains'];
type Img = { id: string; src: string; prompt: string; provider: string };
type Prov = 'openai' | 'gemini' | 'free';

const Seg = ({ value, set, opts, labels }: { value: string; set: (v: string) => void; opts: readonly string[]; labels?: Record<string, string> }) => (
  <div className="flex rounded-md border border-border p-0.5">
    {opts.map((o) => <button key={o} onClick={() => set(o)} className={cn('flex-1 rounded px-1.5 py-1 text-[11px] font-medium', value === o ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}>{labels?.[o] ?? o}</button>)}
  </div>
);

export default function ImageStudio() {
  const [prompt, setPrompt] = useState('');
  const [avoid, setAvoid] = useState('');
  const [style, setStyle] = useState('None');
  const [ratio, setRatio] = useState<(typeof RATIOS)[number]>('1:1');
  const [prov, setProv] = useState<Prov>('free');
  const [count, setCount] = useState('1');
  const [source, setSource] = useState<string | null>(null);
  const [pending, setPending] = useState(0);
  const [enhancing, setEnhancing] = useState(false);
  const [imgs, setImgs] = useState<Img[]>([]);
  const [view, setView] = useState<Img | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const build = (p: string) => source ? p : [p, STYLES[style], 'high quality, highly detailed', avoid.trim() && `Avoid: ${avoid.trim()}`].filter(Boolean).join('. ');

  const run = async (p = prompt) => {
    if (p.trim().length < 3) { toast.error('Describe the image (at least 3 characters)'); return; }
    const n = source || prov === 'free' ? 1 : Number(count);
    setPending((x) => x + n);
    await Promise.all(Array.from({ length: n }, async () => {
      try {
        const r = await generateImage({ prompt: build(p), ratio, provider: source ? 'gemini' : prov, sourceImage: source ?? undefined });
        setImgs((x) => [{ id: Math.random().toString(36).slice(2), src: r.image, prompt: p, provider: r.provider }, ...x]);
      } catch (e) { toast.error((e as Error).message); } finally { setPending((x) => x - 1); }
    }));
  };

  const enhance = async () => {
    if (prompt.trim().length < 3) { toast.error('Write a short idea first'); return; }
    setEnhancing(true);
    try {
      const r = await complete({ provider: 'auto', json: false, system: 'You are an expert AI image prompt engineer. Rewrite the user idea (any language) into ONE vivid English image prompt under 70 words: subject, setting, composition, lighting, mood, colors, camera/art details. Output only the prompt, no quotes.', prompt: prompt.trim() });
      setPrompt(r.text.trim().replace(/^"|"$/g, ''));
      toast.success('Prompt enhanced ✨');
    } catch (e) { toast.error((e as Error).message); } finally { setEnhancing(false); }
  };

  const download = (src: string) => fetch(src).then((r) => r.blob()).then((b) => saveBlob(b, `one-ai-${Date.now()}.${b.type.split('/')[1] || 'png'}`));

  return (
    <div className="grid min-h-0 flex-1 gap-2 lg:grid-cols-[340px_1fr]">
      <div className="space-y-2.5 overflow-y-auto rounded-lg border border-border bg-card p-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-bold">AI Image Generator</div>
          <button className="flex items-center gap-1 text-[11px] text-primary hover:underline" onClick={() => setPrompt(IDEAS[Math.floor(Math.random() * IDEAS.length)])}><Dices className="h-3.5 w-3.5" />Surprise me</button>
        </div>
        <Textarea dir="auto" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={source ? 'Describe the edit, e.g. "make it sunset", "remove the background"' : 'Apna idea likho — kisi bhi language mein. e.g. "Chand par cricket khelta robot"'} className="min-h-[100px] text-sm" />
        {!source && <Button size="sm" variant="outline" className="h-7 w-full gap-1 text-xs" disabled={enhancing} onClick={enhance}>{enhancing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}Magic enhance prompt</Button>}
        {!source && (
          <>
            <div className="text-[11px] font-semibold text-muted-foreground">Style</div>
            <div className="flex flex-wrap gap-1">{Object.keys(STYLES).map((s) => <button key={s} onClick={() => setStyle(s)} className={cn('rounded-full px-2 py-0.5 text-[11px]', style === s ? 'bg-primary text-primary-foreground' : 'bg-secondary hover:bg-muted')}>{s}</button>)}</div>
          </>
        )}
        <div className="text-[11px] font-semibold text-muted-foreground">Size</div>
        <Seg value={ratio} set={(v) => setRatio(v as typeof ratio)} opts={RATIOS} labels={{ '1:1': 'Square', '16:9': 'Wide', '9:16': 'Story', '3:2': '3:2', '2:3': '2:3' }} />
        {!source && (
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <div><div className="mb-1 text-[11px] font-semibold text-muted-foreground">Engine</div><Seg value={prov} set={(v) => setProv(v as Prov)} opts={['free', 'openai', 'gemini']} labels={{ openai: 'ChatGPT', gemini: 'Gemini', free: 'Free ⚡' }} /></div>
            <div><div className="mb-1 text-[11px] font-semibold text-muted-foreground">Images</div><Seg value={prov === 'free' ? '1' : count} set={(v) => { if (prov === 'free' && v !== '1') toast('Multiple images need ChatGPT or Gemini — Free makes 1 at a time'); else setCount(v); }} opts={['1', '2', '4']} /></div>
          </div>
        )}
        {!source && <Input value={avoid} onChange={(e) => setAvoid(e.target.value)} placeholder="Avoid (optional): blurry, text, extra fingers…" className="h-8 text-xs" />}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setSource(await downscale(f, 1024)); e.target.value = ''; }} />
        {source ? (
          <div className="flex items-center gap-2 rounded-md bg-secondary p-1.5 text-xs"><img src={source} className="h-10 w-10 rounded object-cover" />Editing this image (Gemini)<button className="ml-auto" onClick={() => setSource(null)}><X className="h-3.5 w-3.5" /></button></div>
        ) : (
          <Button size="sm" variant="ghost" className="h-7 w-full gap-1 text-xs" onClick={() => fileRef.current?.click()}><ImagePlus className="h-3.5 w-3.5" />Upload image to edit</Button>
        )}
        <Button className="w-full gap-1.5" disabled={pending > 0} onClick={() => run()}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}{pending ? `Creating ${pending}…` : source ? 'Apply edit' : `Generate ${count === '1' || prov === 'free' ? 'image' : `${count} images`}`}</Button>
      </div>
      <div className="overflow-y-auto rounded-lg border border-border bg-card p-2">
        {!imgs.length && !pending && (
          <div className="grid h-full min-h-[240px] place-items-center p-4 text-center">
            <div className="space-y-2">
              <div className="text-xs text-muted-foreground">Try an idea 👇 (images are kept for this session only)</div>
              <div className="flex max-w-lg flex-wrap justify-center gap-1.5">{IDEAS.slice(0, 4).map((i) => <button key={i} onClick={() => { setPrompt(i); run(i); }} className="rounded-lg border border-border px-2 py-1 text-[11px] hover:border-primary/50 hover:bg-secondary">{i}</button>)}</div>
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: pending }, (_, i) => <div key={`p${i}`} className="grid aspect-square animate-pulse place-items-center rounded-lg bg-muted text-xs text-muted-foreground">🎨 Painting pixels…</div>)}
          {imgs.map((im) => (
            <div key={im.id} className="group relative overflow-hidden rounded-lg border border-border">
              <img src={im.src} className="w-full cursor-zoom-in" onClick={() => setView(im)} />
              <div className="flex items-center gap-1 p-1.5 text-[11px]">
                <span className="mr-auto truncate text-muted-foreground" title={im.prompt}>{im.provider}</span>
                <button title="View" className="rounded p-1 hover:bg-muted" onClick={() => setView(im)}><Maximize2 className="h-3.5 w-3.5" /></button>
                <button title="Download" className="rounded p-1 hover:bg-muted" onClick={() => download(im.src)}><Download className="h-3.5 w-3.5" /></button>
                <button title="Variation" className="rounded p-1 hover:bg-muted" onClick={() => { setSource(null); setPrompt(im.prompt); run(im.prompt); }}><RefreshCw className="h-3.5 w-3.5" /></button>
                <button title="Edit this image" className="rounded p-1 hover:bg-muted" onClick={() => { setSource(im.src); setPrompt(''); }}><Pencil className="h-3.5 w-3.5" /></button>
                <button title="Remove" className="rounded p-1 hover:bg-muted" onClick={() => setImgs((x) => x.filter((y) => y.id !== im.id))}><X className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent className="max-w-4xl p-2">
          {view && <><img src={view.src} className="max-h-[75vh] w-full rounded object-contain" /><div className="flex items-center gap-2 p-1 text-xs"><span className="mr-auto line-clamp-2 text-muted-foreground">{view.prompt}</span><Button size="sm" className="gap-1" onClick={() => download(view.src)}><Download className="h-3.5 w-3.5" />Download</Button></div></>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
