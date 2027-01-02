/**
 * «Підготовка до YKI» (research/yki/26 §7): learning/plans/yki-parts-v1.json joined to the LEARN pools of this build. The
 * file holds what is confirmed about each part, what is not known, and which kinds of exercise to take and why; the
 * exercises themselves come from their own banks through the same registry as the course, so no EXAM item, no withheld
 * item and no task that does not exist can stand here. A kind with nothing left in a release build is left out.
 */
import { SERIES_SIZE, YKI_SKILLS, factsOld, type CourseTask, type OfficialExamDay, type PartPair, type PartStep, type YkiSkill } from "@hospodar/domain";
import plan from "../../../../learning/plans/yki-parts-v1.json";
import { learnerPool } from "./release.ts";
import { sessionTasks } from "./session.ts";
import { practiceCards } from "./practice.ts";
import { libraryTexts } from "./reading.ts";
import { linkSets } from "./linkIdeas.ts";
import { partsSets } from "./wordParts.ts";
import { briefSets } from "./briefs.ts";
import { voiceSets } from "./voiceSentences.ts";
import { toldSets } from "./toldStories.ts";
import { callSets } from "./phoneCalls.ts";
import { dealSets } from "./deals.ts";
import { basicWritingTasks, harderWritingTasks } from "./examTasks.ts";
import { letterSets } from "./letterPhrases.ts";
import { generalSets } from "./ownToGeneral.ts";
import { basicSpeakingTasks, harderSpeakingTasks } from "./speakingTasks.ts";
import { twiceSets } from "./listenTwice.ts";
import { packSets } from "./severalTexts.ts";
import { viewSets } from "./twoViews.ts";
import { thoughtSets } from "./thoughtLine.ts";
import { realThemes } from "./realFinnish.ts";
import { fastSets } from "./fastSpeech.ts";
import { stanceSets } from "./stance.ts";
import { listenerSets } from "./twoListeners.ts";
import { timedTalks, timedTexts } from "./timedTraining.ts";
import { seriesItems, seriesReady, SERIES_ID } from "./reactionSeries.ts";
import { taskById, type CourseView } from "./course.ts";

/** `lang`: the title is not in Finnish. */
export interface PartSource { title: string; url: string; lang?: "en" }
/** `level: 4`: the step stands in its own group, for whoever needs level 4 (ExamPlan.target). `timed`: it can be done with a practice clock, and stands in the group «На час». */
interface StoredStep { id: string; title_uk: string; /** What the learner does there, in one line; `why_uk` waits in the fold. */ do_uk: string; why_uk: string; level?: 4; timed?: true }
export interface YkiPartText { id: string; skill: YkiSkill; /** The part at a glance, from the practice test. */ glance_uk: string; facts_uk: string[]; watch_uk: string[]; unknown_uk: string; steps: StoredStep[]; rehearsal_uk: string; sources: PartSource[] }
export interface YkiGeneralText { id: string; facts_uk: string[]; unknown_uk: string; sources: PartSource[] }
/** The day itself: what the official pages say to do before it, to bring, to keep to and to expect after it. */
export interface YkiDayText { id: string; checked_on: string; sections: { id: string; title_uk: string; items_uk: string[] }[]; unknown_uk: string; sources: PartSource[] }
/** Why two parts can be enough: the pairs the Finnish Immigration Service takes together, and what else its page asks for. */
export interface YkiCitizenText extends YkiGeneralText { checked_on: string; pairs: PartPair[] }
type Stored = YkiPartText | YkiGeneralText | YkiDayText | YkiCitizenText;

const items = learnerPool((plan as unknown as { items: Stored[] }).items);
export const officialDays = (plan as unknown as { official_days: OfficialExamDay[] }).official_days;
export const checkedOn = (plan as { checked_on: string }).checked_on;
/** YKI-FID-10: whether what was read on that day may have changed since. */
export const oldFacts = (on: string, today: string) => factsOld(on, officialDays[0]!.date, today);
export const ykiGeneral = items.find((i): i is YkiGeneralText => i.id === "yki-prep-general") ?? null;
export const ykiDay = items.find((i): i is YkiDayText => i.id === "yki-prep-day") ?? null;
export const ykiCitizen = items.find((i): i is YkiCitizenText => i.id === "yki-prep-citizenship") ?? null;
export const ykiPart = (skill: YkiSkill): YkiPartText | null => items.find((i): i is YkiPartText => "skill" in i && i.skill === skill) ?? null;

export type PartView = CourseView | "library";
/** Where a task of a step opens: the screen and the id it starts with. */
export interface PartTarget { view: PartView; id: string }
const cardsOf = (sets: readonly { id: string }[]): CourseTask[] => sets.map(s => ({ id: s.id, store: "cards", evidence: s.id }));
const session = (view: string): CourseTask[] => sessionTasks.filter(t => t.view === view).map(t => ({ id: t.id, store: "diagnostics", evidence: t.donePrefix ?? t.prefix }));
/** The tasks behind each kind of exercise, in the order of their own bank. */
const TASKS: Record<string, () => CourseTask[]> = {
  packs: () => cardsOf(packSets),
  views: () => cardsOf(viewSets),
  thought: () => cardsOf(thoughtSets),
  real: () => cardsOf(realThemes),
  longread: () => session("longread"),
  evidence: () => session("reading"),
  parts: () => cardsOf(partsSets),
  library: () => libraryTexts.map(t => ({ id: t.id, store: "diagnostics", evidence: `${t.id}-transfer` })),
  twice: () => cardsOf(twiceSets),
  fast: () => cardsOf(fastSets),
  stance: () => cardsOf(stanceSets),
  briefs: () => cardsOf(briefSets),
  lessons: () => session("listening"),
  voices: () => cardsOf(voiceSets),
  tasktext: () => cardsOf(basicWritingTasks),
  tone: () => cardsOf(harderWritingTasks),
  phrases: () => cardsOf(letterSets),
  links: () => cardsOf(linkSets),
  general: () => cardsOf(generalSets),
  clinic: () => session("writing"),
  taskspeak: () => cardsOf(basicSpeakingTasks),
  situations: () => cardsOf(harderSpeakingTasks),
  series: () => seriesReady ? seriesItems.map(i => ({ id: i.id, store: "diagnostics", evidence: i.id })) : [],
  calls: () => cardsOf(callSets),
  deals: () => cardsOf(dealSets),
  told: () => cardsOf(toldSets),
  listeners: () => cardsOf(listenerSets),
  timedtext: () => cardsOf(timedTexts),
  timedtalk: () => cardsOf(timedTalks),
  opinion: () => practiceCards.filter(c => c.kind === "opinion").map(c => ({ id: c.id, store: "diagnostics", evidence: `${c.id}-transfer` })),
};
export const STEP_KINDS = Object.keys(TASKS);
const built = new Map<YkiSkill, PartStep[]>(YKI_SKILLS.map(skill => [skill,
  (ykiPart(skill)?.steps ?? []).map(s => ({ id: s.id, tasks: TASKS[s.id]!(), ...(s.id === "series" ? { size: SERIES_SIZE } : {}), ...(s.level ? { level: s.level } : {}) })).filter(s => s.tasks.length > 0)]));
export const partSteps = (skill: YkiSkill): readonly PartStep[] => built.get(skill) ?? [];
export const stepText = (skill: YkiSkill, step: string): StoredStep => ykiPart(skill)!.steps.find(s => s.id === step)!;
/** A situation opens as the series of five it belongs to; everything else opens as itself. */
export function partTarget(step: string, taskId: string): PartTarget {
  if (step === "series") return { view: "practice", id: SERIES_ID };
  if (step === "library") return { view: "library", id: taskId };
  return { view: taskById(taskId)!.view, id: taskId };
}

/** The way back: a task or a rehearsal opened from a part's page carries this mark in the app's history (App.tsx `course`). */
const FROM = "yki-";
export const partMark = (skill: YkiSkill): string => `${FROM}${skill}`;
/** The rehearsal of every part of the plan, opened from the hub. */
export const PLAN_MARK = `${FROM}plan`;
/** «День іспиту»: its page in the app's history, and the mark of a task opened from it. */
export const DAY_PAGE = "day";
export const DAY_MARK = `${FROM}${DAY_PAGE}`;
/** The recordings of that day; null where this build has no such set. */
export const dayBriefs = briefSets.find(s => s.id === "br-examday") ?? null;
export const partOfMark = (mark: string | null | undefined): YkiSkill | null => YKI_SKILLS.find(s => partMark(s) === mark) ?? null;
export const isPart = (id: string | null | undefined): id is YkiSkill => YKI_SKILLS.some(s => s === id);
