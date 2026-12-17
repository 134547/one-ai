import { useState } from 'react';
import { AlertTriangle, Check, Copy, Download, FileText, RefreshCw, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@project/components/ui/dropdown-menu';
import { cn } from '@project/components/lib/utils';
import { useSession, type Msg } from '../store';
import Md from './Md';
import Logo from './Logo';
import CodeActions from './CodeActions';
import { speak } from '../lib/voice';
import { downloadDocx, downloadPdf, downloadText, saveBlob } from '../lib/exporters';

const IconBtn = ({ onClick, title, children }: { onClick: () => void; title: string; children: React.ReactNode }) => (
  <button onClick={onClick} title={title} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground">{children}</button>
);

export function DownloadMenu({ text, base }: { text: string; base: string }) {
  const run = async (fn: () => unknown) => { try { await fn(); } catch (e) { toast.error((e as Error).message); } };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground" title="Download"><Download className="h-3.5 w-3.5" /></DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="text-xs">
        <DropdownMenuItem onClick={() => run(() => downloadText(text, `${base}.txt`))}>TXT</DropdownMenuItem>
        <DropdownMenuItem onClick={() => run(() => downloadText(text, `${base}.md`, 'text/markdown'))}>Markdown</DropdownMenuItem>
        <DropdownMenuItem onClick={() => run(() => downloadDocx(text, `${base}.docx`))}>DOCX (Word)</DropdownMenuItem>
        <DropdownMenuItem onClick={() => run(() => downloadPdf(text, `${base}.pdf`))}>PDF</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function MessageBubble({ m, isLast }: { m: Msg; isLast: boolean }) {
  const { regenerate, streaming, settings } = useSession();
  const [copied, setCopied] = useState(false);
  const shown = m.role === 'user' && m.files?.length ? m.content.split('\n\n--- Attached file:')[0] : m.content;

  if (m.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] space-y-1">
          {m.images?.length ? <div className="flex flex-wrap justify-end gap-1">{m.images.map((s, i) => <img key={i} src={s} className="h-24 rounded-md object-cover" />)}</div> : null}
          {m.files?.filter((f) => !/\.(png|jpe?g|webp|gif)$/i.test(f)).map((f) => <div key={f} className="ml-auto flex w-fit items-center gap-1 rounded bg-secondary px-2 py-0.5 text-[11px]"><FileText className="h-3 w-3" />{f}</div>)}
          <div dir="auto" className="whitespace-pre-wrap rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-sm text-primary-foreground">{shown}</div>
        </div>
      </div>
    );
  }
  const typing = streaming && isLast && !m.content;
  return (
    <div className="group flex gap-2.5">
      <Logo size={26} />
      <div className="min-w-0 flex-1">
        {m.error ? (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{m.content}</div>
        ) : typing ? (
          <div className="flex gap-1 py-2">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" style={{ animationDelay: `${i * 0.15}s` }} />)}</div>
        ) : (
          <>
            {m.images?.map((s, i) => (
              <div key={i} className="mb-1 w-fit">
                <img src={s} className="max-h-80 rounded-lg border border-border" />
                <button className="mt-1 text-[11px] text-primary hover:underline" onClick={() => fetch(s).then((r) => r.blob()).then((b) => saveBlob(b, `one-ai-image-${Date.now()}.png`))}>Download image</button>
              </div>
            ))}
            {m.content && <Md>{m.content}</Md>}
          </>
        )}
        {!typing && (
          <div className={cn('mt-0.5 flex items-center gap-0.5 text-[11px] text-muted-foreground', !isLast && 'opacity-0 group-hover:opacity-100')}>
            {m.content && !m.error && <>
              <IconBtn title="Copy" onClick={() => { navigator.clipboard.writeText(m.content); setCopied(true); setTimeout(() => setCopied(false), 1200); }}>{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}</IconBtn>
              <IconBtn title="Read aloud" onClick={() => !speak(m.content, settings) && toast.error('Text-to-speech not supported in this browser')}><Volume2 className="h-3.5 w-3.5" /></IconBtn>
              <DownloadMenu text={m.content} base={`one-ai-reply-${m.id}`} />
              {!(streaming && isLast) && <CodeActions content={m.content} />}
            </>}
            {isLast && !streaming && <IconBtn title="Regenerate" onClick={regenerate}><RefreshCw className="h-3.5 w-3.5" /></IconBtn>}
            {m.provider && <span className="ml-1">{m.provider}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
