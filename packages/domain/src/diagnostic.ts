/**
 * LEARN starting diagnostic: one short probe per skill (UX-06, UIO-03, R04, A10, PER-01).
 *
 *   reading (objective, first answer frozen; keys only after all answers)
 *   → listening (a recorded LEARN lesson the learner has not met: questions open only once the sound really plays,
 *     first answer frozen, keys and the transcript only after all answers; a recording that cannot play here may be
 *     skipped before the first answer — then listening is honestly «not probed» in this run)
 *   → writing (own text first, then learner self-check of the task points — self-report, NOT a grade)
 *   → speaking (voice with explicit consent OR text plan; never scored, audio never persisted)
 *   → summary (counts and next steps — no %, no CEFR/YKI level)
 *
 * The baseline file's own listening item is script-only (no recording), so it is never used. A run takes the listening
 * probe only when the baseline offers one (`listeningProbes`); a run started without it (an older draft) stays a
 * three-part run to the end. The probe's question ids are the lesson's own: a first answer here is the learner's first
 * answer to that lesson everywhere (a later LEARN replay is a repeat, LE-01), and it starts the listening clock for
 * the 7/14/30-day checks, which then use lessons the learner has not met.
 */
import { hasDiagnosticEvidence, type LearnerState, type Skill } from "./learner.ts";
import { shownChoices } from "./media.ts";

export interface DiagnosticReadingQuestion { id: string; prompt_fi: string; options: string[]; correct_index: number; explanation_uk?: string }
export interface DiagnosticProductionTask { id: string; kind: string; prompt_fi: string; required_points_fi: string[] }
/** A recorded LEARN listening lesson the diagnostic may play (its media live with the lesson, not here). */
export interface DiagnosticListeningProbe { lessonId: string; title_fi: string; questions: DiagnosticReadingQuestion[] }
export interface DiagnosticBaseline {
  id: string; is_official_exam_content: boolean;
  reading: { title_fi: string; text_fi: string; questions: DiagnosticReadingQuestion[] };
  writing: DiagnosticProductionTask[]; speaking: DiagnosticProductionTask[];
  /** Candidate recordings, in order of preference; a run takes the first one the learner has not met (listeningProbeFor). */
  listeningProbes?: DiagnosticListeningProbe[];
}
export type DiagnosticStep = "reading" | "reading_feedback" | "listening" | "listening_feedback" | "writing" | "writing_check" | "speaking" | "speaking_check" | "summary";
/** The listening part of a run: which lesson, the frozen first answers, whether the sound really played, or skipped. */
export interface DiagnosticListeningRun { lessonId: string; index: number; answers: Record<string, number>; heard: boolean; skipped: boolean }
export interface DiagnosticSession {
  baselineId: string; step: DiagnosticStep; readingIndex: number; readingAnswers: Record<string, number>;
  writing: string; writingChecked: number[]; speaking: { text: string; voiceRecorded: boolean }; speakingChecked: number[];
  saved: Skill[];
  /** Present only in a run that probes listening. */
  listening?: DiagnosticListeningRun;
}
export type DiagnosticEvent =
  | { type: "ANSWER_READING"; questionId: string; optionIndex: number } | { type: "CONTINUE" }
  | { type: "LISTENING_STARTED" } | { type: "ANSWER_LISTENING"; questionId: string; optionIndex: number } | { type: "SKIP_LISTENING" }
  | { type: "SUBMIT_WRITING"; text: string } | { type: "SUBMIT_SPEAKING"; text: string; voiceRecorded: boolean }
  | { type: "SELF_CHECK"; points: number[] } | { type: "MARK_SAVED"; skill: Skill };

export const WRITING_MIN_CHARS = 20;
export const PRODUCTION_MAX_CHARS = 1600;

export class DiagnosticError extends Error {
  constructor(public readonly code: "NOT_ALLOWED" | "INVALID_ANSWER" | "TOO_SHORT" | "EMPTY_RESPONSE" | "NOT_SAVED" | "AUDIO_NOT_STARTED", m: string) {
    super(m); this.name = "DiagnosticError";
  }
}

export function validateBaseline(b: unknown): b is DiagnosticBaseline {
  const x = b as DiagnosticBaseline;
  const task = (t: DiagnosticProductionTask) => t && typeof t.id === "string" && typeof t.prompt_fi === "string" &&
    Array.isArray(t.required_points_fi) && t.required_points_fi.length >= 1;
  const choices = (qs: unknown) => Array.isArray(qs) && qs.length >= 1 && (qs as DiagnosticReadingQuestion[]).every(q => q &&
    typeof q.id === "string" && typeof q.prompt_fi === "string" && Array.isArray(q.options) && q.options.length >= 2 &&
    Number.isInteger(q.correct_index) && q.correct_index >= 0 && q.correct_index < q.options.length);
  const probes = x?.listeningProbes;
  const probeIds = Array.isArray(probes) ? probes.map(p => p?.lessonId) : [];
  return Boolean(x && typeof x.id === "string" && x.is_official_exam_content === false && x.reading &&
    choices(x.reading.questions) &&
    Array.isArray(x.writing) && x.writing.length >= 1 && x.writing.every(task) &&
    Array.isArray(x.speaking) && x.speaking.length >= 1 && x.speaking.every(task) &&
    (probes === undefined || (Array.isArray(probes) && probes.every(p => p && typeof p.lessonId === "string" && p.lessonId.length > 0 &&
      typeof p.title_fi === "string" && choices(p.questions)) && new Set(probeIds).size === probeIds.length)));
}

/**
 * The recording a new run plays: the first candidate whose questions the learner has never answered (recent history,
 * archive or a delayed check), so the probe is a first answer and a «ще раз» run meets a new recording. When every
 * candidate is known, none: a replay measures nothing, so that run has no listening part (diagnosticProbesUsed says why).
 */
export function listeningProbeFor(state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">, b: DiagnosticBaseline): string | null {
  return (b.listeningProbes ?? []).find(p => !p.questions.some(q => hasDiagnosticEvidence(state, q.id)))?.lessonId ?? null;
}
/** Every recording the diagnostic could play is already known to this learner. */
export function diagnosticProbesUsed(state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">, b: DiagnosticBaseline): boolean {
  return (b.listeningProbes ?? []).length > 0 && listeningProbeFor(state, b) === null;
}
/** The diagnostic's listening answers carry this response: their task ids are the lesson's own, shared with LEARN. */
export const DIAGNOSTIC_LISTENING_RESPONSE = /^diagnostic:\d+$/;

/** A run with `probeId` plays that recording; without one (or with an unknown id) the run has no listening part. */
export function startDiagnostic(b: DiagnosticBaseline, probeId: string | null = null): DiagnosticSession {
  if (!validateBaseline(b)) throw new TypeError("Invalid diagnostic baseline");
  const probe = probeId ? b.listeningProbes?.find(p => p.lessonId === probeId) : undefined;
  return { baselineId: b.id, step: "reading", readingIndex: 0, readingAnswers: {}, writing: "", writingChecked: [],
    speaking: { text: "", voiceRecorded: false }, speakingChecked: [], saved: [],
    ...(probe ? { listening: { lessonId: probe.lessonId, index: 0, answers: {}, heard: false, skipped: false } } : {}) };
}

/** The recording a run plays (null: a run without a listening part). */
export function diagnosticProbe(s: Pick<DiagnosticSession, "listening">, b: DiagnosticBaseline): DiagnosticListeningProbe | null {
  return s.listening ? b.listeningProbes?.find(p => p.lessonId === s.listening!.lessonId) ?? null : null;
}

const SAVE_BEFORE: Partial<Record<DiagnosticStep, Skill>> = { reading_feedback: "reading", listening_feedback: "listening", writing_check: "writing", speaking_check: "speaking" };

export function diagnosticReducer(s: DiagnosticSession, b: DiagnosticBaseline, e: DiagnosticEvent): DiagnosticSession {
  if (b.id !== s.baselineId) throw new TypeError("Baseline mismatch");
  const no = (): never => { throw new DiagnosticError("NOT_ALLOWED", `${e.type} not allowed in ${s.step}`); };
  switch (e.type) {
    case "ANSWER_READING": {
      if (s.step !== "reading") return no();
      const q = b.reading.questions[s.readingIndex];
      if (!q || q.id !== e.questionId) return no();
      if (!Number.isInteger(e.optionIndex) || e.optionIndex < 0 || e.optionIndex >= q.options.length)
        throw new DiagnosticError("INVALID_ANSWER", "Choose an option");
      const readingIndex = s.readingIndex + 1;                      // first answer frozen
      return { ...s, readingAnswers: { ...s.readingAnswers, [q.id]: e.optionIndex }, readingIndex,
        step: readingIndex >= b.reading.questions.length ? "reading_feedback" : "reading" };
    }
    case "LISTENING_STARTED": {
      if (s.step !== "listening" || !s.listening) return no();
      return s.listening.heard ? s : { ...s, listening: { ...s.listening, heard: true } };
    }
    case "ANSWER_LISTENING": {
      const probe = diagnosticProbe(s, b);
      if (s.step !== "listening" || !s.listening || !probe) return no();
      if (!s.listening.heard) throw new DiagnosticError("AUDIO_NOT_STARTED", "Start the recording first");
      const q = probe.questions[s.listening.index];
      if (!q || q.id !== e.questionId) return no();
      if (!Number.isInteger(e.optionIndex) || e.optionIndex < 0 || e.optionIndex >= q.options.length)
        throw new DiagnosticError("INVALID_ANSWER", "Choose an option");
      const index = s.listening.index + 1;                          // first answer frozen
      return { ...s, listening: { ...s.listening, index, answers: { ...s.listening.answers, [q.id]: e.optionIndex } },
        step: index >= probe.questions.length ? "listening_feedback" : "listening" };
    }
    case "SKIP_LISTENING": {
      // Only before the first answer: a frozen first answer is never thrown away.
      if (s.step !== "listening" || !s.listening || s.listening.index !== 0) return no();
      return { ...s, listening: { ...s.listening, skipped: true }, step: "writing" };
    }
    case "SUBMIT_WRITING": {
      if (s.step !== "writing") return no();
      const text = e.text.trim();
      if (text.length < WRITING_MIN_CHARS) throw new DiagnosticError("TOO_SHORT", "Write at least 20 characters");
      return { ...s, writing: text.slice(0, PRODUCTION_MAX_CHARS), step: "writing_check" };
    }
    case "SUBMIT_SPEAKING": {
      if (s.step !== "speaking") return no();
      const text = e.text.trim();
      if (!text && !e.voiceRecorded) throw new DiagnosticError("EMPTY_RESPONSE", "Record or type your answer");
      return { ...s, speaking: { text: text.slice(0, PRODUCTION_MAX_CHARS), voiceRecorded: e.voiceRecorded }, step: "speaking_check" };
    }
    case "SELF_CHECK": {
      const n = s.step === "writing_check" ? b.writing[0]!.required_points_fi.length
        : s.step === "speaking_check" ? b.speaking[0]!.required_points_fi.length : no();
      const points = [...new Set(e.points)].filter(i => Number.isInteger(i) && i >= 0 && i < n).sort((x, y) => x - y);
      return s.step === "writing_check" ? { ...s, writingChecked: points } : { ...s, speakingChecked: points };
    }
    case "MARK_SAVED": return s.saved.includes(e.skill) ? s : { ...s, saved: [...s.saved, e.skill] };
    case "CONTINUE": {
      const need = SAVE_BEFORE[s.step];
      if (need && !s.saved.includes(need)) throw new DiagnosticError("NOT_SAVED", "Persist evidence before moving on");
      const next: Partial<Record<DiagnosticStep, DiagnosticStep>> = { reading_feedback: diagnosticProbe(s, b) ? "listening" : "writing",
        listening_feedback: "writing", writing_check: "speaking", speaking_check: "summary" };
      return next[s.step] ? { ...s, step: next[s.step]! } : no();
    }
  }
}

/** Keys and explanations of a frozen set of first answers. */
const feedbackOf = (qs: DiagnosticReadingQuestion[], answers: Record<string, number>) => qs.map(x => ({ id: x.id, prompt_fi: x.prompt_fi,
  key_fi: x.options[x.correct_index]!, chosen_fi: x.id in answers ? x.options[answers[x.id]!]! : null,
  isCorrect: answers[x.id] === x.correct_index, explanation_uk: x.explanation_uk ?? null }));
const questionOf = (q: DiagnosticReadingQuestion | undefined, n: number, of: number) =>
  q ? { id: q.id, prompt_fi: q.prompt_fi, options: q.options, choices: shownChoices(q.id, q.options), n, of } : null;

/** What the screen may show. Keys/explanations only after every answer of that part is frozen. */
export function diagnosticView(s: DiagnosticSession, b: DiagnosticBaseline) {
  const q = s.step === "reading" ? b.reading.questions[s.readingIndex] : undefined;
  const readingDone = s.step !== "reading";
  const reading = readingDone ? feedbackOf(b.reading.questions, s.readingAnswers) : null;
  const probe = diagnosticProbe(s, b), run = s.listening;
  const listeningDone = !!run && !!probe && !run.skipped && s.step !== "reading" && s.step !== "reading_feedback" && s.step !== "listening";
  const w = b.writing[0]!, sp = b.speaking[0]!;
  // A run with a listening part has five steps (reading, listening, writing, speaking, summary); one without has four.
  const order: DiagnosticStep[][] = probe
    ? [["reading", "reading_feedback"], ["listening", "listening_feedback"], ["writing", "writing_check"], ["speaking", "speaking_check"], ["summary"]]
    : [["reading", "reading_feedback"], ["writing", "writing_check"], ["speaking", "speaking_check"], ["summary"]];
  return {
    step: s.step,
    stepNumber: order.findIndex(g => g.includes(s.step)) + 1,
    stepCount: order.length,
    withListening: !!probe,
    text: { title_fi: b.reading.title_fi, text_fi: b.reading.text_fi },
    question: questionOf(q, s.readingIndex + 1, b.reading.questions.length),
    reading,
    listening: probe && run ? {
      lessonId: probe.lessonId, title_fi: probe.title_fi, heard: run.heard, skipped: run.skipped,
      // The questions open only once the recording really sounds; skipping is offered before the first answer only.
      question: s.step === "listening" ? questionOf(probe.questions[run.index], run.index + 1, probe.questions.length) : null,
      canSkip: s.step === "listening" && run.index === 0,
      feedback: listeningDone ? feedbackOf(probe.questions, run.answers) : null,
    } : null,
    writingTask: { id: w.id, prompt_fi: w.prompt_fi, points_fi: w.required_points_fi },
    // Points are shown with the task (what to cover) — that is the task, not an answer key.
    speakingTask: { id: sp.id, prompt_fi: sp.prompt_fi, points_fi: sp.required_points_fi },
    writing: s.writing, writingChecked: s.writingChecked, speaking: s.speaking, speakingChecked: s.speakingChecked,
    mustSave: SAVE_BEFORE[s.step] && !s.saved.includes(SAVE_BEFORE[s.step]!) ? SAVE_BEFORE[s.step]! : null,
  };
}

/** Evidence for one skill — writing/speaking are ALWAYS ungraded; self-check is self-report, kept beside the text. */
export function diagnosticEvidence(s: DiagnosticSession, b: DiagnosticBaseline, skill: "reading" | "listening" | "writing" | "speaking") {
  if (skill === "reading") {
    if (s.step === "reading") throw new DiagnosticError("NOT_ALLOWED", "Reading not finished");
    return b.reading.questions.filter(q => q.id in s.readingAnswers).map(q => ({ skill: "reading" as const, taskId: q.id,
      status: "scored" as const, correct: s.readingAnswers[q.id] === q.correct_index, response: String(s.readingAnswers[q.id]) }));
  }
  if (skill === "listening") {
    const probe = diagnosticProbe(s, b), run = s.listening;
    if (!probe || !run || run.skipped || s.step !== "listening_feedback") throw new DiagnosticError("NOT_ALLOWED", "Listening not finished");
    // Unsupported first answers to a recording that really played: scored like a LEARN listening mission.
    return probe.questions.filter(q => q.id in run.answers).map(q => ({ skill: "listening" as const, taskId: q.id,
      status: "scored" as const, correct: run.answers[q.id] === q.correct_index, response: `diagnostic:${run.answers[q.id]}` }));
  }
  if (skill === "writing") {
    if (!s.writing) throw new DiagnosticError("NOT_ALLOWED", "Writing not submitted");
    const t = b.writing[0]!;
    return [{ skill: "writing" as const, taskId: t.id, status: "ungraded" as const,
      response: `[self-check ${s.writingChecked.length}/${t.required_points_fi.length}] ${s.writing}` }];
  }
  if (!s.speaking.text && !s.speaking.voiceRecorded) throw new DiagnosticError("NOT_ALLOWED", "Speaking not submitted");
  const t = b.speaking[0]!;
  const voice = s.speaking.voiceRecorded ? "Voice recorded this session (not retained). " : "";
  return [{ skill: "speaking" as const, taskId: t.id, status: "ungraded" as const,
    response: `[self-check ${s.speakingChecked.length}/${t.required_points_fi.length}] ${voice}${s.speaking.text}`.trim() }];
}

/**
 * LE-01: a re-run of the diagnostic («ще раз») repeats reading questions whose keys were shown in an earlier run — its
 * answers are practice, not first answers (keepFirstAttempts stores them as «[repeat: …]»). Before this run's reading is
 * saved, any earlier answer makes it a repeat; from the writing step on, this run's own saved answer tells.
 */
export function diagnosticReadingRepeat(state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">, s: Pick<DiagnosticSession, "step">, b: DiagnosticBaseline): boolean {
  return repeatOf(state, b.reading.questions.map(q => q.id), s.step === "reading" || s.step === "reading_feedback");
}
/** The same for the listening part: a recording whose questions were answered before (all candidates known) is a repeat. */
export function diagnosticListeningRepeat(state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">, s: Pick<DiagnosticSession, "step" | "listening">, b: DiagnosticBaseline): boolean {
  const probe = diagnosticProbe(s, b);
  if (!probe || s.listening?.skipped) return false;
  return repeatOf(state, probe.questions.map(q => q.id), ["reading", "reading_feedback", "listening", "listening_feedback"].includes(s.step));
}
function repeatOf(state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">, ids: string[], beforeSave: boolean): boolean {
  if (beforeSave) return ids.some(id => hasDiagnosticEvidence(state, id));
  const all = state.diagnostics ?? [];
  return ids.some(id => {
    for (let i = all.length - 1; i >= 0; i--) if (all[i]!.taskId === id) return all[i]!.status === "ungraded" && all[i]!.response.startsWith("[repeat:");
    return false;
  });
}

/** Next steps from what was actually observed — never a level or percentage. */
export function diagnosticSummary(s: DiagnosticSession, b: DiagnosticBaseline) {
  if (s.step !== "summary") throw new DiagnosticError("NOT_ALLOWED", "Diagnostic not finished");
  const total = b.reading.questions.length;
  const correct = b.reading.questions.filter(q => s.readingAnswers[q.id] === q.correct_index).length;
  const probe = diagnosticProbe(s, b), run = s.listening;
  // null: this run had no listening part; skipped: the recording could not play, nothing was answered.
  const listening = probe && run ? run.skipped ? { skipped: true as const, title_fi: probe.title_fi }
    : { skipped: false as const, title_fi: probe.title_fi, total: probe.questions.length,
      correct: probe.questions.filter(q => run.answers[q.id] === q.correct_index).length, tooFewForConclusion: probe.questions.length < 5 } : null;
  const wMissing = b.writing[0]!.required_points_fi.filter((_, i) => !s.writingChecked.includes(i));
  const sMissing = b.speaking[0]!.required_points_fi.filter((_, i) => !s.speakingChecked.includes(i));
  const next: Array<"grammar_in_context" | "listening_missions" | "listening_detail" | "listening_next" | "writing_points" | "speaking_points" | "reading_detail"> = [];
  if (correct < total) next.push("reading_detail");
  if (listening && !listening.skipped && listening.correct < listening.total) next.push("listening_detail");
  if (wMissing.length) next.push("writing_points");
  if (sMissing.length) next.push("speaking_points");
  if (!listening || listening.skipped) next.push("listening_missions");
  else if (listening.correct === listening.total) next.push("listening_next");
  next.push("grammar_in_context");
  return { reading: { correct, total, tooFewForConclusion: total < 5 }, listening, writingMissing_fi: wMissing, speakingMissing_fi: sMissing,
    speakingMode: s.speaking.voiceRecorded ? "voice" as const : "text" as const, next };
}
