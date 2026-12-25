/**
 * «Справа на 20 хвилин» (task-based, information-gap-decisions, negotiation-repair-dialogues, writing-revision, spaced-retrieval;
 * IV-07, LEARN-10, LEARN-11): original matters of everyday life, each from its first offer to the change nobody planned. The
 * voice message and every line of the talk are one synthetic voice. No matter is one of the exam rehearsals (matters.test.ts).
 */
import { matterProblems, type LearnerState, type LocalDate, type Matter } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/scenarios/matters-v1.json";
import { dealLine } from "./dealAudio.ts";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

export const mattersAll: readonly Matter[] = (data as unknown as { items: Matter[] }).items;
if (mattersAll.some(m => matterProblems(m).length > 0)) throw new Error("matters-v1.json has an invalid matter");
export const matters: readonly Matter[] = learnerPool(mattersAll);
/** The matter to offer: one to be told from memory today, else the next one not met yet. */
export const matterNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(matters, state, today);
export const matterVoice = (m: Pick<Matter, "id">) => dealLine({ id: m.id }, "voice");
