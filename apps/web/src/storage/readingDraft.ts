/**
 * Paused LEARN Reading is editable state, not completed learning evidence.
 * Rebuild every answered question and judgement through the pure reducer before
 * allowing saved feedback or highlighted evidence to become visible.
 */
import { readingReducer, startReading, type ReadingItem, type ReadingSession } from "@hospodar/domain";

export interface ReadingDraftPayload { session: ReadingSession; input: string; contentFingerprint: string }

export function readingFingerprint(item: ReadingItem): string {
  // Editorial version guard, NOT a cryptographic authenticity proof.
  const content = JSON.stringify([item.id, item.title_fi, item.text_fi, item.questions,
    item.writing_transfer_fi, item.speaking_transfer_fi, item.quality_status, item.is_official_exam]);
  let hash = 2166136261;
  for (let i = 0; i < content.length; i++) hash = Math.imul(hash ^ content.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export const readingPayload = (session: ReadingSession, input: string, item: ReadingItem): ReadingDraftPayload =>
  ({ session, input, contentFingerprint: readingFingerprint(item) });

/** Never open a forged, stale-content, extra-field or impossible checkpoint. */
export function validReadingDraft(value: unknown, item: ReadingItem): value is ReadingDraftPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as Record<string, unknown>;
  if (Object.keys(p).sort().join("|") !== "contentFingerprint|input|session" ||
      p.contentFingerprint !== readingFingerprint(item) ||
      typeof p.input !== "string" || p.input.length > 1600 ||
      !p.session || typeof p.session !== "object" || Array.isArray(p.session)) return false;
  const s = p.session as ReadingSession;
  const keys = Object.keys(s).filter(k => k !== "glossFrom" && k !== "glossed" && k !== "review").sort().join("|");   // gloss fields only once used
  if (keys !== "answers|index|itemId|judged|phase|transfer|transferKind" ||
      ("glossed" in s && (!Array.isArray(s.glossed) || s.glossed.length === 0 || s.glossed.length > 8 || !s.glossed.every(t => typeof t === "string"))) ||
      // words marked for review: opened words only, each once (words.ts schedules them at the final save)
      ("review" in s && (!Array.isArray(s.review) || s.review.length === 0 || s.review.length > 8 || new Set(s.review).size !== s.review.length ||
        !s.review.every(t => typeof t === "string" && (s.glossed ?? []).includes(t)))) ||
      ("glossFrom" in s && (!Number.isInteger(s.glossFrom) || !("glossed" in s))) ||
      s.itemId !== item.id || !["questions", "feedback", "transfer"].includes(s.phase) ||
      !Number.isInteger(s.index) || s.index < 0 || s.index > item.questions.length ||
      !s.answers || typeof s.answers !== "object" || Array.isArray(s.answers) ||
      !s.judged || typeof s.judged !== "object" || Array.isArray(s.judged) ||
      (s.transferKind !== "writing" && s.transferKind !== "speaking") ||
      s.transfer !== "" || (s.phase === "feedback" && p.input !== "") ||
      (s.phase === "questions" && p.input.length > 600)) return false;
  try {
    let expected = startReading(item);
    // Replay: the glosses were first opened while question `glossFrom` was on screen, or (no glossFrom) only after the answers.
    const glossAll = () => { for (const term of s.glossed ?? []) expected = readingReducer(expected, item, { type: "GLOSS", term }); };
    // Marking a word changes nothing else, so it is replayed last while the text is still shown (before the transfer).
    const markAll = () => { for (const term of s.review ?? []) expected = readingReducer(expected, item, { type: "MARK_WORD", term }); };
    for (let i = 0; i <= s.index; i++) {
      if (s.glossFrom === i && (i < s.index || s.phase === "questions")) glossAll();
      if (i === s.index) break;
      const q = item.questions[i]!;
      const valueForQuestion = s.answers[q.id];
      if (typeof valueForQuestion !== "string" || valueForQuestion.length > 600) return false;
      expected = readingReducer(expected, item, { type: "ANSWER", questionId: q.id, value: valueForQuestion });
    }
    if (s.phase === "questions") markAll();
    if (s.phase !== "questions") {
      if (s.glossed && s.glossFrom === undefined) glossAll();
      for (const id of Object.keys(s.judged)) {
        const judgement = s.judged[id];
        if (judgement !== "same" && judgement !== "partly" && judgement !== "different") return false;
        expected = readingReducer(expected, item, { type: "JUDGE", questionId: id, judgement });
      }
      markAll();
      if (s.phase === "transfer")
        expected = readingReducer(expected, item, { type: "TO_TRANSFER", kind: s.transferKind });
    }
    return JSON.stringify(expected) === JSON.stringify(s);
  } catch { return false; }
}
