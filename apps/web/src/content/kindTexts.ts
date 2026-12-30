/**
 * «Які тексти даються важче» (E03-G02): every labelled reading and listening text of LEARN with the place where its first
 * answers are kept (domain taskLabels.ts), and what to open next of one kind. Tasks without a key (an own retelling, a
 * YouTube question) have no such place and are not here.
 */
import { answeredTexts, courseTaskDone, kindReport, levelBand, LEVEL_BANDS, realPieces, type Genre, type LabelledText, type LearnerState, type LevelBand, type TextRecord } from "@hospodar/domain";
import inference from "../../../../learning/exercises/b1/high-yield/reading-inference-bank.json";
import { baseline } from "./diagnostic.ts";
import { briefSets } from "./briefs.ts";
import { taskById, type CourseTaskInfo } from "./course.ts";
import { fastSets } from "./fastSpeech.ts";
import { listeningLessons } from "./listening.ts";
import { twiceSets } from "./listenTwice.ts";
import { longTexts } from "./longTexts.ts";
import { masterclasses } from "./masterclasses.ts";
import { matters } from "./matters.ts";
import { photoSituations } from "./photoSituations.ts";
import { readingItems } from "./reading.ts";
import { realThemes } from "./realFinnish.ts";
import { packSets } from "./severalTexts.ts";
import { listeningCheckIds } from "./skillRetention.ts";
import { stanceSets } from "./stance.ts";
import { startPacks } from "./startPacks.ts";
import { labelOf } from "./taskLabels.ts";
import { thoughtSets } from "./thoughtLine.ts";
import { viewSets } from "./twoViews.ts";
import { videoScenes } from "./videoScenes.ts";

type Asked = { id: string; questions: readonly { id: string }[] };
const asked = (items: readonly Asked[]) => items.map(i => [i.id, { from: "questions", ids: i.questions.map(q => q.id) }] as const);
const inSet = (from: "views" | "thought" | "twice" | "fast" | "stance" | "scene", sets: readonly { id: string }[]) => sets.map(s => [s.id, { from, set: s.id }] as const);
const unseen = (inference as unknown as { items: Asked[] }).items;

const records: readonly (readonly [string, TextRecord])[] = [
  ...asked([...readingItems, ...longTexts, ...unseen, { ...baseline.reading, id: "b1-diagnostic-v1-reading" }, ...listeningLessons, ...listeningCheckIds, ...startPacks.flatMap(p => [p.text, p.recording])]),
  ...masterclasses.map(m => [m.id, { from: "questions", ids: m.questions.map(q => `${m.id}-${q.id}`) }] as const),
  ...photoSituations.map(({ item }) => [`${item.id}-notice`, { from: "questions", ids: [`${item.id}-notice`] }] as const),
  ...inSet("views", viewSets), ...inSet("thought", thoughtSets), ...inSet("twice", twiceSets), ...inSet("fast", fastSets), ...inSet("stance", stanceSets), ...inSet("scene", videoScenes),
  ...briefSets.flatMap(set => (["discover", "check"] as const).flatMap(mode => (mode === "check" ? set.delayed_check.briefs : set.briefs).map((b, at) => [b.id, { from: "briefs", set: set.id, mode, at }] as const))),
  ...packSets.flatMap(set => (["discover", "check"] as const).flatMap(mode => (mode === "check" ? set.delayed_check.pack : set.pack).texts.map((t, at) => [t.id, { from: "packs", set, mode, at }] as const))),
  ...realThemes.flatMap(t => (["discover", "check"] as const).flatMap(mode => realPieces(t, mode).map((p, at) => [p.id, { from: "real", set: t.id, mode, at }] as const))),
  ...matters.flatMap(m => [[`${m.id}-offers`, { from: "matterOffers", set: m.id }], [`${m.id}-voice`, { from: "matterVoice", set: m.id }]] as const),
];
export const labelledTexts: readonly LabelledText[] = records.flatMap(([id, record]) => { const label = labelOf(id); return label ? [{ id, label, record }] : []; });

export const kindsOf = (state: LearnerState, skill: "reading" | "listening") => kindReport(labelledTexts, state, skill);
/** Tasks not answered yet that `wanted` lets through, nearest first to one difficulty; each task once. */
function nextTasks(state: LearnerState, skill: "reading" | "listening", band: LevelBand, wanted: (t: LabelledText) => boolean, most: number): CourseTaskInfo[] {
  const seen = new Set<string>(), answered = answeredTexts(labelledTexts, state);
  const far = (t: LabelledText) => Math.abs(LEVEL_BANDS.indexOf(levelBand(t.label.level)) - LEVEL_BANDS.indexOf(band));
  return labelledTexts.filter(t => t.label.skill === skill && wanted(t) && !answered.has(t.id)).sort((a, b) => far(a) - far(b)).flatMap(t => {
    const r = t.record, id = r.from === "questions" ? t.id : r.from === "packs" ? r.set.id : r.set;
    const task = seen.has(id) ? null : taskById(id);
    seen.add(id);
    return task && task.skill === skill && !courseTaskDone(task, state).done ? [task] : [];
  }).slice(0, most);
}
/** Tasks of one kind not done yet, nearest first to the difficulty this learner has met most in that skill. */
export const nextOfKind = (state: LearnerState, skill: "reading" | "listening", genre: Genre, most = 3): CourseTaskInfo[] =>
  nextTasks(state, skill, [...kindsOf(state, skill).level].sort((a, b) => b.texts - a.texts)[0]?.kind ?? "B1", t => t.label.genre === genre, most);
/** Tasks of exactly one difficulty not done yet («Мій прогрес»: what tells most next). */
export const nextOfLevel = (state: LearnerState, skill: "reading" | "listening", band: LevelBand, most = 1): CourseTaskInfo[] =>
  nextTasks(state, skill, band, t => levelBand(t.label.level) === band, most);
