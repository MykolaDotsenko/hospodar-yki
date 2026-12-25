/**
 * Repetition in both directions (research #27 COG-09, Soderstrom 2026: variable retrieval directions held better after a
 * day than a constant one, most of all in the harder direction; a small study of word pairs, no 30-day result, and no
 * evidence of free conversation). Methods spaced-retrieval, chunk-learning, productive-paraphrasing.
 *
 * A word or set phrase in the 1/3/7/14/30 schedule is first UNDERSTOOD (Finnish → what does it mean) and on its next
 * return SAID (meaning or situation → own Finnish), then understood again, and so on. The step of the schedule decides,
 * so nothing new is stored, every second step must be said by the learner, and a miss starts again from understanding.
 *
 * Only words and set phrases turn round. In the other scheduled tasks (rektio, a form in a sentence, a tense) the form
 * itself is the question; turned round, nothing would be left to decide.
 */
import { glossMarks } from "./reading.ts";
import { validatePracticeCard, type PracticeCard } from "./practice.ts";

export type Direction = "understand" | "say";
export const directionAt = (stage: number): Direction => (stage % 2 === 1 ? "say" : "understand");

/** The direction a card is written in; null for a card that has only one. */
export const ownDirection = (card: Pick<PracticeCard, "kind">): Direction | null =>
  card.kind === "word" ? "understand" : card.kind === "chunk" || card.kind === "phrase" ? "say" : null;
/** The first answer is a meaning, written in Ukrainian (not a choice between Finnish options). */
export const asksMeaning = (card: Pick<PracticeCard, "attemptSkill" | "choice">): boolean => card.attemptSkill === "reading" && !card.choice;

const GAP = "_____";
/**
 * The same card asked the other way round, with the same id and so the same place in the schedule. What was asked and
 * what was revealed change places; the new situation stays. Returns the card itself when it already stands that way, has
 * one direction only, or cannot be turned without printing its answer (the word stands twice in its sentence, or its
 * dictionary form does).
 */
export function cardFacing(card: PracticeCard, want: Direction): PracticeCard {
  const own = ownDirection(card);
  if (!own || own === want || card.turned) return card;
  if (want === "understand") {
    const phrase = card.reveal.find(l => l.lang === "fi"), meaning = card.prompt.find(l => l.lang === "uk");
    if (!phrase || !meaning) return card;
    const rest = card.reveal.filter(l => l !== phrase);
    return { ...card, turned: true, attemptSkill: "reading",
      prompt: [phrase, ...rest.filter(l => l.lang === "fi")],
      reveal: [{ ...meaning, label_uk: "Значення" }, ...rest.filter(l => l.lang === "uk")] };
  }
  const at = card.prompt.find(l => l.mark), meaning = card.reveal[0];
  if (!at?.mark || !meaning) return card;
  const marks = glossMarks(at.text, [{ term_fi: at.mark, gloss_uk: "-" }]), m = marks?.[0];
  if (!m) return card;
  const text = `${at.text.slice(0, m.start)}${GAP}${at.text.slice(m.end)}`;
  const said: PracticeCard = { ...card, turned: true, attemptSkill: "writing",
    prompt: [{ label_uk: "Значення слова в цьому реченні", text: meaning.text, lang: "uk" }, { label_uk: at.label_uk, text, lang: "fi" }],
    reveal: [{ label_uk: "Слово", text: at.text.slice(m.start, m.end), lang: "fi" }, { label_uk: "Усе речення", text: at.text, lang: "fi" }, ...card.reveal.slice(1)] };
  return validatePracticeCard(said) ? said : card;
}

/** The card as it comes back today: an unfinished run keeps the direction it was started in. */
export function cardForReturn(card: PracticeCard, schedule: { stage: number; due: string } | undefined, today: string, draft?: { session?: { turned?: unknown } } | null): PracticeCard {
  const own = ownDirection(card);
  if (!own) return card;
  if (draft?.session) return draft.session.turned === true ? cardFacing(card, own === "say" ? "understand" : "say") : card;
  return schedule && schedule.due <= today ? cardFacing(card, directionAt(schedule.stage)) : card;
}
