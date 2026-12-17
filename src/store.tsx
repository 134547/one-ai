import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { chat, complete, readUrl, webSearch, providerStatus, type ProviderStatusOutputType } from 'zitejs/api';
import { speak } from './lib/voice';

export type Section = 'home' | 'chat' | 'student' | 'research' | 'creative' | 'writing' | 'documents' | 'news' | 'productivity' | 'privacy' | 'settings';
export type ProviderChoice = 'auto' | 'openai' | 'grok' | 'gemini' | 'deepseek' | 'groq' | 'cerebras' | 'openrouter' | 'mistral' | 'free';
export type Attachment = { id: string; name: string; kind: 'text' | 'image'; text?: string; dataUrl?: string; size: number };
export type Msg = { id: string; role: 'user' | 'assistant'; content: string; images?: string[]; files?: string[]; provider?: string; error?: boolean };
export type Status = ProviderStatusOutputType['providers'][number];
export type Task = { id: string; title: string; done: boolean; priority: 'low' | 'med' | 'high' };
export type ChatMode = 'smart' | 'deep' | 'web' | 'code';
export type Settings = { theme: 'light' | 'dark'; voiceLang: string; voiceRate: number; autoSpeak: boolean };

const uid = () => Math.random().toString(36).slice(2, 10);

function useSessionState() {
  const [section, setSection] = useState<Section>('home');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [provider, setProvider] = useState<ProviderChoice>('auto');
  const [models, setModels] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Status[] | null>(null);
  const [testing, setTesting] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [docFiles, setDocFiles] = useState<Attachment[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [chatMode, setChatMode] = useState<ChatMode>('smart');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [habits, setHabits] = useState<{ id: string; name: string; days: boolean[] }[]>([]);
  const [lastProvider, setLastProvider] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>({ theme: 'light', voiceLang: 'en-US', voiceRate: 1, autoSpeak: false });
  const stopRef = useRef(false);
  const memoryRef = useRef<{ summary: string; upto: number }>({ summary: '', upto: 0 });
  useEffect(() => { if (messages.length === 0) memoryRef.current = { summary: '', upto: 0 }; }, [messages.length]);
  const msgsRef = useRef<Msg[]>([]);
  msgsRef.current = messages;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  const testProviders = useCallback(async () => {
    setTesting(true);
    try {
      const r = await providerStatus({});
      setStatuses(r.providers);
    } catch (e) {
      toast.error(`Provider test failed: ${(e as Error).message}`);
    } finally {
      setTesting(false);
    }
  }, []);

  useEffect(() => { testProviders(); }, [testProviders]);

  const runChat = useCallback(async (history: Msg[]) => {
    const aid = uid();
    setMessages([...history, { id: aid, role: 'assistant', content: '' }]);
    setStreaming(true);
    stopRef.current = false;
    let text = '';
    let sourcesMd = '';
    try {
      let instructions: string | undefined;
      const lastQ = history[history.length - 1]?.content ?? '';
      if (chatMode === 'deep') instructions = 'DEEP THINK MODE: Analyse the question thoroughly. Break it into parts, reason step by step, consider alternatives and edge cases, verify your work, then give a clear, well-structured final answer with a short summary at the end.';
      if (chatMode === 'code') instructions = 'APP BUILDER MODE: You are a senior full-stack engineer. Build exactly what the user asks — complete, working, production-quality code, never placeholders or "...". For each file write its path on its own line as **path/to/file.ext** followed by a fenced code block with the language tag. For websites, games, tools or apps that can run in a browser, ALWAYS include a self-contained index.html (with style.css and script.js as separate files, or inline) so it can be previewed live — make it modern, responsive and beautiful. For other stacks (Python, Node, Java, Flutter, etc.) give every file plus a short README with run steps. When fixing or analysing uploaded code, explain the issue then give the full corrected files.';
      const urls = [...new Set(lastQ.match(/https?:\/\/[^\s)>\]"']+/g) ?? [])].slice(0, 3);
      if (urls.length) {
        setMessages((ms) => ms.map((m) => (m.id === aid ? { ...m, content: `_🌐 Reading ${urls.length > 1 ? `${urls.length} websites` : urls[0]}…_` } : m)));
        const pages = await Promise.all(urls.map((u) => readUrl({ url: u }).catch((e) => ({ url: u, title: '', text: `(Could not open: ${(e as Error).message})`, method: 'error' }))));
        instructions = `${instructions ? instructions + '\n\n' : ''}The user shared web page(s). Their LIVE CONTENT is below — read it carefully and answer from it, quoting exact lines and citing the URL. If the answer isn't there, say so honestly.\n\n${pages.map((p) => `### ${p.url}${p.title ? ` — ${p.title}` : ''}\n${p.text.slice(0, 25000)}`).join('\n\n')}`.slice(0, 29000);
        setMessages((ms) => ms.map((m) => (m.id === aid ? { ...m, content: '' } : m)));
      }
      if (chatMode === 'web') {
        setMessages((ms) => ms.map((m) => (m.id === aid ? { ...m, content: '_🔎 Searching the web…_' } : m)));
        try {
          const w = await webSearch({ query: lastQ.slice(0, 5000), mode: 'search', terms: lastQ.slice(0, 200) });
          instructions = `${instructions ? instructions + '\n\n' : ''}Use these LIVE WEB RESULTS to answer accurately and cite sources inline as [1], [2]. Do not invent sources.\n\n${w.text.slice(0, 20000)}\n\nSources:\n${w.sources.map((x, i) => `[${i + 1}] ${x.title} — ${x.url}`).join('\n')}`;
          if (w.sources.length) sourcesMd = `\n\n---\n**Sources:**\n${w.sources.slice(0, 8).map((x, i) => `${i + 1}. [${x.title}](${x.url})`).join('\n')}`;
        } catch { toast.error('Web search failed — answering without live results'); }
        setMessages((ms) => ms.map((m) => (m.id === aid ? { ...m, content: '' } : m)));
      }
      // Unlimited chat: older messages get folded into a rolling memory summary.
      const KEEP = 20;
      if (history.length > KEEP + 6) {
        const cut = history.length - KEEP;
        const mem = memoryRef.current;
        if (cut - mem.upto >= 6) {
          try {
            const fresh = history.slice(mem.upto, cut).map((m) => `${m.role === 'user' ? 'User' : 'ONE'}: ${m.content.slice(0, 3000)}`).join('\n');
            const r = await complete({ provider: 'auto', json: false, system: 'You maintain the long-term memory of a chat between a user and ONE AI. Merge the previous memory and the new messages into one concise memory (max ~400 words): key facts about the user, their name, preferences, goals, decisions, important answers and unfinished tasks. Keep the user\'s language. Output only the memory.', prompt: `PREVIOUS MEMORY:\n${mem.summary || '(none)'}\n\nNEW MESSAGES:\n${fresh}`.slice(0, 60000) });
            memoryRef.current = { summary: r.text.slice(0, 6000), upto: cut };
          } catch { /* keep old memory */ }
        }
      }
      if (memoryRef.current.summary && history.length > KEEP) {
        instructions = `MEMORY OF EARLIER CONVERSATION (use it naturally, never mention it's a summary):\n${memoryRef.current.summary}${instructions ? '\n\n' + instructions : ''}`.slice(0, 60000);
      }
      const s = chat({
        instructions,
        provider,
        model: provider !== 'auto' ? models[provider] : undefined,
        messages: history.slice(-KEEP).map((m) => ({ role: m.role, content: m.content, images: m.images })),
      });
      for await (const chunk of s) {
        if (stopRef.current) break;
        text += chunk;
        setMessages((ms) => ms.map((m) => (m.id === aid ? { ...m, content: text } : m)));
      }
      if (!stopRef.current) {
        const res = await s.result;
        setLastProvider(res.provider);
        setMessages((ms) => ms.map((m) => (m.id === aid ? { ...m, content: (res.text || text) + sourcesMd, provider: `${res.provider} · ${res.model}` } : m)));
        if (settings.autoSpeak) speak(res.text, settings);
      } else {
        setMessages((ms) => ms.map((m) => (m.id === aid ? { ...m, content: text + '\n\n_(stopped)_' } : m)));
      }
    } catch (e) {
      setMessages((ms) => ms.map((m) => (m.id === aid ? { ...m, content: (e as Error).message || 'Something went wrong.', error: true } : m)));
    } finally {
      setStreaming(false);
    }
  }, [provider, models, settings, chatMode]);

  const send = useCallback((text: string, images: string[] = [], fileContext: Attachment[] = []) => {
    if (streaming) return;
    const ctx = fileContext.filter((a) => a.kind === 'text').map((a) => `\n\n--- Attached file: ${a.name} ---\n${a.text}`).join('');
    const imgs = [...images, ...fileContext.filter((a) => a.kind === 'image').map((a) => a.dataUrl!)];
    const msg: Msg = { id: uid(), role: 'user', content: text + ctx, images: imgs.length ? imgs : undefined, files: fileContext.map((a) => a.name) };
    runChat([...msgsRef.current, msg]);
  }, [streaming, runChat]);

  const regenerate = useCallback(() => {
    const prev = msgsRef.current;
    const lastUser = prev.map((m) => m.role).lastIndexOf('user');
    if (lastUser >= 0 && !streaming) runChat(prev.slice(0, lastUser + 1));
  }, [runChat, streaming]);

  const askInChat = useCallback((text: string) => { setSection('chat'); setTimeout(() => send(text), 0); }, [send]);
  const clearAll = useCallback(() => { setMessages([]); setAttachments([]); setDocFiles([]); setTasks([]); setHabits([]); }, []);

  return {
    section, setSection, messages, setMessages, provider, setProvider, models, setModels, statuses, testing, testProviders,
    attachments, setAttachments, docFiles, setDocFiles, streaming, stop: () => { stopRef.current = true; }, send, regenerate, askInChat, clearAll,
    chatMode, setChatMode, tasks, setTasks, habits, setHabits, settings, setSettings, lastProvider, uid,
  };
}

type Store = ReturnType<typeof useSessionState>;
const Ctx = createContext<Store | null>(null);
export function SessionProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useSessionState()}>{children}</Ctx.Provider>;
}
export function useSession() {
  const c = useContext(Ctx);
  if (!c) throw new Error('SessionProvider missing');
  return c;
}
