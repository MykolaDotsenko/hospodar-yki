/**
 * Words met in a text come back for review (methods glosses, spaced-retrieval, keyword-mnemonic-retrieval; research #27
 * COG-01 retrieval practice, COG-08 spacing, PSY-04; registry «isolated-word-lists-only»: never a bare list of words).
 *
 * After a word gloss has shown a meaning — in a LEARN reading text, in a listening transcript after the own answers, or
 * among the words of a photo after the own description (photoWords.ts) — the learner may mark the word «Повторити це
 * слово згодом» (MARK_WORD in reading.ts / listening.ts / pictureMission.ts). The final save of that text schedules each
 * marked word for the next day (scheduleMarkedWords). On its day the word comes back in «Практика» as a card
 * (practice.ts runs it like every other card):
 *
 *   attempt   the word in ITS sentence of the text (context, not a list); the learner writes what it means there, in
 *             Ukrainian, in own words — no gloss on screen (registry glosses: «не залишати переклад видимим під час recall»)
 *   reveal    the gloss and the dictionary form; the learner compares (same / partly / different) — a self-report, no score
 *   transfer  an own new Finnish sentence with the word, in any form (delayed productive use) → ungraded
 *
 * «same» moves the word one step up the 1/3/7/14/30 schedule, anything else brings it back the next day. Only the words
 * the learner chose (not every glossed word), never from an EXAM text, and the glosses carry their own proofreading state.
 * Marking is not a review: a newly marked word counts no review and no failure.
 */
import { plusLocalDays, type LearnerState } from "./learner.ts";
import type { PracticeCard, PracticeLine } from "./practice.ts";
import { glossMarks, type ReadingGloss } from "./reading.ts";

/** One text has at most this many glossed words, so at most this many marked ones. */
export const MARKED_WORDS_MAX = 8;
/** A sentence longer than this is cut around the word (with «…»): the card shows context, not a paragraph. */
export const WORD_SENTENCE_MAX = 220;

/** A stable card id for one glossed word of one text: `w-<text id>-<word>`, ASCII (ä, å → a; ö → o). */
export const wordCardId = (textId: string, term: string): string => `w-${textId}-${finnishSlug(term)}`;
/** Finnish text as part of a card id: ASCII, words joined by «-». */
export function finnishSlug(term: string): string {
  return term.toLocaleLowerCase("fi-FI").replace(/[äå]/g, "a").replace(/ö/g, "o")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z\d]+/g, "-").replace(/^-+|-+$/g, "");
}

/** The word a word card asks about: the marked word of its sentence (the card's only Finnish prompt). */
export function markedWord(card: PracticeCard): string | null {
  return card.kind === "word" ? card.prompt.find(l => l.mark)?.mark ?? null : null;
}

/**
 * The sentence of `text` that holds the word as it is marked there (its first whole-word occurrence), trimmed; a very
 * long one is cut around the word. Null when the word is not a whole word of the text.
 */
export function glossSentence(text: string, term: string): string | null {
  const mark = glossMarks(text, [{ term_fi: term, gloss_uk: "-" }])?.[0];
  if (!mark) return null;
  const before = text.slice(0, mark.start);
  const start = Math.max(0, ...[". ", "? ", "! ", "\n"].map(m => { const k = before.lastIndexOf(m); return k < 0 ? 0 : k + m.length; }));
  const ends = [". ", "? ", "! ", "\n"].map(m => text.indexOf(m, mark.end)).filter(k => k >= 0).map(k => k + 1);
  const end = ends.length ? Math.min(...ends) : text.length;
  const raw = text.slice(start, end), sentence = raw.trim();
  if (sentence.length <= WORD_SENTENCE_MAX) return sentence;
  const at = mark.start - start - (raw.length - raw.trimStart().length);           // the word's place in the trimmed sentence
  // Cut between words, never inside one: the nearest space within the 90 characters on each side.
  let from = Math.max(0, at - 90), to = Math.min(sentence.length, at + term.length + 90);
  if (from > 0) from = Math.min(at, sentence.indexOf(" ", from) + 1);
  if (to < sentence.length) to = Math.max(at + term.length, sentence.lastIndexOf(" ", to));
  return `${from > 0 ? "…" : ""}${sentence.slice(from, to).trim()}${to < sentence.length ? "…" : ""}`;
}

/**
 * A gloss's `base_uk` as written in the banks: «hakemus — заява», or several parts of a compound joined by «; »
 * («vahvistus — підтвердження; viesti — повідомлення»). Each part is a Finnish form and its Ukrainian meaning; a part
 * that is not written that way makes the whole value unreadable (null), so nothing is guessed.
 */
export function glossBaseParts(base: string | undefined): { fi: string; uk: string }[] | null {
  if (!base?.trim()) return null;
  const parts = base.split("; ").map(p => {
    const k = p.indexOf(" — ");
    return k > 0 ? { fi: p.slice(0, k).trim(), uk: p.slice(k + 3).trim() } : null;
  });
  return parts.every(p => p && p.fi && p.uk && /\p{Script=Cyrillic}/u.test(p.uk) && !/\p{Script=Cyrillic}/u.test(p.fi))
    ? parts as { fi: string; uk: string }[] : null;
}

/** Where the word was met: a reading text, a listening transcript or the sentences about a photo (the card says which). */
export interface WordSource { id: string; title_fi: string; text: string; kind: "reading" | "listening" | "photo" }
const SOURCE_LINE: Record<WordSource["kind"], string> = {
  reading: "Речення з тексту, який ти читав(ла)",
  listening: "Речення із запису, який ти слухав(ла)",
  photo: "Речення про фото, яке ти описував(ла)",
};

/** The review card of one glossed word of one text; null when the word is not a whole word of the text. */
export function wordCard(src: WordSource, g: ReadingGloss, reviewStatus: string): PracticeCard | null {
  const sentence = glossSentence(src.text, g.term_fi);
  if (!sentence || !sentence.includes(g.term_fi)) return null;
  const parts = glossBaseParts(g.base_uk);
  const compound = parts !== null && parts.length > 1;
  const word = parts && !compound ? parts[0]!.fi : g.term_fi;
  return {
    id: wordCardId(src.id, g.term_fi), kind: "word", group: src.title_fi, attemptSkill: "reading", transferSkill: "writing", reviewStatus,
    prompt: [
      { label_uk: SOURCE_LINE[src.kind], text: sentence, lang: "fi", mark: g.term_fi },
    ],
    reveal: [
      { label_uk: "Значення в цьому реченні", text: g.gloss_uk, lang: "uk" },
      ...(parts ?? []).flatMap((p): PracticeLine[] => [
        { label_uk: compound ? "Частина слова" : "Словникова форма", text: p.fi, lang: "fi" },
        { label_uk: "Значення", text: p.uk, lang: "uk" },
      ]),
    ],
    transfer: { label_uk: "Нове речення", text: `Склади власне речення фінською з «${word}» — про своє життя чи плани. Форма може бути інша, ніж у тексті.`, lang: "uk" },
  };
}

/**
 * Schedule the words marked in a finished text: each comes back the next day, at the first step of 1/3/7/14/30. A new
 * word counts no review and no failure (marking is not a review); a word already scheduled is brought back to the next
 * day — the learner has just looked it up again — and keeps its reviews, failures and own cue.
 */
export function scheduleMarkedWords(state: LearnerState, cardIds: readonly string[], now: Date = new Date()): LearnerState {
  if (!cardIds.length) return state;
  const cards = { ...state.cards };
  for (const id of new Set(cardIds)) {
    const prior = cards[id];
    cards[id] = prior ? { ...prior, stage: 0, due: plusLocalDays(now, 1) }
      : { stage: 0, due: plusLocalDays(now, 1), reviews: 0, failures: 0, lastCorrect: false, lastReviewed: "" };
  }
  return { ...state, cards };
}

/** The words of a text marked for review that have a card in this build, as card ids (unknown terms are left out). */
export function markedWordIds(textId: string, marked: readonly string[] | undefined, cards: readonly Pick<PracticeCard, "id">[]): string[] {
  return (marked ?? []).map(t => wordCardId(textId, t)).filter(id => cards.some(c => c.id === id));
}

/** Scheduled words of the learner (the cards whose id is in their schedule), in the order of the given pool. */
export function myWords<T extends Pick<PracticeCard, "id" | "kind">>(state: Pick<LearnerState, "cards">, cards: readonly T[]): T[] {
  return cards.filter(c => c.kind === "word" && Object.hasOwn(state.cards, c.id));
}
