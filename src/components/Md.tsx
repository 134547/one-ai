import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';

function CodeBlock({ lang, children }: { lang: string; children: ReactNode }) {
  const [ok, setOk] = useState(false);
  const text = String(children).replace(/\n$/, '');
  return (
    <div className="my-2 overflow-hidden rounded-md border border-border bg-[hsl(var(--brand-navy))] text-[13px]">
      <div className="flex items-center justify-between bg-black/20 px-3 py-1 text-[11px] text-white/70">
        <span>{lang || 'code'}</span>
        <button onClick={() => { navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1200); }} className="flex items-center gap-1 hover:text-white">
          {ok ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}{ok ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-white/90"><code>{text}</code></pre>
    </div>
  );
}

export default function Md({ children }: { children: string }) {
  return (
    <div dir="auto" className="prose prose-sm prose-one max-w-none dark:prose-invert prose-p:my-1.5 prose-headings:mb-1.5 prose-headings:mt-3 prose-li:my-0.5 prose-ul:my-1.5 prose-ol:my-1.5 prose-a:text-primary">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
          code: ({ className, children }) => {
            const lang = /language-(\w+)/.exec(className || '')?.[1];
            if (lang || String(children).includes('\n')) return <CodeBlock lang={lang ?? ''}>{children}</CodeBlock>;
            return <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] before:content-none after:content-none">{children}</code>;
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
