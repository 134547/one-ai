import { useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Checkbox } from '@project/components/ui/checkbox';
import { cn } from '@project/components/lib/utils';
import { useSession, type Task } from '../store';
import { downloadText } from '../lib/exporters';
import { ToolWorkspace, LANG, type Tool } from '../components/ToolRunner';

const PRI: Task['priority'][] = ['low', 'med', 'high'];
const priCls = { low: 'bg-muted text-muted-foreground', med: 'bg-accent text-accent-foreground', high: 'bg-destructive/15 text-destructive' };

function Tasks() {
  const { tasks, setTasks, uid } = useSession();
  const [t, setT] = useState('');
  const [p, setP] = useState<Task['priority']>('med');
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');
  const shown = tasks.filter((x) => filter === 'all' || (filter === 'done' ? x.done : !x.done));
  const add = () => { if (!t.trim()) return; setTasks([...tasks, { id: uid(), title: t.trim(), done: false, priority: p }]); setT(''); };
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 rounded-lg border border-border bg-card p-3">
      <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <Input dir="auto" className="h-8 text-sm" placeholder="Add a task…" value={t} onChange={(e) => setT(e.target.value)} />
        <div className="flex rounded-md border border-border p-0.5">{PRI.map((x) => <button type="button" key={x} onClick={() => setP(x)} className={cn('rounded px-2 text-[11px] capitalize', p === x ? 'bg-primary text-primary-foreground' : '')}>{x}</button>)}</div>
        <Button size="sm" className="h-8"><Plus className="h-4 w-4" /></Button>
      </form>
      <div className="flex items-center gap-1 text-xs">
        {(['all', 'open', 'done'] as const).map((f) => <button key={f} onClick={() => setFilter(f)} className={cn('rounded px-2 py-0.5 capitalize', filter === f ? 'bg-secondary font-semibold' : 'text-muted-foreground')}>{f}</button>)}
        <span className="ml-auto text-muted-foreground">{tasks.filter((x) => x.done).length}/{tasks.length} done</span>
        <Button size="sm" variant="ghost" className="h-6 gap-1 px-2 text-xs" disabled={!tasks.length} onClick={() => downloadText(tasks.map((x) => `[${x.done ? 'x' : ' '}] (${x.priority}) ${x.title}`).join('\n'), 'one-ai-tasks.txt')}><Download className="h-3 w-3" />Export</Button>
      </div>
      <div className="flex-1 space-y-1 overflow-y-auto">
        {!shown.length && <p className="py-6 text-center text-xs text-muted-foreground">No tasks here. They live only in this session — export to keep them.</p>}
        {[...shown].sort((a, b) => PRI.indexOf(b.priority) - PRI.indexOf(a.priority)).map((x) => (
          <div key={x.id} className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5">
            <Checkbox checked={x.done} onCheckedChange={(v) => setTasks(tasks.map((y) => (y.id === x.id ? { ...y, done: !!v } : y)))} />
            <span dir="auto" className={cn('flex-1 text-sm', x.done && 'text-muted-foreground line-through')}>{x.title}</span>
            <span className={cn('rounded px-1.5 text-[10px] font-semibold uppercase', priCls[x.priority])}>{x.priority}</span>
            <button onClick={() => setTasks(tasks.filter((y) => y.id !== x.id))}><Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
function Habits() {
  const { habits, setHabits, uid } = useSession();
  const [n, setN] = useState('');
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 rounded-lg border border-border bg-card p-3">
      <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); if (n.trim()) { setHabits([...habits, { id: uid(), name: n.trim(), days: Array(7).fill(false) }]); setN(''); } }}>
        <Input dir="auto" className="h-8 text-sm" placeholder="New habit, e.g. Read 20 minutes" value={n} onChange={(e) => setN(e.target.value)} />
        <Button size="sm" className="h-8"><Plus className="h-4 w-4" /></Button>
      </form>
      <div className="flex-1 space-y-1 overflow-y-auto">
        {!habits.length && <p className="py-6 text-center text-xs text-muted-foreground">Add habits to track this week.</p>}
        {habits.map((h) => (
          <div key={h.id} className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5">
            <span dir="auto" className="flex-1 truncate text-sm">{h.name}</span>
            <div className="flex gap-0.5">{h.days.map((d, i) => (
              <button key={i} onClick={() => setHabits(habits.map((x) => (x.id === h.id ? { ...x, days: x.days.map((y, j) => (j === i ? !y : y)) } : x)))}
                className={cn('h-6 w-6 rounded text-[10px] font-bold', d ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>{DAYS[i]}</button>
            ))}</div>
            <span className="w-8 text-right text-[11px] text-muted-foreground">{h.days.filter(Boolean).length}/7</span>
            <button onClick={() => setHabits(habits.filter((x) => x.id !== h.id))}><Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

const plan = (id: string, label: string, what: string, placeholder: string): Tool => ({
  id, label, fields: [{ key: 'q', label: 'Details', type: 'textarea', placeholder }, LANG],
  instructions: `You are a friendly productivity coach. ${what} Use Markdown tables where helpful. Be realistic and include breaks.`,
  build: (v) => `Respond in ${v.language}.\n\n${v.q}`,
});

export default function ProductivityPage() {
  return <ToolWorkspace groups={[
    { name: 'Organize', tools: [{ id: 'tasks', label: 'Task Manager', custom: Tasks }, { id: 'habits', label: 'Habit Checklist', custom: Habits }] },
    { name: 'AI planners', tools: [
      plan('daily', 'Daily Planner', 'Create an hour-by-hour daily plan.', 'My tasks today, wake/sleep times, priorities…'),
      plan('study', 'Study Planner', 'Create a study plan with subjects, sessions, revision and mock tests leading to the exam date.', 'Subjects, exam date, hours per day, weak areas…'),
      plan('goal', 'Goal Planner', 'Break the goal into SMART milestones, weekly actions and progress checks.', 'My goal and timeframe…'),
      plan('timetable', 'Timetable', 'Generate a weekly timetable as a Markdown table (days × time slots).', 'Classes/activities, fixed times, preferences…'),
      plan('notes', 'Notes Creator', 'Turn the input into clean, organized notes with action items.', 'Paste meeting/class notes or a topic…'),
      plan('time', 'Time Management', 'Give personalized time-management advice with techniques like Pomodoro and Eisenhower matrix.', 'Describe your schedule and struggles…'),
    ] },
  ]} />;
}
