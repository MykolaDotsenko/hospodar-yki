/**
 * «Кілька текстів разом» (yki-constructive-alignment, unseen-diagnostics, spaced-retrieval; QL-07; research/yki №26):
 * packs of three original texts of different genres with twelve questions, for the learner's own order and a practice clock.
 * The themes of a pack are mixed on purpose, as in a reading paper, so a set belongs to no single life place.
 */
import { packWords, validatePackSet, type LearnerState, type LocalDate, type PackSet, type TextPack } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/exam-prep/several-texts-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

export const packsAll: readonly PackSet[] = (data as unknown as { sets: PackSet[] }).sets;
if (!packsAll.every(validatePackSet)) throw new Error("several-texts-v1.json has an invalid set");
export const packSets: readonly PackSet[] = learnerPool(packsAll);
export const packsNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(packSets, state, today);
/** «оголошення в будинку, лист від оптики, новина» — what kinds of texts a pack holds, and how much there is to read. */
export const packAbout = (p: TextPack): { genres_uk: string; words: number } => ({ genres_uk: p.texts.map(t => t.genre_uk).join(", "), words: packWords(p) });
