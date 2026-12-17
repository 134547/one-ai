import { useRef, useState, type KeyboardEvent } from 'react';
import { Code2, Brain, Globe, Sparkles, ImagePlus, Loader2, Mic, MicOff, Paperclip, Send, Square, X, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';
import { useSession } from '../store';
import { ACCEPT, readFile } from '../lib/files';
import { startRecognition, sttSupported } from '../lib/voice';

const IMG_RE = /^\s*(?:\/image|\/img|image banao|image bana do|tasveer banao|photo banao|draw|generate (?:an? )?image(?: of)?|create (?:an? )?image(?: of)?|make (?:an? )?(?:image|picture)(?: of)?)\s*[:\-]?\s*/i;
const MODES = [
  { id: 'smart', label: 'Smart', icon: Sparkles, tip: 'Fast, friendly answers' },
  { id: 'deep', label: 'Deep Think', icon: Brain, tip: 'Step-by-step reasoning for hard questions' },
  { id: 'web', label: 'Web Search', icon: Globe, tip: 'Live web results with sources' },
  { id: 'code', label: 'App Builder', icon: Code2, tip: 'Build apps, websites & code — download ZIP + live preview' },
] as const;

export default function ChatInput({ onImage, imageBusy }: { onImage: (prompt: string) => void; imageBusy: boolean }) {
  const { send, streaming, stop, attachments, setAttachments, settings, chatMode, setChatMode } = useSession();
  const [text, setText] = useState('');
  const [reading, setReading] = useState(false);
  const [listening, setListening] = useState(false);
  const stopRec = useRef<(() => void) | null>(null);
  const base = useRef('');
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = () => {
    if (!text.trim() && !attachments.length) return;
    const img = !attachments.length && text.trim().match(IMG_RE);
    if (img) { onImage(text.trim().replace(IMG_RE, '').trim() || text.trim()); setText(''); return; }
    send(text.trim() || 'Please analyze the attached file(s).', [], attachments);
    setText('');
    setAttachments([]);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!streaming) submit(); }
  };
  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setReading(true);
    for (const f of Array.from(files).slice(0, 5)) {
      try { const a = await readFile(f); setAttachments((p) => [...p, a]); } catch (e) { toast.error((e as Error).message); }
    }
    setReading(false);
    if (fileRef.current) fileRef.current.value = '';
  };
  const toggleMic = () => {
    if (listening) { stopRec.current?.(); return; }
    if (!sttSupported()) { toast.error('Voice input is not supported in this browser. Try Chrome or Edge.'); return; }
    base.current = text ? text + ' ' : '';
    setListening(true);
    stopRec.current = startRecognition(settings.voiceLang, (t) => setText(base.current + t), (err) => { setListening(false); if (err) toast.error(`Voice: ${err}`); });
  };

  return (
    <div className="rounded-xl border border-border bg-card p-1.5 shadow-sm focus-within:ring-2 focus-within:ring-ring/30">
      {(attachments.length > 0 || reading) && (
        <div className="flex flex-wrap gap-1.5 px-1 pb-1.5">
          {attachments.map((a) => (
            <span key={a.id} className="flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground">
              {a.kind === 'image' ? <img src={a.dataUrl} className="h-4 w-4 rounded object-cover" /> : <FileText className="h-3 w-3" />}
              <span className="max-w-[140px] truncate">{a.name}</span>
              <button onClick={() => setAttachments((p) => p.filter((x) => x.id !== a.id))}><X className="h-3 w-3" /></button>
            </span>
          ))}
          {reading && <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" />Reading file…</span>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1 px-1 pb-1">
        {MODES.map((m) => (
          <button key={m.id} title={m.tip} onClick={() => setChatMode(m.id)} className={cn('flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition', chatMode === m.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:bg-muted')}>
            <m.icon className="h-3 w-3" />{m.label}
          </button>
        ))}
        <span className="ml-auto hidden text-[10px] text-muted-foreground sm:inline">Tip: "image banao: …" se seedha image</span>
      </div>
      <div className="flex items-end gap-1">
        <input ref={fileRef} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => onFiles(e.target.files)} />
        <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" title="Attach file" onClick={() => fileRef.current?.click()}><Paperclip className="h-4 w-4" /></Button>
        <Button size="icon" variant="ghost" className={cn('h-9 w-9 shrink-0', listening && 'bg-red-500/10 text-red-500')} title="Voice input" onClick={toggleMic}>
          {listening ? <MicOff className="h-4 w-4 animate-pulse" /> : <Mic className="h-4 w-4" />}
        </Button>
        <textarea
          dir="auto" rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
          placeholder={listening ? 'Listening…' : 'Ask ONE anything… or paste a website link 🌐'}
          className="max-h-40 min-h-9 flex-1 resize-none bg-transparent px-1 py-2 text-sm outline-none placeholder:text-muted-foreground"
          style={{ height: Math.min(160, 36 + (text.split('\n').length - 1) * 20) }}
        />
        <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" title="Generate image from this prompt" disabled={imageBusy || !text.trim()} onClick={() => { onImage(text.trim()); setText(''); }}>
          {imageBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        </Button>
        {streaming ? (
          <Button size="icon" variant="destructive" className="h-9 w-9 shrink-0" title="Stop" onClick={stop}><Square className="h-3.5 w-3.5" /></Button>
        ) : (
          <Button size="icon" className="h-9 w-9 shrink-0" title="Send" onClick={submit} disabled={!text.trim() && !attachments.length}><Send className="h-4 w-4" /></Button>
        )}
      </div>
    </div>
  );
}
