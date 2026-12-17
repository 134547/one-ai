import { useEffect, useRef, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { generateImage } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { useSession } from '../store';
import MessageBubble from '../components/MessageBubble';
import ChatInput from '../components/ChatInput';
import Logo from '../components/Logo';
import { downloadText } from '../lib/exporters';

const STARTERS = ['Hey ONE! What can you do? 😄', 'Explain active and passive voice with examples', 'Solve 2x² − 5x + 3 = 0 step by step', 'मुझे एक छोटी सी प्रेरक कहानी सुनाओ', 'Arabic mein Nahw kya hai? Asaan alfaaz mein samjhao', 'Write a Python function to check prime numbers'];

export default function ChatPage() {
  const { messages, setMessages, send, streaming, uid } = useSession();
  const [imgBusy, setImgBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [messages]);

  const onImage = async (prompt: string) => {
    const aid = uid();
    setMessages((m) => [...m, { id: uid(), role: 'user', content: `🎨 Generate image: ${prompt}` }, { id: aid, role: 'assistant', content: '_Creating your image…_' }]);
    setImgBusy(true);
    try {
      const r = await generateImage({ prompt, ratio: '1:1', provider: 'openai' });
      setMessages((m) => m.map((x) => (x.id === aid ? { ...x, content: 'Here you go! ✨', images: [r.image], provider: r.provider } : x)));
    } catch (e) {
      setMessages((m) => m.map((x) => (x.id === aid ? { ...x, content: (e as Error).message, error: true } : x)));
    } finally { setImgBusy(false); }
  };
  const exportChat = () => {
    const md = messages.map((m) => `### ${m.role === 'user' ? 'You' : 'ONE'}\n\n${m.content}`).join('\n\n---\n\n');
    downloadText(`# ONE AI conversation — ${new Date().toLocaleString()}\n\n${md}`, `one-ai-chat-${Date.now()}.md`, 'text/markdown');
    toast.success('Conversation exported');
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-1.5">
        <span className="text-xs text-muted-foreground">{messages.length ? `${messages.length} messages · session only` : 'New conversation'}</span>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs" disabled={streaming} onClick={() => setMessages([])}><Plus className="h-3.5 w-3.5" />New chat</Button>
          <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs" disabled={!messages.length} onClick={exportChat}><Download className="h-3.5 w-3.5" />Export</Button>
          <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs text-destructive" disabled={!messages.length || streaming} onClick={() => { setMessages([]); toast.success('Chat cleared'); }}><Trash2 className="h-3.5 w-3.5" />Clear</Button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl space-y-4 px-3 py-4">
          {!messages.length && (
            <div className="pt-6 text-center sm:pt-12">
              <div className="mx-auto w-fit"><Logo size={48} /></div>
              <h2 className="mt-3 text-xl font-extrabold">Hey! I'm <span className="brand-text">ONE</span> 👋</h2>
              <p className="text-sm text-muted-foreground">Ask anything, in any language. Learn everything. Create anything.</p>
              <div className="mx-auto mt-5 grid max-w-2xl grid-cols-1 gap-1.5 sm:grid-cols-2">
                {STARTERS.map((s) => <button key={s} onClick={() => send(s)} dir="auto" className="rounded-lg border border-border bg-card px-3 py-2 text-left text-xs hover:border-primary/50 hover:bg-secondary">{s}</button>)}
              </div>
            </div>
          )}
          {messages.map((m, i) => <MessageBubble key={m.id} m={m} isLast={i === messages.length - 1} />)}
          <div ref={end} />
        </div>
      </div>
      <div className="mx-auto w-full max-w-4xl px-3 pb-3">
        <ChatInput onImage={onImage} imageBusy={imgBusy} />
        <p className="mt-1 text-center text-[10px] text-muted-foreground">Enter to send · Shift+Enter for new line · AI can make mistakes — verify important info.</p>
      </div>
    </div>
  );
}
