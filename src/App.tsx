import { lazy, Suspense, useState } from 'react';
import { Menu, Moon, Sun, Loader2 } from 'lucide-react';
import { Toaster } from '@project/components/ui/sonner';
import { Sheet, SheetContent, SheetTitle } from '@project/components/ui/sheet';
import { Button } from '@project/components/ui/button';
import { SessionProvider, useSession, type Section } from './store';
import Sidebar, { NAV } from './components/Sidebar';
import ProviderBar from './components/ProviderBar';
import HomePage from './pages/HomePage';
import ChatPage from './pages/ChatPage';

const pages: Record<Section, React.ComponentType> = {
  home: HomePage,
  chat: ChatPage,
  student: lazy(() => import('./pages/StudentPage')),
  research: lazy(() => import('./pages/ResearchPage')),
  creative: lazy(() => import('./pages/CreativePage')),
  writing: lazy(() => import('./pages/WritingPage')),
  documents: lazy(() => import('./pages/DocumentsPage')),
  news: lazy(() => import('./pages/NewsPage')),
  productivity: lazy(() => import('./pages/ProductivityPage')),
  privacy: lazy(() => import('./pages/PrivacyPage')),
  settings: lazy(() => import('./pages/SettingsPage')),
};

function Shell() {
  const { section, settings, setSettings } = useSession();
  const [open, setOpen] = useState(false);
  const Page = pages[section];
  const title = NAV.find((n) => n.id === section)?.label;
  return (
    <div className="flex h-[100dvh] overflow-hidden bg-background">
      <div className="hidden w-52 shrink-0 md:block"><Sidebar /></div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-60 border-0 p-0"><SheetTitle className="sr-only">Navigation</SheetTitle><Sidebar onNavigate={() => setOpen(false)} /></SheetContent>
      </Sheet>
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-border bg-card/80 px-2 py-1.5 backdrop-blur">
          <Button size="icon" variant="ghost" className="h-8 w-8 md:hidden" onClick={() => setOpen(true)}><Menu className="h-4 w-4" /></Button>
          <h1 className="hidden shrink-0 text-sm font-bold lg:block">{title}</h1>
          <div className="min-w-0 flex-1 lg:flex lg:justify-center"><ProviderBar /></div>
          <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" title="Toggle theme" onClick={() => setSettings({ ...settings, theme: settings.theme === 'dark' ? 'light' : 'dark' })}>
            {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </header>
        <div className="min-h-0 flex-1">
          <Suspense fallback={<div className="grid h-full place-items-center"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>}>
            <Page />
          </Suspense>
        </div>
      </main>
      <Toaster position="top-center" />
    </div>
  );
}

export default function App() {
  return <SessionProvider><Shell /></SessionProvider>;
}
