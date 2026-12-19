import { useEffect, useRef, useState } from "react";
import { ECHO_LONG_SECONDS, echoIndex, type EchoCue } from "@hospodar/domain";
import { Icon } from "./icons.tsx";
import { OwnTakeRecorder, useTakeUrl } from "./OwnTake.tsx";

/** Only one echo player sounds at a time: starting a phrase stops the phrase of any other player on the page. */
let stopOther: (() => void) | null = null;
/** A phrase of speech is at most ECHO_CUE_MAX_SECONDS; an own take longer than this is cut off. */
const OWN_TAKE_MAX_MS = 20_000;

/**
 * Echo player (method shadowing, docs/29 stage 5): a licensed human recording, one phrase at a time, started by the
 * learner, as often as they like, with no time pressure (WCAG 2.2.1); the learner repeats aloud and may hear
 * themselves. Nothing is stored or scored: the own take lives only in this tab (consent first) and goes when the
 * learner moves to another phrase. The phrase boundaries are automatic — `reviewed` false says so.
 */
export function EchoPlayer({ src, cues, title, reviewed }: { src: string; cues: readonly EchoCue[]; title: string; reviewed: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const stopping = useRef<(() => void) | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [heard, setHeard] = useState<ReadonlySet<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const i = echoIndex(index, cues.length);
  const cue = cues[i]!;
  const long = cue[1] - cue[0] >= ECHO_LONG_SECONDS;

  useEffect(() => () => stopping.current?.(), []);

  function play() {
    const a = audio.current;
    if (!a) return;
    stopping.current?.();
    if (stopOther && stopOther !== stopping.current) stopOther();
    const [start, end] = cue;
    let done = false, frame = 0;
    const finish = (problem?: string) => {
      if (done) return;
      done = true;
      cancelAnimationFrame(frame);
      a.removeEventListener("timeupdate", check); a.removeEventListener("ended", ended); a.removeEventListener("pause", ended);
      if (stopOther === stop) stopOther = null;
      stopping.current = null;
      setPlaying(false);
      if (problem) setError(problem);
    };
    const check = () => { if (a.currentTime >= end) { a.pause(); finish(); } };
    const ended = () => finish();
    const tick = () => { check(); if (!done) frame = requestAnimationFrame(tick); };
    const stop = () => { if (!done) { a.pause(); finish(); } };
    stopping.current = stop; stopOther = stop;
    a.addEventListener("timeupdate", check); a.addEventListener("ended", ended);
    setError(null); setPlaying(true); setHeard(h => new Set(h).add(i));
    try { a.currentTime = start; } catch { /* before metadata: the browser seeks once it has loaded */ }
    a.play().then(() => {
      if (done) return;
      a.addEventListener("pause", ended);                                  // paused by the system: the phrase is over
      frame = requestAnimationFrame(tick);
    }, () => finish("Цей браузер не відтворив запис. Спробуй інший браузер або послухай увесь запис вище."));
  }
  const go = (to: number) => { stopping.current?.(); setIndex(echoIndex(to, cues.length)); };

  return (
    <div className="echo" data-testid="echo-player">
      <p role="status" data-testid="echo-status"><strong>Фраза {i + 1} з {cues.length}</strong>
        {long && " · довга: можна промовляти разом із голосом, пошепки"}{playing && " · звучить"}</p>
      <div className="actions">
        {playing
          ? <button type="button" className="btn" onClick={() => stopping.current?.()}><Icon name="stop" /> Зупинити</button>
          : <button type="button" className="btn" onClick={play}>{heard.has(i) ? "Слухати ще раз" : "Слухати фразу"}</button>}
        <button type="button" className="btn secondary" disabled={i === 0} onClick={() => go(i - 1)}>Попередня</button>
        <button type="button" className="btn secondary" disabled={i === cues.length - 1} onClick={() => go(i + 1)}>Наступна фраза</button>
      </div>
      {error && <p className="feedback warn" role="alert">{error}</p>}
      <p>Після фрази повтори її вголос — тим самим темпом, з тими самими довгими звуками й мелодією. Слухай скільки завгодно
        разів; нічого не оцінюється.</p>
      <p className="muted">{!reviewed && "Межі фраз знайдено автоматично за паузами в записі; редактор їх ще не перевіряв — фраза може обірватися. "}
        Це вправа на вимову й мелодію, не розмова: говорити спонтанно тренуй у діалогах.</p>
      <OwnTake key={i} phrase={i + 1} consent={consent} onConsent={setConsent} />
      <audio ref={audio} preload="none" src={src} aria-label={`${title}: фраза ${i + 1}`} />
    </div>
  );
}

/** The learner's own take of one phrase: only after consent, only in this tab, gone with the phrase (keyed by it). */
function OwnTake({ phrase, consent, onConsent }: { phrase: number; consent: boolean; onConsent: (v: boolean) => void }) {
  const [url, setUrl] = useTakeUrl();
  return <OwnTakeRecorder consent={consent} onConsent={onConsent} url={url} onUrl={setUrl} maxMs={OWN_TAKE_MAX_MS}
    audioLabel={`Твій запис фрази ${phrase}`} deniedHint="Повторюй уголос без запису."
    hint="Послухай себе, потім фразу ще раз: що звучить інакше — довжина звуків, наголос на першому складі, мелодія? Запис зникне, щойно перейдеш до іншої фрази." />;
}
