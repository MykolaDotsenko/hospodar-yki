import { discoveryStatus, localDate, type LearnerState, type LocalDate } from "@hospodar/domain";

/** The set to offer beside another task: a check due today, else the next one not met yet; null when neither is left for today. */
export function nextSet<S extends { id: string }>(sets: readonly S[], state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { set: S; due: boolean } | null {
  const now = sets.map(set => ({ set, state: discoveryStatus(set, state, today).state }));
  const next = now.find(s => s.state === "due") ?? now.find(s => s.state === "new");
  return next ? { set: next.set, due: next.state === "due" } : null;
}
