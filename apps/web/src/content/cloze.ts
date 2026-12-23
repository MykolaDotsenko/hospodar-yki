/** Content is read from its single physical owner in learning/exercises (bundled at build). */
import type { ClozeTask } from "@hospodar/domain";
import cloze from "../../../../learning/exercises/b1/grammar/contextual-cloze.json";
import { isReleasableItem, learnerPool } from "./release.ts";

export interface ClozeExercise extends ClozeTask {
  id: string;
  prompt_fi: string;
  /** Object and partitive tasks: the words of the sentence that leave one form only (M3-05). */
  decided_by_fi?: string;
  answer_fi: string;
  meaning_uk?: string;
  explanation_uk?: string;
  grammar_tag?: string;
  transfer_task_fi?: string;
  semantic_relation_uk?: string;
  teacher_review?: string;
  review_card?: { status?: string };
}
/** Release builds keep every task the editor did not withhold (content/release.ts). */
export const exercises = learnerPool((cloze as { exercises: ClozeExercise[] }).exercises);
/** Not proofread yet: no editor check and no published card (validate_content_publication.py). */
export const isDraft = (e: ClozeExercise) => !isReleasableItem(e);
