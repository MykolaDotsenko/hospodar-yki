/**
 * «Значення → форма» on a new sentence (methods explicit-context-grammar P0 and spaced-retrieval in the canonical
 * 70-method registry; research #30 M3-04 and M3-09, #34 day 14/30 plan). A finished R08 task used to come back on every
 * later day with the very same sentence, so a right form could be the remembered answer. Now a return seven or more days
 * after the last right answer asks the same meaning with ANOTHER word: Olen kaupassa → Maito on jääkaapissa.
 *
 * - The day after, and three days after, the sentence stays the same: it is still being learnt. So it does when the learner
 *   opens a task before its day.
 * - A sentence whose form was wrong comes back until its first form is right; only then the next one is offered.
 * - Each task has three such sentences (days 7, 14, 30 of an unbroken schedule); afterwards the one not seen for longest.
 *
 * The task keeps its id, its card and its record; the record's tag names the sentence (`r08 location m:ok n:2`), so a form
 * on a sentence met for the first time can be told from a repeated one. No learning effect is claimed or measured here.
 */
import { localDate, type Card, type MissionAttempt } from "./learner.ts";
import { r08SentenceOf, validateR08Task, type R08Task } from "./r08.ts";

export const R08_NEW_AFTER_DAYS = 7;
export interface R08NewSentence extends Pick<R08Task, "prompt_fi" | "lemma_fi" | "semantic_question_uk" | "answer_fi" | "accepted_alternatives_fi" |
  "explanation_uk" | "stem_visual_after_answer" | "known_wrong_forms"> {
  id: string; for_id: string; n: number; lemma_uk: string; translation_uk: string; transfer_prompt_uk: string;
}
type Attempt = Pick<MissionAttempt, "taskId" | "grammarTag" | "firstCorrect" | "completedAt">;

/** The task as it is asked with one of its new sentences: same id and meaning, everything about the word replaced. */
export function r08WithSentence(task: R08Task, s: R08NewSentence | null): R08Task {
  if (!s) return task;
  if (s.for_id !== task.id) throw new TypeError("The sentence belongs to another R08 task");
  const marker = (s as { editor_check?: unknown }).editor_check;                 // the sentence's own proofreading, never the task's
  const { review_card: _card, editor_check: _marker, stem_visual_after_answer: _stem, ...base } = task as R08Task & { review_card?: unknown; editor_check?: unknown };
  return { ...base, prompt_fi: s.prompt_fi, lemma_fi: s.lemma_fi, lemma_uk: s.lemma_uk, semantic_question_uk: s.semantic_question_uk, answer_fi: s.answer_fi,
    accepted_alternatives_fi: s.accepted_alternatives_fi, translation_uk: s.translation_uk, explanation_uk: s.explanation_uk, known_wrong_forms: s.known_wrong_forms,
    transfer_prompt_fi: s.transfer_prompt_uk, sentence_n: s.n, stem_transparency: s.stem_visual_after_answer ? "semitransparent" : "transparent",
    ...(s.stem_visual_after_answer ? { stem_visual_after_answer: s.stem_visual_after_answer } : {}), ...(marker ? { editor_check: marker } : {}) } as R08Task;
}
export function validateR08Sentence(s: unknown, task: R08Task | undefined): s is R08NewSentence {
  const x = s as R08NewSentence;
  return !!x && typeof x === "object" && !!task && x.for_id === task.id && Number.isInteger(x.n) && x.n >= 1 && x.n <= 9 && x.id === `r08-n-${task.id.slice(-3)}-${x.n}` &&
    [x.lemma_uk, x.translation_uk].every(t => typeof t === "string" && !!t.trim()) && x.lemma_fi !== task.lemma_fi && x.prompt_fi.includes(`___ (${x.lemma_fi})`) &&
    validateR08Task(r08WithSentence(task, x));
}

const days = (from: string, to: Date) => Math.round((Date.parse(`${localDate(to)}T12:00:00Z`) - Date.parse(`${localDate(new Date(from))}T12:00:00Z`)) / 86_400_000);
const runsOf = (task: Pick<R08Task, "id">, attempts: readonly Attempt[]) => attempts.filter(a => a.taskId === task.id);

/**
 * The sentence to ask now, or null for the task's own first sentence. `card` tells a run whose record has already left
 * the stored history (it was long ago: a new sentence) from a task never done.
 */
export function r08SentenceNow(task: Pick<R08Task, "id">, sentences: readonly R08NewSentence[], attempts: readonly Attempt[], card: Pick<Card, "reviews" | "due"> | undefined, now: Date = new Date()): R08NewSentence | null {
  const own = sentences.filter(s => s.for_id === task.id).sort((a, b) => a.n - b.n), runs = runsOf(task, attempts), last = runs.at(-1);
  if (!own.length || (!last && !card?.reviews)) return null;
  const early = !!card && card.due > localDate(now);
  if (early || (last && (!last.firstCorrect || days(last.completedAt, now) < R08_NEW_AFTER_DAYS)))
    return last ? own.find(s => s.n === r08SentenceOf(last.grammarTag)) ?? null : null;
  const lastUse = (n: number) => runs.map(a => r08SentenceOf(a.grammarTag)).lastIndexOf(n);
  return [...own].sort((a, b) => lastUse(a.n) - lastUse(b.n) || a.n - b.n)[0]!;
}
/** Has this sentence ever been answered? The task's own first sentence is number 0. */
export const r08SeenSentence = (task: Pick<R08Task, "id">, n: number, attempts: readonly Attempt[]): boolean =>
  runsOf(task, attempts).some(a => r08SentenceOf(a.grammarTag) === n);
/** After the key of a new sentence: the sentences of the same meaning this learner has already answered, with their forms. */
export function r08SameMeaning(task: R08Task, sentences: readonly R08NewSentence[], attempts: readonly Attempt[], except: number): Array<{ n: number; promptFi: string; formFi: string }> {
  return [{ n: 0, prompt_fi: task.prompt_fi, answer_fi: task.answer_fi }, ...sentences.filter(s => s.for_id === task.id).sort((a, b) => a.n - b.n)]
    .filter(s => s.n !== except && r08SeenSentence(task, s.n, attempts)).map(s => ({ n: s.n, promptFi: s.prompt_fi, formFi: s.answer_fi }));
}
