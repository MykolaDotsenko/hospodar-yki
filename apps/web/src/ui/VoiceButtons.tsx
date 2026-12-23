import { useEffect, useRef, useState } from "react";
import { NORMAL_RATE, SUPPORT_RATE } from "@hospodar/domain";
import type { Voice } from "../content/soundAudio.ts";
import { Icon } from "./icons.tsx";

/** Only one voice sounds at a time, also across several rows of buttons on one page. */
let stopOther: (() => void) | null = null;

/**
 * The same phrase by each of its speakers, after the answer: the whole phrase, or only the word that was asked (when the
 * recording names one). Every sound starts from the learner's own button and stops by itself at the word's end; nothing
 * loads before. A slower speed (0.75×, pitch kept) is the learner's free choice here: the answer is already given.
 */
export function VoiceButtons({ voices, label, whole = "Уся фраза" }: { voices: readonly Voice[]; label: string; whole?: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const stopping = useRef<(() => void) | null>(null);
  const [now, setNow] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [slow, setSlow] = useState(false);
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
    a.defaultPlaybackRate = a.playbackRate = slow ? SUPPORT_RATE : NORMAL_RATE; a.preservesPitch = true;   // «default» survives the load of a new voice
    try { a.currentTime = cue ? cue[0] : 0; } catch { /* before metadata: the browser seeks once it has loaded */ }
    a.play().then(() => { if (!done) frame = requestAnimationFrame(tick); }, broken);
  }

  return (
    <div className="voices" role="group" aria-label={label} data-testid="voices">
      {voices.map((v, i) => (
        <div key={v.src} className="voice-row">
          <span>Голос {i + 1}</span>
          {([["phrase", whole, null], ...(v.word ? [["word", "Лише слово", v.word]] : [])] as [string, string, [number, number] | null][]).map(([kind, text, cue]) => {
            const id = `${i}:${kind}`, on = now === id;
            return (
              <button key={kind} type="button" className="btn secondary" aria-label={`${on ? "Зупинити" : text}: голос ${i + 1}`}
                onClick={() => on ? stopping.current?.() : play(id, v, cue)}>
                <Icon name={on ? "stop" : "play"} /> {on ? "Стоп" : text}
              </button>
            );
          })}
        </div>
      ))}
      <label className="radio"><input type="checkbox" checked={slow} onChange={e => { setSlow(e.target.checked); if (audio.current) audio.current.playbackRate = e.target.checked ? SUPPORT_RATE : NORMAL_RATE; }} /> Повільніше (0,75×)</label>
      {failed && <p className="feedback warn" role="alert">Запис не відтворився. Перевір з'єднання або спробуй інший голос.</p>}
      <audio ref={audio} preload="none" />
    </div>
  );
}
