/**
 * How much help a missed grammar task gives (LE-03, SENS-06, AC-49): it fades as the learner's own first answers become right,
 * and it comes back with a miss. The task, its key and the new situation after it are the same for everybody.
 *
 *  - `example`: no task of this form has come out at the first try yet → the question and one worked example on another word;
 *  - `question`: some have → the question only;
 *  - `own`: this form has come out before, and the last three tasks of its family came out at the first try → no help at first;
 *    the question waits behind a button, so fading too early costs one tap and nothing else.
 *
 * Only first answers count, one per task: a guided second try or a repeated task is no evidence (MOT-07). A spoken form where
 * the written one was asked neither proves the form nor counts as a miss (M3-06).
 */
import { isSpokenForm, type LearnerState } from "./learner.ts";
import type { WorkshopItem } from "./bottleneck.ts";

export type HelpLevel = "example" | "question" | "own";
export const OWN_AFTER = 3;

export function helpLevel(state: Pick<LearnerState, "attempts">, taskId: string, tag: string, familyTags: readonly string[], items: readonly WorkshopItem[]): HelpLevel {
  const item = new Map(items.map(i => [i.id, i])), met = new Set<string>([taskId]), firsts: { tag: string; right: boolean }[] = [];
  for (const a of state.attempts ?? []) {
    const i = item.get(a.taskId);
    if (!i || met.has(a.taskId) || !(i.tag === tag || familyTags.includes(i.tag))) continue;
    met.add(a.taskId);
    if (!isSpokenForm(i, a.firstAnswer)) firsts.push({ tag: i.tag, right: a.firstCorrect === true });
  }
  if (!firsts.some(f => f.tag === tag && f.right)) return "example";
  const last = firsts.slice(-OWN_AFTER);
  return last.length === OWN_AFTER && last.every(f => f.right) ? "own" : "question";
}
