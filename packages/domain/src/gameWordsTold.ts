/**
 * «Поясни слово» (gamification, productive-paraphrasing, cefr-mediation-paraphrase, spaced-retrieval): saying a thing without its
 * word, as one does when the word does not come. Two games: a riddle whose clues come one at a time from hard to easy, and
 * a word to explain in Finnish without the word itself and its nearest neighbours. The own explanation returns some days
 * later without the word: if it can be guessed from it, it worked. Nobody grades the explanation.
 */
import type { FinnishLexicon } from "./finnishLexicon.ts";
import { addDiagnostic, localDate, plusLocalDays, type LearnerState, type LocalDate } from "./learner.ts";

export interface Riddle { id: string; level: string; word_fi: string; word_uk: string; accept_fi: string[]; clues: { fi: string; uk: string }[] }
export interface ToldWord { id: string; level: string; word_fi: string; word_uk: string; accept_fi: string[]; /** Dictionary forms that may not be used. */ avoid: string[]; model_fi: string; model_uk: string }
export const RIDDLE_CLUES = 3, TOLD_RETURN_DAYS = 3, TOLD_MIN_WORDS = 5;

const plain = (s: string) => s.toLocaleLowerCase("fi-FI").replace(/[^\p{L}\d\s-]/gu, "").replace(/\s+/g, " ").trim();
export const isTheWord = (x: Pick<Riddle, "word_fi" | "accept_fi">, answer: string): boolean => [x.word_fi, ...x.accept_fi].some(w => plain(w) === plain(answer));
/** The words of a text that are forms or parts of a forbidden word: «sateenvarjon», «varjo» for «sateenvarjo». */
export function forbiddenWords(text: string, x: Pick<ToldWord, "word_fi" | "avoid" | "accept_fi">, lexicon: Pick<FinnishLexicon, "read"> | null): string[] {
  const no = new Set([x.word_fi, ...x.accept_fi, ...x.avoid].map(plain));
  // «portaat» is named as people know it; its other forms are found by the dictionary form
  for (const x1 of [...no]) { const r = lexicon?.read(x1) ?? []; if (r.length > 0 && !r.some(y => plain(y.lemma).replaceAll("|", "") === x1)) for (const y of r) no.add(plain(y.lemma).replaceAll("|", "")); }
  return [...new Set((text.match(/[\p{L}-]+/gu) ?? []).filter(w => {
    const p = plain(w);
    return no.has(p) || (lexicon?.read(p) ?? []).some(r => no.has(plain(r.lemma).replaceAll("|", "")));
  }))];
}
export const toldWordCount = (text: string): number => (text.match(/[\p{L}\d]+/gu) ?? []).length;

/* ---- the own explanation comes back ---- */
const SAID = /^\[explained\] ([\s\S]+)$/;
export interface ToldReturn<W> { word: W; own: string; since: LocalDate; opens: LocalDate }
/** Own explanations that are ready to be guessed from: written long enough ago and not guessed yet. */
export function toldReturns<W extends { id: string }>(words: readonly W[], state: Pick<LearnerState, "diagnostics">): ToldReturn<W>[] {
  return words.flatMap(word => {
    const last = state.diagnostics.filter(d => d.taskId === word.id).at(-1), own = last && SAID.exec(last.response ?? "")?.[1];
    if (!last || !own || state.diagnostics.some(d => d.taskId === `${word.id}-back`)) return [];
    const at = new Date(last.completedAt);
    return [{ word, own, since: localDate(at), opens: plusLocalDays(at, TOLD_RETURN_DAYS) }];
  });
}
export const toldReturnsDue = <W extends { id: string }>(words: readonly W[], state: Pick<LearnerState, "diagnostics">, today: LocalDate = localDate()): ToldReturn<W>[] => toldReturns(words, state).filter(r => r.opens <= today);
/** Neither the explanation nor the guess from it is graded: both are the learner's own Finnish. */
export const saveTold = (state: LearnerState, word: { id: string }, text: string, now: Date = new Date()): LearnerState => {
  if (!text.trim()) throw new Error("An explanation needs words");
  return addDiagnostic(state, { skill: "writing", taskId: word.id, status: "ungraded", response: `[explained] ${text.trim()}` }, now);
};
export const saveToldBack = (state: LearnerState, word: { id: string }, guess: string, right: boolean, now: Date = new Date()): LearnerState =>
  addDiagnostic(state, { skill: "writing", taskId: `${word.id}-back`, status: "ungraded", response: `[guessed from the own explanation: ${right ? "yes" : "no"}] ${guess}` }, now);
