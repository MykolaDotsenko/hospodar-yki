/**
 * «Зв'язати думки» (explicit-context-grammar, yki-constructive-alignment, writing-revision, contrast-uk-fi; R04 coherence):
 * original pairs of short sentences and choppy texts. A list of its own beside the word sets: how two thoughts belong
 * together is another decision than the form of a word (M3-02).
 */
import { validateLinkSet, type LearnerState, type LinkSet, type LocalDate } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/grammar/link-ideas-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

export const linkAll: readonly LinkSet[] = (data as unknown as { sets: LinkSet[] }).sets;
if (!linkAll.every(validateLinkSet)) throw new Error("link-ideas-v1.json has an invalid set");
export const linkSets: readonly LinkSet[] = learnerPool(linkAll);
/** The set to offer before a whole text in the writing workshop. */
export const linkNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(linkSets, state, today);
