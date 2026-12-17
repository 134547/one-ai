import { useState } from 'react';
import { BookA, Loader2, Volume2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';

type Entry = { word: string; phonetic?: string; phonetics: { text?: string; audio?: string }[]; meanings: { partOfSpeech: string; synonyms: string[]; antonyms: string[]; definitions: { definition: string; example?: string }[] }[] };

/** Free English dictionary (dictionaryapi.dev) — no key, no AI. */
export default function DictionaryTool() {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Entry[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const look = async (w = q) => {
    if (!w.trim()) return;
    setBusy(true); setErr(''); setRes(null);
    try {
      const r = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(w.trim())}`);
      if (r.status === 404) throw new Error(`No dictionary entry for "${w}". Check the spelling.`);
      if (!r.ok) throw new Error('Dictionary service unavailable, try again.');
      setRes(await r.json());
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const audio = res?.[0]?.phonetics.find((p) => p.audio)?.audio;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <form className="flex gap-2 rounded-lg border border-border bg-card p-3" onSubmit={(e) => { e.preventDefault(); look(); }}>
        <Input className="h-8 text-sm" placeholder="Look up an English word…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button size="sm" className="h-8 gap-1" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookA className="h-4 w-4" />}Define</Button>
      </form>
      <div className="flex-1 overflow-y-auto rounded-lg border border-border bg-card p-3">
        {err && <p className="text-sm text-destructive">{err}</p>}
        {!res && !err && !busy && <p className="py-8 text-center text-xs text-muted-foreground">Meanings, pronunciation audio, examples, synonyms & antonyms — free dictionary, works even without AI credits.</p>}
        {res?.[0] && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-extrabold">{res[0].word}</h3>
              <span className="text-sm text-muted-foreground">{res[0].phonetic ?? res[0].phonetics.find((p) => p.text)?.text}</span>
              {audio && <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => new Audio(audio).play()}><Volume2 className="h-4 w-4" /></Button>}
            </div>
            <div className="grid gap-2 md:grid-cols-2">
              {res.flatMap((e) => e.meanings).map((m, i) => (
                <div key={i} className="rounded-md border border-border p-2.5">
                  <div className="mb-1 text-xs font-bold uppercase text-primary">{m.partOfSpeech}</div>
                  <ol className="list-decimal space-y-1 pl-4 text-sm">
                    {m.definitions.slice(0, 4).map((d, j) => <li key={j}>{d.definition}{d.example && <div className="text-xs italic text-muted-foreground">"{d.example}"</div>}</li>)}
                  </ol>
                  {m.synonyms.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1 text-[11px]"><b>Synonyms:</b>{m.synonyms.slice(0, 8).map((s) => <button key={s} onClick={() => { setQ(s); look(s); }} className="rounded bg-secondary px-1.5 hover:bg-primary/15">{s}</button>)}</div>}
                  {m.antonyms.length > 0 && <div className="mt-1 flex flex-wrap gap-1 text-[11px]"><b>Antonyms:</b>{m.antonyms.slice(0, 8).map((s) => <button key={s} onClick={() => { setQ(s); look(s); }} className="rounded bg-muted px-1.5">{s}</button>)}</div>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
