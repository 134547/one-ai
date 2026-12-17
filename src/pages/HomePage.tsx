import { useState } from 'react';
import { ArrowRight, GraduationCap, ImageIcon, Microscope, Newspaper, PenLine, Presentation, FileText, CheckSquare, Languages, Calculator } from 'lucide-react';
import { useSession, type Section } from '../store';
import Logo from '../components/Logo';

const TOOLS: { s: Section; label: string; desc: string; icon: typeof ImageIcon }[] = [
  { s: 'student', label: 'Homework Help', desc: 'Step-by-step solutions', icon: GraduationCap },
  { s: 'student', label: 'Math Solver', desc: 'Equations and formulas', icon: Calculator },
  { s: 'research', label: 'Deep Research', desc: 'Web sources and citations', icon: Microscope },
  { s: 'writing', label: 'Writing Studio', desc: '15 writing tools', icon: PenLine },
  { s: 'creative', label: 'Image Generator', desc: 'Text to image', icon: ImageIcon },
  { s: 'creative', label: 'PPT Maker', desc: 'Editable .pptx', icon: Presentation },
  { s: 'documents', label: 'PDF Studio', desc: 'Summarize and ask questions', icon: FileText },
  { s: 'documents', label: 'DOCX Creator', desc: 'Reports and letters', icon: Languages },
  { s: 'news', label: 'Live News', desc: 'Real sources', icon: Newspaper },
  { s: 'productivity', label: 'Planner', desc: 'Tasks, habits and plans', icon: CheckSquare },
];

export default function HomePage() {
  const { setSection, askInChat, statuses } = useSession();
  const [q, setQ] = useState('');
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return (
    <div className="h-full overflow-y-auto p-2 sm:p-3">
      <div className="mx-auto max-w-5xl space-y-2">
        <div className="brand-gradient relative overflow-hidden rounded-xl p-4 text-white shadow-md">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-white/15 p-1"><Logo size={36} /></div>
            <div>
              <h1 className="text-lg font-extrabold leading-tight">{greet}! I'm ONE 👋</h1>
              <p className="text-xs text-white/80">Ask Anything. Learn Everything. Create Anything.</p>
            </div>
          </div>
          <form className="mt-3 flex gap-1.5" onSubmit={(e) => { e.preventDefault(); if (q.trim()) askInChat(q.trim()); }}>
            <input dir="auto" value={q} onChange={(e) => setQ(e.target.value)} placeholder="What are we doing today?" className="h-9 flex-1 rounded-lg bg-white px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground" />
            <button className="flex h-9 items-center gap-1 rounded-lg bg-[hsl(var(--brand-navy))] px-3 text-xs font-semibold hover:opacity-90">Ask ONE <ArrowRight className="h-3.5 w-3.5" /></button>
          </form>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          {TOOLS.map((t) => (
            <button key={t.label} onClick={() => setSection(t.s)} className="flex items-center gap-2 rounded-lg border border-border bg-card p-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-sm">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-secondary text-primary"><t.icon className="h-4 w-4" /></div>
              <div className="min-w-0"><div className="truncate text-xs font-bold">{t.label}</div><div className="truncate text-[10px] text-muted-foreground">{t.desc}</div></div>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          {(statuses ?? [{ id: 'g', name: 'Groq ⚡' }, { id: 'a', name: 'Grok' }, { id: 'b', name: 'ChatGPT' }, { id: 'c', name: 'Gemini' }, { id: 'd', name: 'DeepSeek' }, { id: 'e', name: 'ONE Free' }] as { id: string; name: string; ok?: boolean; latencyMs?: number }[]).map((s) => (
            <button key={s.id} onClick={() => setSection('settings')} className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-left">
              <span className={`h-2 w-2 rounded-full ${s.ok === undefined ? 'animate-pulse bg-muted-foreground/40' : s.ok ? 'bg-emerald-500' : 'bg-red-400'}`} />
              <span className="text-xs font-semibold">{s.name}</span>
              <span className="ml-auto text-[10px] text-muted-foreground">{s.ok === undefined ? 'checking' : s.ok ? `${s.latencyMs}ms` : 'offline'}</span>
            </button>
          ))}
        </div>
        <p className="text-center text-[11px] text-muted-foreground">Speaks English, हिन्दी, اردو, Roman Urdu and العربية · nothing is saved after you close the tab</p>
      </div>
    </div>
  );
}
