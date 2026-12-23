/**
 * «Мій словник» as the screens see it: the learner's own entries (storage/wordStore.ts) and the words they marked in
 * texts, recordings and photo missions (content/words.ts) — one list, one 1/3/7/14/30 schedule. A marked word keeps its
 * place in the learner's progress, so «Практика» and the dictionary never disagree about its day.
 */
import { localDate, reviewCard, studyWordOf, studyWordOfCard, wordCardId, wordKey, wordsDue, type PlaceId, type LearnerState, type PracticeCard, type StudyWord } from "@hospodar/domain";
import type { StoredWord } from "../storage/wordStore.ts";
import { themeWords } from "./lexicon.ts";
import { photoWordItems } from "./photoWords.ts";
import { wordCards } from "./words.ts";

const photoOfCard = new Map(photoWordItems.flatMap(p => p.words.map(w => [wordCardId(p.id, w.term_fi), p.image_id] as const)));

/** Words marked in texts, recordings and photos, with their schedule. */
export const markedStudyWords = (state: Pick<LearnerState, "cards"> | null): StudyWord[] => state
  ? wordCards.flatMap(c => { const w = studyWordOfCard(c, state.cards[c.id], photoOfCard.get(c.id) ?? null); return w ? [w] : []; }) : [];
/** Everything in the dictionary: own entries first (newest first), then marked words by the Finnish alphabet. */
export const studyWords = (own: readonly StoredWord[], state: Pick<LearnerState, "cards"> | null): StudyWord[] =>
  [...own.map(o => studyWordOf(o.word)), ...markedStudyWords(state).sort((a, b) => a.fi.localeCompare(b.fi, "fi"))];
/** The ready set of a place: how many words it has and how many of them are in the dictionary already. */
export function themeWordCount(place: PlaceId, words: readonly Pick<StudyWord, "fi">[]): { total: number; mine: number } {
  const set = themeWords(place), have = new Set(words.map(w => wordKey(w.fi)));
  return { total: set.length, mine: set.filter(e => have.has(wordKey(e.fi))).length };
}
/** How many wait today, own and marked together. */
export const wordsDueToday = (own: readonly StoredWord[], state: Pick<LearnerState, "cards"> | null): number => wordsDue(studyWords(own, state), localDate()).length;

/** The learner's progress after the first answer on a marked word: only its card moves (no task, no score, no skill evidence). */
export const reviewedMarked = (state: LearnerState, id: string, recalled: boolean, now: Date = new Date()): LearnerState =>
  ({ ...state, cards: { ...state.cards, [id]: reviewCard(state.cards[id]!, recalled, now) } });
/** A marked word the learner no longer wants to repeat: its card leaves the schedule; the text and its answers stay. */
export const withoutMarked = (state: LearnerState, id: string): LearnerState => {
  const { [id]: _gone, ...cards } = state.cards;
  return { ...state, cards };
};
/** The review card behind a marked word (its id is the study word's key). */
export const markedCard = (key: string): PracticeCard | undefined => wordCards.find(c => c.id === key);
