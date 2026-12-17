import { useRef, useState } from 'react';
import { FileSearch, FilePlus2, FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { chat } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { cn } from '@project/components/lib/utils';
import { useSession } from '../store';
import { ACCEPT, MAX_FILE_MB, readFile } from '../lib/files';
import { ToolRunner, LANG, TONE, LENGTH, type Tool } from '../components/ToolRunner';
import { DownloadMenu } from '../components/MessageBubble';
import Md from '../components/Md';

const ACTIONS: [string, string][] = [
  ['Summarize', 'Summarize this document: TL;DR, key points, and conclusion.'],
  ['Explain', 'Explain this document in simple language as if teaching a student.'],
  ['Extract data', 'Extract the key data (names, dates, numbers, entities, facts) into well-organized Markdown tables.'],
  ['Create notes', 'Create structured study notes with headings, bullets and bold key terms.'],
  ['Generate quiz', 'Create 10 MCQs from this document with an answer key and explanations at the end.'],
  ['Translate', 'Translate this document fully and accurately into LANG.'],
];

function Analyzer() {
  const { docFiles, setDocFiles, provider, models } = useSession();
  const [lang, setLang] = useState('English');
  const [q, setQ] = useState('');
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  const add = async (fl: FileList | null) => {
    if (!fl) return;
    setReading(true);
    for (const f of Array.from(fl)) { try { const a = await readFile(f); setDocFiles((p) => [...p, a]); } catch (e) { toast.error((e as Error).message); } }
    setReading(false);
    if (ref.current) ref.current.value = '';
  };
  const run = async (task: string) => {
    if (!docFiles.length) { toast.error('Upload a file first'); return; }
    setBusy(true); setOut('');
    const text = docFiles.filter((f) => f.kind === 'text').map((f) => `--- ${f.name} ---\n${f.text}`).join('\n\n');
    const images = docFiles.filter((f) => f.kind === 'image').map((f) => f.dataUrl!).slice(0, 4);
    try {
      const s = chat({ provider: images.length ? 'auto' : provider, model: provider !== 'auto' && !images.length ? models[provider] : undefined, instructions: 'You analyze documents accurately. Only use information present in the document; say so if something is not in it.',
        messages: [{ role: 'user', content: `${task.replace('LANG', lang)}\nRespond in ${lang}.\n\n${text}`, images: images.length ? images : undefined }] });
      let t = '';
      for await (const c of s) { t += c; setOut(t); }
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="grid min-h-0 flex-1 gap-2 lg:grid-cols-[320px_1fr]">
      <div className="space-y-2 rounded-lg border border-border bg-card p-3">
        <input ref={ref} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => add(e.target.files)} />
        <button onClick={() => ref.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}
          className="flex w-full flex-col items-center gap-1 rounded-lg border-2 border-dashed border-border px-3 py-4 text-xs text-muted-foreground hover:border-primary hover:bg-secondary">
          {reading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
          <span className="font-semibold text-foreground">Drop or choose files</span>PDF, DOCX, PPTX, TXT, CSV, images · max {MAX_FILE_MB} MB · read in your browser
        </button>
        {docFiles.map((f) => (
          <div key={f.id} className="flex items-center gap-1.5 rounded-md bg-secondary px-2 py-1 text-xs">
            <FileText className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{f.name}</span>
            <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">{(f.size / 1024).toFixed(0)} KB</span>
            <button onClick={() => setDocFiles((p) => p.filter((x) => x.id !== f.id))}><Trash2 className="h-3 w-3 text-destructive" /></button>
          </div>
        ))}
        <Select value={lang} onValueChange={setLang}><SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger><SelectContent>{LANG.options!.map((o) => <SelectItem key={o} value={o} className="text-xs">Output: {o}</SelectItem>)}</SelectContent></Select>
        <div className="grid grid-cols-2 gap-1.5">
          {ACTIONS.map(([l, t]) => <Button key={l} size="sm" variant="outline" className="h-8 text-xs" disabled={busy || !docFiles.length} onClick={() => run(t)}>{l}</Button>)}
        </div>
        <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); if (q.trim()) run(`Answer this question about the document: ${q}`); }}>
          <Input dir="auto" className="h-8 text-xs" placeholder="Ask a question about the file…" value={q} onChange={(e) => setQ(e.target.value)} />
          <Button size="sm" className="h-8" disabled={busy || !docFiles.length || !q.trim()}>Ask</Button>
        </form>
      </div>
      <div className="flex min-h-[260px] flex-col rounded-lg border border-border bg-card">
        <div className="flex items-center border-b border-border px-3 py-1 text-[11px] text-muted-foreground"><span className="mr-auto">Result</span>{out && !busy && <DownloadMenu text={out} base="one-ai-document-analysis" />}</div>
        <div className="flex-1 overflow-y-auto p-3">{out ? <Md>{out}</Md> : busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <div className="grid h-full place-items-center text-xs text-muted-foreground">Upload a file, then pick an action.</div>}</div>
      </div>
    </div>
  );
}

const docTool: Tool = {
  id: 'docgen', label: 'Document Generator', desc: 'Generate a document, then download it as DOCX, PDF, TXT or Markdown.',
  fields: [{ key: 'type', label: 'Document type', type: 'select', options: ['Report', 'Essay', 'Application', 'Letter', 'Research document', 'Proposal', 'Resume', 'Meeting minutes'], def: 'Report' }, LANG,
    { key: 'q', label: 'What should it contain?', type: 'textarea', placeholder: 'Topic, recipient, key points, any details…' }, TONE, LENGTH],
  instructions: 'You write complete, properly formatted documents in Markdown with a title (#) and headings. Output only the document.',
  build: (v) => `Create a ${v.type} in ${v.language}. Tone: ${v.tone}. Length: ${v.length}.\n\n${v.q}`,
};

export default function DocumentsPage() {
  const [tab, setTab] = useState<'analyze' | 'create'>('analyze');
  return (
    <div className="flex h-full flex-col gap-2 p-2 sm:p-3">
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-card p-1">
        {([['analyze', 'PDF & File Analysis', FileSearch], ['create', 'PDF / DOCX Creator', FilePlus2]] as const).map(([id, label, Icon]) => (
          <button key={id} onClick={() => setTab(id)} className={cn('flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold', tab === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}><Icon className="h-3.5 w-3.5" />{label}</button>
        ))}
      </div>
      {tab === 'analyze' ? <Analyzer /> : <ToolRunner tool={docTool} />}
    </div>
  );
}
