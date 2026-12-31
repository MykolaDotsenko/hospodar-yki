/**
 * "Сьогодні": one recommended next step with a learner-visible reason (UIO-01 one main action, UIO-08 actionable
 * progress, R06 transparent reasons + manual choice, research #26 order of the learning cycle).
 *
 * Order — what the evidence ranks highest comes first:
 *   1. a delayed 7/14/30 check that is due (independent delayed transfer is the outcome that matters)
 *   2. words of the learner's own dictionary whose day has come (ownWords.ts: spaced retrieval of what they chose themselves),
 *      then phrases they did not recall last time
 *   3. grammar items scheduled for today
 *   4. a form the learner worked out a week ago, now on new sentences and without the rule (corpusDiscovery.ts, structuredInput.ts)
 *   5. a later own recall the learner was given at the end of a mission — external source or live voice + photo (the day it named has come)
 *   6. another photo of a place described a week ago (pictureRepeat.ts)
 *   7. a course unit finished a week ago comes back with a new situation (course.ts; only while the learner follows the course)
 *   8. what the learner left unfinished in the last week (COG-11): before anything new, after everything whose day has come
 *   9. the next step of the learner's own exam preparation, while its week still asks for work (examPlan.ts); otherwise it
 *      stands behind the course or the focus, which are the learner's explicit choices too
 *  10. while the learner follows «Путівник» (guide.ts): the new words of this day, then the next step of the route — it stands in place of 10–12;
 *      the next step of the course, while the learner follows it (LEARN-02: an explicit choice, like the focus below)
 *  11. brand-new learner → the short starting diagnostic
 *  12. without the course and without an exam step: the skill the learner chose as «фокус навчання» (MODE-05, LEARN-03, changeable any time);
 *      with two or three skills chosen, the one of them whose turn it is;
 *      without a focus, a skill with no practice yet, otherwise the least practised skill (four skills get equal opportunity;
 *      only the parts of the learner's own exam plan, when they take fewer than four)
 * Deterministic, explainable, never a level or readiness estimate. The learner can always choose something else.
 */
import { skillTotals, type LearnerState, type Skill } from "./learner.ts";
import type { SkillTurn, TurnReason } from "./skillTurn.ts";

export type TodayKind = "delayed_check" | "word_review" | "phrase_review" | "grammar_review" | "form_check" | "own_recall" | "photo_repeat" | "course_return" | "resume" | "prep_step" | "course_step" | "guide_words" | "guide_step" | "diagnostic" | "skill_practice";
export type TodayReason = "due_today" | "missed_last_time" | "scheduled_today" | "named_day" | "week_later" | "left_open" | "exam_day" | "chosen_course" | "chosen_guide" | "start_here" | TurnReason | "chosen_focus";
/** `turn`: the numbers behind the choice of a skill, for the reason on the screen. */
export interface TodayAction { kind: TodayKind; reason: TodayReason; count: number; skill: Skill | null; turn?: SkillTurn }
export interface TodayInput {
  delayedDue: number; phrasesDue: number; grammarDue: number;
  /** Words of «Мій словник» due today: own entries and words marked in texts (ownWords.ts wordsDue). `phrasesDue` leaves them out. */
  wordsDue?: number;
  /** Later own recalls open today (externalRecallsDue + pictureRecallsDue; laterRecall.ts). */
  recallsDue?: number;
  /** Places whose photo mission comes back today with another photo (pictureRepeatsDue). */
  photoRepeatsDue?: number;
  /** Any saved LEARN evidence at all (missions, practice, diagnostic). */
  hasAnyEvidence: boolean;
  /** Whose turn it is, first to last (skillTurn.ts skillTurns). */
  turns: readonly SkillTurn[];
  /** The learner's own skill focus (goals.ts focusSkill): new practice comes from it instead of the skill whose turn it is. */
  focus?: Skill | null;
  /** Two or three skills of the learner's own choice (goals.ts focusMix): new practice comes from the one of them whose turn it is. */
  mix?: readonly Skill[] | null;
  /** The YKI parts the learner prepares for (examPlan.ts): new practice comes from these only. Left out or empty: all four. */
  parts?: readonly Skill[];
  /** Form sets whose seven-day check on new sentences is open today (structuredInput.ts, corpusDiscovery.ts). */
  formChecksDue?: number;
  /** The course the learner follows (goals.ts followedCourse): how many of its returns are open and whether a step is left. */
  course?: { returnsDue: number; hasStep: boolean } | null;
  /** «Путівник» while it leads (guide.ts): new words still open today, and whether a next step is left. */
  guide?: { newWords: number; hasStep: boolean } | null;
  /** A lesson left unfinished on this device lately (leftOpen). `diagnostic`: it is the starting diagnostic itself. */
  unfinished?: { diagnostic: boolean } | null;
  /** The next step of the learner's own exam preparation; `leads`: this week's work is not done yet, or the exam is days away. */
  prep?: { leads: boolean } | null;
}
/** Days an unfinished lesson stays on Home. Older ones wait in their own lists: Home is about today, not a pile of debts. */
export const LEFT_OPEN_DAYS = 7;
/** The latest of the lessons left unfinished within that time (by the moment it was last saved), or null. */
export function leftOpen<T extends { savedAt: string }>(drafts: readonly T[], now: Date = new Date()): T | null {
  const from = now.getTime() - LEFT_OPEN_DAYS * 86_400_000;
  return drafts.filter(d => Date.parse(d.savedAt) >= from).reduce<T | null>((last, d) => (!last || Date.parse(d.savedAt) > Date.parse(last.savedAt) ? d : last), null);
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
  if (count(input.wordsDue ?? 0)) plan.push({ kind: "word_review", reason: "scheduled_today", count: count(input.wordsDue ?? 0), skill: null });
  if (count(input.phrasesDue)) plan.push({ kind: "phrase_review", reason: "missed_last_time", count: count(input.phrasesDue), skill: null });
  if (count(input.grammarDue)) plan.push({ kind: "grammar_review", reason: "scheduled_today", count: count(input.grammarDue), skill: null });
  if (count(input.formChecksDue ?? 0)) plan.push({ kind: "form_check", reason: "week_later", count: count(input.formChecksDue ?? 0), skill: null });
  if (count(input.recallsDue ?? 0)) plan.push({ kind: "own_recall", reason: "named_day", count: count(input.recallsDue ?? 0), skill: null });
  if (count(input.photoRepeatsDue ?? 0)) plan.push({ kind: "photo_repeat", reason: "week_later", count: count(input.photoRepeatsDue ?? 0), skill: null });
  if (input.course && count(input.course.returnsDue)) plan.push({ kind: "course_return", reason: "week_later", count: count(input.course.returnsDue), skill: null });
  const resume: TodayAction | null = input.unfinished ? { kind: "resume", reason: "left_open", count: 1, skill: null } : null;
  const prep: TodayAction | null = input.prep ? { kind: "prep_step", reason: "exam_day", count: 0, skill: null } : null;
  if (resume) plan.push(resume);
  const guideLeads = !!input.guide && (input.guide.hasStep || count(input.guide.newWords) > 0);
  const courseLeads = !guideLeads && !!input.course?.hasStep, prepFirst = !!prep && input.prep!.leads && input.hasAnyEvidence;
  if (prepFirst) plan.push(prep);
  if (guideLeads && count(input.guide!.newWords)) plan.push({ kind: "guide_words", reason: "chosen_guide", count: count(input.guide!.newWords), skill: null });
  if (guideLeads && input.guide!.hasStep) plan.push({ kind: "guide_step", reason: "chosen_guide", count: 0, skill: null });
  if (courseLeads) plan.push({ kind: "course_step", reason: "chosen_course", count: 0, skill: null });
  if (guideLeads) { /* the guide decides what comes next */ }
  else if (!input.hasAnyEvidence) { if (!input.unfinished?.diagnostic) plan.push({ kind: "diagnostic", reason: "start_here", count: 0, skill: null }); }
  else if (courseLeads) { /* the course decides which skill comes next */ }
  else if (input.focus && SKILL_ORDER.includes(input.focus))
    plan.push({ kind: "skill_practice", reason: "chosen_focus", count: 0, skill: input.focus });
  else if (!prep || input.mix?.length) {                              // an own choice of skills is explicit, like one skill: it stands before the exam step
    const from = input.mix?.length ? input.mix : input.parts, turn = input.turns.find(t => from?.includes(t.skill)) ?? input.turns[0];
    if (turn) plan.push({ kind: "skill_practice", reason: turn.reason, count: turn.days, skill: turn.skill, turn });
  }
  if (prep && !prepFirst) plan.push(prep);
  // However much has come back today, the way into the lesson left in the middle stays on the page.
  return resume && plan.indexOf(resume) > 2 ? [...plan.slice(0, 2), resume] : plan.slice(0, 3);
}
