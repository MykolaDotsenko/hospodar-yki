import { useEffect, useRef, useState } from "react";
import { UNSURE_MAX, unsureWords, type UnsureWord } from "@hospodar/domain";

/**
 * Dictation by the browser itself (LEARN-10; uncertainty-aware-asr): only on the learner's own tick, never on its own, never
 * in the exam. The browser's speech service hears the voice (in most browsers on its maker's servers) and hands back words;
 * the app gets no sound and judges nothing. What the service writes is a draft: the learner corrects it, and the words its
 * guesses do not agree on are named. The browser is not asked whether it knows Finnish on the device itself: that question
 * (`SpeechRecognition.available`) closes the whole page in a Chromium that lacks the part answering it (research/pedagogy/40).
 */
interface Result { isFinal: boolean; length: number; [i: number]: { transcript: string } | undefined }
interface ResultEvent { resultIndex: number; results: ArrayLike<Result> }
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number; start(): void; stop(): void; abort(): void;
  onresult: ((e: ResultEvent) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
}
type Maker = new () => Recognition;
const maker = (): Maker | null => {
  const w = window as unknown as { SpeechRecognition?: Maker; webkitSpeechRecognition?: Maker };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
export const dictationSupported = () => typeof window !== "undefined" && maker() !== null;

const PROBLEM_UK: Readonly<Record<string, string>> = {
  "not-allowed": "Мікрофон або розпізнавання не дозволено.", "service-not-allowed": "Цей браузер не дає розпізнавати мовлення.",
  "language-not-supported": "Розпізнавання цього браузера не знає фінської.", network: "Служба розпізнавання не відповідає. Потрібен інтернет.",
  "audio-capture": "Мікрофон не знайдено.", "no-speech": "Нічого не почуто. Натисни ще раз і говори ближче до мікрофона.",
};
/** A service that stops at the first silence is started again, but never for longer than this. */
const MAX_MS = 150_000;

export function useDictation(onWords: (words: string) => void) {
  const [state, setState] = useState<"idle" | "listening">("idle"), [now, setNow] = useState(""), [problem, setProblem] = useState<string | null>(null), [unsure, setUnsure] = useState<UnsureWord[]>([]);
  const rec = useRef<Recognition | null>(null), wanted = useRef(false), words = useRef(onWords), since = useRef(0);
  words.current = onWords;
  const quit = () => { wanted.current = false; const r = rec.current; rec.current = null; if (r) { r.onresult = r.onerror = r.onend = null; r.abort(); } };
  useEffect(() => quit, []);
  function run() {
    const Make = maker();
    if (!Make) return;
    const r = new Make();
    r.lang = "fi-FI"; r.continuous = true; r.interimResults = true; r.maxAlternatives = 5;
    r.onresult = e => {
      let open = "";
      for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]!, said = x[0]?.transcript.trim() ?? ""; if (x.isFinal) { if (said) { words.current(said);
        const doubt = unsureWords(Array.from({ length: x.length }, (_, n) => x[n]?.transcript ?? "").filter(Boolean)); if (doubt.length) setUnsure(u => [...u, ...doubt].slice(0, UNSURE_MAX)); } } else open += ` ${said}`; }
      setNow(open.trim());
    };
    r.onerror = e => { if (e.error === "aborted" || e.error === "no-speech" && wanted.current && Date.now() - since.current < 20_000) return;
      wanted.current = false; setProblem(PROBLEM_UK[e.error] ?? "Розпізнати не вдалося."); };
    r.onend = () => { rec.current = null; setNow(""); if (wanted.current && Date.now() - since.current < MAX_MS) { try { run(); return; } catch { /* the service refused a second start */ } } wanted.current = false; setState("idle"); };
    rec.current = r;
    r.start();
  }
  function start() {
    if (rec.current) return;
    setProblem(null); setUnsure([]); wanted.current = true; since.current = Date.now();
    try { run(); setState("listening"); } catch { wanted.current = false; rec.current = null; setProblem("Розпізнати не вдалося."); }
  }
  /** The service still hands over the last words after this. */
  const stop = () => { wanted.current = false; rec.current?.stop(); };
  return { state, now, problem, unsure, start, stop, quit: () => { quit(); setNow(""); setState("idle"); } };
}
