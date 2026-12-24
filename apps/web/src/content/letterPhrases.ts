/**
 * «Фрази для листа» (LEARN-11; chunk-learning, yki-constructive-alignment, digital-task-literacy, spaced-retrieval;
 * research/yki №26 §4): original phrases for the usual moves of a message, a formal letter and an opinion, each said to two
 * readers. The letters ask for nothing a rehearsal, the writing workshop or «Від завдання до тексту» asks for
 * (letterPhrases.test.ts).
 */
import { validateLetterSet, type LearnerState, type LetterPhraseSet, type LocalDate } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/exam-prep/letter-phrases-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

export const letterAll: readonly LetterPhraseSet[] = (data as unknown as { sets: LetterPhraseSet[] }).sets;
if (!letterAll.every(validateLetterSet)) throw new Error("letter-phrases-v1.json has an invalid set");
export const letterSets: readonly LetterPhraseSet[] = learnerPool(letterAll);
/** The set to offer beside other writing: one due today, else the next one not met yet. */
export const letterNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(letterSets, state, today);
