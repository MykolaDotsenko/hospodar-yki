/** «Основа слова» (finnish-morph-contrast; research #30 M02/M05/M06): original sentences, the ending given, the stem built by the learner. */
import { discoveryStatus, localDate, validateStemSet, type FamilyStatus, type LearnerState, type LocalDate, type StemSet } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/grammar/stem-forms-v1.json";
import { learnerPool } from "./release.ts";

export const stemAll: readonly StemSet[] = (data as unknown as { sets: StemSet[] }).sets;
if (!stemAll.every(validateStemSet)) throw new Error("stem-forms-v1.json has an invalid set");
export const stemSets: readonly StemSet[] = learnerPool(stemAll);

/** The list's three groups, in the bank's order: one type at a time first, the mixed sets last (interleaving-grammar). */
export const STEM_GROUPS: readonly { id: string; title_uk: string; of: (s: StemSet) => boolean }[] = [
  { id: "nominal", title_uk: "Іменники й прикметники", of: s => s.part === "nominal" && !s.mixed },
  { id: "verb", title_uk: "Дієслова", of: s => s.part === "verb" && !s.mixed },
  { id: "mixed", title_uk: "Мішанка: різні типи разом", of: s => !!s.mixed },
];

/**
 * «Майстерня»: the sets that train the stem behind a grammar tag of the cloze bank. Only for tags whose wrong answers can
 * come from the stem; a wrong case or a wrong tense meaning is another matter (M3-02) and has its own sets.
 */
export const TAG_STEMS: Record<string, readonly string[]> = {
  kpt: ["st-lukea", "st-tavata", "st-kauppa", "st-katu", "st-ilta"], verb_type_1: ["st-lukea"], verb_type_4: ["st-tavata"],
  imperfekti: ["st-maksaa"], genetiivi: ["st-kauppa", "st-katu", "st-nainen", "st-huone", "st-ovi"], plural: ["st-taloja", "st-ravintoloita"],
};
/** The set to offer at a weak spot: behind the tag missed most often, a check due today first, then one not met yet. */
export function familyStems(status: Pick<FamilyStatus, "wrongByTag">, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { set: StemSet; due: boolean } | null {
  const tags = Object.entries(status.wrongByTag).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([tag]) => tag);
  const own = tags.flatMap(tag => TAG_STEMS[tag] ?? []).flatMap(id => stemSets.filter(s => s.id === id)).map(set => ({ set, state: discoveryStatus(set, state, today).state }));
  const next = own.find(s => s.state === "due") ?? own.find(s => s.state === "new");
  return next ? { set: next.set, due: next.state === "due" } : null;
}
