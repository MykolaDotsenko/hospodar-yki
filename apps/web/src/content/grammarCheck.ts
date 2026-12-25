/**
 * The withheld sentences of the grammar checks after 14 and 30 days (QL-04, R8-09). This file and the check on the
 * «Через 7 / 14 / 30 днів» screen are the only ones that may load them: a sentence met in practice would measure memory
 * of the sentence, not of the form (grammarCheck.test.ts).
 */
import { grammarRetentionQueue, validateGrammarCheckBank, type GrammarCheckBank, type GrammarCheckItem, type LearnerState } from "@hospodar/domain";
import heldOut from "../../../../learning/exercises/b1/held-out/grammar-checks-v1.json";
import { learnerPool } from "./release.ts";
import { FAMILIES, workshopItems } from "./workshop.ts";

const items = learnerPool((heldOut as unknown as { items: GrammarCheckItem[] }).items);
export const grammarCheckBank: GrammarCheckBank = { version: "grammar-checks-v1", items };
const errors = validateGrammarCheckBank(grammarCheckBank, FAMILIES);
if (errors.length) throw new Error(`grammar-checks-v1.json: ${errors.join("; ")}`);

export const grammarChecks = (state: Pick<LearnerState, "attempts" | "retention">, now: Date = new Date()) =>
  grammarRetentionQueue(state, grammarCheckBank, FAMILIES, workshopItems, now);
