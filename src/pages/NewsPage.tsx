import { useState } from 'react';
import { Bell, BellOff, ExternalLink, Loader2, Newspaper, Search } from 'lucide-react';
import { toast } from 'sonner';
import { webSearch } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { cn } from '@project/components/lib/utils';
import Md from '../components/Md';
import { DownloadMenu } from '../components/MessageBubble';

const CATS = ['Top headlines', 'AI', 'Technology', 'Education', 'Science', 'World', 'India', 'Business', 'Sports'];

export default function NewsPage() {
  const [cat, setCat] = useState('Top headlines');
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ text: string; sources: { title: string; url: string }[]; provider: string; at: string } | null>(null);
  const [notify, setNotify] = useState(typeof Notification !== 'undefined' && Notification.permission === 'granted');

  const toggleNotify = async () => {
    if (typeof Notification === 'undefined') { toast.error('Notifications are not supported in this browser'); return; }
    if (notify) { setNotify(false); return; }
    const p = await Notification.requestPermission();
    setNotify(p === 'granted');
    if (p !== 'granted') toast.error('Notification permission was not granted');
  };
  const fetchNews = async (topic: string) => {
    setBusy(true);
    try {
      const r = await webSearch({ query: `Latest news: ${topic}. List 6-8 stories.`, mode: 'news', terms: topic === 'Top headlines' ? 'top news today' : topic });
      setRes({ ...r, at: new Date().toLocaleTimeString() });
      if (notify && document.hidden) new Notification('ONE AI — news summary ready', { body: `${topic}: ${r.sources.length} sources` });
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="flex h-full flex-col gap-2 p-2 sm:p-3">
      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-card p-2">
        {CATS.map((c) => <button key={c} onClick={() => { setCat(c); fetchNews(c); }} disabled={busy} className={cn('rounded-md px-2 py-1 text-xs font-medium', cat === c ? 'bg-primary text-primary-foreground' : 'bg-secondary hover:bg-primary/15')}>{c}</button>)}
        <form className="ml-auto flex w-full gap-1 sm:w-auto" onSubmit={(e) => { e.preventDefault(); if (custom.trim()) { setCat(''); fetchNews(custom); } }}>
          <Input className="h-7 text-xs sm:w-52" placeholder="Any topic…" value={custom} onChange={(e) => setCustom(e.target.value)} />
          <Button size="sm" className="h-7 px-2" disabled={busy}><Search className="h-3.5 w-3.5" /></Button>
        </form>
        <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={toggleNotify} title="Get a browser notification when a summary finishes while this tab is in the background">
          {notify ? <Bell className="h-3.5 w-3.5 text-primary" /> : <BellOff className="h-3.5 w-3.5" />}{notify ? 'Alerts on' : 'Alerts'}
        </Button>
      </div>
      <div className="grid min-h-0 flex-1 gap-2 lg:grid-cols-[1fr_320px]">
        <div className="overflow-y-auto rounded-lg border border-border bg-card p-3">
          {busy ? <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Searching live sources…</div>
            : res ? <><div className="mb-2 flex items-center text-[11px] text-muted-foreground"><span className="mr-auto">Fetched {res.at} · {res.provider}</span><DownloadMenu text={res.text} base="one-ai-news" /></div><Md>{res.text}</Md></>
            : <div className="grid h-full place-items-center text-center text-xs text-muted-foreground"><div><Newspaper className="mx-auto mb-2 h-6 w-6" />Pick a category to fetch a live news summary with real sources.<br />News is fetched on demand — ONE doesn't monitor the web in the background.</div></div>}
        </div>
        <div className="overflow-y-auto rounded-lg border border-border bg-card p-2">
          <div className="mb-1 px-1 text-xs font-bold">Sources {res ? `(${res.sources.length})` : ''}</div>
          <div className="space-y-1">
            {res?.sources.map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="flex items-start gap-1.5 rounded-md border border-border p-2 text-[11px] hover:bg-muted">
                <span className="line-clamp-2 flex-1">{s.title}</span><ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            ))}
            {res && !res.sources.length && <p className="px-1 text-[11px] text-muted-foreground">The provider returned no source links for this query.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
