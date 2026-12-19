import { useEffect, useRef, type ReactNode, type Ref } from "react";
import { mediaRules, NORMAL_RATE, rateVerdict, type MediaContext } from "@hospodar/domain";
import { recordingAttemptUrl, recordingNextTimeUk, recordingProblemUk, useRecordingProblem, type RecordingProblem } from "./recording.ts";
import { focusQuietly } from "./stepStart.ts";

/**
 * The one player for a task recording: the LEARN listening mission, the delayed listening check and the EXAM
 * rehearsal (media rules, packages/domain/src/mediaRules.ts; docs/29 stage 3).
 *
 * - The learner starts the sound: no autoplay, nothing loads ahead (`preload="none"`).
 * - The browser's own speed menu is hidden in tasks and the exam (`controlsList="noplaybackrate"`).
 * - A speed changed by any other route is checked:
 *   - in a LEARN task, a slower speed is put back to 1× and handed to `onSlower`, so the screen records the help
 *     durably before it slows down;
 *   - in the EXAM, any change goes back to 1×.
 *
 * `supportRecorded` is a function so the check reads the screen's latest state, not the state of the last render.
 *
 * A recording that cannot play here (R7-10, R11-13) is said so under the player — the format this browser lacks, offline
 * without the audio saved on the device, or a failed load with «Спробувати ще раз», which loads and starts it again —
 * with the screen's own honest way on (`hint`, e.g. the transcript as support). A bare player leaves the notice to its
 * screen (`onError`).
 */
export function TaskAudio({ context, src, label, audioRef, onStarted, onSlower, supportRecorded, children, bare = false, onEnded, onError, onProblem, hint }: {
  context: MediaContext; src: string; label?: string; audioRef?: Ref<HTMLAudioElement>;
  /** The recording really sounds (the media «playing» event). A ▶ that never produces sound — offline, an unsupported
   * format, a failed load — is not «heard», so it never opens the questions as an unsupported first attempt (R11-13). */
  onStarted?: () => void; onSlower?: () => void; supportRecorded?: () => boolean; children?: ReactNode;
  /** No player controls: the screen's own buttons start (and may pause) it — used when plays are counted or seeking is off. */
  bare?: boolean; onEnded?: () => void; onError?: () => void;
  /** The screen learns of a problem (or of its end) to word its own messages. */
  onProblem?: (p: RecordingProblem | null) => void;
  /** The screen's honest alternative, shown after the notice (never a fallback recording). */
  hint?: ReactNode;
}) {
  const rules = mediaRules(context);
  const own = useRef<HTMLAudioElement | null>(null);
  const { problem, failed, recheck } = useRecordingProblem(bare ? null : src);
  const retrying = useRef(false);
  const retries = useRef(0);
  const reported = useRef(onProblem);
  reported.current = onProblem;
  useEffect(() => {
    reported.current?.(problem);
    if (problem === null && own.current?.error && !retrying.current) own.current.load();  // network back; never interrupt the learner's retry
  }, [problem]);
  /**
   * «Спробувати ще раз» does what it says: the recording is loaded anew and started — the learner's own press starts it,
   * as ▶ would. The notice (and this button) goes; the player takes the focus, so the keyboard and a screen reader are
   * at the recording that now sounds instead of at the top of the page. A second failure is said again.
   */
  const retry = () => {
    const a = own.current;
    if (!a) return;
    retrying.current = true;
    recheck();
    a.src = recordingAttemptUrl(src, document.baseURI, ++retries.current); // reset the media resource, not just its old failed load
    void a.play().finally(() => { retrying.current = false; }).catch(() => undefined);  // media error reports a failed start
    a.focus({ preventScroll: true });
    if (document.activeElement !== a) focusQuietly(a);                  // an engine whose player takes no focus by itself
  };
  const setRef = (el: HTMLAudioElement | null) => {
    own.current = el;
    if (typeof audioRef === "function") audioRef(el);
    else if (audioRef) (audioRef as { current: HTMLAudioElement | null }).current = el;
  };
  return (<>
    <audio ref={setRef} controls={!bare} preload="none" src={src} aria-label={label} data-media-context={context}
      controlsList={rules.nativeSpeedMenu ? "nodownload" : "nodownload noplaybackrate"}
      onPlaying={onStarted} onEnded={onEnded} onError={() => { if (!bare) failed(); onError?.(); }}
      onRateChange={e => {
        const a = e.currentTarget;
        const verdict = rateVerdict(context, a.playbackRate, supportRecorded?.() ?? false);
        if (verdict === "ok") return;
        a.playbackRate = NORMAL_RATE;                                   // never slower before the help is on record
        if (verdict === "support") onSlower?.();
      }}>
      {children}
    </audio>
    {problem && (
      <div className="feedback warn" role={problem === "failed" ? "alert" : "status"} data-testid="recording-problem" data-problem={problem}
        data-system-notice={context === "exam" ? true : undefined} lang="uk">
        <p>{recordingProblemUk(problem, src)}</p>
        {hint && <p>{hint}</p>}
        {recordingNextTimeUk(problem) && <p className="muted">{recordingNextTimeUk(problem)}</p>}
        {problem === "failed" && <button type="button" className="btn secondary" onClick={retry}>Спробувати ще раз</button>}
      </div>
    )}
  </>);
}
