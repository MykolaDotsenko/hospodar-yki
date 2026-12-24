/**
 * «Підготовка до YKI»: the learner's own exam day and parts, and which exercise of a part comes next
 * (yki-constructive-alignment, LEARN-02, LEARN-03, MOT-02; research/yki/26 §7).
 *
 * The plan is optional and the learner's own word: a day (an official one or any other) and the parts they take. It adds
 * a countdown and two dates that follow from rules the app already has — a new set returns after seven days, a rehearsal is
 * checked again after fourteen — so the learner can see until when starting one still leaves time for its return. It never
 * says how ready anyone is, never estimates a level, and the exam days come only from the dated OPH evidence.
 */
import { courseTaskDone, type CourseTask } from "./course.ts";
import type { LearnerState } from "./learner.ts";
import { YKI_SKILLS, type YkiSkill } from "./places.ts";

/** `parts` in the fixed order of YKI_SKILLS, never empty: all four when the learner narrowed nothing. */
export interface ExamPlan { date: string | null; parts: YkiSkill[] }
export interface OfficialExamDay { date: string; parts: YkiSkill[]; registration_open: string; registration_close: string }

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ms = (day: string) => { const [y, m, d] = day.split("-").map(Number) as [number, number, number]; return Date.UTC(y, m - 1, d); };
const real = (day: unknown): day is string => typeof day === "string" && DATE.test(day) && new Date(ms(day)).toISOString().slice(0, 10) === day;
const shift = (day: string, days: number) => new Date(ms(day) + days * 864e5).toISOString().slice(0, 10);
/** Whole days from `today` to `day`; negative when it has passed. */
export const daysUntil = (day: string, today: string): number => Math.round((ms(day) - ms(today)) / 864e5);

/** Tolerant reader: an impossible day reads as «no day yet», unknown parts are dropped, none left means all four. */
export function examPlanOf(raw: unknown): ExamPlan | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as { date?: unknown; parts?: unknown }, listed = Array.isArray(r.parts) ? r.parts : [];
  const parts = YKI_SKILLS.filter(s => listed.includes(s)), date = real(r.date) ? r.date : null;
  if (!date && (parts.length === 0 || parts.length === YKI_SKILLS.length)) return null;          // nothing was chosen
  return { date, parts: parts.length ? parts : [...YKI_SKILLS] };
}

/** The parts the learner prepares for: all four without a plan. */
export const examParts = (plan: ExamPlan | null | undefined): YkiSkill[] => plan ? [...plan.parts] : [...YKI_SKILLS];

/** The parts that narrow what the app proposes; null when nothing does: no plan, all four parts, or a day already behind. */
export function planParts(plan: ExamPlan | null | undefined, today: string): YkiSkill[] | null {
  if (!plan || plan.parts.length === YKI_SKILLS.length || (plan.date !== null && daysUntil(plan.date, today) < 0)) return null;
  return [...plan.parts];
}

/** Official days that have not passed, in order. */
export const examDaysAhead = (days: readonly OfficialExamDay[], today: string): OfficialExamDay[] =>
  days.filter(d => daysUntil(d.date, today) >= 0).sort((a, b) => a.date.localeCompare(b.date));
export const registrationOf = (d: OfficialExamDay, today: string): "before" | "open" | "closed" =>
  today < d.registration_open ? "before" : today > d.registration_close ? "closed" : "open";

/** Days after which a new set, and a rehearsal, come back (structuredInput.ts, examPrep.ts). */
export const SET_RETURNS = 7, REHEARSAL_RETURNS = 14;
export interface ExamCountdown {
  daysLeft: number;
  /** The last day on which a new set, or a rehearsal, still returns before the exam; null when that day has passed. */
  lastNewSet: string | null; lastRehearsal: string | null;
}
/** Null without a day; a day that has passed has a negative count and no last days. */
export function examCountdown(plan: ExamPlan | null | undefined, today: string): ExamCountdown | null {
  if (!plan?.date) return null;
  const daysLeft = daysUntil(plan.date, today), last = (n: number) => daysLeft - 1 >= n ? shift(plan.date!, -n - 1) : null;
  return { daysLeft, lastNewSet: last(SET_RETURNS), lastRehearsal: last(REHEARSAL_RETURNS) };
}

/** One step of a part: an exercise with the tasks it holds. */
export interface PartStep { id: string; tasks: CourseTask[] }
export interface PartStepProgress { id: string; done: number; total: number;
  /** Tasks of this step that come back today. */ due: string[]; /** The task to open: due, else the first not done, else null. */ next: string | null }

export function partProgress(steps: readonly PartStep[], state: Pick<LearnerState, "attempts" | "diagnostics" | "archivedDiagnosticIds" | "cards">, dueIds: ReadonlySet<string> = new Set()): PartStepProgress[] {
  return steps.map(s => {
    const open = s.tasks.filter(t => !courseTaskDone(t, state).done), due = s.tasks.filter(t => dueIds.has(t.id)).map(t => t.id);
    return { id: s.id, done: s.tasks.length - open.length, total: s.tasks.length, due, next: due[0] ?? open[0]?.id ?? null };
  });
}

/**
 * The step to take next: what comes back today first; then the steps in turn — the one tried least, in the order of the
 * part — so the learner meets each kind of work before repeating one. Null when nothing new is left.
 */
export function nextPartStep(progress: readonly PartStepProgress[]): PartStepProgress | null {
  const due = progress.find(p => p.due.length > 0);
  if (due) return due;
  const open = progress.filter(p => p.next !== null);
  return open.length ? open.reduce((best, p) => p.done < best.done ? p : best) : null;
}
/** Every step of the part has been tried once: a rehearsal of this part alone now shows something new. */
export const partTried = (progress: readonly PartStepProgress[]): boolean => progress.length > 0 && progress.every(p => p.done > 0 || p.total === 0);

/** Where to go today: the first part with something that came back, then the one with the fewest finished tasks (in exam
 *  order when equal), so the four parts get equal opportunity. Null when no part has anything left. */
export function nextPart(parts: readonly { skill: YkiSkill; progress: readonly PartStepProgress[] }[]): YkiSkill | null {
  const open = parts.filter(p => nextPartStep(p.progress) !== null), done = (p: typeof parts[number]) => p.progress.reduce((n, s) => n + s.done, 0);
  return (open.find(p => p.progress.some(s => s.due.length > 0)) ?? open.reduce<typeof open[number] | null>((best, p) => best && done(best) <= done(p) ? best : p, null))?.skill ?? null;
}
