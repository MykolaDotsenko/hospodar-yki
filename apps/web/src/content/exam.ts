/** EXAM practice blueprints + their source-linked items (same physical owners the legacy EXAM reads). */
import { buildItems, type ExamBlueprint, type ExamContent, type ExamItem, type ExamSkill } from "@hospodar/domain";
import mini from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import reading from "../../../../learning/exercises/b1/contextual/reading-pack-v1.json";
import listening from "../../../../learning/exercises/b1/audio-long/lessons.json";
import baseline from "../../../../learning/exercises/b1/diagnostics/baseline-v1.json";
import { learnerPool } from "./release.ts";

const content = { reading, listening, baseline } as unknown as ExamContent;
type StoredBlock = { skill: string; item_id: string };
/** The stored items a form uses: a release build offers a form only when every one of them is S2-published or editor-checked. */
const storedItemsOf = (b: { skill_blocks: StoredBlock[] }): unknown[] => b.skill_blocks.map(s => {
  const c = content as unknown as { reading: { items: { id: string }[] }; listening: { lessons: { id: string }[] }; baseline: Record<string, { id: string }[]> };
  return s.skill === "reading" ? c.reading.items.find(i => i.id === s.item_id)
    : s.skill === "listening" ? c.listening.lessons.find(i => i.id === s.item_id)
    : c.baseline[s.skill]?.find(i => i.id === s.item_id);
});
export const examBlueprints = learnerPool((mini as unknown as { blueprints: (ExamBlueprint & { id: string; title_uk: string; audience: string; skill_blocks: StoredBlock[] })[] }).blueprints, storedItemsOf);
/** Items of a blueprint, optionally restricted to a subset of skills (single-subtest practice, EXAM-03). */
export const itemsFor = (blueprintId: string, skills: ExamSkill[] | null = null): ExamItem[] => {
  const b = examBlueprints.find(x => x.id === blueprintId);
  if (!b) throw new Error(`Unknown blueprint ${blueprintId}`);
  const items = buildItems(b, content);
  return skills ? items.filter(i => skills.includes(i.skill)) : items;
};
/** The authored example answer of an open reading question (S2-pending like every key), or null. Shown only in the results
 * of a finished attempt, beside «Без оцінки», as a choice shows its key: an example to compare with, never a mark (TZ-EXAM-16). */
export const exampleAnswerFor = (itemId: string): string | null => {
  for (const text of (content as unknown as { reading: { items: { questions: { id: string; type: string; model_answer_fi?: unknown }[] }[] } }).reading.items) {
    const q = text.questions.find(x => x.id === itemId);
    if (q) return q.type === "open" && typeof q.model_answer_fi === "string" && q.model_answer_fi.trim() ? q.model_answer_fi.trim() : null;
  }
  return null;
};
/** Recorded with every finished attempt, so history says which item-bank version was used. */
export const examContentVersion = `mini-rehearsals ${(mini as { schema_version?: string; created_at?: string }).schema_version ?? "?"} · ${(mini as { created_at?: string }).created_at ?? "?"}`;

/** How long a listening item's recording is (the lesson's own measured length), or null for any other item. The player
 * loads nothing ahead and reads «0:00 / 0:00» until played, so the attempt says the length beside it, as LEARN does. */
export const audioSecondsFor = (sourceId: string): number | null => {
  const s = (content as unknown as { listening: { lessons: { id: string; duration_seconds?: number }[] } }).listening.lessons
    .find(l => l.id === sourceId)?.duration_seconds;
  return typeof s === "number" && Number.isFinite(s) && s > 0 ? s : null;
};

const audio = import.meta.glob("../../../../assets/audio/long/b1/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
export const audioUrlFor = (repoPath?: string) => repoPath ? Object.entries(audio).find(([k]) => k.endsWith("/" + repoPath))?.[1] ?? null : null;
