/** R08 meaning→form tasks. Learners get only items cleared for learner use (domain r08.ts); the others are reachable
 *  through the reviewer preview, which records nothing. */
import { r08SentenceNow, r08WithSentence, validateR08Sentence, validateR08Task, type LearnerState, type R08NewSentence, type R08Task } from "@hospodar/domain";
import { learnerPool } from "./release.ts";
import data from "../../../../learning/exercises/b1/grammar/r08-meaning-stems-original-drafts.json";
import later from "../../../../learning/exercises/b1/grammar/r08-new-sentences-v1.json";

type WithCard = R08Task & { review_card?: { status?: string } };
export const r08Drafts = (data as unknown as { exercises: WithCard[] }).exercises;
/** Tasks a learner may run: cleared for learners (domain validateR08Task) and not withheld in this build. */
export const learnerR08Tasks = learnerPool(r08Drafts).filter(t => validateR08Task(t, { requireApproved: true }));

/** New sentences for a task that comes back seven or more days later (domain r08Returns.ts): the same meaning, another word. */
export const r08SentencesAll = (later as unknown as { items: R08NewSentence[] }).items;
if (!r08SentencesAll.every(s => validateR08Sentence(s, r08Drafts.find(t => t.id === s.for_id)))) throw new Error("r08-new-sentences-v1.json has an invalid sentence");
/** Only proofread ones: a sentence is a task of its own to the learner, so the task's own check does not cover it. */
export const learnerR08Sentences = learnerPool(r08SentencesAll).filter(s => { const t = r08Drafts.find(x => x.id === s.for_id)!; return validateR08Task(r08WithSentence(t, s), { requireApproved: true }); });
/** The task as it is asked now: an unfinished run keeps the sentence it began with, otherwise the one its return asks for. */
export function r08TaskNow(task: R08Task, state: Pick<LearnerState, "attempts" | "cards">, draft?: { n?: number } | null, now: Date = new Date()): R08Task {
  if (draft) return r08WithSentence(task, learnerR08Sentences.find(s => s.for_id === task.id && s.n === draft.n) ?? null);
  return r08WithSentence(task, r08SentenceNow(task, learnerR08Sentences, state.attempts, state.cards[task.id], now));
}
/** A stored task or one of its later sentences by its id, for the reviewer. */
export function r08UnitTask(id: string): R08Task | null {
  const s = r08SentencesAll.find(x => x.id === id), t = r08Drafts.find(x => x.id === (s?.for_id ?? id));
  return t ? r08WithSentence(t, s ?? null) : null;
}
