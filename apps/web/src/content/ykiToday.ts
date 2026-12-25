/**
 * Where the learner's own exam preparation stands today (examPlan.ts): one reading for «Підготовка до YKI» and for the
 * next step on Home, so the two screens never name different parts. Counts and days only — never a forecast or a level.
 */
import { daysUntil, examParts, familiarStep, lastDays, newThisWeek, nextPart, nextPartStep, partProgress, YKI_SKILLS, type GoalRecord, type LearnerState, type PartStepProgress, type WeekPace, type YkiSkill } from "@hospodar/domain";
import { formChecksDue } from "./formChecks.ts";
import { partSteps, partTarget, ykiPart, type PartTarget } from "./ykiParts.ts";

export interface PrepToday {
  /** The parts of the learner's plan, then the rest of the exam. */ mine: YkiSkill[]; rest: YkiSkill[];
  progress: Map<YkiSkill, readonly PartStepProgress[]>;
  /** Only known work is offered: the exam is too near for a new exercise to come back before it. `left`: days until then. */ last: boolean; left: number | null;
  /** The day of the plan is behind. */ over: boolean;
  /** New exercises a week for each part, while they are counted, and how many each part has this week. */ pace: WeekPace | undefined; week: Map<YkiSkill, number>;
  /** The part to go to, whether the week's new work is done, and whether something of that part came back today. */
  next: YkiSkill | null; met: boolean; back: boolean;
}
export const partToday = (skill: YkiSkill, state: LearnerState, due: ReadonlySet<string>, today: string, target?: 4) => partProgress(partSteps(skill), state, due, today, target);

export function prepToday(state: LearnerState, goals: GoalRecord | null, today: string, due: ReadonlySet<string> = new Set(formChecksDue(state, today).map(f => f.id))): PrepToday {
  const plan = goals?.exam ?? null, mine = examParts(plan).filter(s => ykiPart(s)), rest = YKI_SKILLS.filter(s => ykiPart(s) && !mine.includes(s));
  const progress = new Map([...mine, ...rest].map(s => [s, partToday(s, state, due, today, plan?.target)] as const));
  // The learner's own pace counts new work by week; in the last days before the exam nothing new is planned.
  const last = lastDays(plan, today), left = last ? daysUntil(plan!.date!, today) : null, over = !!plan?.date && daysUntil(plan.date, today) < 0;
  const pace = last || over ? undefined : plan?.pace;
  const week = new Map(mine.map(s => [s, pace ? newThisWeek(partSteps(s), state, today) : 0] as const));
  const next = nextPart(mine.map(skill => ({ skill, progress: progress.get(skill)!, week: week.get(skill)! })), left);
  return { mine, rest, progress, last, left, over, pace, week, next, met: !!pace && mine.every(s => week.get(s)! >= pace),
    back: next !== null && progress.get(next)!.some(s => s.due.length > 0) };
}

/** The next step of the preparation as Home offers it. */
export interface PrepMove {
  skill: YkiSkill; step: string;
  /** Null for a part not begun: its page comes first, with what the exam asks there. */ target: PartTarget | null;
  /** The week still asks for work, or the exam is days away: it goes before the course and other new work. */ leads: boolean;
  /** Why this part: something of it came back today, the last days offer only known work, or it has the least done. */ because: "back" | "last" | "least";
}
/**
 * Only for a learner who prepares for the exam (a day, a pace or the YKI goal), not after its day, and not when this
 * week's own amount is done: then the course and the other sections have their turn.
 */
export function prepMove(state: LearnerState, goals: GoalRecord | null, today: string): PrepMove | null {
  const plan = goals?.exam ?? null;
  if (!plan?.date && !plan?.pace && !goals?.goals.includes("yki")) return null;
  const p = prepToday(state, goals, today);
  if (p.over || !p.next || (p.met && !p.back)) return null;
  const look = p.progress.get(p.next)!, known = p.left === null ? null : familiarStep(look, p.left), step = known?.step ?? nextPartStep(look);
  if (!step) return null;
  const id = known?.id ?? step.next ?? partSteps(p.next).find(s => s.id === step.id)!.tasks[0]!.id;
  return { skill: p.next, step: step.id, target: look.every(s => s.done === 0) ? null : partTarget(step.id, id), leads: p.last || !!p.pace,
    because: step.due.length > 0 ? "back" : p.last ? "last" : "least" };
}
