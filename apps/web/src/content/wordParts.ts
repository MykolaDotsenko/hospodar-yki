/**
 * «З чого складене слово» (chunk-learning, productive-paraphrasing, comprehensible-input): original sentences with long
 * compounds and derived words. A list of its own beside the stem sets: how a word is put together is another question than
 * how its stem changes (M3-02).
 */
import { validatePartsSet, type LearnerState, type LocalDate, type PartsSet } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/grammar/word-parts-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

export const partsAll: readonly PartsSet[] = (data as unknown as { sets: PartsSet[] }).sets;
if (!partsAll.every(validatePartsSet)) throw new Error("word-parts-v1.json has an invalid set");
export const partsSets: readonly PartsSet[] = learnerPool(partsAll);
/** The set to offer beside the long texts, where long words are met. */
export const partsNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(partsSets, state, today);
