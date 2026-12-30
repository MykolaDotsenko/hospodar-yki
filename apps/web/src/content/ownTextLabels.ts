/** Which saved texts are the learner's own and unaided. Apart from ownText.ts, whose word forms are too much to load for a count. */
import type { Diagnostic, LearnerState } from "@hospodar/domain";

/** Labels of texts written before any model or key of that task; a guided rewrite is never the learner's own pattern. */
export const OWN = /^\[(independent draft|new task, no (?:model|text) shown|new situation, no |changed situation, no |photo situation, own message before any model|picture, unassisted first attempt|self-check)[^\]]*\]\s*/;
export const isOwnText = (d: Pick<Diagnostic, "skill" | "status" | "response">): boolean => d.skill === "writing" && d.status === "ungraded" && OWN.test(d.response ?? "");
export const ownTextCount = (state: Pick<LearnerState, "diagnostics">): number => state.diagnostics.filter(isOwnText).length;

/** Not free use of a word: written after a model, in Ukrainian, or because exactly this word was asked for. */
const NOT_FREE = /^\[(guided|supported|mediation [^\]]*Ukrainian|spaced review|marked word|own recall|said aloud|dictogloss|guessed)/;
/** Fewer words than this are an answer to a question, not an own text. */
const TEXT_LEAST = 6;
/** Everything the learner put into Finnish freely, written or as speech in writing, newest first; for «Свої слова в тексті». */
export const freeTexts = (state: Pick<LearnerState, "diagnostics">): string[] => state.diagnostics
  .filter(d => (d.skill === "writing" || d.skill === "speaking") && d.status === "ungraded" && !NOT_FREE.test(d.response ?? ""))
  .map(d => (d.response ?? "").replace(/^(?:\[[^\]]*\]\s*)+/, "").replace(/^supported:\S+\s*/, "").trim())
  .filter(t => (t.match(/\p{L}+/gu) ?? []).length >= TEXT_LEAST && !/[\u0400-\u04FF]/.test(t)).reverse();
