/**
 * Hints while a word of «Мій словник» is being recalled (methods keyword-mnemonic-retrieval, spaced-retrieval,
 * multimedia-dual-code; LE-01; owner decision DEC-08: help is never taken away because a word went well before).
 *
 * The learner opens hints one at a time, only when they want one, and still recalls the word themselves. The order goes
 * from the own association and another context to the letters, so nobody is given more than they need. No hint is the
 * whole answer: at least one letter of every word stays hidden, and the sentence of a written word has a gap.
 *
 * A word recalled with a hint is recalled — it is no miss — but it was not recalled alone. It comes once more in the same
 * session and returns sooner than it would have without the hint (ownWords.ts `reviewCard`). Evidence and its limits:
 * research/pedagogy/38-hints-while-recalling-a-word-2026-12.md.
 */
import { gapSentence, markAt, taskTarget, wordKey, type StudyWord, type WordTask } from "./ownWords.ts";

export type WordHint =
  /** The learner's own association, and the own sentence they once wrote with the word. */
  | { kind: "cue"; text: string }
  | { kind: "own"; fi: string }
  /** The word in another Finnish sentence, without a translation. */
  | { kind: "sentence"; fi: string; mark: string }
  | { kind: "photo" }
  /** The meaning in Ukrainian, for a word that was only heard. */
  | { kind: "meaning"; uk: string }
  /** The sentence of the word with a gap, for a thing named from its photo. */
  | { kind: "gap"; before: string; after: string }
  /** The beginning of the answer: the first letter, then about half of every word. */
  | { kind: "letter" | "half"; words: MaskedWord[]; lang: "fi" | "uk" }
  /** The dictionary form, where the sentence needs another one and the answer does not stand in it. */
  | { kind: "base"; fi: string };
/** One word of the answer: the letters that are shown and how many are not. */
export interface MaskedWord { shown: string; hidden: number }

/** What a screen can show beside the word itself. */
export interface HintSources { photo: boolean; sentence?: { fi: string; mark: string } | null }

/** The letters of a word, a hyphen or an apostrophe inside it included; brackets and commas belong to no word. */
export const WORDS = /[\p{L}\d]+(?:[-'’ʼ][\p{L}\d]+)*/gu;
export const masked = (text: string, show: (letters: number) => number): MaskedWord[] => (text.match(WORDS) ?? []).map(w => {
  const letters = [...w], n = Math.min(Math.max(1, show(letters.length)), letters.length - 1);
  return { shown: letters.slice(0, Math.max(0, n)).join(""), hidden: letters.length - Math.max(0, n) };
});
/** The first of several meanings, without its notes in brackets: «сусід, сусідка» → «сусід». */
export const firstMeaning = (uk: string): string => uk.replace(/\([^)]*\)/g, " ").split(/[,;/]/).map(p => p.replace(/\s+/g, " ").trim()).find(Boolean) ?? "";
/** A meaning of two or three letters («він») is given away by its first one. */
export const MEANING_MIN = 4;

/** The hints of this step, the smallest help first. The same word always has the same list, so a hint once seen stays. */
export function hintsFor(w: Pick<StudyWord, "fi" | "uk" | "mark" | "sentence_fi" | "cue" | "own_fi">, task: WordTask, from: HintSources): WordHint[] {
  const out: WordHint[] = [], understand = task === "meaning" || task === "hear";
  if (w.cue) out.push({ kind: "cue", text: w.cue });
  if (understand) {
    if (task === "meaning") {
      if (w.own_fi && w.own_fi !== w.sentence_fi) out.push({ kind: "own", fi: w.own_fi });
      if (from.sentence && from.sentence.fi !== w.sentence_fi) out.push({ kind: "sentence", ...from.sentence });
    }
    if (from.photo) out.push({ kind: "photo" });
    const first = firstMeaning(w.uk);
    if ((first.match(WORDS) ?? []).some(t => t.length >= MEANING_MIN)) out.push({ kind: "letter", words: masked(first, () => 1), lang: "uk" });
    return out;
  }
  if (task === "dictate") out.push({ kind: "meaning", uk: w.uk });
  const gap = task === "name" ? gapSentence(w) : null, target = taskTarget(w, task);
  if (gap && !markAt(gap.before, target) && !markAt(gap.after, target)) out.push({ kind: "gap", ...gap });
  const letter = masked(target, () => 1), half = masked(target, n => Math.ceil(n / 2));
  if (letter.length) out.push({ kind: "letter", words: letter, lang: "fi" });
  if (half.some((x, i) => x.shown !== letter[i]!.shown)) out.push({ kind: "half", words: half, lang: "fi" });
  // of «maksaa vuokra ajoissa» only «ajoissa» may be asked: then the dictionary form would say the answer
  if (task !== "name" && wordKey(w.fi) !== wordKey(target) && !markAt(w.fi, target)) out.push({ kind: "base", fi: w.fi });
  return out;
}
