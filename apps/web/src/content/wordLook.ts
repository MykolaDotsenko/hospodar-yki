/**
 * What «Знайти слово» says about a word (methods glosses, finnish-morph-contrast): the meaning of the dictionary form — from
 * the app's own words, else from the short list of frequent words that no set holds — and what each ending tells. A word
 * without a meaning here is said to have none; nothing is guessed.
 */
import { OWN_WORD_MAX, wordKey, type LookedItem, type LookedWord, type OwnWordInput } from "@hospodar/domain";
import formBank from "../../../../knowledge/dictionaries/fi/form-meanings-v1.json";
import shortBank from "../../../../knowledge/dictionaries/fi/short-meanings-v1.json";
import { entryInput, lexicon, lookUp, suggestByMeaning, type LexiconEntry } from "./lexicon.ts";
import { learnerPool } from "./release.ts";

export interface FormMeaning { id: string; mark: string; name_fi: string; label_uk: string; more_uk: string; rule: string | null; example_fi?: string; example_uk?: string }
interface ShortUnit { id: string; words: Readonly<Record<string, string>> }
export const formMeaningsAll = formBank.items as FormMeaning[];
export const shortUnitsAll = shortBank.items as unknown as ShortUnit[];
const formMeanings = new Map(learnerPool(formMeaningsAll).map(f => [f.mark, f]));
const short = new Map(learnerPool(shortUnitsAll).flatMap(u => Object.entries(u.words)).map(([fi, uk]) => [wordKey(fi), uk]));

export const markMeaning = (id: string): FormMeaning | null => formMeanings.get(id) ?? null;
export interface WordMeaning { uk: string; entry: LexiconEntry | null }
/** The meaning of a dictionary form. Only an entry for this very word counts, not one that merely has such a form. */
export function meaningOf(lemma: string): WordMeaning | null {
  const key = wordKey(lemma), e = lookUp(lemma), entry = e && wordKey(e.fi) === key ? e : null, uk = entry?.uk ?? short.get(key);
  return uk ? { uk, entry } : null;
}
/** Phrases of the app that begin with the word: «pitää huolta (jostakin)». */
export const phrasesWith = (lemma: string, limit = 3): LexiconEntry[] => {
  const key = wordKey(lemma);
  return lexicon.filter(e => { const k = wordKey(e.fi); return k !== key && k.split(/\s+/)[0] === key; }).slice(0, limit);
};
const senses = (uk: string) => uk.toLocaleLowerCase("uk").replace(/['’ʼ]/g, "").replace(/\([^)]*\)/g, " ").split(/[;,/—]/).map(x => x.trim());
/** Finnish words for a Ukrainian meaning: those that mean just that first, then those whose meaning begins so. */
export function wordsFor(uk: string, limit = 8): { fi: string; uk: string }[] {
  const q = uk.trim().toLocaleLowerCase("uk").replace(/['’ʼ]/g, "").replace(/\s+/g, " ");
  if (q.length < 2) return [];
  const rank = (m: string) => { const at = senses(m).indexOf(q); return at >= 0 ? at : 9; };
  const own = suggestByMeaning(uk, limit).map(e => ({ fi: e.fi, uk: e.uk })), have = new Set(own.map(o => wordKey(o.fi)));
  const more = [...short].filter(([fi, m]) => !have.has(fi) && senses(m).some(x => x === q || q.length > 3 && x.startsWith(q))).map(([fi, m]) => ({ fi, uk: m }));
  return [...own, ...more].map((w, i) => ({ w, r: rank(w.uk), i })).sort((a, b) => a.r - b.r || a.w.fi.split(" ").length - b.w.fi.split(" ").length || a.i - b.i).map(x => x.w).slice(0, limit);
}
/** What «Додати в словник» stores: the dictionary form with its meaning, and the sentence it was met in. */
export function lookedInput(item: Pick<LookedItem, "lemma">, met?: { sentence: string; form: string }): OwnWordInput {
  const m = meaningOf(item.lemma), own = m?.entry ? entryInput(m.entry) : { fi: item.lemma, uk: m?.uk ?? "", from: "Знайдено за формою" };
  return met && met.sentence.length <= OWN_WORD_MAX.sentence ? { ...own, sentence_fi: met.sentence, mark: met.form, sentence_uk: "" } : own;
}
/**
 * All a form can be. A form with a life of its own — «aikana» during, «avulla» with the help of — comes first as itself:
 * «in the time of» would mislead. Words without a meaning follow those that have one.
 */
export function itemsOf(l: LookedWord): LookedItem[] {
  const fixed: LookedItem[] = !l.written && !l.items.some(i => i.lemma === l.word) && meaningOf(l.word) ? [{ lemma: l.word, cls: "word", readings: [{ stem: null, marks: [{ id: "base", text: null }] }], parts: [], forms: [] }] : [];
  return [...fixed, ...l.items];
}
/** The one word a form can be; null when it may be several, or is not known. */
export const onlyWord = (l: LookedWord): LookedItem | null => { const all = itemsOf(l); return all.length === 1 && !l.name ? all[0]! : null; };
