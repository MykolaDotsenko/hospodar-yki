/**
 * «Дві думки про одне» (yki-constructive-alignment, graduated-task-sequencing, explicit-context-grammar, spaced-retrieval;
 * research/yki №26 §7): pairs of original opinions on one question, for reading who thinks what and in what tone. The
 * questions of the texts come neither from a rehearsal nor from the other reading practice (twoViews.test.ts).
 */
import { validateViewSet, viewWords, type LearnerState, type LocalDate, type ViewPart, type ViewSet } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/exam-prep/two-views-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

export const viewsAll: readonly ViewSet[] = (data as unknown as { sets: ViewSet[] }).sets;
if (!viewsAll.every(validateViewSet)) throw new Error("two-views-v1.json has an invalid set");
export const viewSets: readonly ViewSet[] = learnerPool(viewsAll);
/** The set to offer beside other reading: one due today, else the next one not met yet. */
export const viewsNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(viewSets, state, today);
/** How much there is to read, to the nearest ten. */
export const viewAbout = (p: ViewPart): number => Math.round(viewWords(p) / 10) * 10;
