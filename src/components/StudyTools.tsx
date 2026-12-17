import { useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Loader2, RotateCcw, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { cn } from '@project/components/lib/utils';
import { useSession } from '../store';
import { genJson } from '../lib/genJson';
import { downloadText } from '../lib/exporters';
import Md from './Md';

type Q = { question: string; options: string[]; answer: number; explanation: string };
type Card = { front: string; back: string };

function Setup({ onGo, busy, label, topic: initTopic = '' }: { onGo: (t: string, n: number, lvl: string, lang: string) => void; busy: boolean; label: string; topic?: string }) {
  const [topic, setTopic] = useState(initTopic);
  const [n, setN] = useState('10');
  const [lvl, setLvl] = useState('Medium');
  const [lang, setLang] = useState('English');
  const sel = (v: string, set: (s: string) => void, opts: string[]) => (
    <Select value={v} onValueChange={set}><SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger><SelectContent>{opts.map((o) => <SelectItem key={o} value={o} className="text-xs">{o}</SelectItem>)}</SelectContent></Select>
  );
  return (
    <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-card p-3 sm:grid-cols-[1fr_90px_110px_110px_auto]">
      <Input dir="auto" className="col-span-2 h-8 text-sm sm:col-span-1" placeholder="Topic or paste notes (e.g. Photosynthesis, Present Perfect Tense)" value={topic} onChange={(e) => setTopic(e.target.value)} />
      {sel(n, setN, ['5', '10', '15', '20'])}
      {sel(lvl, setLvl, ['Easy', 'Medium', 'Hard'])}
      {sel(lang, setLang, ['English', 'Hindi', 'Urdu', 'Arabic', 'Roman Urdu'])}
      <Button size="sm" className="h-8" disabled={busy || topic.trim().length < 2} onClick={() => onGo(topic, +n, lvl, lang)}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : label}</Button>
    </div>
  );
}

export function QuizTool() {
  const { provider } = useSession();
  const [qs, setQs] = useState<Q[]>([]);
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const go = async (topic: string, n: number, lvl: string, lang: string) => {
    setBusy(true);
    try {
      const r = await genJson<{ questions: Q[] }>(provider, 'You create accurate exam MCQs. JSON shape: {"questions":[{"question":string,"options":[4 strings],"answer":index 0-3,"explanation":string}]}', `Create ${n} ${lvl} MCQs in ${lang} on: ${topic}`);
      if (!r.questions?.length) throw new Error('No questions returned');
      setQs(r.questions); setPicked({});
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const score = qs.filter((q, i) => picked[i] === q.answer).length;
  const answered = Object.keys(picked).length;
  const exportQuiz = () => downloadText(qs.map((q, i) => `${i + 1}. ${q.question}\n${q.options.map((o, j) => `   ${'ABCD'[j]}) ${o}`).join('\n')}\n   Answer: ${'ABCD'[q.answer]} — ${q.explanation}`).join('\n\n'), 'one-ai-quiz.txt');
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <Setup onGo={go} busy={busy} label="Create quiz" />
      {qs.length > 0 && (
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-md bg-secondary px-2 py-1 font-semibold">Score {score}/{qs.length} · {answered} answered</span>
          <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => setPicked({})}><RotateCcw className="h-3 w-3" />Retry</Button>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={exportQuiz}>Download</Button>
        </div>
      )}
      <div className="grid flex-1 content-start gap-2 overflow-y-auto md:grid-cols-2">
        {qs.map((q, i) => (
          <div key={i} className="rounded-lg border border-border bg-card p-3" dir="auto">
            <div className="mb-2 text-sm font-semibold">{i + 1}. <Md>{q.question}</Md></div>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {q.options.map((o, j) => {
                const done = picked[i] !== undefined;
                return (
                  <button key={j} disabled={done} onClick={() => setPicked({ ...picked, [i]: j })} className={cn('flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-left text-xs',
                    !done && 'border-border hover:border-primary hover:bg-secondary',
                    done && j === q.answer && 'border-emerald-500 bg-emerald-500/10',
                    done && picked[i] === j && j !== q.answer && 'border-destructive bg-destructive/10')}>
                    <b>{'ABCD'[j]}</b> {o}
                    {done && j === q.answer && <CheckCircle2 className="ml-auto h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                    {done && picked[i] === j && j !== q.answer && <XCircle className="ml-auto h-3.5 w-3.5 shrink-0 text-destructive" />}
                  </button>
                );
              })}
            </div>
            {picked[i] !== undefined && <p className="mt-2 rounded bg-muted px-2 py-1 text-[11px]">{q.explanation}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function FlashcardTool() {
  const { provider } = useSession();
  const [cards, setCards] = useState<Card[]>([]);
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = async (topic: string, n: number, lvl: string, lang: string) => {
    setBusy(true);
    try {
      const r = await genJson<{ cards: Card[] }>(provider, 'You create study flashcards. JSON shape: {"cards":[{"front":string,"back":string}]}. Keep backs concise.', `Create ${n} ${lvl} flashcards in ${lang} on: ${topic}`);
      if (!r.cards?.length) throw new Error('No cards returned');
      setCards(r.cards); setI(0); setFlip(false);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const c = cards[i];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <Setup onGo={go} busy={busy} label="Make cards" />
      {c && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3">
          <button onClick={() => setFlip(!flip)} dir="auto" className={cn('grid min-h-[200px] w-full max-w-xl place-items-center rounded-xl border-2 p-6 text-center text-lg font-semibold shadow-sm transition-colors', flip ? 'border-primary bg-secondary' : 'border-border bg-card')}>
            <div><div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{flip ? 'Answer' : 'Question'} · tap to flip</div>{flip ? c.back : c.front}</div>
          </button>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={i === 0} onClick={() => { setI(i - 1); setFlip(false); }}><ChevronLeft className="h-4 w-4" /></Button>
            <span className="text-xs">{i + 1} / {cards.length}</span>
            <Button size="sm" variant="outline" disabled={i === cards.length - 1} onClick={() => { setI(i + 1); setFlip(false); }}><ChevronRight className="h-4 w-4" /></Button>
            <Button size="sm" variant="ghost" className="text-xs" onClick={() => downloadText(cards.map((x) => `${x.front}\t${x.back}`).join('\n'), 'one-ai-flashcards.tsv')}>Download (Anki TSV)</Button>
          </div>
        </div>
      )}
    </div>
  );
}
