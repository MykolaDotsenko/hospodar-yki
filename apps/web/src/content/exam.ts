/**
 * The tasks of the simulation (EXAM-only): the two older short sets, built from the same owners the legacy EXAM reads,
 * the bank of short and middle sets, and the ten full sets. Loaded with the simulation; the list of sets is examSets.ts.
 */
import { bankExampleAnswer, bankModelAnswers, buildFormItems, buildItems, type ExamBank, type ExamBlueprint, type ExamContent, type ExamItem, type ExamSkill } from "@hospodar/domain";
import forms2 from "../../../../learning/exercises/b1/exam-patterns/practice-forms-v2.json";
import reading from "../../../../learning/exercises/b1/contextual/reading-pack-v1.json";
import listening from "../../../../learning/exercises/b1/audio-long/lessons.json";
import baseline from "../../../../learning/exercises/b1/diagnostics/baseline-v1.json";
import { bankForms, examBlueprints } from "./examSets.ts";

export { bankForms, examBlueprints, examContentVersion, setSizeOf, setTitleOf } from "./examSets.ts";

const content = { reading, listening, baseline } as unknown as ExamContent;
/**
 * The EXAM-only bank and its forms (packages/domain/src/examForms.ts): several tasks per skill, true/false and open
 * listening questions, dialogue and situation turns. No LEARN module loads this file (examForms.test.ts), so its items
 * are first seen in an attempt.
 */
const fullSets = Object.entries(import.meta.glob("../../../../learning/exercises/b1/exam-patterns/full-sets/*.json", { import: "default", eager: true }) as Record<string, ExamBank>)
  .sort(([a], [b]) => a.localeCompare(b)).map(([, set]) => set);
const banks = [forms2 as unknown as ExamBank, ...fullSets];
export const examBank: ExamBank = { reading: banks.flatMap(b => b.reading), listening: banks.flatMap(b => b.listening), writing: banks.flatMap(b => b.writing), speaking: banks.flatMap(b => b.speaking) };
const isBankForm = (id: string) => bankForms.some(f => f.id === id);
/** Items of a blueprint, optionally restricted to a subset of skills (single-subtest practice, EXAM-03). */
export const itemsFor = (blueprintId: string, skills: ExamSkill[] | null = null): ExamItem[] => {
  const b = examBlueprints.find(x => x.id === blueprintId);
  if (!b) throw new Error(`Unknown blueprint ${blueprintId}`);
  const items = isBankForm(blueprintId) ? buildFormItems(b, examBank) : buildItems(b as ExamBlueprint, content);
  return skills ? items.filter(i => skills.includes(i.skill)) : items;
};
/** The authored example answer of an open reading question (not a grade, like every key), or null. Shown only in the results
 * of a finished attempt, beside «Без оцінки», as a choice shows its key: an example to compare with, never a mark (TZ-EXAM-16). */
export const exampleAnswerFor = (itemId: string): string | null => {
  for (const text of (content as unknown as { reading: { items: { questions: { id: string; type: string; model_answer_fi?: unknown }[] }[] } }).reading.items) {
    const q = text.questions.find(x => x.id === itemId);
    if (q) return q.type === "open" && typeof q.model_answer_fi === "string" && q.model_answer_fi.trim() ? q.model_answer_fi.trim() : null;
  }
  return bankExampleAnswer(examBank, itemId);
};
/** The stored text or recording of an attempt's source, for the review after the finish (content/examReview.ts). */
type StoredText = { id: string; text_fi: string };
type StoredRecording = { id: string; segments_fi: string[]; duration_seconds: number; sha256: string; subtitles_path?: string };
export const examReading = (sourceId: string): StoredText | null =>
  ((content.reading.items as StoredText[]).find(t => t.id === sourceId) ?? examBank.reading.find(t => t.id === sourceId)) ?? null;
export const examListening = (sourceId: string): StoredRecording | null =>
  ((content.listening.lessons as unknown as StoredRecording[]).find(l => l.id === sourceId)
    ?? (examBank.listening as unknown as StoredRecording[]).find(l => l.id === sourceId)) ?? null;
/** The possible answers to a writing or speaking task of a full set (one for each topic it offers): for after the attempt, never a key or a mark. */
export const modelAnswersFor = (itemId: string): string[] => bankModelAnswers(examBank, itemId);

/** How long a listening item's recording is (the lesson's own measured length), or null for any other item. The player
 * loads nothing ahead and reads «0:00 / 0:00» until played, so the attempt says the length beside it, as LEARN does. */
export const audioSecondsFor = (sourceId: string): number | null => {
  const s = ((content as unknown as { listening: { lessons: { id: string; duration_seconds?: number }[] } }).listening.lessons
    .find(l => l.id === sourceId) ?? examBank.listening.find(l => l.id === sourceId))?.duration_seconds;
  return typeof s === "number" && Number.isFinite(s) && s > 0 ? s : null;
};

const audio = import.meta.glob(["../../../../assets/audio/long/b1/*.ogg", "../../../../assets/audio/exam/b1/*.ogg", "../../../../assets/audio/exam/lines/*.ogg"], { query: "?url", import: "default", eager: true }) as Record<string, string>;
export const audioUrlFor = (repoPath?: string) => repoPath ? Object.entries(audio).find(([k]) => k.endsWith("/" + repoPath))?.[1] ?? null : null;
