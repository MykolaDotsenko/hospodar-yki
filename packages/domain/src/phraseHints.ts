/**
 * Hints while a set phrase, a verb with its case or a marked word is being recalled in «Практика» (methods
 * keyword-mnemonic-retrieval, chunk-learning, spaced-retrieval; LE-01; owner decision DEC-08: help is whole and does not
 * fade). The same rules as in «Мій словник» (wordHints.ts): one hint at a time, only when the learner asks, the smallest
 * help first, and no hint is the whole answer.
 *
 * To say a phrase:   own association → its sentence with the phrase left out → first letters → half of every word
 * To say with a verb: own association → the verb → first letters → half of every word; the ending, which is what the card
 *                     asks about, stays with the learner, and the case is never named
 * To understand:      own association → the dictionary form or the parts of the word → first letters of the meaning
 *
 * An answer given after a hint is recalled, but not alone: it is no miss, and the card returns sooner (learner.ts
 * `helpedReview`). Evidence and limits: research/pedagogy/39-hints-while-recalling-a-phrase-2026-12.md.
 */
import { asksMeaning } from "./bothWays.ts";
import { markAt, wordKey } from "./ownWords.ts";
import type { PracticeCard } from "./practice.ts";
import { firstMeaning, masked, MEANING_MIN, WORDS, type WordHint } from "./wordHints.ts";

export type PracticeHint =
  | Extract<WordHint, { kind: "cue" | "letter" | "half" | "base" }>
  /** The phrase's own sentence; between two parts one word is left out. */
  | { kind: "context"; parts: string[] }
  /** The verb (or «olla» with its adjective) in the dictionary form, without what it governs. */
  | { kind: "verb"; fi: string }
  /** The words a compound is made of. */
  | { kind: "parts"; fi: string[] };

/** «jotakin», «johonkin», «jonkun» … stand for what the phrase needs; they are no part of what is said. */
const PLACEHOLDER = /^jo(ta|hon|sta|lle|lta|n|ssa|lla)(kin|ku|kuta|kun|kuhun|kulle|kulta|kin)?$|^jo(takuta|honkuhun|stakusta|llekulle|ltakulta|nkun)$/u;
/** Verbs whose sentence form does not begin like the dictionary form. */
const STEMS: Record<string, readonly string[]> = {
  olla: ["ole", "oli", "on", "ova"], tehdä: ["tee", "teh", "tei"], käydä: ["käy", "käv"], saada: ["saa", "sai"], viedä: ["vie", "vei"], pitää: ["pid", "pit"],
  tuntea: ["tunne", "tunte", "tunsi"], ottaa: ["ota", "oti", "ott", "otet"], löytää: ["löyd", "löyt", "löys"], joutua: ["joud", "jout"], oppia: ["opi", "oppi"],
  vedota: ["veto"], hakea: ["hae", "hake", "hai"], jäädä: ["jää", "jäi"], aika: ["aika", "aja"], uusi: ["uude", "uusi", "uutt"],
};
/** The first letters that must agree before a word of the sentence is taken for a word of the phrase. */
const stemsOf = (w: string): readonly string[] => STEMS[w] ?? [w.length > 4 ? w.slice(0, Math.min(4, w.length - 2)) : w.slice(0, 3)];
const shared = (a: string, b: string): number => { let n = 0; while (n < a.length && a[n] === b[n]) n++; return n; };

/**
 * The sentence with the phrase taken out, or null when that cannot be done cleanly: a word of the phrase does not stand
 * in the sentence («pyytää kuitti» — «Saisinko kuitin, kiitos?»), or another word would still say it.
 */
export function phraseGap(sentence: string, phrase: string): string[] | null {
  const wanted = (phrase.toLocaleLowerCase("fi-FI").match(WORDS) ?? []).filter(w => !PLACEHOLDER.test(w));
  const words = [...sentence.matchAll(WORDS)].map(m => ({ at: m.index, end: m.index + m[0].length, key: m[0].toLocaleLowerCase("fi-FI") }));
  const taken = new Set<number>();
  // the longest words first: «olla» has little to go by, so it takes the form nearest to the rest of the phrase
  for (const w of [...wanted].sort((a, b) => b.length - a.length)) {
    const near = (i: number) => taken.size ? Math.min(...[...taken].map(t => Math.abs(t - i))) : 0;
    const best = words.flatMap((x, i) => !taken.has(i) && stemsOf(w).some(s => x.key.startsWith(s)) ? [i] : [])
      .sort((a, b) => STEMS[w] ? near(a) - near(b) : shared(words[b]!.key, w) - shared(words[a]!.key, w) || words[a]!.key.length - words[b]!.key.length)[0];
    if (best === undefined) return null;
    taken.add(best);
  }
  if (!taken.size || words.length === taken.size || words.some((x, i) => !taken.has(i) && wanted.some(w => w.length > 3 && x.key.startsWith(w)))) return null;
  const parts: string[] = [];
  let from = 0;
  for (const i of [...taken].sort((a, b) => a - b)) { parts.push(sentence.slice(from, words[i]!.at)); from = words[i]!.end; }
  return [...parts, sentence.slice(from)];
}

/** The verb of a construction: «olla kiinnostunut jostakin» → «olla kiinnostunut», «pystyä tekemään» → «pystyä». */
export const governingWord = (construction: string): string =>
  (construction.match(WORDS) ?? []).filter(w => !PLACEHOLDER.test(w) && w !== "tekemään").join(" ");

/** The kinds whose answer is recalled rather than chosen or worked out: the same ones that keep an own association. */
export const hasHints = (card: Pick<PracticeCard, "kind">): boolean => card.kind === "chunk" || card.kind === "rektio" || card.kind === "word" || card.kind === "phrase";
/** No card has more hints than this; a kept draft that says otherwise is damaged. */
export const PRACTICE_HINTS_MAX = 5;

/** The hints of a card as it is asked today, the smallest help first. The same card always has the same list. */
export function practiceHints(card: PracticeCard, cue: string | null): PracticeHint[] {
  if (!hasHints(card)) return [];
  const out: PracticeHint[] = cue ? [{ kind: "cue", text: cue }] : [];
  const fi = card.reveal.filter(l => l.lang === "fi").map(l => l.text), asked = card.prompt.map(l => l.text).join(" ");
  if (asksMeaning(card)) {
    const meaning = card.reveal.find(l => l.lang === "uk")?.text ?? "", uk = card.kind === "phrase" ? meaning : firstMeaning(meaning);   // a set phrase is a whole sentence
    const mark = card.prompt.find(l => l.mark)?.mark ?? "";
    if (card.kind === "word" && fi.length > 1) out.push({ kind: "parts", fi });
    else if (card.kind === "word" && fi[0] && wordKey(fi[0]) !== wordKey(mark)) out.push({ kind: "base", fi: fi[0] });
    if ((uk.match(WORDS) ?? []).some(w => w.length >= MEANING_MIN)) out.push({ kind: "letter", words: masked(uk, () => 1), lang: "uk" });
    return out;
  }
  const target = fi[0] ?? "";
  if (card.kind === "chunk" && fi[1]) {
    const parts = phraseGap(fi[1], target);
    if (parts) out.push({ kind: "context", parts });
  }
  if (card.kind === "rektio" && fi[1] && !markAt(asked, governingWord(fi[1]))) out.push({ kind: "verb", fi: governingWord(fi[1]) });
  const letter = masked(target, () => 1), half = masked(target, n => Math.ceil(n / 2));
  if (letter.length) out.push({ kind: "letter", words: letter, lang: "fi" });
  if (half.some((x, i) => x.shown !== letter[i]!.shown)) out.push({ kind: "half", words: half, lang: "fi" });
  // a marked word in its sentence: the dictionary form last, unless it stands in the answer already
  const base = card.kind === "word" ? fi.slice(2) : [];
  if (base.length === 1 && wordKey(base[0]!) !== wordKey(target) && !markAt(base[0]!, target)) out.push({ kind: "base", fi: base[0]! });
  return out;
}
