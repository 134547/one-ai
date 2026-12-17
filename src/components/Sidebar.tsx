import { Home, MessageCircle, GraduationCap, Microscope, Palette, PenLine, FileText, Newspaper, CheckSquare, ShieldCheck, Settings } from 'lucide-react';
import { cn } from '@project/components/lib/utils';
import { useSession, type Section } from '../store';
import Logo from './Logo';

export const NAV: { id: Section; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'chat', label: 'Ask ONE', icon: MessageCircle },
  { id: 'student', label: 'Student Center', icon: GraduationCap },
  { id: 'research', label: 'Research Center', icon: Microscope },
  { id: 'creative', label: 'Creative Studio', icon: Palette },
  { id: 'writing', label: 'Writing Studio', icon: PenLine },
  { id: 'documents', label: 'PDF & Documents', icon: FileText },
  { id: 'news', label: 'News & Discover', icon: Newspaper },
  { id: 'productivity', label: 'Productivity', icon: CheckSquare },
  { id: 'privacy', label: 'Privacy Center', icon: ShieldCheck },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { section, setSection, statuses } = useSession();
  const online = statuses?.filter((s) => s.ok).length ?? 0;
  return (
    <aside className="flex h-full w-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2 px-3 py-3">
        <Logo />
        <div className="leading-tight">
          <div className="text-[15px] font-extrabold text-white">ONE AI</div>
          <div className="text-[10px] text-sidebar-foreground/70">Your AI. Your Friend.</div>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => { setSection(id); onNavigate?.(); }}
            className={cn('flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors',
              section === id ? 'bg-sidebar-primary text-white shadow-sm' : 'hover:bg-sidebar-accent hover:text-white')}
          >
            <Icon className="h-4 w-4 shrink-0" />{label}
          </button>
        ))}
      </nav>
      <div className="m-2 rounded-md bg-sidebar-accent px-2.5 py-2 text-[11px]">
        <div className="flex items-center gap-1.5 text-white">
          <span className={cn('h-1.5 w-1.5 rounded-full', online ? 'bg-emerald-400' : 'bg-amber-400')} />
          {statuses ? `${online}/${statuses.length} AI providers online` : 'Checking providers…'}
        </div>
        <div className="mt-0.5 text-sidebar-foreground/70">No chat history is saved.</div>
      </div>
    </aside>
  );
}
