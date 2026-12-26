/**
 * The games of «Ігри» (gamification, SENS-09, IV2-06, GAM-01): what is written down when a game ends, and what the list says
 * about it. No points, no levels to unlock, no streak, nothing that fades: a mark stands for a task that was really done, and
 * the best way so far is a reason to try again. A first answer to something heard or read is scored; own Finnish sentences
 * never are — the map or the room has already shown what they did.
 */
import { addDiagnostic, type LearnerState } from "./learner.ts";

export interface GameEnd {
  taskId: string;
  /** A first answer after hearing or reading. */ answer?: { skill: "listening" | "reading"; correct: boolean; text: string };
  /** The learner's own Finnish messages, in order, and how it went: blocks walked or things moved, and questions asked back. */
  told?: { text: string; steps: number; stops: number };
}
export const TOLD_LIMIT = 900;
const NOTE = /^\[game; steps (\d+); stops (\d+)\]/;
export function completeGame(state: LearnerState, end: GameEnd, now: Date = new Date()): LearnerState {
  if (end.answer) return addDiagnostic(state, { skill: end.answer.skill, taskId: end.taskId, status: "scored", correct: end.answer.correct, response: end.answer.text }, now);
  if (!end.told?.text.trim()) throw new Error("A finished game needs an answer");
  return addDiagnostic(state, { skill: "writing", taskId: end.taskId, status: "ungraded",
    response: `[game; steps ${end.told.steps}; stops ${end.told.stops}] ${end.told.text.trim().slice(0, TOLD_LIMIT)}` }, now);
}
/** The best way still in the recent history: fewest questions asked back, then fewest steps. */
export function bestTold(state: Pick<LearnerState, "diagnostics">, taskId: string): { steps: number; stops: number } | null {
  return state.diagnostics.flatMap(d => { const m = d.taskId === taskId ? NOTE.exec(d.response ?? "") : null; return m ? [{ steps: Number(m[1]), stops: Number(m[2]) }] : []; })
    .sort((a, b) => a.stops - b.stops || a.steps - b.steps)[0] ?? null;
}
