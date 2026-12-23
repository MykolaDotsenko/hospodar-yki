/** EXAM practice blueprints + their source-linked items (same physical owners the legacy EXAM reads). */
import { bankExampleAnswer, buildFormItems, buildItems, type ExamBank, type ExamBlueprint, type ExamContent, type ExamForm, type ExamItem, type ExamSkill } from "@hospodar/domain";
import mini from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import forms2 from "../../../../learning/exercises/b1/exam-patterns/practice-forms-v2.json";
import reading from "../../../../learning/exercises/b1/contextual/reading-pack-v1.json";
import listening from "../../../../learning/exercises/b1/audio-long/lessons.json";
import baseline from "../../../../learning/exercises/b1/diagnostics/baseline-v1.json";
import { containerPool } from "./release.ts";

const content = { reading, listening, baseline } as unknown as ExamContent;
type StoredBlock = { skill: string; item_id: string };
/** The stored items a form uses: a release build offers a form unless the editor withheld one of them. */
const storedItemsOf = (b: { skill_blocks: StoredBlock[] }): unknown[] => b.skill_blocks.map(s => {
  const c = content as unknown as { reading: { items: { id: string }[] }; listening: { lessons: { id: string }[] }; baseline: Record<string, { id: string }[]> };
  return s.skill === "reading" ? c.reading.items.find(i => i.id === s.item_id)
    : s.skill === "listening" ? c.listening.lessons.find(i => i.id === s.item_id)
    : c.baseline[s.skill]?.find(i => i.id === s.item_id);
});
type StoredForm = ExamBlueprint & { id: string; title_uk: string; audience: string; skill_blocks: StoredBlock[] };
const miniForms = containerPool((mini as unknown as { blueprints: StoredForm[] }).blueprints, storedItemsOf);
/**
 * The EXAM-only bank and its forms (packages/domain/src/examForms.ts): several tasks per skill, true/false and open
 * listening questions, dialogue and situation turns. No LEARN module loads this file (examForms.test.ts), so its items
 * are first seen in an attempt.
 */
export const examBank = forms2 as unknown as ExamBank;
const bankUnit = (b: StoredBlock): unknown => (examBank as unknown as Record<string, { id: string }[]>)[b.skill]?.find(u => u.id === b.item_id);
export const bankForms = containerPool((forms2 as unknown as { blueprints: (ExamForm & { audience: string })[] }).blueprints,
  f => f.skill_blocks.map(bankUnit));
const isBankForm = (id: string) => bankForms.some(f => f.id === id);
export const examBlueprints: StoredForm[] = [...miniForms, ...(bankForms as unknown as StoredForm[])];
/** "large": several texts and recordings; "mini": one of each. The re-check after a rehearsal is offered on a set of the same size. */
export const setSizeOf = (blueprintId: string): "large" | "mini" =>
  (examBlueprints.find(b => b.id === blueprintId)?.skill_blocks.filter(s => s.skill === "reading").length ?? 0) > 1 ? "large" : "mini";
/** Items of a blueprint, optionally restricted to a subset of skills (single-subtest practice, EXAM-03). */
export const itemsFor = (blueprintId: string, skills: ExamSkill[] | null = null): ExamItem[] => {
  const b = examBlueprints.find(x => x.id === blueprintId);
  if (!b) throw new Error(`Unknown blueprint ${blueprintId}`);
  const items = isBankForm(blueprintId) ? buildFormItems(b as unknown as ExamForm, examBank) : buildItems(b, content);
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
/** Recorded with every finished attempt, so history says which item-bank version was used. */
export const examContentVersion = `mini-rehearsals ${(mini as { schema_version?: string; created_at?: string }).schema_version ?? "?"} · ${(mini as { created_at?: string }).created_at ?? "?"}`
  + ` · practice-forms ${(forms2 as { schema_version?: string }).schema_version ?? "?"} · ${(forms2 as { created_at?: string }).created_at ?? "?"}`;

/** How long a listening item's recording is (the lesson's own measured length), or null for any other item. The player
 * loads nothing ahead and reads «0:00 / 0:00» until played, so the attempt says the length beside it, as LEARN does. */
export const audioSecondsFor = (sourceId: string): number | null => {
  const s = ((content as unknown as { listening: { lessons: { id: string; duration_seconds?: number }[] } }).listening.lessons
    .find(l => l.id === sourceId) ?? examBank.listening.find(l => l.id === sourceId))?.duration_seconds;
  return typeof s === "number" && Number.isFinite(s) && s > 0 ? s : null;
};

const audio = import.meta.glob(["../../../../assets/audio/long/b1/*.ogg", "../../../../assets/audio/exam/b1/*.ogg"], { query: "?url", import: "default", eager: true }) as Record<string, string>;
export const audioUrlFor = (repoPath?: string) => repoPath ? Object.entries(audio).find(([k]) => k.endsWith("/" + repoPath))?.[1] ?? null : null;
