import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { PRACTICE_SPEAKING_WINDOWS as TIME } from "@hospodar/domain";
import type { useCallTakes } from "../ui/callTakes.ts";
import { Icon } from "../ui/icons.tsx";

/**
 * Preparing, then speaking: started by the learner; with practice windows each part ends by itself, as on a computer. The
 * microphone is asked for before the time runs, and only after the consent tick; without it the answer is simply said.
 */
export function SpeakTurn({ own, turn, timed, consent, start, onSaid, onRun, aside }: { own: ReturnType<typeof useCallTakes>; turn: number; timed: boolean; consent: boolean; start: string; onSaid: () => void; /** While it runs, only the task and this stand on the screen. */ onRun: (runs: boolean) => void; /** Other ways on, while nothing runs. */ aside?: ReactNode }) {
  const [stage, setStage] = useState<"still" | "asking" | "prep" | "speaking">("still");
  const [left, setLeft] = useState<number | null>(null);
  const now = useRef<HTMLParagraphElement>(null), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // the choices above are gone while it runs: on a phone the task would otherwise slide out of view
  useLayoutEffect(() => {
    if (stage !== "prep" && stage !== "speaking") return;
    const line = now.current!, box = line.closest("section")!;
    line.focus({ preventScroll: true });
    if (box.getBoundingClientRect().top < 0 || line.getBoundingClientRect().bottom > window.innerHeight) box.scrollIntoView({ block: "start" });
  }, [stage]);
  useEffect(() => {
    if (!timed || (stage !== "prep" && stage !== "speaking")) { setLeft(null); return; }
    const seconds = stage === "prep" ? TIME.prepSeconds : TIME.responseSeconds, until = Date.now() + seconds * 1000;
    setLeft(seconds);
    const id = window.setInterval(() => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 250);
    return () => window.clearInterval(id);
  }, [stage, timed]);
  const speak = () => { setLeft(null); setStage("speaking"); onRun(true); own.begin(turn); };
  const said = () => { setStage("still"); onRun(false); own.close(); onSaid(); };
  useEffect(() => { if (left !== 0) return; if (stage === "prep") speak(); else if (stage === "speaking") said(); }, [left]);
  async function begin() {
    if (stage !== "still") return;
    setStage("asking");
    if (consent && own.mic !== "on") await own.open();
    if (!alive.current) { own.close(); return; }                             // gone while the browser asked: the microphone does not stay on
    if (timed) { setStage("prep"); onRun(true); } else speak();
  }
  if (stage === "still" || stage === "asking")
    return <div className="actions"><button type="button" className="btn" disabled={stage === "asking"} onClick={() => void begin()}><Icon name="speaking" /> {timed ? "Почати підготовку" : start}</button>{aside}</div>;
  return (<>
    {own.mic === "denied" && <p className="feedback warn" role="alert">Мікрофон недоступний або доступ не дозволено. Відповідай уголос без запису.</p>}
    <p role="status" ref={now} tabIndex={-1} className="call-now" data-line={stage === "speaking" ? "mine" : "partner"}>{stage === "prep" ? "Підготовка: подумай, що скажеш" : own.recording ? "Говори. Іде запис" : "Говори"}
      {left !== null && <span className="call-left" aria-hidden="true">{left} с</span>}</p>
    <div className="actions">{stage === "prep"
      ? <button type="button" className="btn secondary" onClick={speak}>Говорити зараз</button>
      : <button type="button" className="btn" onClick={said}><Icon name="stop" /> Готово</button>}</div>
  </>);
}
