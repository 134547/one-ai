import type { Settings } from '../store';

export const VOICE_LANGS = [
  { code: 'en-US', label: 'English' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'ur-PK', label: 'Urdu' },
  { code: 'ar-SA', label: 'Arabic' },
];

export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

function clean(md: string) {
  return md.replace(/```[\s\S]*?```/g, ' code block omitted. ').replace(/[#*_`>|$\\[\]()-]/g, ' ').replace(/\s+/g, ' ').slice(0, 6000);
}

export function speak(text: string, s: Pick<Settings, 'voiceLang' | 'voiceRate'>) {
  if (!ttsSupported()) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(clean(text));
  u.lang = s.voiceLang;
  u.rate = s.voiceRate;
  const v = window.speechSynthesis.getVoices().find((x) => x.lang.startsWith(s.voiceLang.slice(0, 2)));
  if (v) u.voice = v;
  window.speechSynthesis.speak(u);
  return true;
}
export const stopSpeaking = () => ttsSupported() && window.speechSynthesis.cancel();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SR: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;
export const sttSupported = () => !!SR;

export function startRecognition(lang: string, onText: (t: string, final: boolean) => void, onEnd: (err?: string) => void) {
  const r = new SR();
  r.lang = lang;
  r.interimResults = true;
  r.continuous = true;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  r.onresult = (e: any) => {
    let t = '';
    let final = false;
    for (let i = 0; i < e.results.length; i++) { t += e.results[i][0].transcript; final = e.results[i].isFinal; }
    onText(t, final);
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  r.onerror = (e: any) => onEnd(e.error === 'not-allowed' ? 'Microphone permission denied' : e.error);
  r.onend = () => onEnd();
  r.start();
  return () => r.stop();
}
