import { Eraser, ExternalLink, FileX, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@project/components/ui/alert-dialog';
import { useSession } from '../store';
import { stopSpeaking } from '../lib/voice';

const POLICIES = [
  { name: 'ChatGPT (OpenAI)', url: 'https://openai.com/policies/api-data-usage-policies', note: 'API data is not used for training by default; it may be retained up to ~30 days for abuse monitoring.' },
  { name: 'Gemini (Google)', url: 'https://ai.google.dev/gemini-api/terms', note: 'On free tiers Google may use prompts to improve products; paid tiers have stricter handling. Check your plan.' },
  { name: 'Grok (xAI)', url: 'https://x.ai/legal/privacy-policy', note: 'xAI processes and may retain API requests per its privacy policy and terms.' },
  { name: 'ONE Free (Pollinations.ai)', url: 'https://pollinations.ai/terms', note: 'Free, keyless service used as a fallback. Treat prompts sent to it as non-private.' },
  { name: 'DeepSeek', url: 'https://platform.deepseek.com/downloads/DeepSeek%20Privacy%20Policy.html', note: 'Data is processed and stored on servers in the People\'s Republic of China per its policy.' },
];

export default function PrivacyPage() {
  const { messages, setMessages, attachments, setAttachments, docFiles, setDocFiles, clearAll, provider, lastProvider } = useSession();
  return (
    <div className="h-full overflow-y-auto p-2 sm:p-3">
      <div className="mx-auto grid max-w-5xl gap-2 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-3 md:col-span-2">
          <div className="flex items-center gap-2 text-sm font-bold"><ShieldCheck className="h-4 w-4 text-primary" />How ONE AI handles your data</div>
          <ul className="mt-1.5 grid gap-x-4 gap-y-0.5 text-xs text-muted-foreground sm:grid-cols-2">
            <li>• No account, no database, no saved chat history.</li>
            <li>• Conversations live only in this tab's memory and vanish on refresh.</li>
            <li>• Files are read inside your browser; their text is sent only with your request.</li>
            <li>• API keys stay on the server and are never sent to your browser.</li>
            <li>• No cookies or local storage are used to profile you.</li>
            <li>• Messages <b>are</b> sent to the AI provider that answers them (see below).</li>
          </ul>
        </div>
        <div className="rounded-lg border border-border bg-card p-3">
          <div className="text-sm font-bold">Session controls</div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" disabled={!messages.length} onClick={() => { setMessages([]); toast.success('Conversation cleared'); }}><Eraser className="h-3.5 w-3.5" />Clear chat</Button>
            <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" disabled={!attachments.length && !docFiles.length} onClick={() => { setAttachments([]); setDocFiles([]); toast.success('Temporary files deleted'); }}><FileX className="h-3.5 w-3.5" />Delete uploads</Button>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild><Button size="sm" variant="destructive" className="mt-1.5 h-8 w-full gap-1 text-xs"><Trash2 className="h-3.5 w-3.5" />Clear all session data</Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader><AlertDialogTitle>Clear everything?</AlertDialogTitle><AlertDialogDescription>This removes your chat, uploaded files, tasks and habits from this session. It can't be undone.</AlertDialogDescription></AlertDialogHeader>
              <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { clearAll(); stopSpeaking(); toast.success('All session data cleared'); }}>Clear all</AlertDialogAction></AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="rounded bg-muted px-2 py-1">Messages: <b>{messages.length}</b></div>
            <div className="rounded bg-muted px-2 py-1">Files: <b>{attachments.length + docFiles.length}</b></div>
            <div className="rounded bg-muted px-2 py-1">Selected: <b>{provider === 'auto' ? 'Auto' : provider}</b></div>
            <div className="rounded bg-muted px-2 py-1">Last answered by: <b>{lastProvider ?? '—'}</b></div>
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3">
          <div className="text-sm font-bold">Limitations</div>
          <ul className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
            <li>• ONE can't control how providers store data once they receive it.</li>
            <li>• Don't share passwords, IDs or sensitive health or financial details.</li>
            <li>• Web search sends your query to OpenAI or Google.</li>
            <li>• Voice input uses your browser's speech service, which may send audio to Google, Apple or Microsoft.</li>
            <li>• Server logs may briefly record request metadata for debugging.</li>
          </ul>
        </div>
        {POLICIES.map((p) => (
          <a key={p.name} href={p.url} target="_blank" rel="noreferrer" className="rounded-lg border border-border bg-card p-3 hover:border-primary/50">
            <div className="flex items-center gap-1 text-sm font-semibold">{p.name}<ExternalLink className="h-3 w-3" /></div>
            <p className="mt-0.5 text-xs text-muted-foreground">{p.note} Read their policy for current details.</p>
          </a>
        ))}
      </div>
    </div>
  );
}
