/**
 * Words the learner marked in a text come back for review (domain words.ts; methods glosses, spaced-retrieval,
 * keyword-mnemonic-retrieval). One review card per glossed word of a LEARN reading text or long listening lesson and per
 * word of a photo (content/photoWords.ts), built
 * from the gloss sets this build already shows (content/reading.ts, content/listening.ts): a release build keeps only
 * published sets, so it has none today, and a text an EXAM rehearsal uses carries no glosses at all. A card is served
 * only once the learner has marked its word (it is in their schedule); the cards are never a list to drill.
 */
import { cardForReturn, validatePracticeCard, wordCard, type PracticeCard } from "@hospodar/domain";
import { readingGlossSet, readingGlossStatus, readingItems } from "./reading.ts";
import { builtFrom } from "./release.ts";
import { glossesFor, listeningLessons, mediaFor } from "./listening.ts";
import { practiceCards } from "./practice.ts";
import { photoWordCardsAll } from "./photoWords.ts";
import { phraseCards } from "./reactionSeries.ts";

/** A word card shows a sentence of its text and the gloss: its draft note follows both units. */
const traced = <T extends object | null>(card: T, ...stored: unknown[]): T => (card ? builtFrom(card, ...stored) : card);
const built = [
  ...readingItems.flatMap(i => (i.glosses ?? []).map(g =>
    traced(wordCard({ id: i.id, title_fi: i.title_fi, text: i.text_fi, kind: "reading" }, g, readingGlossStatus(i.id)), i.id, readingGlossSet(i.id)))),
  ...listeningLessons.flatMap(l => {
    const set = glossesFor(l), text = mediaFor(l).transcript;
    return set && text ? set.glosses.map(g => traced(wordCard({ id: l.id, title_fi: l.title_fi, text, kind: "listening" }, g, set.status), l.id, set.id)) : [];
  }),
  ...photoWordCardsAll,
];
if (built.some(c => c === null || !validatePracticeCard(c))) throw new Error("a glossed word does not make a valid review card");
/** Review cards of every glossed word in this build (served only when the learner marked the word). */
export const wordCards = built as PracticeCard[];
/** Everything the 1/3/7/14/30 schedule may serve: the practice banks and the learner's marked words and set phrases. */
export const spacedCards: PracticeCard[] = [...practiceCards, ...wordCards, ...phraseCards];
if (new Set(spacedCards.map(c => c.id)).size !== spacedCards.length) throw new Error("two review cards share an id");
/** The card as it comes back today, understood on one return and said on the next (COG-09); its draft note stays that of the stored card. */
export const cardToday = (card: PracticeCard, ...at: [Parameters<typeof cardForReturn>[1], string, Parameters<typeof cardForReturn>[3]]): PracticeCard => {
  const facing = cardForReturn(card, ...at);
  return facing === card ? card : builtFrom(facing, card);
};
/** How «Практика» names the learner's own marked words (not a bank of its own: listed only once a word is marked). */
export const WORD_KIND = { kind: "word" as const, title: "Мої слова",
  about: "Слова, які ти позначив(ла) під час читання, аудіювання чи фото-місії: згадай значення в реченні, потім ужий слово у власному реченні. Ці самі слова є в «Моєму словнику», розклад спільний." };
/** The same for set phrases marked beside an own reaction (domain actPhrases.ts). */
export const PHRASE_KIND = { kind: "phrase" as const, title: "Мої фрази",
  about: "Готові фрази, які ти позначив(ла) в ситуаціях: згадай їх фінською, потім ужий у своїй ситуації." };
/** Cards that exist in a list only because the learner marked them. */
export const isMarkedKind = (kind: PracticeCard["kind"]) => kind === "word" || kind === "phrase";
