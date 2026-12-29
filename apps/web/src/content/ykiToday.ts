/**
 * Where the learner's own exam preparation stands today (examPlan.ts): one reading for «Підготовка до YKI» and for the
 * next step on Home, so the two screens never name different parts. Counts and days only — never a forecast or a level.
 */
import { daysUntil, examParts, familiarStep, lastDays, newThisWeek, nextPart, nextPartStep, partProgress, weakLead, YKI_SKILLS, type GoalRecord, type LearnerState, type PartStepProgress, type WeekPace, type YkiSkill } from "@hospodar/domain";
import { formChecksDue } from "./formChecks.ts";
import type { ExamHistoryRecord } from "../storage/examRepository.ts";
import { weakRows, type WeakRow } from "./weakPlaces.ts";
import { partSteps, partTarget, ykiPart, type PartTarget } from "./ykiParts.ts";

/** The finished simulations of this device; null while they are not read. */
export type PrepHistory = readonly Pick<ExamHistoryRecord, "finishedAt" | "focus">[] | null;

export interface PrepToday {
  /** The parts of the learner's plan, then the rest of the exam. */ mine: YkiSkill[]; rest: YkiSkill[];
  progress: Map<YkiSkill, readonly PartStepProgress[]>;
  /** Only known work is offered: the exam is too near for a new exercise to come back before it. `left`: days until then. */ last: boolean; left: number | null;
  /** The day of the plan is behind. */ over: boolean;
  /** New exercises a week for each part, while they are counted, and how many each part has this week. */ pace: WeekPace | undefined; week: Map<YkiSkill, number>;
  /** The part to go to, whether the week's new work is done, and whether something of that part came back today. */
  next: YkiSkill | null; met: boolean; back: boolean;
  /** What cost points and is not over yet, in the order to take it; the one among them that chose `next`, when one did. */ weak: WeakRow[]; lead: WeakRow | null;
}
export const partToday = (skill: YkiSkill, state: LearnerState, due: ReadonlySet<string>, today: string, target?: 4) => partProgress(partSteps(skill), state, due, today, target);

/** The weak place that leads within one part, for its page and its row on the overview; what came back today and the last days' known work go first. */
export const partLead = (weak: readonly WeakRow[], skill: YkiSkill, usual: PartStepProgress | null, familiar: boolean): WeakRow | null =>
  familiar || (usual?.due.length ?? 0) > 0 ? null : weak.find(w => w.skill === skill && w.state !== "rests" && w.task !== null) ?? null;

/** The one exercise a part offers now: what came back today, then a weak place, then the kind tried least; in the last days only known work. */
export interface PartMove { step: PartStepProgress; id: string; because: "back" | "weak" | "last" | "next"; weak: WeakRow | null }
export function partMove(skill: YkiSkill, look: readonly PartStepProgress[], weak: readonly WeakRow[], left: number | null, chosen: WeakRow | null = null): PartMove | null {
  const known = left === null ? null : familiarStep(look, left), usual = known?.step ?? nextPartStep(look), lead = chosen ?? partLead(weak, skill, usual, !!known), at = lead && look.find(s => s.id === lead.step);
  if (lead?.task && at) return { step: at, id: lead.task, because: "weak", weak: lead };
  if (!usual) return null;
  return { step: usual, id: known?.id ?? usual.next ?? partSteps(skill).find(s => s.id === usual.id)!.tasks[0]!.id, because: usual.due.length > 0 ? "back" : known ? "last" : "next", weak: null };
}

export function prepToday(state: LearnerState, goals: GoalRecord | null, today: string, history: PrepHistory = null, due: ReadonlySet<string> = new Set(formChecksDue(state, today).map(f => f.id))): PrepToday {
  const plan = goals?.exam ?? null, mine = examParts(plan).filter(s => ykiPart(s)), rest = YKI_SKILLS.filter(s => ykiPart(s) && !mine.includes(s));
  const progress = new Map([...mine, ...rest].map(s => [s, partToday(s, state, due, today, plan?.target)] as const));
  // The learner's own pace counts new work by week; in the last days before the exam nothing new is planned.
  const last = lastDays(plan, today), left = last ? daysUntil(plan!.date!, today) : null, over = !!plan?.date && daysUntil(plan.date, today) < 0;
  const pace = last || over ? undefined : plan?.pace;
  const week = new Map(mine.map(s => [s, pace ? newThisWeek(partSteps(s), state, today) : 0] as const));
  const usual = nextPart(mine.map(skill => ({ skill, progress: progress.get(skill)!, week: week.get(skill)! })), left), back = usual !== null && progress.get(usual)!.some(s => s.due.length > 0);
  // What came back today goes first. Then a weak place, but not one that had its task today and not a part whose own week is full.
  const weak = weakRows(state, history, today, s => progress.get(s)!), fits = mine.filter(s => !pace || week.get(s)! < pace);
  const lead = back || last || over ? null : weakLead(weak.filter(w => w.task !== null), fits) as WeakRow | null;
  return { mine, rest, progress, last, left, over, pace, week, next: lead?.skill ?? usual, met: !!pace && mine.every(s => week.get(s)! >= pace), back, weak, lead };
}

/** The next step of the preparation as Home offers it. */
export interface PrepMove {
  skill: YkiSkill; step: string;
  target: PartTarget;
  /** The week still asks for work, or the exam is days away: it goes before the course and other new work. */ leads: boolean;
  /** Why this part: something of it came back today, points were lost there, the last days offer only known work, or it has the least done. */ because: "back" | "weak" | "last" | "least";
  weak?: WeakRow;
}
/**
 * Only for a learner who prepares for the exam (a day, a pace or the YKI goal), not after its day, and not when this
 * week's own amount is done: then the course and the other sections have their turn.
 */
export function prepMove(state: LearnerState, goals: GoalRecord | null, today: string, history: PrepHistory = null): PrepMove | null {
  const plan = goals?.exam ?? null;
  if (!plan?.date && !plan?.pace && !goals?.goals.includes("yki")) return null;
  const p = prepToday(state, goals, today, history);
  if (p.over || !p.next || (p.met && !p.back)) return null;
  const m = partMove(p.next, p.progress.get(p.next)!, p.weak, p.left, p.lead);
  if (!m) return null;
  return { skill: p.next, step: m.step.id, target: partTarget(m.step.id, m.id), leads: (m.because !== "weak" && p.last) || !!p.pace, because: m.because === "next" ? "least" : m.because, ...(m.weak ? { weak: m.weak } : {}) };
}
