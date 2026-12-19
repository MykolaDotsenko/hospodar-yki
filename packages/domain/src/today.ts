/**
 * "Сьогодні": one recommended next step with a learner-visible reason (UIO-01 one main action, UIO-08 actionable
 * progress, R06 transparent reasons + manual choice, research #26 order of the learning cycle).
 *
 * Order — what the evidence ranks highest comes first:
 *   1. a delayed 7/14/30 check that is due (independent delayed transfer is the outcome that matters)
 *   2. phrases the learner did not recall last time (spaced retrieval of confirmed problem items)
 *   3. grammar items scheduled for today
 *   4. a later own recall the learner was given at the end of a mission — external source or live voice + photo (the day it named has come)
 *   5. brand-new learner → the short starting diagnostic
 *   6. the skill the learner chose as «фокус навчання» (MODE-05, LEARN-03: an explicit choice, changeable any time);
 *      without a focus, a skill with no practice yet, otherwise the least practised skill (four skills get equal opportunity)
 * Deterministic, explainable, never a level or readiness estimate. The learner can always choose something else.
 */
import { skillTotals, type LearnerState, type Skill } from "./learner.ts";

export type TodayKind = "delayed_check" | "phrase_review" | "grammar_review" | "own_recall" | "diagnostic" | "skill_practice";
export type TodayReason = "due_today" | "missed_last_time" | "scheduled_today" | "named_day" | "start_here" | "never_practised" | "least_practised" | "chosen_focus";
export interface TodayAction { kind: TodayKind; reason: TodayReason; count: number; skill: Skill | null }
export interface TodayInput {
  delayedDue: number; phrasesDue: number; grammarDue: number;
  /** Later own recalls open today (externalRecallsDue + pictureRecallsDue; laterRecall.ts). */
  recallsDue?: number;
  /** Any saved LEARN evidence at all (missions, practice, diagnostic). */
  hasAnyEvidence: boolean;
  practice: Record<Skill, number>;
  /** The learner's own skill focus (goals.ts focusSkill): new practice comes from it instead of the least practised skill. */
  focus?: Skill | null;
}
const SKILL_ORDER: Skill[] = ["reading", "listening", "writing", "speaking"];
const count = (n: number) => (Number.isInteger(n) && n > 0 ? n : 0);

/**
 * Saved answers per skill from ordinary practice; delayed checks (`d7-…`) are a separate signal and not counted here.
 * Answers that left the recent history still count (skillTotals), so a skill trained weeks ago is never «never
 * practised»; one known only by its archived day counts as one.
 */
export function skillPracticeCounts(state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds" | "archivedFirstDiagnostics" | "archivedSkillStartDates">): Record<Skill, number> {
  const t = skillTotals(state);
  const n = (s: Skill) => Math.max(t[s].scored + t[s].ungraded, t[s].practised ? 1 : 0);
  return { reading: n("reading"), listening: n("listening"), writing: n("writing"), speaking: n("speaking") };
}

/** What a due delayed check is about: one of the four skills, or a grammar mission's new sentence. */
export type CheckArea = Skill | "grammar";
export interface DueCheckDay { day: number; areas: CheckArea[] }
const AREA_ORDER: CheckArea[] = [...SKILL_ORDER, "grammar"];

/**
 * The delayed checks open today, grouped by their day (7, 14, 30 after the first answer), so «why now» can name the day
 * and what is checked instead of «7, 14 or 30 days». Inputs are the two queues (skillRetentionQueue,
 * delayedTransferQueue); only open (`due`) entries count. Days ascending, areas in skill order then grammar.
 */
export function dueCheckDays(skills: ReadonlyArray<{ skill: Skill; due: { day: number } | null }>,
  grammar: ReadonlyArray<{ due: { day: number } | null }>): DueCheckDay[] {
  const byDay = new Map<number, Set<CheckArea>>();
  const add = (day: number, area: CheckArea) => { if (!byDay.has(day)) byDay.set(day, new Set()); byDay.get(day)!.add(area); };
  for (const s of skills) if (s.due) add(s.due.day, s.skill);
  for (const g of grammar) if (g.due) add(g.due.day, "grammar");
  return [...byDay.entries()].sort((a, b) => a[0] - b[0])
    .map(([day, areas]) => ({ day, areas: AREA_ORDER.filter(a => areas.has(a)) }));
}

/** Ordered actions; the first is the single primary step, the rest (at most two) are secondary. */
export function todayPlan(input: TodayInput): TodayAction[] {
  const plan: TodayAction[] = [];
  if (count(input.delayedDue)) plan.push({ kind: "delayed_check", reason: "due_today", count: count(input.delayedDue), skill: null });
  if (count(input.phrasesDue)) plan.push({ kind: "phrase_review", reason: "missed_last_time", count: count(input.phrasesDue), skill: null });
  if (count(input.grammarDue)) plan.push({ kind: "grammar_review", reason: "scheduled_today", count: count(input.grammarDue), skill: null });
  if (count(input.recallsDue ?? 0)) plan.push({ kind: "own_recall", reason: "named_day", count: count(input.recallsDue ?? 0), skill: null });
  if (!input.hasAnyEvidence) plan.push({ kind: "diagnostic", reason: "start_here", count: 0, skill: null });
  else if (input.focus && SKILL_ORDER.includes(input.focus))
    plan.push({ kind: "skill_practice", reason: "chosen_focus", count: count(input.practice[input.focus]), skill: input.focus });
  else {
    const never = SKILL_ORDER.find(s => count(input.practice[s]) === 0);
    const least = [...SKILL_ORDER].sort((a, b) => count(input.practice[a]) - count(input.practice[b]) || SKILL_ORDER.indexOf(a) - SKILL_ORDER.indexOf(b))[0]!;
    plan.push(never ? { kind: "skill_practice", reason: "never_practised", count: 0, skill: never }
      : { kind: "skill_practice", reason: "least_practised", count: count(input.practice[least]), skill: least });
  }
  return plan.slice(0, 3);
}
