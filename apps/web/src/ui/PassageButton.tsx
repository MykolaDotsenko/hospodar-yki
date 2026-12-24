import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons.tsx";

/** Only one passage sounds at a time, also across several buttons on one page. */
let stopOther: (() => void) | null = null;
/** A little air on both sides of a sentence; the silence between two sentences is longer than both together. */
const AIR: readonly [number, number] = [0.1, 0.15];

/**
 * One sentence of a recording again (evidence-guided-listening, prompted-self-repair): it starts from the learner's own
 * button, always at the usual speed, and stops by itself at the sentence's end. Nothing loads before.
 */
export function PassageButton({ src, span, label = "Послухати це місце", about, air = AIR }: { src: string; span: readonly [number, number]; label?: string; /** What the place is about, for a screen reader. */ about: string; /** Less air for a place cut out of running speech. */ air?: readonly [number, number] }) {
  const audio = useRef<HTMLAudioElement>(null);
  const stopping = useRef<(() => void) | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => stopping.current?.(), []);

  function play() {
    const a = audio.current;
    if (!a) return;
    stopOther?.();
    let done = false, frame = 0;
    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(frame);
      a.removeEventListener("ended", finish); a.removeEventListener("error", broken);
      if (stopOther === stop) stopOther = null;
      stopping.current = null;
      setPlaying(false);
    };
    const broken = () => { finish(); setFailed(true); };
    const stop = () => { if (!done) { a.pause(); finish(); } };
    const tick = () => { if (a.currentTime >= span[1] + air[1]) stop(); if (!done) frame = requestAnimationFrame(tick); };
    a.addEventListener("ended", finish); a.addEventListener("error", broken);
    stopping.current = stop; stopOther = stop;
    setFailed(false); setPlaying(true);
    if (a.error) a.load();
    try { a.currentTime = Math.max(0, span[0] - air[0]); } catch { /* before metadata: the browser seeks once it has loaded */ }
    a.play().then(() => { if (!done) frame = requestAnimationFrame(tick); }, () => { if (!done) broken(); });
  }
  return (<>
    <button type="button" className="btn secondary" aria-label={`${playing ? "Зупинити" : label}: ${about}`} onClick={playing ? () => stopping.current?.() : play} data-testid="passage">
      <Icon name={playing ? "stop" : "play"} /> {playing ? "Стоп" : label}
    </button>
    {failed && <p className="feedback warn" role="alert">Запис не відтворився. Перевір з'єднання й натисни ще раз.</p>}
    <audio ref={audio} preload="none" src={src} />
  </>);
}
