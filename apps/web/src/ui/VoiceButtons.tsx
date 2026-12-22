import { useEffect, useRef, useState } from "react";
import type { Voice } from "../content/soundAudio.ts";
import { Icon } from "./icons.tsx";

/** Only one voice sounds at a time, also across several rows of buttons on one page. */
let stopOther: (() => void) | null = null;

/**
 * The same phrase by each of its speakers, after the answer: the whole phrase, or only the word that was asked. Every
 * sound starts from the learner's own button and stops by itself at the word's end; nothing loads before.
 */
export function VoiceButtons({ voices, label }: { voices: readonly Voice[]; label: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const stopping = useRef<(() => void) | null>(null);
  const [now, setNow] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => stopping.current?.(), []);

  function play(id: string, v: Voice, cue: [number, number] | null) {
    const a = audio.current;
    if (!a) return;
    stopping.current?.();
    if (stopOther) stopOther();
    let done = false, frame = 0;
    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(frame);
      a.removeEventListener("ended", finish); a.removeEventListener("error", broken);
      if (stopOther === stop) stopOther = null;
      stopping.current = null;
      setNow(null);
    };
    const broken = () => { finish(); setFailed(true); };
    const stop = () => { if (!done) { a.pause(); finish(); } };
    const tick = () => { if (cue && a.currentTime >= cue[1]) stop(); if (!done) frame = requestAnimationFrame(tick); };
    if (a.getAttribute("src") !== v.src) a.src = v.src;
    a.addEventListener("ended", finish); a.addEventListener("error", broken);
    stopping.current = stop; stopOther = stop;
    setFailed(false); setNow(id);
    try { a.currentTime = cue ? cue[0] : 0; } catch { /* before metadata: the browser seeks once it has loaded */ }
    a.play().then(() => { if (!done) frame = requestAnimationFrame(tick); }, broken);
  }

  return (
    <div className="voices" role="group" aria-label={label} data-testid="voices">
      {voices.map((v, i) => (
        <div key={v.src} className="voice-row">
          <span>Голос {i + 1}</span>
          {([["phrase", "Уся фраза", null], ["word", "Лише слово", v.word]] as const).map(([kind, text, cue]) => {
            const id = `${i}:${kind}`, on = now === id;
            return (
              <button key={kind} type="button" className="btn secondary" aria-label={`${on ? "Зупинити" : text}: голос ${i + 1}`}
                onClick={() => on ? stopping.current?.() : play(id, v, cue as [number, number] | null)}>
                <Icon name={on ? "stop" : "play"} /> {on ? "Стоп" : text}
              </button>
            );
          })}
        </div>
      ))}
      {failed && <p className="feedback warn" role="alert">Запис не відтворився. Перевір з'єднання або спробуй інший голос.</p>}
      <audio ref={audio} preload="none" />
    </div>
  );
}
