/**
 * «Ще одне на те саме» in the course (domain courseMore.ts): how the first answers of each keyed task are counted, and which
 * free LEARN tasks are of the same kind. A reading or listening text gets one of the same skill, near in difficulty, genre
 * and theme; a grammar set gets what learning/plans/course-more-v1.json names for it. Tasks the course itself uses are
 * never offered here, so an extra never uses up a later step, and what this build has no task for is left out.
 */
import { courseMore, discoveryOutcomes, firstScores, generalOutcomes, inputOutcomes, keyedFirstAnswers, letterOutcomes, linkOutcomes, partsOutcomes, stemOutcomes, voiceOutcomes, type CourseKit, type CourseScore, type CourseSpare, type CourseUnit,
  type LabelledText, type LearnerState } from "@hospodar/domain";
import more from "../../../../learning/plans/course-more-v1.json";
import { courseUnits, taskById, type CourseTaskInfo } from "./course.ts";
import { discoverySets } from "./corpusDiscovery.ts";
import { labelledTexts } from "./kindTexts.ts";
import { letterSets } from "./letterPhrases.ts";
import { linkSets } from "./linkIdeas.ts";
import { generalSets } from "./ownToGeneral.ts";
import { sessionTasks } from "./session.ts";
import { wordSets } from "./stemForms.ts";
import { inputSets } from "./structuredInput.ts";
import { voiceSets } from "./voiceSentences.ts";
import { partsSets } from "./wordParts.ts";

export const nearForms = (more as { form: Record<string, readonly string[]> }).form;
const used = new Set(courseUnits.flatMap(u => [...u.steps.flatMap(s => s.tasks.map(t => t.id)), ...(u.back ? [u.back.id] : [])]));
/** The task a labelled text belongs to: most are one text, a set of several texts is one task. */
const taskOf = ({ id, record: r }: LabelledText) => r.from === "questions" ? id : r.from === "packs" ? r.set.id : r.set;
const textsOf = new Map<string, LabelledText[]>();
for (const t of labelledTexts) textsOf.set(taskOf(t), [...(textsOf.get(taskOf(t)) ?? []), t]);

/* ---------- first answers ---------- */
const sum = (parts: readonly CourseScore[]): CourseScore | null => parts.length ? parts.reduce((n, p) => ({ right: n.right + p.right, of: n.of + p.of })) : null;
const has = (sets: readonly { id: string }[], id: string) => sets.some(s => s.id === id);
/** The first answers of a task with a key; null: it has none (speaking, writing, phrases), or nothing is known of them. */
export function firstScore(id: string, state: LearnerState): CourseScore | null {
  const texts = textsOf.get(id), past = state.attempts ?? [];
  if (texts) return sum(firstScores(texts, state, keyedFirstAnswers(state)));
  if (has(voiceSets, id)) { const r = voiceOutcomes(id, past).run; return r && sum([r.meaning, r.gaps]); }
  if (has(inputSets, id)) { const r = inputOutcomes(id, past).run; return r && { right: r.meaning.right + Number(r.form), of: r.meaning.of + 1 }; }
  if (has(wordSets, id)) { const r = stemOutcomes(id, past).run; return r && { right: r.right, of: r.of }; }
  if (has(linkSets, id)) { const r = linkOutcomes(id, past).run; return r && { right: r.right, of: r.of }; }
  if (has(partsSets, id)) { const r = partsOutcomes(id, past).run; return r && sum([r.words, r.build]); }
  // What has no single key here (a sentence said another way, a message to a person) stands in no plan of near tasks.
  if (nearForms[id] && has(generalSets, id)) { const r = generalOutcomes(id, past).run; const of = r ? r.said.of - r.said.open : 0; return of > 0 ? { right: r!.said.right, of } : null; }
  if (nearForms[id] && has(letterSets, id)) { const r = letterOutcomes(id, past).run; return r && { right: r.recalled.right, of: r.recalled.of }; }
  if (has(discoverySets, id)) { const first = discoveryOutcomes(id, past).first; return first === null ? null : { right: Number(first), of: 1 }; }
  return null;
}

/* ---------- free tasks of the same kind ---------- */
/** The authors' levels as steps of difficulty; a range counts by its middle. Not calibrated on learners. */
const LEVEL: Record<string, number> = { "A1.3": 0, "A2.1": 0, "A2.2": 1, "A2.2–B1": 1.5, B1: 2, "B1.1": 2, "B1.2": 2.5, "B1+": 3, "A2.2–B1+": 2, "B1–B2": 3, "B1+–B2": 3.5, "B2.1": 4, B2: 4 };
export const levelStep = (level: string): number | null => LEVEL[level] ?? null;
const place = new Map(sessionTasks.map(t => [t.id, t.place] as const));
const asTask = (t: CourseTaskInfo) => ({ id: t.id, store: t.store, evidence: t.evidence });
const spares = new Map<string, readonly CourseSpare[]>();
function findSpare(id: string): readonly CourseSpare[] {
  const near = nearForms[id];
  if (near) return near.flatMap((x, i) => { const t = taskById(x); return t && !used.has(x) ? [{ task: asTask(t), harder: 0, unlike: i }] : []; });
  // Two voices reading one sentence (voiceSets) carry no label: their level is the one of their set's stage, B1+.
  const me = taskById(id), text = textsOf.get(id)?.[0], level = text ? levelStep(text.label.level) : me?.view === "voices" ? LEVEL["B1+"]! : null;
  if (!me || level === null || (me.skill !== "reading" && me.skill !== "listening")) return [];
  return [...textsOf].flatMap(([other, [t]]) => {
    const at = levelStep(t!.label.level), task = other === id || used.has(other) || t!.label.skill !== me.skill || at === null ? null : taskById(other);
    if (!task || task.skill !== me.skill) return [];
    return [{ task: asTask(task), harder: at! - level, unlike: Number(t!.label.genre !== text?.label.genre) + Number(place.get(other) !== place.get(id)) + Math.max(0, task.minutes - me.minutes) / 5 }];
  });
}
export const courseKit: CourseKit = {
  score: firstScore,
  spare: id => { const known = spares.get(id) ?? findSpare(id); spares.set(id, known); return known; },
};
export const moreFor = (unit: CourseUnit, state: LearnerState) => courseMore(unit, state, courseKit);
/** The unit an extra task may stand in, for the banner over it: a task the course itself does not name. */
export const isExtra = (id: string): boolean => !used.has(id);
