/** What the review after a finished rehearsal shows: the exam sources once more and the notes on their answers (EXAM-only). */
import { parseVttCues, type ReviewNotes, type ReviewSource } from "@hospodar/domain";
import notes from "../../../../learning/exercises/b1/exam-patterns/answer-review-v1.json";
import starts from "../../../../assets/audio/exam/b1/segment-starts.json";
import { examBank, examListening, examReading } from "./exam.ts";

/** The older bank has its notes in a file of their own; the full sets keep each note with its question. */
export const examReviewNotes: readonly ReviewNotes[] = [...(notes as unknown as { items: ReviewNotes[] }).items,
  ...[...examBank.reading, ...examBank.listening].flatMap(u => {
    const questions = u.questions.flatMap(q => q.evidence_fi && q.why_uk ? [{ id: q.id, evidence_fi: q.evidence_fi, why_uk: q.why_uk }] : []);
    return questions.length ? [{ id: `review-${u.id}`, source_id: u.id, questions }] : [];
  })];

const cues = import.meta.glob("../../../../assets/audio/long/b1/*.vtt", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const measured = (starts as unknown as { recordings: Record<string, { audio_sha256: string; starts: number[] }> }).recordings;

/** Known starts of the script's segments: measured in the exam recordings, or the subtitle cues of the two older ones. */
export function startsOf(l: ReturnType<typeof examListening>): number[] {
  if (!l) return [];
  const m = measured[l.id];
  if (m) return m.audio_sha256 === l.sha256 ? m.starts : [];
  const raw = Object.entries(cues).find(([k]) => l.subtitles_path && k.endsWith("/" + l.subtitles_path))?.[1];
  const own = raw ? parseVttCues(raw) : [];
  return own.length === l.segments_fi.length && own.every((c, i) => c.text === l.segments_fi[i]) ? own.map(c => c.start) : [];
}

export function reviewSourceOf(sourceId: string): ReviewSource | null {
  const text = examReading(sourceId);
  if (text) return { sourceId, paragraphs: text.text_fi.split(/\n{2,}/) };
  const l = examListening(sourceId);
  return l ? { sourceId, paragraphs: l.segments_fi, timing: { durationSeconds: l.duration_seconds, starts: startsOf(l) } } : null;
}
