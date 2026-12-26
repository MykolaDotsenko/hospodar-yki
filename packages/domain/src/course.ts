/**
 * «Курс за темами» (LEARN-02 «послідовні компетенції за темами; регулярне повернення до повторів»; RANGE-01 A1.3 → B2.1; AC-03 a
 * plan by topic and by the four skills; yki-constructive-alignment). Pure, deterministic, framework-free.
 *
 * The nine places of «Моє господарство» (the YKI keskitaso themes) are walked at five stages, A1.3–A2.1 → A2.2 → B1 → B1+ → B2.1. One unit is
 * one place at one stage, always in the same order: understand (read, listen) → phrases → one form → say → write. The
 * order follows research #26 (rich input before own production) and #27 (new material in context, then own recall).
 *
 * Coming back is part of the course, not an extra: COURSE_RETURN_DAYS after the last step of a unit it returns once with
 * a NEW situation of the same place, without the unit's texts — own delayed production (MEM-01, LE-01). The later
 * stages bring the place back again. The phrases, forms and delayed 7/14/30 checks keep their own schedules.
 *
 * What it never does: lock anything (every step of every unit is open, any unit may be the start), mark a step done by
 * itself (a step is done only by the learner's saved evidence of the whole task, wherever they did it), or claim a level:
 * the stages grade the materials, not the learner. Whether the course teaches better than free choice is not measured.
 */
import { localDate, plusLocalDays, type LearnerState, type LocalDate } from "./learner.ts";
import { courseMore, type CourseKit, type CourseMore } from "./courseMore.ts";
import { type PlaceId, type YkiSkill } from "./places.ts";

export const COURSE_STAGES = Object.freeze(["a13", "a22", "b1", "b1plus", "b21"] as const);
export type CourseStageId = typeof COURSE_STAGES[number];
/** Where the course goes from when the learner has named no unit: the beginners' stage is only ever their own choice. */
export const COURSE_DEFAULT_STAGE: CourseStageId = "a22";
export const COURSE_STEP_KINDS = Object.freeze(["reading", "listening", "phrases", "form", "speaking", "writing"] as const);
export type CourseStepKind = typeof COURSE_STEP_KINDS[number];
/** Days between the last step of a unit and its new situation: the app's first delayed check comes after a week too. */
export const COURSE_RETURN_DAYS = 7;

/**
 * One LEARN task of the course. `evidence` is what only a FINISHED task saves: a diagnostics id (or its prefix: a
 * recording's questions share one), or — for a form set, which is scheduled as a grammar card — the card's id.
 */
export interface CourseTask { id: string; store: "diagnostics" | "cards"; evidence: string }
export interface CourseStep { kind: CourseStepKind; tasks: readonly CourseTask[] }
export interface CourseUnit { id: string; stage: CourseStageId; place: PlaceId; steps: readonly CourseStep[]; back: CourseTask | null }

export type CourseReturn =
  | { state: "none" }                                             // the unit is not finished yet (or has no return task)
  | { state: "waiting"; opens: LocalDate }
  | { state: "due"; opens: LocalDate | null }                     // null: the day has left the recent history, so it is long past
  | { state: "done" };
export interface CourseUnitProgress {
  unit: CourseUnit;
  steps: { kind: CourseStepKind; done: number; of: number; complete: boolean }[];
  /** Steps finished so far (exposure, never mastery). */
  complete: number;
  /** Index of the first unfinished step in the unit's order, or null when every step is done. */
  next: number | null;
  started: boolean;
  back: CourseReturn;
}

type Evidence = Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds" | "cards" | "attempts">;
const matches = (taskId: string, prefix: string) => taskId === prefix || taskId.startsWith(`${prefix}-`);
const dayOf = (at: string): LocalDate | null => { const d = new Date(at); return Number.isNaN(d.getTime()) ? null : localDate(d); };
const earliest = (days: (LocalDate | null)[]): LocalDate | null => days.filter((d): d is LocalDate => d !== null).sort()[0] ?? null;

/** Is the task finished, and on which local day for the first time (null: that record has left the recent history). */
export function courseTaskDone(t: CourseTask, state: Evidence): { done: false } | { done: true; on: LocalDate | null } {
  if (t.store === "cards") {
    const reviews = state.cards?.[t.evidence]?.reviews ?? 0;
    if (!reviews) return { done: false };
    const runs = (state.attempts ?? []).filter(a => a.taskId === t.evidence);
    return { done: true, on: runs.length >= reviews ? earliest(runs.map(a => dayOf(a.completedAt))) : null };   // fewer runs than reviews: the first one is gone
  }
  if ((state.archivedDiagnosticIds ?? []).some(id => matches(id, t.evidence))) return { done: true, on: null };
  const mine = (state.diagnostics ?? []).filter(d => matches(d.taskId, t.evidence));
  return mine.length ? { done: true, on: earliest(mine.map(d => dayOf(d.completedAt))) } : { done: false };
}

/** The last local day a finished task was run; empty when it was, but no run of it is in the known history any more. */
export function courseTaskLastRun(t: CourseTask, state: Evidence): LocalDate | "" {
  const runs = t.store === "cards" ? (state.attempts ?? []).filter(a => a.taskId === t.evidence) : (state.diagnostics ?? []).filter(d => matches(d.taskId, t.evidence));
  return runs.map(r => dayOf(r.completedAt)).filter((d): d is LocalDate => d !== null).sort().at(-1) ?? "";
}

/** The local day `days` after `day`. */
const after = (day: LocalDate, days: number): LocalDate => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return plusLocalDays(new Date(y, m - 1, d, 12), days);
};

export function courseUnitProgress(unit: CourseUnit, state: Evidence, today: LocalDate = localDate()): CourseUnitProgress {
  const finishedOn: (LocalDate | null)[] = [];
  const steps = unit.steps.map(s => {
    const results = s.tasks.map(t => courseTaskDone(t, state));
    for (const r of results) if (r.done) finishedOn.push(r.on);
    const done = results.filter(r => r.done).length;
    return { kind: s.kind, done, of: s.tasks.length, complete: done === s.tasks.length };
  });
  const next = steps.findIndex(s => !s.complete);
  const complete = steps.filter(s => s.complete).length;
  let back: CourseReturn = { state: "none" };
  if (unit.back && next === -1) {
    // The last step of the unit: a day no longer known is older than every known one, so the latest known day decides.
    const last = finishedOn.filter((d): d is LocalDate => d !== null).sort().at(-1) ?? null;
    const opens = last === null ? null : after(last, COURSE_RETURN_DAYS);
    back = courseTaskDone(unit.back, state).done ? { state: "done" }
      : opens === null || opens <= today ? { state: "due", opens } : { state: "waiting", opens };
  }
  return { unit, steps, complete, next: next === -1 ? null : next, started: finishedOn.length > 0, back };
}

/** Where the learner goes in the course: the unit they chose to go from, and their own goal places (goals.ts). */
export interface CoursePosition { at: string | null; goals?: readonly PlaceId[] }
export type CourseMove =
  | { kind: "return"; unit: CourseUnit; opens: LocalDate | null }
  /** `more`: one more task of the same kind before this step goes on (courseMore.ts). */
  | { kind: "step"; unit: CourseUnit; step: number; more?: CourseMore };

/**
 * What the course offers now, in order: every return that is open (oldest first), then the unfinished steps — first of
 * the unit the learner chose, then of the other unfinished units of that stage (the learner's goal places first, then the
 * course order), then of the later stages. Earlier stages are never pushed: whoever starts at B1 is not sent back to
 * A2.2 (they stay open on the course screen). Without a chosen unit the course starts at COURSE_DEFAULT_STAGE.
 * With the content's `kit` the unit that leads adapts: after first answers that went badly one more task of the same kind
 * stands before the next step (courseMore.ts).
 */
export function courseMoves(units: readonly CourseUnit[], state: LearnerState, position: CoursePosition, today: LocalDate = localDate(), kit?: CourseKit): CourseMove[] {
  const progress = units.map(u => courseUnitProgress(u, state, today));
  const returns = progress.flatMap(p => p.back.state === "due" ? [{ kind: "return" as const, unit: p.unit, opens: p.back.opens }] : [])
    .sort((a, b) => (a.opens ?? "").localeCompare(b.opens ?? ""));
  const current = progress.find(p => p.unit.id === position.at) ?? null;
  const from = COURSE_STAGES.indexOf(current ? current.unit.stage : COURSE_DEFAULT_STAGE);
  const goal = (p: CourseUnitProgress) => (position.goals ?? []).includes(p.unit.place) ? 0 : 1;
  const ahead = COURSE_STAGES.slice(from).flatMap(stage => {
    const open = progress.filter(p => p.unit.stage === stage && p.next !== null && p !== current);
    return [...open.filter(p => goal(p) === 0), ...open.filter(p => goal(p) === 1)];
  });
  const order = current && current.next !== null ? [current, ...ahead] : ahead;
  const more = kit && order[0] ? courseMore(order[0].unit, state, kit) : null;
  return [...returns, ...(more ? [{ kind: "step" as const, unit: order[0]!.unit, step: more.step, more }] : []), ...order.flatMap(p => p.steps.flatMap((s, i) => s.complete ? [] : [{ kind: "step" as const, unit: p.unit, step: i }]))];
}

/** The one next move of the course, or null when nothing is open now (every unit from the chosen stage on is finished). */
export const courseNext = (units: readonly CourseUnit[], state: LearnerState, position: CoursePosition, today: LocalDate = localDate(), kit?: CourseKit): CourseMove | null =>
  courseMoves(units, state, position, today, kit)[0] ?? null;

/** The nearest day a waiting return opens (for a finished course), or null. */
export function courseNextReturn(units: readonly CourseUnit[], state: Evidence, today: LocalDate = localDate()): LocalDate | null {
  return units.flatMap(u => { const b = courseUnitProgress(u, state, today).back; return b.state === "waiting" ? [b.opens] : []; }).sort()[0] ?? null;
}

/** The unit where a stage begins for this learner: a goal place first, else the first of the stage (null: no such stage in this build). */
export function courseStart(units: readonly CourseUnit[], stage: CourseStageId, goals: readonly PlaceId[] = []): CourseUnit | null {
  const of = units.filter(u => u.stage === stage);
  return of.find(u => goals.includes(u.place)) ?? of[0] ?? null;
}

/** The YKI skill a step trains; phrases and a form serve all four and train none on their own. */
export const courseStepSkill = (kind: CourseStepKind): YkiSkill | null => kind === "phrases" || kind === "form" ? null : kind;
