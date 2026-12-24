/**
 * «Від свого до загального» (LEARN-11; yki-constructive-alignment, writing-revision, productive-paraphrasing,
 * contrast-uk-fi; research/yki №26 §7): original sentences and short texts that lead from «я» to what is true for
 * everybody, with the other side and one own example. The questions ask for nothing a rehearsal, the writing workshop or
 * «Від завдання до тексту» asks for (ownToGeneral.test.ts).
 */
import { validateGeneralSet, type GeneralSet, type LearnerState, type LocalDate } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/exam-prep/from-own-to-general-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

export const generalAll: readonly GeneralSet[] = (data as unknown as { sets: GeneralSet[] }).sets;
if (!generalAll.every(validateGeneralSet)) throw new Error("from-own-to-general-v1.json has an invalid set");
export const generalSets: readonly GeneralSet[] = learnerPool(generalAll);
/** The set to offer beside other writing: one due today, else the next one not met yet. */
export const generalNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(generalSets, state, today);
