/**
 * «Мій прогрес» (DEC-09; UX-05, UIO-08, QL-09, R6-10, unseen-diagnostics): what the level rule of domain progressLevel.ts
 * reads and says here — first answers of every labelled LEARN text, the count of finished tasks by skill, and the texts and
 * recordings a regular check may take. Nothing of the simulation and nothing kept for the 7/14/30-day checks is in the pool.
 */
import { checkStatus, hasDiagnosticEvidence, KEYED_SKILLS, levelBand, longCorrect, longKey, longPrompt, noteProgress, planCheck, PROGRESS_STRANDS, shownChoices, skillLook,
  type CheckStatus, type CheckTask, type DoneCount, type KeyedSkill, type LearnerState, type LevelBand, type ListeningLesson, type LocalDate, type LongText, type ProgressLog, type ProgressStrand, type ReadingItem, type SkillLook } from "@hospodar/domain";
import { labelledTexts } from "./kindTexts.ts";
import { isNovella, listeningLessons, liveVoiceOf, mediaFor, videoLessonOf } from "./listening.ts";
import { longTexts } from "./longTexts.ts";
import { readingItems } from "./reading.ts";
import { skillKinds } from "./skillKinds.ts";
import { labelOf } from "./taskLabels.ts";

/* ---------- how much is done ---------- */
/** Tasks finished and tasks there are, by skill. A kind that stands on two pages is counted once. */
export function doneBySkill(state: LearnerState, today?: LocalDate): Record<ProgressStrand, { done: number; total: number }> {
  const seen = new Set<string>();
  return Object.fromEntries(PROGRESS_STRANDS.map(strand => {
    let done = 0, total = 0;
    for (const g of skillKinds(strand, state, () => true, today)) for (const k of g.kinds) {
      if (k.id === "real" && seen.has(k.id)) continue;
      seen.add(k.id); done += k.done; total += k.total;
    }
    return [strand, { done, total }];
  })) as Record<ProgressStrand, { done: number; total: number }>;
}
export const countDone = (state: LearnerState): DoneCount => { const by = doneBySkill(state); return Object.fromEntries(PROGRESS_STRANDS.map(s => [s, by[s].done])) as Record<ProgressStrand, number>; };
/** The log with everything the state shows by now. An untouched app leaves no log behind. */
export const noted = (log: ProgressLog, state: LearnerState): ProgressLog =>
  state.diagnostics.length + state.attempts.length + (state.archivedDiagnosticIds?.length ?? 0) === 0 ? log : noteProgress(log, labelledTexts, state, countDone(state));

/* ---------- the level ---------- */
export const looksOf = (log: ProgressLog): Record<KeyedSkill, SkillLook> => ({ reading: skillLook(log, labelledTexts, "reading"), listening: skillLook(log, labelledTexts, "listening") });
/** The base checks («Чи тримається основа») on the same ladder: the third stage covers two steps of it. */
export const BASE_STEPS: readonly { id: string; bands: readonly LevelBand[] }[] = [{ id: "gb-a", bands: ["A"] }, { id: "gb-b", bands: ["B1"] }, { id: "gb-c", bands: ["B1+", "B2"] }];
export interface BaseLook { level: LevelBand | null; day: LocalDate | null; tried: boolean }
export function baseLook(state: Pick<LearnerState, "cards">): BaseLook {
  const met = BASE_STEPS.flatMap(s => { const c = state.cards[s.id]; return c?.reviews ? [{ s, c }] : []; }), held = met.filter(x => x.c.lastCorrect).at(-1);
  return { level: held?.s.bands.at(-1) ?? null, day: held?.c.lastReviewed || null, tried: met.length > 0 };
}

/* ---------- the texts and recordings of a check ---------- */
export interface CheckQuestion { id: string; prompt_fi: string; options: readonly string[]; key: number; evidence_fi: string | null; why_uk: string | null; /** As the task's own screen keeps this answer. */ response: (pick: number) => string | undefined }
export type CheckPiece = { id: string; skill: KeyedSkill; level: string; title_fi: string; questions: readonly CheckQuestion[] } & ({ kind: "text"; item: ReadingItem } | { kind: "long"; item: LongText } | { kind: "recording"; item: ListeningLesson });
const TRUE_FALSE = ["Oikein", "Väärin"] as const;
/** The answers in the order they stand on screen; «Oikein» always comes first. */
export const checkChoices = (q: CheckQuestion): { index: number; text_fi: string }[] => q.options === TRUE_FALSE ? TRUE_FALSE.map((text_fi, index) => ({ index, text_fi })) : shownChoices(q.id, [...q.options]);

const textQuestions = (item: ReadingItem): CheckQuestion[] => item.questions.flatMap((q): CheckQuestion[] => q.type === "single_choice"
  ? [{ id: q.id, prompt_fi: q.prompt_fi!, options: q.options_fi!, key: q.correct_index!, evidence_fi: q.evidence_fi, why_uk: null, response: String }]
  : q.type === "true_false" ? [{ id: q.id, prompt_fi: q.statement_fi!, options: TRUE_FALSE, key: q.answer ? 0 : 1, evidence_fi: q.evidence_fi, why_uk: null, response: i => String(i === 0) }] : []);
const longQuestions = (t: LongText): CheckQuestion[] => t.questions.flatMap((q): CheckQuestion[] => {
  if (q.type === "open") return [];
  const options = q.type === "true_false" ? TRUE_FALSE : q.options.map(o => o.text_fi), value = (i: number) => q.type === "true_false" ? i === 0 : i;
  return [{ id: q.id, prompt_fi: longPrompt(q), options, key: options.findIndex((_, i) => longCorrect(q, value(i))), evidence_fi: q.evidence_fi,
    why_uk: q.type === "true_false" ? q.why_uk : q.options[longKey(q) as number]!.why_uk, response: i => options[i] }];
});
const RECORDING_SECONDS = 150, RECORDING_QUESTIONS = [2, 6] as const;
const piecesAll: readonly CheckPiece[] = [
  ...longTexts.map(item => ({ kind: "long", id: item.id, skill: "reading", level: labelOf(item.id)?.level ?? item.level, title_fi: item.title_fi, questions: longQuestions(item), item }) as const),
  ...readingItems.map(item => ({ kind: "text", id: item.id, skill: "reading", level: labelOf(item.id)?.level ?? "", title_fi: item.title_fi, questions: textQuestions(item), item }) as const),
  ...listeningLessons.filter(l => !videoLessonOf(l) && !isNovella(l) && l.duration_seconds <= RECORDING_SECONDS && mediaFor(l).audio !== null && l.questions.length >= RECORDING_QUESTIONS[0] && l.questions.length <= RECORDING_QUESTIONS[1])
    .map(item => ({ kind: "recording", id: item.id, skill: "listening", level: labelOf(item.id)?.level ?? "", title_fi: item.title_fi, item,
      questions: item.questions.map((q): CheckQuestion => ({ id: q.id, prompt_fi: q.prompt_fi, options: q.options_fi, key: q.correct_index, evidence_fi: q.evidence_fi ?? null, why_uk: q.why_uk ?? null, response: () => undefined })) }) as const),
].filter(p => p.level !== "" && p.questions.length > 0);
const pieceById = new Map(piecesAll.map(p => [p.id, p]));
export const checkPiece = (id: string): CheckPiece | null => pieceById.get(id) ?? null;
export const checkPool: readonly CheckTask[] = piecesAll.map(p => ({ id: p.id, skill: p.skill, band: levelBand(p.level), questions: p.questions.length, ...(p.kind === "recording" && liveVoiceOf(p.item) ? { first: true } : {}) }));
const metOf = (state: LearnerState) => new Set(piecesAll.filter(p => p.questions.some(q => hasDiagnosticEvidence(state, q.id))).map(p => p.id));
/** Where the check stands and what it would take; `ids` [] — every text and recording has been met. */
export function checkAhead(log: ProgressLog, state: LearnerState, today?: LocalDate): { status: CheckStatus; ids: string[] } {
  const met = metOf(state), left = KEYED_SKILLS.filter(s => checkPool.some(t => t.skill === s && !met.has(t.id))), status = checkStatus(log, today, left);
  if (status.state === "open") return { status, ids: log.open!.ids.filter(id => checkPiece(id)) };
  return { status, ids: planCheck(checkPool, looksOf(log), met, log.checks.length, "skill" in status ? [status.skill] : undefined) };
}
/** The question to answer next; null — all of them have their first answer. A text gone from this build is passed over. */
export function checkNow(ids: readonly string[], state: LearnerState): { piece: CheckPiece; at: number; n: number; of: number } | null {
  const pieces = ids.flatMap(id => checkPiece(id) ?? []);
  for (const [n, piece] of pieces.entries()) { const at = piece.questions.findIndex(q => !hasDiagnosticEvidence(state, q.id)); if (at >= 0) return { piece, at, n: n + 1, of: pieces.length }; }
  return null;
}
/** Whole minutes: reading at an unhurried pace, a recording heard twice, a minute for a question. */
export function checkMinutes(ids: readonly string[]): number {
  const seconds = ids.flatMap(id => checkPiece(id) ?? []).reduce((n, p) => n + p.questions.length * 45 + (p.kind === "recording" ? p.item.duration_seconds * 2 : (p.kind === "long" ? p.item.word_count : p.item.text_fi.split(/\s+/).length) * 0.7), 0);
  return Math.max(5, Math.round(seconds / 60 / 5) * 5);
}
export const checkedSkills = (ids: readonly string[]): Record<KeyedSkill, number> => Object.fromEntries(KEYED_SKILLS.map(s => [s, ids.filter(id => checkPiece(id)?.skill === s).length])) as Record<KeyedSkill, number>;
