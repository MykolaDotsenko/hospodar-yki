/**
 * «Звідки почати курс» (RANGE-01, LEARN-02, PER-01, AC-03): where the course materials would fit, from the learner's own
 * FIRST answers in the starting diagnostic, and — when those answers were nearly all wrong or nearly all right — from an
 * optional second step: one short text and one short recording, easier or harder than the diagnostic. Two short steps
 * instead of one long test (a two-stage design); the cut points below are editorial, not calibrated on learners.
 *
 * It suggests a stage of the MATERIALS and nothing else: never a level of the learner, never a YKI prediction. Only
 * understanding is used (reading, listening): writing and speaking have no score here. Every stage stays open to choose.
 */
import type { CourseStageId } from "./course.ts";
import type { DiagnosticBaseline, DiagnosticReadingQuestion } from "./diagnostic.ts";
import { firstOutcomes, type LearnerState } from "./learner.ts";

export const START_PACK_IDS = Object.freeze(["lower", "upper"] as const);
export type StartPackId = typeof START_PACK_IDS[number];
export interface StartPack {
  id: StartPackId;
  text: { id: string; title_fi: string; text_fi: string; questions: DiagnosticReadingQuestion[] };
  recording: { id: string; title_fi: string; questions: DiagnosticReadingQuestion[] };
}
export interface StartCount { right: number; of: number }
export interface StartAdvice {
  stage: CourseStageId;
  /** First answers of the diagnostic: reading, and listening when a recording was answered. */
  first: StartCount & { listening: boolean };
  /** The second step that would tell more; null when the first one was enough. */
  pack: StartPackId | null;
  /** First answers of the second step so far: its text, or its text and recording. */
  second: (StartCount & { listening: boolean }) | null;
}

/** Fewer than half right: the materials were too hard to learn from. */
export const START_LOW = 1 / 2;
/** Five of six right: harder ones would tell more. */
export const START_HIGH = 5 / 6;
/** Fewer first answers than this never put a learner above B1 on their own. */
export const START_ENOUGH = 5;

type Evidence = Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds" | "archivedFirstDiagnostics">;

/** Right first answers of a whole part; null when a question is unanswered, was answered with help, or its outcome is no longer known. */
function countOf(questions: readonly DiagnosticReadingQuestion[], state: Evidence): StartCount | null {
  const out = firstOutcomes(state);
  const lost = new Set(state.archivedDiagnosticIds ?? []);
  for (const e of state.archivedFirstDiagnostics ?? []) lost.delete(e.taskId);
  let right = 0;
  for (const q of questions) {
    const o = out.get(q.id);
    if (o === undefined || o === "practice" || lost.has(q.id)) return null;
    if (o === "key") right++;
  }
  return { right, of: questions.length };
}
const plus = (a: StartCount, b: StartCount | null) => ({ right: a.right + (b?.right ?? 0), of: a.of + (b?.of ?? 0), listening: b !== null });
const share = (c: StartCount) => c.right / c.of;

/** null: the diagnostic's reading has no first answers yet, so there is nothing to suggest from. */
export function startAdvice(state: Evidence, baseline: DiagnosticBaseline, packs: readonly StartPack[]): StartAdvice | null {
  const reading = countOf(baseline.reading.questions, state);
  if (!reading) return null;
  const heard = (baseline.listeningProbes ?? []).map(p => countOf(p.questions, state)).find(c => c !== null) ?? null;
  const first = plus(reading, heard);
  const low = share(first) < START_LOW, high = share(first) >= START_HIGH;
  const base: CourseStageId = low ? "a22" : high && first.of >= START_ENOUGH ? "b1plus" : "b1";
  const pack = packs.find(p => p.id === (low ? "lower" : high ? "upper" : null)) ?? null;
  const text = pack && countOf(pack.text.questions, state);
  if (!pack || !text) return { stage: base, first, pack: pack?.id ?? null, second: null };
  const second = plus(text, countOf(pack.recording.questions, state));
  const stage: CourseStageId = low ? (share(second) < START_LOW ? "a13" : "a22") : share(second) >= START_HIGH ? "b21" : base;
  return { stage, first, pack: pack.id, second };
}

/** The question of the second step to answer now: the first one without an answer, reading first; null when all are answered. */
export function startQuestion(pack: StartPack, state: Evidence): { part: "reading" | "listening"; at: number; of: number; question: DiagnosticReadingQuestion } | null {
  const out = firstOutcomes(state);
  for (const [part, qs] of [["reading", pack.text.questions], ["listening", pack.recording.questions]] as const) {
    const at = qs.findIndex(q => !out.has(q.id));
    if (at !== -1) return { part, at, of: qs.length, question: qs[at]! };
  }
  return null;
}

export function validateStartPacks(x: unknown): x is StartPack[] {
  const ok = (qs: DiagnosticReadingQuestion[]) => Array.isArray(qs) && qs.length === 3 && qs.every(q => q && typeof q.id === "string" && !!q.prompt_fi?.trim() &&
    Array.isArray(q.options) && q.options.length === 3 && new Set(q.options).size === 3 && Number.isInteger(q.correct_index) && q.correct_index >= 0 && q.correct_index < 3 && !!q.explanation_uk?.trim());
  const packs = x as StartPack[];
  return Array.isArray(packs) && packs.every(p => p && START_PACK_IDS.includes(p.id) && !!p.text?.text_fi?.trim() && !!p.text.title_fi?.trim() && !!p.recording?.title_fi?.trim() && ok(p.text.questions) && ok(p.recording.questions)) &&
    new Set(packs.flatMap(p => [...p.text.questions, ...p.recording.questions].map(q => q.id))).size === packs.length * 6;
}
