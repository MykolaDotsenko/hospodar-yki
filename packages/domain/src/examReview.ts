/**
 * The review after a finished rehearsal (AC-20, TZ-EXAM-19, evidence-guided-listening): the text or the recording of
 * each source once more, with the place that decides each answer, and one sentence why.
 *
 *  - never before the finish: `sourceReview` and `reviewNote` throw while the attempt is open, as `scoreSession` does;
 *  - it adds no mark and changes none: the notes explain the stored keys;
 *  - the notes live in their own EXAM-only file (learning/exercises/b1/exam-patterns/answer-review-v1.json), so no LEARN
 *    screen shows an exam text and the item bank stays as it was proofread;
 *  - a quote counts only when it stands exactly once in the text; otherwise that question gets no place (no guess).
 */
import type { ExamSession } from "./exam.ts";
import { answerPlaces, answerPlaceSegments, type TimeAnchor } from "./listening.ts";

export interface ReviewNote { id: string; evidence_fi: string; why_uk: string }
export interface ReviewNotes { id: string; source_id: string; questions: ReviewNote[] }
/** One source as it was in the attempt; `timing` only for a recording. */
export interface ReviewSource { sourceId: string; paragraphs: readonly string[]; timing?: { durationSeconds: number; starts: readonly number[] } }
export interface ReviewRun { text: string; questionNumber: number | null }
export interface SourceReview {
  paragraphs: ReviewRun[][];
  /** In the order of the text. `seekSeconds`: roughly where that sentence starts in the recording; null for a text. */
  places: { questionId: string; questionNumber: number; seekSeconds: number | null }[];
}
const BREAK = "\n\n";

function finishedOnly(session: Pick<ExamSession, "finishedAt">) {
  if (!session.finishedAt) throw new Error("Cannot reveal assessment before finishing");
}

export function reviewNote(session: Pick<ExamSession, "finishedAt">, notes: readonly ReviewNotes[], questionId: string): ReviewNote | null {
  finishedOnly(session);
  for (const n of notes) { const q = n.questions.find(x => x.id === questionId); if (q) return q; }
  return null;
}

/** `shown`: the questions of this source in the order of the results list; their numbers there are the numbers here. */
export function sourceReview(session: Pick<ExamSession, "finishedAt">, source: ReviewSource, notes: readonly ReviewNotes[], shown: readonly string[]): SourceReview | null {
  finishedOnly(session);
  const own = notes.find(n => n.source_id === source.sourceId);
  if (!own || source.paragraphs.length === 0) return null;
  const text = source.paragraphs.join(BREAK);
  const offsets = source.paragraphs.reduce<number[]>((a, p) => [...a, a[a.length - 1]! + p.length + BREAK.length], [0]);
  const { timing } = source;
  // The start of a segment is known; inside it the time is still the sentence's share, so the screen says "приблизно".
  const anchors: TimeAnchor[] = timing && timing.starts.length === source.paragraphs.length
    ? timing.starts.map((seconds, i) => ({ at: offsets[i]!, seconds })) : [];
  const asked = shown.map(id => ({ id, evidence_fi: own.questions.find(q => q.id === id)?.evidence_fi ?? "" }));
  const found = answerPlaces(text, asked, timing?.durationSeconds ?? 1, anchors);
  const paragraphs: ReviewRun[][] = [[]];
  for (const seg of answerPlaceSegments(text, found)) seg.text.split(BREAK).forEach((t, i) => {
    if (i > 0) paragraphs.push([]);
    if (t) paragraphs[paragraphs.length - 1]!.push({ text: t, questionNumber: seg.questionNumber });
  });
  return { paragraphs, places: [...found].sort((a, b) => a.start - b.start)
    .map(p => ({ questionId: p.questionId, questionNumber: p.questionNumber, seekSeconds: timing ? p.seekSeconds : null })) };
}
