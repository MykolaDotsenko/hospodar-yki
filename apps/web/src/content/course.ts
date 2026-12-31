/**
 * «Курс за темами» (LEARN-02, AC-03): learning/plans/course-v1.json joined to the LEARN pools of this build. The plan only
 * names items; what they are, whether they are finished and how they open comes from their own banks, so the course can
 * never show an EXAM item, an editor-withheld one in a release build, or a task that does not exist. A missing item is
 * left out of its step (a release build); a step or a unit with nothing left is left out too.
 */
import { tagLabel } from "./workshop.ts";
import { courseMoves, courseStepSkill, REVIEW_COST, type CourseCandidate, type CourseKit, type CourseMove, type CoursePosition, type CourseStageId, type CourseStep, type CourseStepKind, type CourseTask, type CourseUnit, type LearnerState,
  type PlaceId, type PlanItem, type YkiSkill, courseTaskDone } from "@hospodar/domain";
import plan from "../../../../learning/plans/course-v1.json";
import { learnerPool } from "./release.ts";
import { sessionTasks } from "./session.ts";
import { exercises } from "./cloze.ts";
import { practiceCards } from "./practice.ts";
import { inputSets } from "./structuredInput.ts";
import { linkSets } from "./linkIdeas.ts";
import { nearNames } from "./nearSets.ts";
import { partsSets } from "./wordParts.ts";
import { wordSets } from "./stemForms.ts";
import { discoverySets } from "./corpusDiscovery.ts";
import { briefSets } from "./briefs.ts";
import { toldSets } from "./toldStories.ts";
import { callSets } from "./phoneCalls.ts";
import { dealSets } from "./deals.ts";
import { writingTasks } from "./examTasks.ts";
import { letterSets } from "./letterPhrases.ts";
import { generalSets } from "./ownToGeneral.ts";
import { speakingTasks } from "./speakingTasks.ts";
import { twiceSets } from "./listenTwice.ts";
import { packSets } from "./severalTexts.ts";
import { viewSets } from "./twoViews.ts";
import { thoughtSets } from "./thoughtLine.ts";
import { realThemes } from "./realFinnish.ts";
import { fastSets } from "./fastSpeech.ts";
import { stanceSets } from "./stance.ts";
import { listenerSets } from "./twoListeners.ts";
import { timedPlanMinutes, timedSets } from "./timedTraining.ts";
import { voiceSets } from "./voiceSentences.ts";
import { pictureMissions, missionTitle } from "./pictureMissions.ts";

type StoredUnit = { id: string; stage: CourseStageId; place: PlaceId; goal_uk: string; steps: { kind: CourseStepKind; ids: string[] }[]; return_id: string };
type StoredStage = { id: CourseStageId; title: string; about_uk: string };
export const courseStages = (plan as unknown as { stages: StoredStage[] }).stages;
const stored = learnerPool((plan as unknown as { items: StoredUnit[] }).items);

export type CourseView = "mission" | "reading" | "longread" | "listening" | "writing" | "dialogue" | "practice" | "meaning" | "discovery" | "rules" | "voices" | "briefs" | "told" | "calls" | "deals" | "tasktext" | "letter" | "general" | "taskspeak" | "twice" | "packs" | "views" | "thought" | "real" | "fast" | "stance" | "listeners" | "timed" | "pictures";
/** One task of the course as the learner meets it: where it opens and what it is called. */
export interface CourseTaskInfo extends CourseTask { view: CourseView; title: string; lang: "fi" | "uk"; minutes: number; skill: YkiSkill | null }

/** Editorial estimates in minutes, shown as «≈» (not measured), like the ones of the session plan. */
const SENTENCE_MINUTES = 4, NEAR_MINUTES = 5, CARD_MINUTES = 10, SET_MINUTES = 8, LINK_MINUTES = 12, PHOTO_MINUTES = 8, TOLD_MINUTES = 15, CALL_MINUTES = 12, DEAL_MINUTES = 12, LISTENER_MINUTES = 12, TASK_MINUTES = 20, LETTER_MINUTES = 15, GENERAL_MINUTES = 15, SAY_MINUTES = 12, TWICE_MINUTES = 10, PACK_TASK_MINUTES = 25, VIEWS_MINUTES = 20, THOUGHT_MINUTES = 20, REAL_MINUTES = 15, FAST_MINUTES = 15, STANCE_MINUTES = 12;
function resolve(id: string): CourseTaskInfo | null {
  const t = sessionTasks.find(x => x.id === id);
  if (t) return { id, store: "diagnostics", evidence: t.donePrefix ?? t.prefix, view: t.view, title: t.title_fi, lang: "fi", minutes: t.minutes, skill: t.skill };
  const card = practiceCards.find(c => c.id === id);
  if (card) {
    const phrase = card.kind === "chunk", line = card.prompt[0];
    return { id, store: "diagnostics", evidence: `${id}-transfer`, view: "practice", title: line?.text ?? "", lang: line?.lang === "fi" ? "fi" : "uk",
      minutes: phrase ? REVIEW_COST.phrase : CARD_MINUTES, skill: phrase ? null : card.attemptSkill === "writing" ? "writing" : "speaking" };
  }
  const input = inputSets.find(s => s.id === id) ?? wordSets.find(s => s.id === id) ?? linkSets.find(s => s.id === id) ?? partsSets.find(s => s.id === id), set = input ?? discoverySets.find(s => s.id === id);
  if (partsSets.some(s => s.id === id)) return { id, store: "cards", evidence: id, view: "meaning", title: set!.title_uk, lang: "uk", minutes: SET_MINUTES, skill: null };
  if (linkSets.some(s => s.id === id)) return { id, store: "cards", evidence: id, view: "meaning", title: set!.title_uk, lang: "uk", minutes: LINK_MINUTES, skill: null };
  if (set) return { id, store: "cards", evidence: id, view: input ? "meaning" : "discovery", title: set.title_uk, lang: "uk", minutes: SET_MINUTES, skill: null };
  const near = nearNames.find(s => s.id === id);
  if (near) return { id, store: "cards", evidence: id, view: "rules", title: near.title_uk, lang: "uk", minutes: NEAR_MINUTES, skill: null };
  const voices = voiceSets.find(s => s.id === id);
  if (voices) return { id, store: "cards", evidence: id, view: "voices", title: voices.title_uk, lang: "uk", minutes: SET_MINUTES, skill: "listening" };
  const briefs = briefSets.find(s => s.id === id);
  if (briefs) return { id, store: "cards", evidence: id, view: "briefs", title: briefs.title_uk, lang: "uk", minutes: SET_MINUTES, skill: "listening" };
  const told = toldSets.find(s => s.id === id);
  const asked = writingTasks.find(s => s.id === id);
  if (asked) return { id, store: "cards", evidence: id, view: "tasktext", title: asked.title_uk, lang: "uk", minutes: TASK_MINUTES, skill: "writing" };
  const letter = letterSets.find(s => s.id === id);
  if (letter) return { id, store: "cards", evidence: id, view: "letter", title: letter.title_uk, lang: "uk", minutes: LETTER_MINUTES, skill: "writing" };
  const general = generalSets.find(s => s.id === id);
  if (general) return { id, store: "cards", evidence: id, view: "general", title: general.title_uk, lang: "uk", minutes: GENERAL_MINUTES, skill: "writing" };
  const spoken = speakingTasks.find(s => s.id === id);
  if (spoken) return { id, store: "cards", evidence: id, view: "taskspeak", title: spoken.title_uk, lang: "uk", minutes: SAY_MINUTES, skill: "speaking" };
  const twice = twiceSets.find(s => s.id === id);
  if (twice) return { id, store: "cards", evidence: id, view: "twice", title: twice.title_uk, lang: "uk", minutes: TWICE_MINUTES, skill: "listening" };
  const several = packSets.find(s => s.id === id);
  if (several) return { id, store: "cards", evidence: id, view: "packs", title: several.title_uk, lang: "uk", minutes: PACK_TASK_MINUTES, skill: "reading" };
  const fast = fastSets.find(s => s.id === id);
  if (fast) return { id, store: "cards", evidence: id, view: "fast", title: fast.title_uk, lang: "uk", minutes: FAST_MINUTES, skill: "listening" };
  const stance = stanceSets.find(s => s.id === id);
  if (stance) return { id, store: "cards", evidence: id, view: "stance", title: stance.title_uk, lang: "uk", minutes: STANCE_MINUTES, skill: "listening" };
  const timed = timedSets.find(s => s.id === id);
  if (timed) return { id, store: "cards", evidence: id, view: "timed", title: timed.title_uk, lang: "uk", minutes: timedPlanMinutes(timed), skill: timed.skill };
  const listeners = listenerSets.find(s => s.id === id);
  if (listeners) return { id, store: "cards", evidence: id, view: "listeners", title: listeners.title_uk, lang: "uk", minutes: LISTENER_MINUTES, skill: "speaking" };
  const views = viewSets.find(s => s.id === id);
  if (views) return { id, store: "cards", evidence: id, view: "views", title: views.title_uk, lang: "uk", minutes: VIEWS_MINUTES, skill: "reading" };
  const real = realThemes.find(s => s.id === id);
  if (real) return { id, store: "cards", evidence: id, view: "real", title: real.title_uk, lang: "uk", minutes: REAL_MINUTES, skill: "listening" };
  const thought = thoughtSets.find(s => s.id === id);
  if (thought) return { id, store: "cards", evidence: id, view: "thought", title: thought.title_uk, lang: "uk", minutes: THOUGHT_MINUTES, skill: "reading" };
  const phone = callSets.find(s => s.id === id);
  if (phone) return { id, store: "cards", evidence: id, view: "calls", title: phone.title_uk, lang: "uk", minutes: CALL_MINUTES, skill: "speaking" };
  const deal = dealSets.find(s => s.id === id);
  if (deal) return { id, store: "cards", evidence: id, view: "deals", title: deal.title_uk, lang: "uk", minutes: DEAL_MINUTES, skill: "speaking" };
  if (told) return { id, store: "cards", evidence: id, view: "told", title: told.title_uk, lang: "uk", minutes: TOLD_MINUTES, skill: "speaking" };
  const sentence = exercises.find(e => e.id === id);
  if (sentence) { const name = tagLabel(sentence.grammar_tag ?? "граматика"); return { id, store: "cards", evidence: id, view: "mission", title: name.text, lang: name.lang, minutes: SENTENCE_MINUTES, skill: null }; }
  const photo = pictureMissions.find(m => m.lesson.lesson_id === id);
  if (photo) return { id, store: "diagnostics", evidence: `${id}-transfer`, view: "pictures", title: missionTitle(photo), lang: "uk", minutes: PHOTO_MINUTES, skill: "speaking" };
  return null;
}
/** Any LEARN task by its id, whether the course names it or not («Підготовка до YKI» asks for them too). */
export const taskById = (id: string): CourseTaskInfo | null => resolve(id);
const infos = new Map<string, CourseTaskInfo>();
/** The plan's ids this build has no task for: none in a beta build (course.test.ts). */
export const courseMissing: string[] = [];
const use = (id: string): CourseTask[] => {
  const info = resolve(id);
  if (!info) { courseMissing.push(id); return []; }
  infos.set(id, info);
  return [{ id, store: info.store, evidence: info.evidence }];
};
export const courseUnits: readonly CourseUnit[] = stored.map(u => ({ id: u.id, stage: u.stage, place: u.place,
  steps: u.steps.map(s => ({ kind: s.kind, tasks: s.ids.flatMap(use) })).filter(s => s.tasks.length > 0), back: use(u.return_id)[0] ?? null }))
  .filter(u => u.steps.length > 0);
/** A task of the course, or an extra one it offers (courseMore.ts). */
export const courseTask = (id: string): CourseTaskInfo => infos.get(id) ?? resolve(id)!;
export const courseUnit = (id: string | null | undefined): CourseUnit | null => courseUnits.find(u => u.id === id) ?? null;
export const courseGoal = (id: string): string => stored.find(u => u.id === id)?.goal_uk ?? "";
export const courseStage = (id: CourseStageId): StoredStage => courseStages.find(s => s.id === id)!;
/** Minutes of a step's tasks still to do (all of them when `state` is left out). */
export const courseStepMinutes = (s: CourseStep, state?: LearnerState): number =>
  s.tasks.filter(t => !state || !courseTaskDone(t, state).done).reduce((n, t) => n + courseTask(t.id).minutes, 0);

/** The tasks a move still asks for. */
export const moveTasks = (m: CourseMove, state: LearnerState): CourseTask[] =>
  (m.kind === "return" ? [m.unit.back!] : m.more ? [m.more.task] : [...m.unit.steps[m.step]!.tasks]).filter(t => !courseTaskDone(t, state).done);

/** The course's own part of «План заняття» (sessionPlan.ts): its moves in order; a form set's record is a grammar mission.
 *  A step with two tasks (a recording and two voices, two grammar sets) gives a plan one of them, so it still fits a short one. */
export function courseCandidates(state: LearnerState, position: CoursePosition, today?: string, kit?: CourseKit): CourseCandidate[] {
  return courseMoves(courseUnits, state, position, today, kit).slice(0, 12).map(m => {
    const kind = m.kind === "return" ? null : m.unit.steps[m.step]!.kind, left = moveTasks(m, state), tasks = kind === "phrases" ? left : left.slice(0, 1);
    const items: PlanItem[] = tasks.map(t => ({ kind: "course", id: t.id, store: t.store === "cards" ? "attempts" : "diagnostics", prefix: t.id, done: t.evidence }));
    return { unit: m.unit.id, step: kind ?? "return", ...(m.kind === "step" && m.more ? { more: true as const } : {}), skill: kind ? courseStepSkill(kind) : courseTask(tasks[0]!.id).skill, place: m.unit.place, items,
      minutes: tasks.reduce((n, t) => n + courseTask(t.id).minutes, 0) };
  });
}
