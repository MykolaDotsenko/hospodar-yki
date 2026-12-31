/**
 * «Основа слова» (finnish-morph-contrast; research #30 M02/M05/M06): original sentences, the ending given, the stem built
 * by the learner. «Дієслово вирішує відмінок» (chunk-learning, contrast-uk-fi; M04, M3-06): the same steps, but the ending
 * is the learner's to recall. «Весь предмет чи частина» (explicit-context-grammar, contrast-uk-fi; M03, M3-05): the form of
 * the object, decided by what the sentence says. «Де, звідки, куди» (contrast-uk-fi; M01, IV2-04): the form of a place,
 * built from the verb's question and the type of place. Four banks and four lists, because a wrong stem, a verb's case,
 * the meaning of the object's form and the direction of a place are different mistakes (M3-02).
 */
import { discoveryStatus, isGovernment, localDate, stemReturn, validateStemSet, type FamilyStatus, type LearnerState, type LocalDate, type StemSet, type StemWord } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/grammar/stem-forms-v1.json";
import government from "../../../../learning/exercises/b1/grammar/verb-government-v1.json";
import object from "../../../../learning/exercises/b1/grammar/object-case-v1.json";
import place from "../../../../learning/exercises/b1/grammar/place-cases-v1.json";
import again from "../../../../learning/exercises/b1/grammar/again-words-v1.json";
import { learnerPool } from "./release.ts";

export const stemAll: readonly StemSet[] = (data as unknown as { sets: StemSet[] }).sets;
if (!stemAll.every(validateStemSet)) throw new Error("stem-forms-v1.json has an invalid set");
export const stemSets: readonly StemSet[] = learnerPool(stemAll);
export const governmentAll: readonly StemSet[] = (government as unknown as { sets: StemSet[] }).sets;
if (!governmentAll.every(s => validateStemSet(s) && isGovernment(s))) throw new Error("verb-government-v1.json has an invalid set");
export const governmentSets: readonly StemSet[] = learnerPool(governmentAll);
export const objectAll: readonly StemSet[] = (object as unknown as { sets: StemSet[] }).sets;
if (!objectAll.every(s => validateStemSet(s) && s.part === "object")) throw new Error("object-case-v1.json has an invalid set");
export const objectSets: readonly StemSet[] = learnerPool(objectAll);
export const placeAll: readonly StemSet[] = (place as unknown as { sets: StemSet[] }).sets;
if (!placeAll.every(s => validateStemSet(s) && s.part === "place")) throw new Error("place-cases-v1.json has an invalid set");
export const placeSets: readonly StemSet[] = learnerPool(placeAll);
/** All four lists: every set the word-by-word screen (StemRun.tsx) opens. */
export const wordSetsAll: readonly StemSet[] = [...stemAll, ...governmentAll, ...objectAll, ...placeAll];
export const wordSets: readonly StemSet[] = [...stemSets, ...governmentSets, ...objectSets, ...placeSets];

/**
 * What a missed word of a check comes back with: for every word of every check one more sentence for the same rule, in the
 * same place of the list (spaced-retrieval, error-bottleneck-deliberate). Each set must hold together as a check of its own.
 */
export interface AgainWords { id: string; set_id: string; level: string; title_uk: string; words: StemWord[] }
export const againAll: readonly AgainWords[] = (again as unknown as { sets: AgainWords[] }).sets;
/** The set with these sentences in the place of its check. */
export const withAgain = (set: StemSet, words: readonly StemWord[]): StemSet => ({ ...set, delayed_check: { ...set.delayed_check, words: [...words] } });
if (!againAll.every(a => { const set = wordSetsAll.find(s => s.id === a.set_id); return !!set && a.id === `again-${set.id}` && validateStemSet(withAgain(set, a.words)); }))
  throw new Error("again-words-v1.json has an invalid set");
const againSets = learnerPool(againAll);
/** The set as this learner meets it now: after a check with misses only the missed words, in new sentences (stemReturn). */
export const wordSetNow = (set: StemSet, state: Pick<LearnerState, "cards" | "attempts">): StemSet => stemReturn(set, state, againSets.find(a => a.set_id === set.id)?.words);

/** The list's three groups, in the bank's order: one type at a time first, the mixed sets last (interleaving-grammar). */
export const STEM_GROUPS: readonly { id: string; title_uk: string; of: (s: StemSet) => boolean }[] = [
  { id: "nominal", title_uk: "Іменники й прикметники", of: s => s.part === "nominal" && !s.mixed },
  { id: "verb", title_uk: "Дієслова", of: s => s.part === "verb" && !s.mixed },
  { id: "mixed", title_uk: "Мішанка: різні типи разом", of: s => !!s.mixed },
];

/**
 * «Майстерня»: the word sets behind a grammar tag of the cloze bank – the stem for tags whose wrong answers can come from
 * the stem, the government of verbs for the two rektio tags, the form of the object for `object`, the form of a place for the six place cases. A wrong tense
 * meaning is another matter (M3-02) and has its own sets.
 */
export const TAG_STEMS: Record<string, readonly string[]> = {
  kpt: ["st-lukea", "st-tavata", "st-kauppa", "st-katu", "st-ilta"], verb_type_1: ["st-lukea"], verb_type_4: ["st-tavata"],
  imperfekti: ["st-maksaa"], genetiivi: ["st-kauppa", "st-katu", "st-nainen", "st-huone", "st-ovi"], plural: ["st-taloja", "st-ravintoloita"],
  rektio_elatiivi: ["rk-pitaa", "rk-loytaa", "rk-osallistua", "rk-tyytyvainen", "rk-sairastua", "rk-tyo"], rektio_partitiivi: ["rk-pitaa", "rk-auttaa", "rk-sekoitus-yhteiskunta"],
  inessiivi: ["pa-keittio", "pa-unohtaa", "pa-sekoitus-asiat"], elatiivi: ["pa-ostaa", "pa-turku", "pa-sekoitus-koti"], illatiivi: ["pa-unohtaa", "pa-keittio", "pa-sekoitus-koti"],
  adessiivi: ["pa-keittio", "pa-turku", "pa-sekoitus-asiat"], ablatiivi: ["pa-ostaa", "pa-keittio", "pa-sekoitus-asiat"], allatiivi: ["pa-unohtaa", "pa-turku", "pa-keittio"],
  object: ["ob-kesken", "ob-kaksi-muotoa", "ob-paljonko", "ob-kielto", "ob-kasky", "ob-monikko", "ob-sekoitus-koti", "ob-sekoitus-tyo"],
};
/** The set to offer at a weak spot: behind the tag missed most often, a check due today first, then one not met yet. */
export function familyStems(status: Pick<FamilyStatus, "wrongByTag">, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { set: StemSet; due: boolean } | null {
  const tags = Object.entries(status.wrongByTag).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([tag]) => tag);
  const own = tags.flatMap(tag => TAG_STEMS[tag] ?? []).flatMap(id => wordSets.filter(s => s.id === id)).map(set => ({ set, state: discoveryStatus(set, state, today).state }));
  const next = own.find(s => s.state === "due") ?? own.find(s => s.state === "new");
  return next ? { set: next.set, due: next.state === "due" } : null;
}
