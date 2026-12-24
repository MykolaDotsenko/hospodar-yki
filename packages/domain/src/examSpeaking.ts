/**
 * Speaking "as in the exam" (TZ-EXAM-11, MOCK-VID-07, E06-G08): task → preparation window → signal → recording that
 * starts by itself → response window that ends the recording. Pure, deterministic.
 *
 * Durations come from the pinned exam profile ONLY when its records `speaking.prep_seconds` and
 * `speaking.response_seconds` are verified (source, date, reviewer, scope). Otherwise the practice windows below are
 * used and are always labelled as practice — the OPH 2027 values are not verified and are never invented.
 * The microphone still starts only because of the learner's own action (starting the timed task).
 */
import type { ExamItem } from "./exam.ts";
import { isVerifiedRecord, type ExamProfile } from "./examProfile.ts";

/** Practice values, labelled as such on screen; not OPH figures. */
export const PRACTICE_SPEAKING_WINDOWS = Object.freeze({ prepSeconds: 30, responseSeconds: 60 });
/**
 * Practice windows by the kind of task: a talk needs time to plan and to develop, an answer in a conversation is short
 * and comes at once. Their order of size follows the older public sample test of the University of Jyväskylä
 * (docs/14: a talk about a minute and a half after a minute's preparation, a reply some 10–25 seconds); the 2027 times
 * are not verified, so these stay practice values. After a line that was heard there is no preparation.
 */
export const PRACTICE_TASK_WINDOWS = Object.freeze({
  narrative: { prepSeconds: 60, responseSeconds: 90 }, opinion: { prepSeconds: 60, responseSeconds: 90 },
  dialogue: { prepSeconds: 10, responseSeconds: 20 }, situations: { prepSeconds: 15, responseSeconds: 25 },
  line: { prepSeconds: 0, responseSeconds: 20 },
});
type SpokenTask = Pick<ExamItem, "taskKind" | "line">;
const practiceWindows = (item?: SpokenTask) => !item?.taskKind ? PRACTICE_SPEAKING_WINDOWS : PRACTICE_TASK_WINDOWS[item.line ? "line" : item.taskKind];
/** How long one timed task takes: the partner's line, the preparation and the answer. */
export const spokenSeconds = (item: SpokenTask): number => {
  const w = practiceWindows(item);
  return (item.line?.seconds ?? 0) + w.prepSeconds + w.responseSeconds;
};

export interface SpeakingWindows { prepSeconds: number; responseSeconds: number; source: "practice" | "profile" }
export type SpeakingPhase = "prep" | "respond" | "over";

export function speakingWindows(profile: ExamProfile | null | undefined, item?: SpokenTask): SpeakingWindows {
  const value = (id: string) => {
    const r = profile?.records.find(x => x.parameter === id);
    return r && profile && isVerifiedRecord(profile, r) && typeof r.value === "number" && r.value > 0 ? r.value : null;
  };
  const prep = value("speaking.prep_seconds"), response = value("speaking.response_seconds");
  return prep !== null && response !== null
    ? { prepSeconds: item?.line ? 0 : prep, responseSeconds: response, source: "profile" }
    : { ...practiceWindows(item), source: "practice" };
}

/** Phase and whole seconds left at `nowMs` for a timed task started at `startedMs`. */
export function speakingPhase(w: Pick<SpeakingWindows, "prepSeconds" | "responseSeconds">, startedMs: number, nowMs: number): { phase: SpeakingPhase; secondsLeft: number } {
  const elapsed = Math.max(0, nowMs - startedMs) / 1000;
  if (elapsed < w.prepSeconds) return { phase: "prep", secondsLeft: Math.ceil(w.prepSeconds - elapsed) };
  if (elapsed < w.prepSeconds + w.responseSeconds) return { phase: "respond", secondsLeft: Math.ceil(w.prepSeconds + w.responseSeconds - elapsed) };
  return { phase: "over", secondsLeft: 0 };
}
