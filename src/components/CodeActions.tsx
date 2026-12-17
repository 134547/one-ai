import { useState } from 'react';
import { FileArchive, Play } from 'lucide-react';
import JSZip from 'jszip';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle } from '@project/components/ui/dialog';
import { saveBlob } from '../lib/exporters';

const EXT: Record<string, string> = { html: 'html', css: 'css', javascript: 'js', js: 'js', jsx: 'jsx', typescript: 'ts', ts: 'ts', tsx: 'tsx', python: 'py', py: 'py', json: 'json', java: 'java', c: 'c', cpp: 'cpp', 'c++': 'cpp', csharp: 'cs', go: 'go', rust: 'rs', php: 'php', ruby: 'rb', sql: 'sql', bash: 'sh', sh: 'sh', kotlin: 'kt', swift: 'swift', dart: 'dart', yaml: 'yml', xml: 'xml', markdown: 'md', md: 'md' };

type Block = { name: string; lang: string; code: string };
export function extractBlocks(md: string): Block[] {
  const out: Block[] = [];
  const re = /(?:^|\n)(?:[#*`\s]*(?:File:?\s*)?`?([\w./-]+\.\w+)`?\**\s*\n)?```([\w+#-]*)[^\n]*\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  let i = 1;
  while ((m = re.exec(md))) {
    const lang = (m[2] || 'txt').toLowerCase();
    let name = m[1];
    const first = m[3].split('\n')[0].match(/^\s*(?:\/\/|#|<!--|\/\*)\s*(?:file:?\s*)?([\w./-]+\.\w+)/i);
    if (!name && first) name = first[1];
    if (!name) name = `file${i}.${EXT[lang] ?? 'txt'}`;
    i++;
    out.push({ name: name.replace(/^\/+/, ''), lang, code: m[3] });
  }
  return out;
}

function previewDoc(blocks: Block[]) {
  const html = blocks.find((b) => b.lang === 'html' || b.name.endsWith('.html'));
  if (!html) return null;
  const css = blocks.filter((b) => b.name.endsWith('.css') || b.lang === 'css').map((b) => b.code).join('\n');
  const js = blocks.filter((b) => /\.js$/.test(b.name) || ['javascript', 'js'].includes(b.lang)).map((b) => b.code).join('\n');
  let doc = html.code;
  if (css) doc = doc.replace(/<\/head>/i, `<style>${css}</style></head>`);
  if (js) doc = doc.replace(/<\/body>/i, `<script>${js}<\/script></body>`);
  return doc;
}

export default function CodeActions({ content }: { content: string }) {
  const [open, setOpen] = useState(false);
  const blocks = extractBlocks(content);
  if (!blocks.length) return null;
  const doc = previewDoc(blocks);
  const zip = async () => {
    const z = new JSZip();
    blocks.forEach((b) => z.file(b.name, b.code));
    saveBlob(await z.generateAsync({ type: 'blob' }), `one-ai-project-${Date.now()}.zip`);
    toast.success(`${blocks.length} file(s) zipped`);
  };
  return (
    <>
      <button onClick={zip} title="Download all code as ZIP" className="flex items-center gap-1 rounded px-1.5 py-1 hover:bg-muted hover:text-foreground"><FileArchive className="h-3.5 w-3.5" />ZIP</button>
      {doc && <button onClick={() => setOpen(true)} title="Run live preview" className="flex items-center gap-1 rounded px-1.5 py-1 text-primary hover:bg-muted"><Play className="h-3.5 w-3.5" />Preview</button>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="h-[85vh] max-w-5xl p-2">
          <DialogTitle className="px-1 text-sm">Live preview</DialogTitle>
          {doc && <iframe title="preview" srcDoc={doc} sandbox="allow-scripts allow-forms allow-modals" className="h-full w-full rounded border border-border bg-white" />}
        </DialogContent>
      </Dialog>
    </>
  );
}
