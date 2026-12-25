import { useEffect, useRef, type ReactNode, type Ref } from "react";
import { mediaRules, NORMAL_RATE, rateVerdict, type MediaContext } from "@hospodar/domain";
import { recordingNextTimeUk, recordingProblemUk, useRecordingProblem, type RecordingProblem } from "./recording.ts";
import { focusQuietly } from "./stepStart.ts";
import { KeepOffline } from "./KeepOffline.tsx";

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
 * A recording with a picture (`video`) is the same player: `captions` is given only when the text may be seen — asked for
 * as help, or after the answers — because the browser's own CC button would otherwise show it unrecorded (A11Y-03: the
 * captions themselves always exist, one press away).
 *
 * A recording that cannot play here (R7-10, R11-13) is said so under the player — the format this browser lacks, offline
 * without the audio saved on the device, or a failed load with «Спробувати ще раз», which loads and starts it again —
 * with the screen's own honest way on (`hint`, e.g. the transcript as support). A bare player leaves the notice to its
 * screen (`onError`).
 */
export function TaskAudio({ context, src, label, audioRef, onStarted, onSlower, supportRecorded, children, bare = false, onEnded, onError, onProblem, hint, video, keep = false }: {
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
  /** The main recording of a task: the way to keep it on the device is offered under it at any time, closed (UC-02). */
  keep?: boolean;
  /** The recording is a video: its still picture, and its captions once they may be seen. */
  video?: { poster: string | null; captions: string | null };
}) {
  const rules = mediaRules(context);
  const own = useRef<HTMLAudioElement | null>(null);
  const { problem, failed, recheck } = useRecordingProblem(bare ? null : src);
  const retrying = useRef(false);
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
    a.load();
    void a.play().finally(() => { retrying.current = false; }).catch(() => undefined);  // media error reports a failed start
    a.focus({ preventScroll: true });
    if (document.activeElement !== a) focusQuietly(a);                  // an engine whose player takes no focus by itself
  };
  const setRef = (el: HTMLAudioElement | null) => {
    own.current = el;
    if (typeof audioRef === "function") audioRef(el);
    else if (audioRef) (audioRef as { current: HTMLAudioElement | null }).current = el;
  };
  const onRate = (a: HTMLMediaElement) => {
    const verdict = rateVerdict(context, a.playbackRate, supportRecorded?.() ?? false);
    if (verdict === "ok") return;
    a.playbackRate = NORMAL_RATE;                                       // never slower before the help is on record
    if (verdict === "support") onSlower?.();
  };
  const controlsList = rules.nativeSpeedMenu ? "nodownload" : "nodownload noplaybackrate";
  return (<>
    {video ? (
      <video ref={setRef as unknown as Ref<HTMLVideoElement>} className="media-video" controls preload="none" src={src} poster={video.poster ?? undefined}
        width={640} height={360} playsInline aria-label={label} data-media-context={context} controlsList={controlsList}
        onPlaying={onStarted} onEnded={onEnded} onError={() => { failed(); onError?.(); }} onRateChange={e => onRate(e.currentTarget)}>
        {/* Added while the video is already there: a browser may leave a late `default` track off, so it is switched on. */}
        {video.captions && <track ref={t => { if (t) t.track.mode = "showing"; }} kind="captions" srcLang="fi" label="Suomi" src={video.captions} default />}
      </video>
    ) : (
      <audio ref={setRef} controls={!bare} preload="none" src={src} aria-label={label} data-media-context={context} controlsList={controlsList}
        onPlaying={onStarted} onEnded={onEnded} onError={() => { if (!bare) failed(); onError?.(); }} onRateChange={e => onRate(e.currentTarget)}>
        {children}
      </audio>
    )}
    {problem && (
      <div className="feedback warn" role={problem === "failed" ? "alert" : "status"} data-testid="recording-problem" data-problem={problem}
        data-system-notice={context === "exam" ? true : undefined} lang="uk">
        <p>{recordingProblemUk(problem, src)}</p>
        {hint && <p>{hint}</p>}
        {recordingNextTimeUk(problem, src) && <p className="muted">{recordingNextTimeUk(problem, src)}</p>}
        {problem === "failed" && <button type="button" className="btn secondary" onClick={retry}>Спробувати ще раз</button>}
      </div>
    )}
    {context !== "exam" && !bare && <KeepOffline key={src} src={src} problem={problem} always={keep} video={!!video} />}
  </>);
}
