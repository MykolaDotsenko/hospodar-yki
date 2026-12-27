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
 * Practice windows by the kind of task. A talk and an opinion follow the official practice test (research/yki/29: a
 * minute to prepare and a minute and a half to tell; two minutes and two minutes for the opinion); a situation is read for
 * some twenty seconds and answered in twenty to thirty; a reply in a conversation takes ten to twenty-five seconds and
 * follows the partner's line at once. A practice test is not the live test of 2027, so these stay practice values.
 */
export const PRACTICE_TASK_WINDOWS = Object.freeze({
  narrative: { prepSeconds: 60, responseSeconds: 90 }, opinion: { prepSeconds: 120, responseSeconds: 120 },
  dialogue: { prepSeconds: 10, responseSeconds: 20 }, situations: { prepSeconds: 20, responseSeconds: 30 },
  line: { prepSeconds: 0, responseSeconds: 20 },
});
type SpokenTask = Pick<ExamItem, "taskKind" | "line" | "said" | "answerSeconds">;
/** A turn may set its own answer time (ten seconds for a greeting, twenty-five for a choice with reasons), as the practice test does. */
const practiceWindows = (item?: SpokenTask) => {
  if (!item?.taskKind) return PRACTICE_SPEAKING_WINDOWS;
  const w = PRACTICE_TASK_WINDOWS[item.line ? "line" : item.taskKind];
  return item.answerSeconds ? { ...w, responseSeconds: item.answerSeconds } : w;
};
/** How long one timed task takes: the time to read or prepare, what is heard (a partner's line or the situation), and the answer. */
export const spokenSeconds = (item: SpokenTask): number => {
  const w = practiceWindows(item);
  return (item.line?.seconds ?? item.said?.seconds ?? 0) + w.prepSeconds + w.responseSeconds;
};
/**
 * In the practice test the candidate says the own name at the start and at the end of the speaking part, ten seconds each.
 * The run keeps the two moments and their length; nothing is recorded then.
 */
export const NAME_SECONDS = 10;
/**
 * Before the preparation time of a telling or an opinion the practice test gives some twenty seconds to look at the task, and
 * before a conversation some thirty and some forty-five (its pauses measured, research/yki/29). A situation has its own reading time above.
 */
export const TASK_READ_SECONDS = 20;
export const TALK_READ_SECONDS = 40;
/**
 * «The next page is opened at the sound signal with one click» (what the practice test says about the real one). After this
 * many seconds the part goes on, whether the page has been opened or not; the length is this app's own.
 */
export const PAGE_SECONDS = 5;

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
