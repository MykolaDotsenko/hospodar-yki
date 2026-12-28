/** Which saved texts are the learner's own and unaided. Apart from ownText.ts, whose word forms are too much to load for a count. */
import type { Diagnostic, LearnerState } from "@hospodar/domain";

/** Labels of texts written before any model or key of that task; a guided rewrite is never the learner's own pattern. */
export const OWN = /^\[(independent draft|new task, no (?:model|text) shown|new situation, no |changed situation, no |photo situation, own message before any model|picture, unassisted first attempt|self-check)[^\]]*\]\s*/;
export const isOwnText = (d: Pick<Diagnostic, "skill" | "status" | "response">): boolean => d.skill === "writing" && d.status === "ungraded" && OWN.test(d.response ?? "");
export const ownTextCount = (state: Pick<LearnerState, "diagnostics">): number => state.diagnostics.filter(isOwnText).length;
