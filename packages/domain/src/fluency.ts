/**
 * Repeated telling with shrinking time — "4/3/2" (method fluency-432, P1): after an opinion card the learner may tell the
 * same content aloud three times, each round shorter, and then one minute on a topic that is new to him or her: whether
 * speaking became easier shows on a new topic (de Jong & Perfetti 2011), not on the fourth telling of the same one.
 * Optional, for learners who feel ready; nothing is graded.
 *
 *  - practice windows (120 / 90 / 60 s) are a shortened 4/3/2 for B1 monologues — labelled practice, not a rule;
 *  - with the learner's own consent each round is recorded in the tab and heard again; its pauses are counted on the device
 *    (speechPauses.ts). Neither the sound nor the counts are saved: only how the last round felt, ungraded.
 */
export const FLUENCY_ROUNDS_SECONDS = Object.freeze([120, 90, 60]);
/** One minute on another topic, without preparation. */
export const FLUENCY_NEW_TOPIC_SECONDS = 60;
export type FluencyFeel = "easier" | "same" | "harder";

/** Seconds left in a running round (whole seconds, never negative). The round after the last one is the new topic. */
export function fluencySecondsLeft(round: number, startedMs: number, nowMs: number): number {
  const total = [...FLUENCY_ROUNDS_SECONDS, FLUENCY_NEW_TOPIC_SECONDS][round];
  if (total === undefined) throw new RangeError("No such round");
  return Math.max(0, Math.ceil(total - Math.max(0, nowMs - startedMs) / 1000));
}

/** `recorded` counts the rounds the learner chose to record and hear again. A single round has nothing to compare: no feel. */
export function fluencyEvidence(cardId: string, roundsDone: number, feel: FluencyFeel | null, skill: "speaking" | "writing" = "speaking", recorded = 0) {
  if (!Number.isInteger(roundsDone) || roundsDone < 1 || roundsDone > FLUENCY_ROUNDS_SECONDS.length) throw new RangeError("rounds");
  if (!Number.isInteger(recorded) || recorded < 0 || recorded > roundsDone) throw new RangeError("recorded");
  if (feel === null ? roundsDone > 1 : !["easier", "same", "harder"].includes(feel)) throw new Error("NO_FEEL");
  return { skill, taskId: `${cardId}-fluency-432`, status: "ungraded" as const,
    response: `[repeated telling 4/3/2 (practice ${FLUENCY_ROUNDS_SECONDS.slice(0, roundsDone).join("/")} s), aloud, ${recorded ? `${recorded} round(s) recorded and heard again in the tab, no sound stored` : "not recorded"}; ${roundsDone} round(s)${feel ? `; last round felt ${feel}` : ""}]` };
}
/** One minute on a new topic after the three rounds: that it was told, on which topic; no measure, no grade. */
export function fluencyNewTopicEvidence(cardId: string, topicId: string) {
  if (!topicId || topicId === cardId) throw new Error("NOT_NEW");
  return { skill: "speaking" as const, taskId: `${cardId}-fluency-432-new-topic`, status: "ungraded" as const,
    response: `[one minute (practice ${FLUENCY_NEW_TOPIC_SECONDS} s) aloud on a new topic, ${topicId}, without preparation; no sound stored]` };
}
/** The next topic: another theme the learner has not answered yet, else any other theme; the same choice every time. */
export function fluencyNewTopic<T extends { id: string; group: string }>(card: T, topics: readonly T[], answered: ReadonlySet<string>): T | null {
  const at = topics.findIndex(t => t.id === card.id), after = [...topics.slice(at + 1), ...topics.slice(0, Math.max(0, at))];
  const other = after.filter(t => t.group !== card.group);
  return other.find(t => !answered.has(t.id)) ?? other[0] ?? null;
}
