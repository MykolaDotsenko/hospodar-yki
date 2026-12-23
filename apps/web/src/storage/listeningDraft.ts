/**
 * LEARN Listening checkpoint: phase, independent choices, the exact support flags
 * and unfinished input. Audio files/voice aren't stored here. A paused draft is
 * neither a CEFR grade nor finished evidence.
 */
import { listeningPartOf, listeningReducer, secondListens, startListening, type ListeningLesson, type ListeningSession } from "@hospodar/domain";

export interface ListeningDraftPayload { session: ListeningSession; input: string; contentFingerprint: string }

export function listeningFingerprint(lesson: ListeningLesson): string {
  // Detect editorial changes, not a signature/authenticity proof.
  const contents = JSON.stringify([lesson.id, lesson.title_fi, lesson.path, lesson.transcript_path ?? "",
    lesson.subtitles_path ?? "", lesson.duration_seconds, lesson.narrators_type, lesson.teacher_review ?? "",
    lesson.questions]);
  let hash = 2166136261;
  for (let i = 0; i < contents.length; i++) hash = Math.imul(hash ^ contents.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export const listeningPayload = (session: ListeningSession, input: string, lesson: ListeningLesson): ListeningDraftPayload =>
  ({ session, input, contentFingerprint: listeningFingerprint(lesson) });

/**
 * Safely reconstruct the exact recorded phase before showing keys or classifying supported work. `glossTerms`: the
 * lesson's glossed transcript words — the only words a review may have marked for later (words.ts).
 */
export function validListeningDraft(value: unknown, lesson: ListeningLesson, glossTerms: readonly string[] = []): value is ListeningDraftPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as Record<string, unknown>;
  if (Object.keys(p).sort().join("|") !== "contentFingerprint|input|session" ||
      p.contentFingerprint !== listeningFingerprint(lesson) ||
      typeof p.input !== "string" || p.input.length > 400 ||
      !p.session || typeof p.session !== "object" || Array.isArray(p.session)) return false;
  const s = p.session as ListeningSession;
  if (Object.keys(s).filter(k => k !== "review" && k !== "parts" && k !== "second").sort().join("|") !== "answers|audioStarts|index|lessonId|phase|prediction|support" ||
      ("parts" in s && (!lesson.parts?.length || s.phase === "predict" || !Number.isInteger(s.parts) || s.parts! < 0 || s.parts! > lesson.parts.length)) ||
      ("review" in s && (s.phase !== "review" || !Array.isArray(s.review) || s.review.length === 0 || s.review.length > 8 ||
        new Set(s.review).size !== s.review.length || !s.review.every(t => typeof t === "string" && glossTerms.includes(t)))) ||
      s.lessonId !== lesson.id || !["predict", "listen", "questions", "second", "feedback", "review"].includes(s.phase) ||
      !Number.isInteger(s.audioStarts) || s.audioStarts < 0 || s.audioStarts > 1000 ||
      !Number.isInteger(s.index) || s.index < 0 || s.index > lesson.questions.length ||
      typeof s.prediction !== "string" || s.prediction.length > 400 ||
      !Array.isArray(s.support) || s.support.length > 2 || new Set(s.support).size !== s.support.length ||
      !s.support.every(k => k === "slow" || k === "transcript") ||
      !s.answers || typeof s.answers !== "object" || Array.isArray(s.answers)) return false;
  if ("second" in s && (!["second", "feedback", "review"].includes(s.phase) || !s.second || typeof s.second !== "object" || Array.isArray(s.second) ||
      Object.keys(s.second).join("|") !== "at|answers" || !Number.isInteger(s.second.at) || s.second.at < 0 ||
      !s.second.answers || typeof s.second.answers !== "object" || Array.isArray(s.second.answers))) return false;
  if (!["predict", "questions", "second"].includes(s.phase) && p.input !== "") return false;
  if ((s.phase === "questions" || s.phase === "second") && p.input !== "") {
    const q = s.phase === "questions" ? lesson.questions[s.index] : secondListens(s, lesson)[s.second?.at ?? 0];
    if (!q || !/^(0|[1-9]\d*)$/.test(p.input) || Number(p.input) >= q.options_fi.length) return false;
    if (s.phase === "second" && (Number(p.input) === s.answers[q.id] || q.id in s.second!.answers)) return false;
  }
  try {
    let expected = startListening(lesson);
    if (s.phase !== "predict") {
      expected = listeningReducer(expected, lesson, s.prediction
        ? { type: "SUBMIT_PREDICTION", text: s.prediction } : { type: "SKIP_PREDICTION" });
      for (const support of s.support)
        expected = listeningReducer(expected, lesson, { type: "REQUEST_SUPPORT", kind: support });
      for (let i = 0; i < s.audioStarts; i++)
        expected = listeningReducer(expected, lesson, { type: "AUDIO_STARTED" });
      // Listening in parts: the recording and the questions alternate. A part counts as heard when the stored count says so.
      const heard = () => {
        if (expected.phase === "listen" && expected.parts !== undefined && (s.parts ?? 0) > listeningPartOf(lesson, expected.index))
          expected = listeningReducer(expected, lesson, { type: "PART_HEARD" });
      };
      if (s.parts !== undefined) expected = listeningReducer(expected, lesson, { type: "LISTEN_IN_PARTS", on: true });
      for (let i = 0; i < s.index; i++) {
        const q = lesson.questions[i]!;
        const answer = s.answers[q.id];
        if (typeof answer !== "number" || !Number.isInteger(answer)) return false;
        heard();
        if (expected.phase === "listen") expected = listeningReducer(expected, lesson, { type: "BEGIN_QUESTIONS" });
        expected = listeningReducer(expected, lesson, { type: "ANSWER", questionId: q.id, optionIndex: answer });
      }
      heard();
      if (s.phase !== "listen") {
        if (expected.phase === "listen") expected = listeningReducer(expected, lesson, { type: "BEGIN_QUESTIONS" });
        if (expected.phase === "second") {
          if (s.second === undefined) {                                   // answered before the second listen existed: its keys were shown at once
            const { second: _none, ...before } = expected;
            expected = { ...before, phase: "feedback" };
          } else for (const [i, q] of secondListens(expected, lesson).entries()) {
            if (!(q.id in s.second.answers)) break;
            const again = s.second.answers[q.id]!;
            expected = listeningReducer(expected, lesson, again === null ? { type: "SECOND_KEY" } : { type: "SECOND_ANSWER", optionIndex: again });
            if (i < s.second.at) expected = listeningReducer(expected, lesson, { type: "SECOND_NEXT" });
          }
        }
        if (s.phase === "review") {
          expected = listeningReducer(expected, lesson, { type: "OPEN_REVIEW" });
          for (const term of s.review ?? []) expected = listeningReducer(expected, lesson, { type: "MARK_WORD", term });
        }
      }
    }
    return JSON.stringify(expected) === JSON.stringify(s);
  } catch { return false; }
}
