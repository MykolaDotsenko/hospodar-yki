/**
 * «Путівник»: what to learn after what (LEARN-02, UIO-01, UX-05; methods graduated-task-sequencing, spaced-retrieval).
 *
 * One route through what the app already holds, on the five stages of the course. A stage has three strands that move on
 * together: rules → whole sentences built from these rules → themes where they are read, heard, said and written. The
 * strand that is furthest behind goes next, so a rule is met in a real theme before the next rule comes, and a set of
 * sentences opens only when each of its rules has been met. New words are a small daily portion beside it (dailyWords.ts):
 * they are counted for the stage but never hold it back.
 *
 * What came back today always stands before anything new (today.ts). The order is a design rule — balance of form, input
 * and own output, one new thing at a time — not a measured best path. Nothing is locked, no level of the learner is told
 * and a day off costs nothing. Pure.
 */
import { COURSE_STAGES, courseUnitProgress, type CourseMove, type CourseStageId, type CourseUnit, type CourseUnitProgress } from "./course.ts";
import { RULE_LEVELS, ruleMet, ruleProbe, ruleStatus, type RuleLevel } from "./grammarPath.ts";
import { localDate, type LearnerState, type LocalDate } from "./learner.ts";
import type { PlaceId } from "./places.ts";
import { sentenceStatus } from "./wholeSentences.ts";

/** Which rule levels a stage of the course takes in. */
export const STAGE_LEVELS: Readonly<Record<CourseStageId, readonly RuleLevel[]>> = Object.freeze({ a13: ["A1.3", "A2.1"], a22: ["A2.2"], b1: ["B1"], b1plus: ["B1+"], b21: ["B2.1"] });
export const stageOfLevel = (level: RuleLevel): CourseStageId => COURSE_STAGES.find(s => STAGE_LEVELS[s].includes(level))!;

export const GUIDE_STRANDS = Object.freeze(["rules", "sentences", "themes"] as const);
export type GuideStrand = (typeof GUIDE_STRANDS)[number];
/** Share of a strand after which the stage may be left; the rest of it stays open. */
export const GUIDE_ENOUGH = 0.8;

export interface GuideBank {
  rules: readonly { id: string; level: RuleLevel }[];
  sentences: readonly { id: string; level: RuleLevel; rules: readonly string[] }[];
  units: readonly CourseUnit[];
}
export type GuideMove =
  | { strand: "rules"; id: string }
  | { strand: "sentences"; id: string }
  | { strand: "themes"; move: Extract<CourseMove, { kind: "step" }> };
export interface GuideCount { done: number; of: number }
export interface GuideStage {
  stage: CourseStageId;
  rules: GuideCount; sentences: GuideCount;
  /** Whole themes; `steps` counts the steps inside them. */
  themes: GuideCount & { steps: GuideCount };
  /** The next thing of each strand, null when it has none left (or none open yet). */
  next: Readonly<Record<GuideStrand, GuideMove | null>>;
  /** Every strand is far enough: the next stage may begin. */
  enough: boolean;
}
const share = (c: GuideCount): number => c.of === 0 ? 1 : c.done / c.of;

/** Themes of a stage in the learner's order: the one already begun, then their own goals, then the course order. */
function themeOrder(units: readonly CourseUnitProgress[], goals: readonly PlaceId[]): CourseUnitProgress[] {
  const open = units.filter(p => p.next !== null), rank = (p: CourseUnitProgress) => p.started ? 0 : goals.includes(p.unit.place) ? 1 : 2;
  return open.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).map(x => x.p);
}

export function guideStage(stage: CourseStageId, bank: GuideBank, state: LearnerState, goals: readonly PlaceId[] = [], today: LocalDate = localDate()): GuideStage {
  const levels = STAGE_LEVELS[stage];
  const rules = bank.rules.filter(r => levels.includes(r.level)), sets = bank.sentences.filter(s => levels.includes(s.level));
  const units = bank.units.filter(u => u.stage === stage).map(u => courseUnitProgress(u, state, today));
  const begun = (id: string) => sentenceStatus({ id }, state, today).state !== "new";
  const fresh = rules.filter(r => !ruleMet(r, state));
  const rule = fresh.find(r => ruleProbe(r, state) !== "right" && ruleStatus(r, state, today).state === "new") ?? null;
  const known = new Set(bank.rules.map(r => r.id)), met = (id: string) => !known.has(id) || ruleMet({ id }, state);
  const set = sets.find(s => !begun(s.id) && s.rules.every(met)) ?? null, theme = themeOrder(units, goals)[0] ?? null;
  const counts = {
    rules: { done: rules.length - fresh.length, of: rules.length },
    sentences: { done: sets.filter(s => begun(s.id)).length, of: sets.length },
    themes: { done: units.filter(p => p.next === null).length, of: units.length, steps: { done: units.reduce((n, p) => n + p.complete, 0), of: units.reduce((n, p) => n + p.steps.length, 0) } },
  };
  return { stage, ...counts,
    next: { rules: rule && { strand: "rules", id: rule.id }, sentences: set && { strand: "sentences", id: set.id },
      themes: theme && { strand: "themes", move: { kind: "step", unit: theme.unit, step: theme.next! } } },
    enough: GUIDE_STRANDS.every(s => share(counts[s]) >= GUIDE_ENOUGH) };
}

/**
 * The next new thing of a stage: the strand furthest behind that has something open; equal ones in the order rule →
 * sentences → theme. A theme already begun is finished first: its steps belong together.
 */
export function guideMove(s: GuideStage): GuideMove | null {
  const theme = s.next.themes;
  if (theme?.strand === "themes" && theme.move.step > 0) return theme;
  const behind = GUIDE_STRANDS.filter(k => s.next[k]).sort((a, b) => share(s[a]) - share(s[b]) || GUIDE_STRANDS.indexOf(a) - GUIDE_STRANDS.indexOf(b));
  return behind.length ? s.next[behind[0]!] : null;
}

export interface GuideNow { stages: GuideStage[]; /** The stage the learner is on. */ at: CourseStageId; move: GuideMove | null }
/** The route from the learner's own starting stage: on to the first later stage that is not far enough yet. Earlier ones are never pushed. */
export function guideNow(from: CourseStageId, bank: GuideBank, state: LearnerState, goals: readonly PlaceId[] = [], today: LocalDate = localDate()): GuideNow {
  const stages = COURSE_STAGES.map(s => guideStage(s, bank, state, goals, today)), ahead = stages.slice(COURSE_STAGES.indexOf(from));
  const here = ahead.find(s => !s.enough && guideMove(s)) ?? ahead.find(s => guideMove(s)) ?? ahead.at(-1)!;
  return { stages, at: here.stage, move: guideMove(here) };
}
