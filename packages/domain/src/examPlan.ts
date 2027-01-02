/**
 * «Підготовка до YKI»: the learner's own exam day and parts, and which exercise of a part comes next
 * (yki-constructive-alignment, LEARN-02, LEARN-03, MOT-02; research/yki/26 §7).
 *
 * The plan is optional and the learner's own word: a day (an official one or any other) and the parts they take. It adds
 * a countdown and two dates that follow from rules the app already has — a new set returns after seven days, a rehearsal is
 * checked again after fourteen — so the learner can see until when starting one still leaves time for its return. It never
 * says how ready anyone is, never estimates a level, and the exam days come only from the dated OPH evidence.
 */
import { courseTaskDone, courseTaskLastRun, type CourseTask } from "./course.ts";
import { localDate, type LearnerState } from "./learner.ts";
import { YKI_SKILLS, type YkiSkill } from "./places.ts";

/** How many new exercises a week the learner wants for each part: their own choice, never proposed as enough. */
export const WEEK_PACES = Object.freeze([1, 2, 3] as const);
export type WeekPace = typeof WEEK_PACES[number];
/** `parts` in the fixed order of YKI_SKILLS, never empty: all four when the learner narrowed nothing. No `pace`: nothing is counted by week.
 *  `target`: the learner needs level 4, so the harder kinds of exercise come in turn with the others. Their word, never the app's estimate.
 *  `purpose`: the certificate is for Finnish citizenship, where two parts are enough if they make an accepted pair. */
export interface ExamPlan { date: string | null; parts: YkiSkill[]; pace?: WeekPace; target?: 4; purpose?: "citizenship" }
export interface OfficialExamDay { date: string; parts: YkiSkill[]; registration_open: string; registration_close: string }

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ms = (day: string) => { const [y, m, d] = day.split("-").map(Number) as [number, number, number]; return Date.UTC(y, m - 1, d); };
const real = (day: unknown): day is string => typeof day === "string" && DATE.test(day) && new Date(ms(day)).toISOString().slice(0, 10) === day;
const shift = (day: string, days: number) => new Date(ms(day) + days * 864e5).toISOString().slice(0, 10);
/** Whole days from `today` to `day`; negative when it has passed. */
export const daysUntil = (day: string, today: string): number => Math.round((ms(day) - ms(today)) / 864e5);

/** How long a reading of the official pages is trusted without a reminder. */
export const FACTS_FRESH_DAYS = 60;
/** YKI-FID-10: a check is old after two months, or once the first exam day it was read before has passed — the pages may say more by then. */
export const factsOld = (checkedOn: string, firstExamDay: string, today: string): boolean =>
  daysUntil(today, checkedOn) > FACTS_FRESH_DAYS || (checkedOn <= firstExamDay && today > firstExamDay);

/** Tolerant reader: an impossible day reads as «no day yet», unknown parts are dropped, none left means all four. */
export function examPlanOf(raw: unknown): ExamPlan | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as { date?: unknown; parts?: unknown; pace?: unknown; target?: unknown; purpose?: unknown }, listed = Array.isArray(r.parts) ? r.parts : [];
  const parts = YKI_SKILLS.filter(s => listed.includes(s)), date = real(r.date) ? r.date : null, pace = WEEK_PACES.find(p => p === r.pace), target = r.target === 4, citizen = r.purpose === "citizenship";
  if (!date && !pace && !target && !citizen && (parts.length === 0 || parts.length === YKI_SKILLS.length)) return null;          // nothing was chosen
  return { date, parts: parts.length ? parts : [...YKI_SKILLS], ...(pace ? { pace } : {}), ...(target ? { target: 4 as const } : {}), ...(citizen ? { purpose: "citizenship" as const } : {}) };
}

/** The parts the learner prepares for: all four without a plan. */
export const examParts = (plan: ExamPlan | null | undefined): YkiSkill[] => plan ? [...plan.parts] : [...YKI_SKILLS];

/** Two parts that the Finnish Immigration Service takes together as proof of the language; the list itself is dated evidence kept with its source. */
export type PartPair = readonly [YkiSkill, YkiSkill];
/** The accepted pairs that can be taken on a day with these parts. */
export const pairsWithin = (pairs: readonly PartPair[], held: readonly YkiSkill[]): PartPair[] => pairs.filter(p => p.every(s => held.includes(s)));
/** The pair that these parts are, no more and no less; null when they are another set. */
export const pairOf = (pairs: readonly PartPair[], parts: readonly YkiSkill[]): PartPair | null => parts.length === 2 ? pairsWithin(pairs, parts)[0] ?? null : null;
/** The parts that would complete a pair with one of these; empty when a pair is already among them, so nothing is missing. */
export const pairNeeds = (pairs: readonly PartPair[], parts: readonly YkiSkill[]): YkiSkill[] => pairsWithin(pairs, parts).length > 0 ? []
  : YKI_SKILLS.filter(s => !parts.includes(s) && pairs.some(p => p.includes(s) && p.some(x => parts.includes(x))));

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

type Evidence = Pick<LearnerState, "attempts" | "diagnostics" | "archivedDiagnosticIds" | "cards">;
/** One step of a part: an exercise with the tasks it holds. `size`: so many tasks are done in one sitting (a series of five situations).
 *  `level`: made for what level 4 asks beyond level 3. */
export interface PartStep { id: string; tasks: CourseTask[]; size?: number; level?: 4 }
export interface PartStepProgress { id: string; done: number; total: number;
  /** Tasks of this step that come back today. */ due: string[]; /** The task to open: due, else the first not done, else null. */ next: string | null;
  /** Finished tasks, the one run longest ago first (`on` is empty when that day is no longer known), without those of today.
   *  `again`: opening it is a new run; a finished set of cards only shows its texts and keys once more. */ known: { id: string; on: string; again: boolean }[];
  /** Harder than the learner said they need: open to all, but proposed only after everything else. */ extra: boolean }

export function partProgress(steps: readonly PartStep[], state: Evidence, dueIds: ReadonlySet<string> = new Set(), today: string = localDate(), target?: 4): PartStepProgress[] {
  return steps.map(s => {
    const open = s.tasks.filter(t => !courseTaskDone(t, state).done), due = s.tasks.filter(t => dueIds.has(t.id)).map(t => t.id);
    // A series picks its own situations, so no single one of them can be asked for again.
    const known = s.size ? [] : s.tasks.filter(t => !open.includes(t)).map(t => ({ id: t.id, on: courseTaskLastRun(t, state), again: t.store !== "cards" })).filter(t => t.on < today).sort((a, b) => a.on.localeCompare(b.on));
    return { id: s.id, done: s.tasks.length - open.length, total: s.tasks.length, due, next: due[0] ?? open[0]?.id ?? null, known, extra: s.level === 4 && target !== 4 };
  });
}

/**
 * The step to take next: what comes back today first; then the steps in turn — the one tried least, in the order of the
 * part — so the learner meets each kind of work before repeating one. The harder kinds take their turn when the learner
 * needs level 4, and otherwise come last. Null when nothing new is left.
 */
export function nextPartStep(progress: readonly PartStepProgress[]): PartStepProgress | null {
  const due = progress.find(p => p.due.length > 0);
  if (due) return due;
  const left = progress.filter(p => p.next !== null), usual = left.filter(p => !p.extra), open = usual.length ? usual : left;
  return open.length ? open.reduce((best, p) => p.done < best.done ? p : best) : null;
}
/** Every step of the part has been tried once: a rehearsal of this part alone now shows something new. */
export const partTried = (progress: readonly PartStepProgress[]): boolean => progress.length > 0 && progress.every(p => p.done > 0 || p.total === 0 || p.extra);

/** In the last days before the exam: what came back, then a known task to do again (the longest unseen first), then a
 *  finished set to look through — `turn` (the days left) gives another one every day, because looking leaves no trace.
 *  Null when the learner has finished nothing yet, or everything was done today. */
export function familiarStep(progress: readonly PartStepProgress[], turn = 0): { step: PartStepProgress; id: string; due: boolean } | null {
  const due = progress.find(p => p.due.length > 0);
  if (due) return { step: due, id: due.due[0]!, due: true };
  const all = progress.flatMap(step => step.known.map(k => ({ step, ...k }))), again = all.filter(k => k.again).sort((a, b) => a.on.localeCompare(b.on));
  const pick = again[0] ?? all[turn % (all.length || 1)];
  return pick ? { step: pick.step, id: pick.id, due: false } : null;
}

/**
 * «Цей тиждень» (MOT-02, MOT-04, LEARN-02): Monday to Sunday, and how many NEW exercises of each part were finished in it.
 * Only the pace the learner chose is compared with it. A week that ends takes its count with it: nothing is carried over,
 * no earlier week is shown, and there is no word for a week with little in it. Repeats are not counted, because they come by their own dates.
 */
export function weekOf(today: string): { from: string; to: string } {
  const from = shift(today, -((new Date(ms(today)).getUTCDay() + 6) % 7));
  return { from, to: shift(from, 6) };
}
export function newThisWeek(steps: readonly PartStep[], state: Evidence, today: string): number {
  const { from, to } = weekOf(today);
  return steps.reduce((n, s) => n + Math.ceil(s.tasks.filter(t => { const d = courseTaskDone(t, state); return d.done && d.on !== null && d.on >= from && d.on <= to; }).length / (s.size ?? 1)), 0);
}
/** The exam is so near that a new exercise no longer returns before it: only known work is offered. */
export const lastDays = (plan: ExamPlan | null | undefined, today: string): boolean => {
  const c = examCountdown(plan, today);
  return !!c && c.daysLeft >= 0 && c.lastNewSet === null;
};
/** How many new exercises of one part a pace gives from this week to the last week in which one may start; null without a day ahead. */
export function newUntilExam(date: string | null, pace: number, today: string): number | null {
  const last = examCountdown(date ? { date, parts: [...YKI_SKILLS] } : null, today)?.lastNewSet;
  return last ? (daysUntil(weekOf(last).from, weekOf(today).from) / 7 + 1) * pace : null;
}

export interface PartToday { skill: YkiSkill; progress: readonly PartStepProgress[]; /** New exercises finished this week. */ week?: number }
/** Where to go today: the first part with something that came back, then the one with the fewest new exercises this week
 *  and, when equal, the fewest finished tasks (in exam order), so the four parts get equal opportunity. In the last days
 *  before the exam (`daysLeft` given): the parts with known work take turns, another one every day. Null when no part has anything left. */
export function nextPart(parts: readonly PartToday[], daysLeft: number | null = null): YkiSkill | null {
  const back = parts.find(p => p.progress.some(s => s.due.length > 0));
  if (back) return back.skill;
  const known = daysLeft === null ? [] : parts.filter(p => familiarStep(p.progress) !== null);
  if (known.length) return known[(known.length - daysLeft! % known.length) % known.length]!.skill;
  const done = (p: PartToday) => p.progress.reduce((n, s) => n + s.done, 0), key = (p: PartToday) => [p.week ?? 0, done(p)] as const;
  return parts.filter(p => nextPartStep(p.progress) !== null)
    .reduce<PartToday | null>((best, p) => { if (!best) return p; const [a, b] = key(best), [c, d] = key(p); return c < a || (c === a && d < b) ? p : best; }, null)?.skill ?? null;
}
