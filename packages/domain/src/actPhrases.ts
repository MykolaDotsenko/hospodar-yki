/**
 * Set phrases of a speech act that the learner marked come back for review (chunk-learning, spaced-retrieval;
 * pragmatic-speech-acts). A phrase is met beside the learner's own answer (reactionSeries.ts, a single reaction card);
 * the learner — never the program — marks the few worth keeping. From the next day it returns in «Практика» on the
 * 1/3/7/14/30 schedule as a card practice.ts runs like every other:
 *
 *   attempt   what the phrase says, in Ukrainian → the learner says and writes the Finnish phrase from memory
 *   reveal    the phrase; the learner compares (same / partly / different) — a self-report, no score
 *   transfer  a situation of the learner's own where that act is needed, answered with the phrase → ungraded
 *
 * Marking is not a review (words.ts scheduleMarkedWords): it counts no review and no failure.
 */
import type { PracticeCard } from "./practice.ts";
import type { SpeechAct } from "./reactionSeries.ts";
import { finnishSlug } from "./words.ts";

/** One phrase as it stands beside the own answer, with the review card it becomes when marked. */
export interface ActPhrase { cardId: string; fi: string; uk: string }
/** A few chosen phrases are learned; a whole list is not. */
export const PHRASE_MARKS_MAX = 5;

export const actPhraseId = (actId: string, fi: string): string => `ph-${actId}-${finnishSlug(fi)}`;
export const actPhrases = (act: SpeechAct): ActPhrase[] => act.phrases.map(p => ({ cardId: actPhraseId(act.id, p.fi), fi: p.fi, uk: p.uk }));

export function actPhraseCards(act: SpeechAct): PracticeCard[] {
  const doing = act.name_uk.charAt(0).toLowerCase() + act.name_uk.slice(1);
  return actPhrases(act).map(p => ({
    id: p.cardId, kind: "phrase", group: act.name_uk, attemptSkill: "speaking", transferSkill: "speaking", reviewStatus: "draft",
    prompt: [{ label_uk: "Як сказати фінською", text: p.uk, lang: "uk" }],
    reveal: [{ label_uk: "Фраза", text: p.fi, lang: "fi" }],
    transfer: { label_uk: "Твоя ситуація", text: `Згадай або придумай ситуацію, де треба ${doing}, і скажи свою репліку з «${p.fi}».`, lang: "uk" },
  }));
}
/** Tick or untick one phrase; a tick over the limit changes nothing. */
export function togglePhrase(marked: readonly string[], cardId: string): string[] {
  return marked.includes(cardId) ? marked.filter(x => x !== cardId) : marked.length >= PHRASE_MARKS_MAX ? [...marked] : [...marked, cardId];
}
/** The learner's marked phrases (the cards in their schedule), in the order of the pool. */
export function myPhrases<T extends Pick<PracticeCard, "id" | "kind">>(state: { cards: Record<string, unknown> }, cards: readonly T[]): T[] {
  return cards.filter(c => c.kind === "phrase" && Object.hasOwn(state.cards, c.id));
}
