/**
 * G2 LEARN baseline Diagnostic resume contract. Pure replay enforces reading and listening keys
 * only after all first choices and forbids constructing an unearned skill stage.
 * A draft is NOT an exam result. Audio never belongs in local persistence.
 *
 * PER-01: a run with a listening part carries `session.listening` and is fingerprinted with the listening candidates.
 * A run without it (a draft saved before the listening part existed) is fingerprinted without them, exactly as it was
 * saved, so it resumes and finishes as the three-part run it started as — never silently blocked by the new step.
 */
import {
  diagnosticReducer, startDiagnostic, PRODUCTION_MAX_CHARS,
  type DiagnosticBaseline, type DiagnosticSession,
} from "@hospodar/domain";

export interface DiagnosticDraftPayload {
  session: DiagnosticSession;
  input: string;
  pick: number | null;
  contentFingerprint: string;
}

export function diagnosticFingerprint(b: DiagnosticBaseline): string {
  const content = JSON.stringify(b); // editorial guard; not a cryptographic signature
  let h = 2166136261;
  for (let i = 0; i < content.length; i++) h = Math.imul(h ^ content.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, "0");
}
/** The content a run depends on: a run without a listening part never depended on the listening candidates. */
const runContent = (s: Pick<DiagnosticSession, "listening">, b: DiagnosticBaseline): DiagnosticBaseline =>
  s.listening ? b : { ...b, listeningProbes: undefined };            // JSON drops the key: the fingerprint it was saved with
export function diagnosticPayload(session: DiagnosticSession, input: string, pick: number | null, baseline: DiagnosticBaseline): DiagnosticDraftPayload {
  return { session, input, pick, contentFingerprint: diagnosticFingerprint(runContent(session, baseline)) };
}

export function validDiagnosticDraft(value: unknown, b: DiagnosticBaseline): value is DiagnosticDraftPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const d = value as Record<string, unknown>;
  if (Object.keys(d).sort().join("|") !== "contentFingerprint|input|pick|session" ||
      typeof d.input !== "string" || d.input.length > PRODUCTION_MAX_CHARS ||
      !d.session || typeof d.session !== "object" || Array.isArray(d.session)) return false;
  const s = d.session as DiagnosticSession;
  const keys = "baselineId|readingAnswers|readingIndex|saved|speaking|speakingChecked|step|writing|writingChecked";
  const run = s.listening;
  if (Object.keys(s).sort().join("|") !== (run !== undefined ? keys.replace("|readingAnswers", "|listening|readingAnswers") : keys) ||
      d.contentFingerprint !== diagnosticFingerprint(run !== undefined ? b : { ...b, listeningProbes: undefined }) ||
      s.baselineId !== b.id || !Number.isInteger(s.readingIndex) ||
      s.readingIndex < 0 || s.readingIndex > b.reading.questions.length ||
      !["reading", "reading_feedback", "listening", "listening_feedback", "writing", "writing_check", "speaking", "speaking_check"].includes(s.step) ||
      !s.readingAnswers || typeof s.readingAnswers !== "object" || Array.isArray(s.readingAnswers) ||
      !s.speaking || typeof s.speaking !== "object" || Array.isArray(s.speaking) ||
      Object.keys(s.speaking).sort().join("|") !== "text|voiceRecorded" ||
      // An audio-only speaking attempt is volatile. It must be re-recorded after a reload.
      s.speaking.voiceRecorded !== false || typeof s.speaking.text !== "string" ||
      !Array.isArray(s.saved) || !Array.isArray(s.writingChecked) || !Array.isArray(s.speakingChecked)) return false;
  const probe = run !== undefined ? b.listeningProbes?.find(p => p.lessonId === run?.lessonId) : undefined;
  if (run !== undefined && (!run || typeof run !== "object" || Array.isArray(run) || !probe ||
      Object.keys(run).sort().join("|") !== "answers|heard|index|lessonId|skipped" ||
      !Number.isInteger(run.index) || run.index < 0 || run.index > probe.questions.length ||
      typeof run.heard !== "boolean" || typeof run.skipped !== "boolean" ||
      !run.answers || typeof run.answers !== "object" || Array.isArray(run.answers))) return false;

  // The question on screen, if any, takes a pick; nothing is typed in a choice step.
  const choiceQuestion = s.step === "reading" ? b.reading.questions[s.readingIndex]
    : s.step === "listening" && probe ? probe.questions[run!.index] : undefined;
  if (s.step === "reading" || s.step === "listening") {
    if (!choiceQuestion) return false;
    // A listening pick exists only once the recording has really played (the choices are disabled before).
    if ((d.pick !== null && (!Number.isInteger(d.pick) || (d.pick as number) < 0 || (d.pick as number) >= choiceQuestion.options.length ||
      (s.step === "listening" && !run!.heard))) || d.input !== "") return false;
  } else if (d.pick !== null || (s.step !== "writing" && s.step !== "speaking" && d.input !== "")) return false;

  try {
    let replay = startDiagnostic(b, probe?.lessonId ?? null);
    const at = (...steps: DiagnosticSession["step"][]) => steps.includes(s.step);
    for (let i = 0; i < s.readingIndex; i++) {
      const q = b.reading.questions[i]!;
      if (!Object.prototype.hasOwnProperty.call(s.readingAnswers, q.id)) return false;
      replay = diagnosticReducer(replay, b, { type: "ANSWER_READING", questionId: q.id,
        optionIndex: s.readingAnswers[q.id]! });
    }
    if (s.step !== "reading" && replay.step !== "reading_feedback") return false;
    if (!at("reading", "reading_feedback")) {
      replay = diagnosticReducer(replay, b, { type: "MARK_SAVED", skill: "reading" });
      replay = diagnosticReducer(replay, b, { type: "CONTINUE" });
    }
    if (probe && run && !at("reading", "reading_feedback")) {
      if (run.heard) replay = diagnosticReducer(replay, b, { type: "LISTENING_STARTED" });
      for (let i = 0; i < run.index; i++) {
        const q = probe.questions[i]!;
        if (!Object.prototype.hasOwnProperty.call(run.answers, q.id)) return false;
        replay = diagnosticReducer(replay, b, { type: "ANSWER_LISTENING", questionId: q.id, optionIndex: run.answers[q.id]! });
      }
      if (run.skipped) replay = diagnosticReducer(replay, b, { type: "SKIP_LISTENING" });
      else if (!at("listening", "listening_feedback")) {
        replay = diagnosticReducer(replay, b, { type: "MARK_SAVED", skill: "listening" });
        replay = diagnosticReducer(replay, b, { type: "CONTINUE" });
      }
    }
    if (at("writing_check", "speaking", "speaking_check"))
      replay = diagnosticReducer(replay, b, { type: "SUBMIT_WRITING", text: s.writing });
    if (at("writing_check", "speaking", "speaking_check"))
      replay = diagnosticReducer(replay, b, { type: "SELF_CHECK", points: s.writingChecked });
    if (at("speaking", "speaking_check")) {
      replay = diagnosticReducer(replay, b, { type: "MARK_SAVED", skill: "writing" });
      replay = diagnosticReducer(replay, b, { type: "CONTINUE" });
    }
    if (s.step === "speaking_check") {
      // A saved speaking_check MUST have text; a voice-only recording is not durable.
      if (!s.speaking.text) return false;
      replay = diagnosticReducer(replay, b, { type: "SUBMIT_SPEAKING", text: s.speaking.text, voiceRecorded: false });
      replay = diagnosticReducer(replay, b, { type: "SELF_CHECK", points: s.speakingChecked });
    }
    return JSON.stringify(replay) === JSON.stringify(s);
  } catch { return false; }
}
