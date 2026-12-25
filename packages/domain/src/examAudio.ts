/**
 * R11-13: a listening answer given while its recording never sounded on this device is not counted in the practice
 * result. Kept beside exam.ts (the legacy-parity port) so `scoreSession` stays identical to app/exam-core.mjs; the web
 * rehearsal scores with `scoreAttempt`, which equals `scoreSession` whenever no recording problem was observed.
 *
 * What the device did with each recording is part of the attempt (`ExamSession.audio`, persisted with the checkpoint):
 *  - «heard» once the recording really sounded (the media `playing` event) — final, a later problem never replaces it;
 *  - otherwise the problem the learner was shown under the player: a format this browser cannot play, offline without
 *    the audio saved on the device, or a failed load.
 * A recording that never sounded and showed a problem makes every listening item on it «unheard»: not part of the
 * keyed count, named as such in the results — never «wrong», never «unanswered». A learner who simply did not press
 * play gets no mark (that is their choice, as in a real exam). Not an OPH rule: practice scoring only.
 */
import { isTaskChanged } from "./examPin.ts";
import { scoreSession, type ExamDetail, type ExamItem, type ExamSession, type ExamSkill } from "./exam.ts";

export type RecordingProblemState = "unsupported" | "offline_missing" | "failed";
export type RecordingObservation = "heard" | RecordingProblemState;
const OBSERVATIONS: readonly string[] = ["heard", "unsupported", "offline_missing", "failed"];
const SOURCE_ID = /^[a-z0-9_-]{1,110}$/i;

/** What this attempt knows about a recording; a damaged stored value counts as nothing known. */
export function audioStateOf(session: ExamSession, sourceId: string): RecordingObservation | null {
  const v = session.audio?.[sourceId];
  return typeof v === "string" && OBSERVATIONS.includes(v) ? v as RecordingObservation : null;
}

/** The same session object when nothing changes (so nothing is saved); «heard» is never replaced. */
export function recordAudioState(session: ExamSession, sourceId: string, state: RecordingObservation): ExamSession {
  if (session.finishedAt) throw new Error("Finished");
  if (!SOURCE_ID.test(sourceId)) throw new Error("Invalid recording id");
  if (!OBSERVATIONS.includes(state)) throw new Error("Invalid recording state");
  const known = audioStateOf(session, sourceId);
  if (known === "heard" || known === state) return session;
  return { ...session, audio: { ...(session.audio ?? {}), [sourceId]: state } };
}

export type AttemptCount = { correct: number; objective: number; ungraded: number; unanswered: number; unheard?: number; changed?: number };
export type AttemptDetail = Omit<ExamDetail, "status"> & { status: ExamDetail["status"] | "unheard" | "changed"; problem?: RecordingProblemState };

/** Only after finish (scoreSession throws before). Objective keys only; never a YKI grade or pass prediction. */
export function scoreAttempt(items: ExamItem[], session: ExamSession) {
  const base = scoreSession(items, session);
  const bySkill = Object.fromEntries(Object.entries(base.bySkill).map(([k, v]) => [k, { ...v }])) as Record<ExamSkill, AttemptCount>;
  const details: AttemptDetail[] = base.details.map(d => {
    const item = items.find(i => i.id === d.id);
    // UC-09: a choice whose question was reworded after the attempt says nothing about the question as it is now.
    if (item && isTaskChanged(session, item) && (d.status === "correct" || d.status === "incorrect")) {
      const b = bySkill[item.skill];
      b.objective--; if (d.status === "correct") b.correct--;
      b.changed = (b.changed ?? 0) + 1;
      return { id: d.id, skill: d.skill, status: "changed" };
    }
    const state = item?.skill === "listening" ? audioStateOf(session, item.sourceId) : null;
    if (!item || state === null || state === "heard") return d;
    const b = bySkill[item.skill];
    if (d.status === "correct") { b.objective--; b.correct--; }
    else if (d.status === "incorrect") b.objective--;
    else if (d.status === "unanswered") b.unanswered--;
    else b.ungraded--;
    b.unheard = (b.unheard ?? 0) + 1;
    return { id: d.id, skill: d.skill, status: "unheard", problem: state, ...(item.correct !== undefined ? { correct: item.correct } : {}) };
  });
  return { ...base, bySkill, details };
}
