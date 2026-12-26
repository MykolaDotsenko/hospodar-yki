/**
 * «Ще одне на те саме» in the course (RANGE-02, graduated-task-sequencing): after a task whose first answers went badly the
 * unit offers one more task of the same kind before the next step; after a good one it simply goes on. Pure, deterministic.
 *
 *  - Only the FIRST answers to questions with a key decide. Writing, speaking and phrases have none, so nothing is offered
 *    after them, and nothing here is a grade: the words on the screen are «з першого разу 2 з 6».
 *  - COURSE_ENOUGH is this app's practice rule, not a finding of research: whether an extra task helps more than going on
 *    is not measured.
 *  - One extra at most for one task, never harder than that task, and never a lock: whoever goes on instead is not asked
 *    again. A task done over again is itself the second go, so nothing is offered after it.
 */
import { courseTaskDone, type CourseTask, type CourseUnit } from "./course.ts";
import type { LearnerState } from "./learner.ts";

/** First answers right, of all with a key. */
export interface CourseScore { right: number; of: number }
/** From this share on a task counts as managed at the first try. */
export const COURSE_ENOUGH = 0.8;
/** Below this share something easier comes first, when there is something easier. */
export const COURSE_EASIER = 0.5;
/** `harder`: steps of difficulty above the failed task (below zero: easier). `unlike`: how far its kind and theme are from it. */
export interface CourseSpare { task: CourseTask; harder: number; unlike: number }
/** The offer: after which task and in which step, how its first answers went, and the task offered. */
export interface CourseMore { after: CourseTask; step: number; score: CourseScore; task: CourseTask; easier: boolean }
/** What the content knows: the first answers of a task (null: no key, or no longer known) and the free tasks of its kind. */
export interface CourseKit { score: (id: string, state: LearnerState) => CourseScore | null; spare: (id: string) => readonly CourseSpare[] }

const matches = (taskId: string, prefix: string) => taskId === prefix || taskId.startsWith(`${prefix}-`);
/** What a task left in the recent history: one row, or one for each question of a recording, each with its own moment. */
const rows = (t: CourseTask, state: Pick<LearnerState, "attempts" | "diagnostics">): { taskId: string; completedAt: string }[] =>
  t.store === "cards" ? (state.attempts ?? []).filter(a => a.taskId === t.evidence) : (state.diagnostics ?? []).filter(d => matches(d.taskId, t.evidence));
/** The same row twice, or once more after it has left the recent history: the task was done before. */
const repeated = (t: CourseTask, state: Pick<LearnerState, "attempts" | "diagnostics" | "archivedDiagnosticIds">): boolean => {
  const ids = rows(t, state).map(r => r.taskId);
  return new Set(ids).size < ids.length || (t.store === "diagnostics" && (state.archivedDiagnosticIds ?? []).some(id => matches(id, t.evidence)));
};
/** The moment a task was last finished, or "" when no run of it is in the recent history. */
export const courseTaskAt = (t: CourseTask, state: Pick<LearnerState, "attempts" | "diagnostics">): string => rows(t, state).reduce((last, r) => r.completedAt > last ? r.completedAt : last, "");

/**
 * The extra task of a unit now, or null. It follows the task of the unit finished LAST: once another task of the unit, or
 * any free task of the same kind, has been finished after it, the learner has gone on and the offer is over.
 */
export function courseMore(unit: CourseUnit, state: LearnerState, kit: CourseKit): CourseMore | null {
  let last: { task: CourseTask; step: number; at: string } | null = null;
  unit.steps.forEach((s, step) => { for (const task of s.tasks) { const at = courseTaskAt(task, state); if (at && at >= (last?.at ?? "")) last = { task, step, at }; } });
  if (!last) return null;
  const { task: after, step, at } = last as { task: CourseTask; step: number; at: string };
  if (unit.steps.every(s => s.tasks.every(t => courseTaskDone(t, state).done))) return null;       // the unit is finished: its new situation comes in a week
  if (repeated(after, state)) return null;
  const score = kit.score(after.id, state);
  if (!score || score.of === 0 || score.right / score.of >= COURSE_ENOUGH) return null;
  const spare = kit.spare(after.id);
  if (spare.some(s => courseTaskAt(s.task, state) > at)) return null;
  const aim = score.right / score.of < COURSE_EASIER ? -1 : 0;
  const best = spare.filter(s => s.harder <= 0 && !courseTaskDone(s.task, state).done)
    .map((s, i) => ({ s, i, cost: 2 * Math.abs(s.harder - aim) + s.unlike })).sort((a, b) => a.cost - b.cost || a.i - b.i)[0]?.s;
  return best ? { after, step, score, task: best.task, easier: best.harder < 0 } : null;
}
