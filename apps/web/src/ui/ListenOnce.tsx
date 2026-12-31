import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./icons.tsx";
import { KeepOffline } from "./KeepOffline.tsx";
import { recordingProblemUk, useRecordingProblem } from "./recording.ts";

/** Air on both sides of a passage; a passage that ends in the middle of speech brings its own (`air`). */
const AIR: readonly [number, number] = [0.1, 0.15];
const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;

/**
 * One listening of a recording, from its beginning to its end (yki-constructive-alignment): the learner starts it, may stop
 * it for a moment and go on from the same place, but nothing sounds twice inside one listening. It counts only once the end
 * has sounded; a recording that cannot play counts nothing and can be tried again. Always the usual speed.
 * `auto`: in a run the learner has chosen to do at the pace of a test the recording starts by itself; a browser that will
 * not start sound without a press (Safari) just leaves the button.
 */
export function ListenOnce({ src, span, whole, about, heard, startLabel, doneText, onHeard, air = AIR, auto = false }: {
  src: string; span: readonly [number, number]; whole: boolean; /** What the recording is, for a screen reader. */ about: string;
  heard: boolean; startLabel: string; doneText: string; onHeard: () => void; air?: readonly [number, number]; auto?: boolean;
}) {
  const audio = useRef<HTMLAudioElement>(null), done = useRef<HTMLParagraphElement>(null);
  const [state, setState] = useState<"still" | "playing" | "paused">("still");
  const [at, setAt] = useState(0);
  const { problem, failed, recheck } = useRecordingProblem(heard ? null : src);
  const [from, to] = span, length = to - from;
  // The button that has done its work is gone: its result takes the focus, unless the learner is writing somewhere else.
  useLayoutEffect(() => { if (heard && document.activeElement === document.body) done.current?.focus({ preventScroll: true }); }, [heard]);
  useEffect(() => () => audio.current?.pause(), []);
  useEffect(() => { if (auto && !heard && state === "still") play(); }, [auto]);
  useEffect(() => {
    if (state !== "playing") return;
    let frame = requestAnimationFrame(function tick() { look(); frame = requestAnimationFrame(tick); });
    return () => cancelAnimationFrame(frame);
  }, [state]);

  function look() {
    const a = audio.current;
    if (!a || a.paused) return;
    setAt(Math.floor(Math.min(length, Math.max(0, a.currentTime - from))));
    if (!whole && a.currentTime >= to + air[1]) finish();
  }
  function finish() {
    audio.current?.pause();
    setState("still"); setAt(0);
    onHeard();
  }
  function play() {
    const a = audio.current;
    if (!a) return;
    if (problem) recheck();
    if (a.error) a.load();
    if (state === "still") { try { a.currentTime = Math.max(0, from - (whole ? 0 : air[0])); } catch { /* before metadata: the browser seeks once it has loaded */ } }
    // The answer may come after this listening has already ended: then nothing plays and nothing changes.
    a.play().then(() => { if (!a.paused) setState("playing"); }, (e: unknown) => { const name = (e as { name?: string })?.name; if (name === "AbortError" || (auto && name === "NotAllowedError")) return; failed(); setState("still"); });
  }
  return (
    <div className="listen-once" data-state={heard ? "heard" : state} data-testid="listen-once">
      {heard ? <p ref={done} tabIndex={-1} role="status"><Icon name="ok" /> {doneText}</p> : <>
        <button type="button" className="btn" aria-label={`${state === "playing" ? "Пауза" : state === "paused" ? "Слухати далі" : startLabel}: ${about}`}
          onClick={state === "playing" ? () => { audio.current?.pause(); setState("paused"); } : play}>
          <Icon name={state === "playing" ? "pause" : "play"} /> {state === "playing" ? "Пауза" : state === "paused" ? "Слухати далі" : startLabel}
        </button>
        <span className="listen-clock">{state === "still" ? clock(length) : `${clock(at)} з ${clock(length)}`}</span>
      </>}
      {!heard && problem && <p className="feedback warn" role="alert" data-testid="recording-problem" data-problem={problem}>{recordingProblemUk(problem, src)} Прослуховування не зараховано: спробуй ще раз, коли запис буде доступний.</p>}
      {!heard && <KeepOffline src={src} problem={problem} />}
      <audio ref={audio} preload="none" src={src} data-media-context="learn-task" onTimeUpdate={look} onEnded={finish} onRateChange={e => { if (e.currentTarget.playbackRate !== 1) e.currentTarget.playbackRate = 1; }} onError={() => { failed(); setState("still"); }} />
    </div>
  );
}
