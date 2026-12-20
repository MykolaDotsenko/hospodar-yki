/** Content is read from its single physical owner in learning/exercises (bundled at build). */
import type { ClozeTask } from "@hospodar/domain";
import cloze from "../../../../learning/exercises/b1/grammar/contextual-cloze.json";
import { isReleasableItem, learnerPool } from "./release.ts";

export interface ClozeExercise extends ClozeTask {
  id: string;
  prompt_fi: string;
  answer_fi: string;
  meaning_uk?: string;
  explanation_uk?: string;
  grammar_tag?: string;
  transfer_task_fi?: string;
  semantic_relation_uk?: string;
  teacher_review?: string;
  review_card?: { status?: string };
}
/** Release builds keep only S2-published or editor-checked tasks (content/release.ts). */
export const exercises = learnerPool((cloze as { exercises: ClozeExercise[] }).exercises);
/** A draft: neither S2-published nor editor-checked (validate_content_publication.py). */
export const isDraft = (e: ClozeExercise) => !isReleasableItem(e);
