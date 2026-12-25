/**
 * «Домовитися» (IV-07, IV-REQ-07; information-gap-decisions, negotiation-repair-dialogues, pre-task-planning,
 * evidence-guided-listening, spaced-retrieval): original talks, two for each life theme. The learner has a card the partner
 * does not know of. Every line of the partner is one recording by one synthetic voice (scripts/render_brief_audio.py); its
 * --check fails CI when a line changes without a new recording. No talk is one of the exam rehearsals (deals.test.ts).
 */
import { validateDealSet, type DealSet, type LearnerState, type LocalDate } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/speaking/deals-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

const bank = data as unknown as { frames: { fi: string; uk: string }[]; sets: DealSet[] };
export const dealsAll: readonly DealSet[] = bank.sets;
if (!dealsAll.every(validateDealSet)) throw new Error("deals-v1.json has an invalid set");
export const dealSets: readonly DealSet[] = learnerPool(dealsAll);
/** Ready phrases for coming to terms: at hand before the first talk, never before the second. */
export const DEAL_FRAMES = bank.frames;
/** The talk to offer beside other speaking: one due today, else the next one not met yet. */
export const dealNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(dealSets, state, today);
export { dealLine, dealLineId } from "./dealAudio.ts";
