/**
 * LEARN listening mission (IV-REQ-04, LE-08, MULTI-02, SENS-03/04, R07 support rule).
 *
 *   predict (optional) → listen (learner-started, no text) → gist question → detail questions
 *   → feedback (keys + why) → review (transcript / subtitles now allowed) → done
 *
 * - Questions cannot be answered before the learner has started the audio at least once.
 * - Accessibility support BEFORE answering (transcript, slower speed) is allowed, but then the
 *   answers are recorded as `supported` — never as independent listening evidence.
 * - First answers are frozen when submitted; keys appear only in `feedback`.
 * - Synthetic single-voice audio is practice, not authentic multi-talker listening (E05).
 */
import { shownChoices } from "./media.ts";
import { toggleMarkedWord, withMarkedWords } from "./reading.ts";
export interface ListeningQuestion {
  id: string; prompt_fi: string; options_fi: string[]; correct_index: number; why_uk?: string;
  /** Where the answer is said, verbatim from the transcript (evidence-guided-listening); used only after the answers. */
  evidence_fi?: string;
}
export interface ListeningLesson {
  id: string; title_fi: string; path: string; transcript_path?: string; subtitles_path?: string;
  duration_seconds: number; narrators_type: string; teacher_review?: string; questions: ListeningQuestion[];
  /** Set where the lesson is loaded, from its subtitle cues and answer evidence (listeningParts); absent = whole recording only. */
  parts?: readonly ListeningPart[];
}
/**
 * UIO-02 active media boundaries: a stretch of the recording that ends at a semantic boundary (the end of a subtitle
 * cue, i.e. of a script paragraph), and the questions whose answers were said in it.
 */
export interface ListeningPart { startSeconds: number; endSeconds: number; questionIds: string[] }
export type ListeningPhase = "predict" | "listen" | "questions" | "feedback" | "review" | "done";
export type ListeningSupport = "transcript" | "slow";
export interface ListeningSession {
  lessonId: string; phase: ListeningPhase; prediction: string; audioStarts: number;
  support: ListeningSupport[]; answers: Record<string, number>; index: number;
  /**
   * Listening in parts (UIO-02), LEARN only: present while the learner listens part by part — how many parts have
   * been played to their boundary. Absent = the whole recording first, then all questions.
   */
  parts?: number;
  /**
   * Transcript words whose gloss the learner opened in the review and marked «повторити згодом», in order (words.ts:
   * the final save schedules them for the next day). Only after the own answers, so no answer changes; absent = none.
   */
  review?: string[];
}
export type ListeningEvent =
  | { type: "SUBMIT_PREDICTION"; text: string } | { type: "SKIP_PREDICTION" }
  | { type: "AUDIO_STARTED" } | { type: "REQUEST_SUPPORT"; kind: ListeningSupport }
  | { type: "BEGIN_QUESTIONS" } | { type: "ANSWER"; questionId: string; optionIndex: number }
  | { type: "OPEN_REVIEW" } | { type: "FINISH" } | { type: "MARK_WORD"; term: string }
  | { type: "LISTEN_IN_PARTS"; on: boolean } | { type: "PART_HEARD" };

/**
 * Strategic audio notes (method strategic-audio-notes): while listening and answering, the learner may jot what they
 * heard under three prompts — the kind of notes a test-taker makes on paper. They are the learner's own processing, not
 * outside support, so answers stay independent; the notes come back next to the keys for self-comparison.
 * Session only: never stored, exported or scored.
 */
export const AUDIO_NOTE_FIELDS_UK: readonly { id: "when" | "where" | "what"; label_uk: string }[] = Object.freeze([
  { id: "when", label_uk: "Коли? (день, час, дата)" },
  { id: "where", label_uk: "Де? (місце, адреса)" },
  { id: "what", label_uk: "Що відбувається або що треба зробити?" },
]);
export const AUDIO_NOTE_MAX_CHARS = 200;

export class ListeningError extends Error {
  constructor(public readonly code: "AUDIO_NOT_STARTED" | "NOT_ALLOWED" | "INVALID_ANSWER", m: string) { super(m); this.name = "ListeningError"; }
}

/** A lesson on a video of a real speaker: the same mission as with a recording, on the picture as well (assets/video, WebM). */
export const isVideoLesson = (l: Pick<ListeningLesson, "path">): boolean => /^assets\/video\/[a-z0-9_/-]+\.webm$/.test(l.path);

export function validateListeningLesson(l: unknown): l is ListeningLesson {
  const x = l as ListeningLesson;
  return Boolean(x && typeof x.id === "string" && x.id && typeof x.path === "string" && (x.path.startsWith("assets/audio/") || isVideoLesson(x)) &&
    !x.path.includes("..") && Number.isFinite(x.duration_seconds) && x.duration_seconds > 0 &&
    Array.isArray(x.questions) && x.questions.length >= 1 &&
    x.questions.every(q => q && typeof q.id === "string" && Array.isArray(q.options_fi) && q.options_fi.length >= 2 &&
      Number.isInteger(q.correct_index) && q.correct_index >= 0 && q.correct_index < q.options_fi.length));
}

/**
 * The parts of a recording for listening part by part (UIO-02), or null when the lesson cannot be cut honestly:
 * every question needs evidence that is said inside exactly one subtitle cue, the questions must follow the recording,
 * and there must be at least two parts. A part ends at a cue end — one cue AFTER the cue with the answer when that does
 * not run into the next answer, so the answer is not always the last thing heard — and the last part runs to the end of
 * the recording. Questions answered in the same cue share a part.
 */
export function listeningParts(questions: readonly ListeningQuestion[], cues: readonly { start: number; end: number; text: string }[],
  durationSeconds: number): ListeningPart[] | null {
  if (cues.length < 2 || questions.length < 2 || !(durationSeconds > 0)) return null;
  const groups: { cue: number; questionIds: string[] }[] = [];
  for (const q of questions) {
    const ev = q.evidence_fi?.trim();
    if (!ev) return null;
    const at = cues.flatMap((c, i) => c.text.includes(ev) ? [i] : []);
    if (at.length !== 1) return null;                                   // missing, across two cues, or said twice: no claim
    const last = groups[groups.length - 1];
    if (last && at[0]! < last.cue) return null;                         // the questions do not follow the recording
    if (last && at[0] === last.cue) last.questionIds.push(q.id); else groups.push({ cue: at[0]!, questionIds: [q.id] });
  }
  if (groups.length < 2) return null;
  let start = 0;
  return groups.map((g, i) => {
    const next = groups[i + 1];
    const endCue = !next ? cues.length - 1 : g.cue + 1 < next.cue ? g.cue + 1 : g.cue;
    const part = { startSeconds: start, endSeconds: next ? cues[endCue]!.end : Math.max(durationSeconds, cues[endCue]!.end), questionIds: g.questionIds };
    start = cues[endCue]!.end;
    return part;
  });
}
/** The part the question at `index` belongs to (the last part once every question is answered); -1 without parts. */
export function listeningPartOf(lesson: ListeningLesson, index: number): number {
  const parts = lesson.parts;
  if (!parts?.length) return -1;
  const q = lesson.questions[index];
  const at = q ? parts.findIndex(p => p.questionIds.includes(q.id)) : parts.length - 1;
  return at < 0 ? parts.length - 1 : at;
}

export function startListening(lesson: ListeningLesson): ListeningSession {
  if (!validateListeningLesson(lesson)) throw new TypeError("Invalid listening lesson");
  return { lessonId: lesson.id, phase: "predict", prediction: "", audioStarts: 0, support: [], answers: {}, index: 0 };
}

export function listeningReducer(s: ListeningSession, lesson: ListeningLesson, e: ListeningEvent): ListeningSession {
  if (lesson.id !== s.lessonId) throw new TypeError("Lesson mismatch");
  const no = () => { throw new ListeningError("NOT_ALLOWED", `${e.type} not allowed in ${s.phase}`); };
  switch (e.type) {
    case "SUBMIT_PREDICTION": return s.phase === "predict" ? { ...s, prediction: e.text.trim().slice(0, 400), phase: "listen" } : no();
    case "SKIP_PREDICTION": return s.phase === "predict" ? { ...s, phase: "listen" } : no();
    case "AUDIO_STARTED": return ["listen", "questions", "review"].includes(s.phase) ? { ...s, audioStarts: s.audioStarts + 1 } : no();
    case "REQUEST_SUPPORT":
      if (!["listen", "questions"].includes(s.phase)) return no();
      return s.support.includes(e.kind) ? s : { ...s, support: [...s.support, e.kind] };
    case "LISTEN_IN_PARTS": {
      // Chosen before the first answer only: afterwards the two ways of listening would mix in one set of answers.
      if (s.phase !== "listen" || s.index !== 0 || !lesson.parts?.length) return no();
      if (e.on) return s.parts === undefined ? { ...s, parts: 0 } : s;
      const { parts: _dropped, ...whole } = s;
      return whole;
    }
    case "PART_HEARD": {
      if (s.phase !== "listen" || s.parts === undefined) return no();
      const heard = listeningPartOf(lesson, s.index) + 1;
      return s.parts >= heard ? s : { ...s, parts: heard };
    }
    case "BEGIN_QUESTIONS":
      if (s.phase !== "listen") return no();
      if (s.audioStarts < 1 && !s.support.includes("transcript"))
        throw new ListeningError("AUDIO_NOT_STARTED", "Listen to the recording first");
      // In parts: the question comes after its part was played to the boundary (or with the text open, as support).
      if (s.parts !== undefined && s.parts <= listeningPartOf(lesson, s.index) && !s.support.includes("transcript"))
        throw new ListeningError("AUDIO_NOT_STARTED", "Listen to this part first");
      return { ...s, phase: "questions" };
    case "ANSWER": {
      if (s.phase !== "questions") return no();
      const q = lesson.questions[s.index];
      if (!q || q.id !== e.questionId) return no();
      if (!Number.isInteger(e.optionIndex) || e.optionIndex < 0 || e.optionIndex >= q.options_fi.length)
        throw new ListeningError("INVALID_ANSWER", "Choose an option");
      const answers = { ...s.answers, [q.id]: e.optionIndex };     // first answer frozen: index moves on
      const index = s.index + 1;
      // In parts: after the last question of a part the recording goes on — back to listening.
      const nextPart = s.parts !== undefined && index < lesson.questions.length && listeningPartOf(lesson, index) !== listeningPartOf(lesson, s.index);
      return { ...s, answers, index, phase: index >= lesson.questions.length ? "feedback" : nextPart ? "listen" : "questions" };
    }
    case "OPEN_REVIEW": return s.phase === "feedback" ? { ...s, phase: "review" } : no();
    case "MARK_WORD":                                  // a toggle; the screen offers it only for a glossed transcript word
      if (s.phase !== "review" || typeof e.term !== "string" || !e.term.trim() || e.term.length > 40) return no();
      return withMarkedWords(s, toggleMarkedWord(s.review, e.term));
    case "FINISH": return s.phase === "feedback" || s.phase === "review" ? { ...s, phase: "done" } : no();
  }
}

/** Single place deciding what is visible: no text/keys before answering (unless support requested). */
export function listeningView(s: ListeningSession, lesson: ListeningLesson) {
  const answered = s.phase === "feedback" || s.phase === "review" || s.phase === "done";
  const q = s.phase === "questions" ? lesson.questions[s.index] : undefined;
  return {
    phase: s.phase,
    showPlayer: s.phase !== "predict",
    question: q ? { id: q.id, prompt_fi: q.prompt_fi, options_fi: q.options_fi, choices: shownChoices(q.id, q.options_fi), kind: s.index === 0 ? "gist" as const : "detail" as const, n: s.index + 1, of: lesson.questions.length } : null,
    showTranscript: s.phase === "review" || (s.support.includes("transcript") && !answered),
    allowSubtitles: s.phase === "review",
    results: answered ? lesson.questions.map(x => ({ id: x.id, prompt_fi: x.prompt_fi, chosen: s.answers[x.id] ?? null,
      chosen_fi: s.answers[x.id] === undefined ? null : x.options_fi[s.answers[x.id]!] ?? null,
      correct: x.correct_index, key_fi: x.options_fi[x.correct_index], why_uk: x.why_uk ?? null, isCorrect: s.answers[x.id] === x.correct_index })) : null,
    independent: s.support.length === 0,
    /** The lesson can be listened to in parts, and the choice is still open (before the first answer). */
    canChooseParts: Boolean(lesson.parts?.length) && s.phase === "listen" && s.index === 0,
    /** Listening in parts, before the keys: the current part, whether it was played to its boundary, and where the player stops. */
    part: s.parts !== undefined && lesson.parts?.length && !answered && s.phase !== "predict" ? (() => {
      const at = listeningPartOf(lesson, s.index), p = lesson.parts![at]!;
      return { n: at + 1, of: lesson.parts!.length, heard: s.parts! > at, startSeconds: p.startSeconds, endSeconds: p.endSeconds, last: at === lesson.parts!.length - 1, questions: p.questionIds.length };
    })() : null,
    /** Discard only before the keys: after them a restart would score answers given with the keys known (MOT-07 keys, R7-02). */
    discardable: !answered,
    synthetic: /tts/i.test(lesson.narrators_type),
  };
}

/** Diagnostics to persist: objective + independent → scored; any support → ungraded (never failure or mastery). */
export function listeningEvidence(s: ListeningSession, lesson: ListeningLesson) {
  if (s.phase !== "done") throw new ListeningError("NOT_ALLOWED", "Mission is not finished");
  const independent = s.support.length === 0;
  return lesson.questions.filter(q => q.id in s.answers).map(q => independent
    ? { skill: "listening" as const, taskId: q.id, status: "scored" as const, correct: s.answers[q.id] === q.correct_index }
    : { skill: "listening" as const, taskId: q.id, status: "ungraded" as const, response: `supported:${s.support.join("+")}` });
}

/**
 * evidence-guided-listening: after the answers, where each answer is said. A question's evidence counts only when it
 * occurs exactly once in the transcript. `seekSeconds` is an APPROXIMATE start for replaying that place: the start of
 * the sentence holding the evidence, one second early. Where the lesson has time anchors (measured sentence starts of
 * a synthetic recording, subtitle cue starts) the start comes from them; otherwise from the sentence's share of the
 * transcript. The recordings have no word timing, so the screen must say "приблизно". Never before the answers.
 */
/**
 * Where the sentence holding position `at` starts: after the last ". ", "? ", "! " or line break before it. A full stop
 * after a number and before a small letter is a Finnish ordinal ("2. marraskuuta"), not the end of a sentence.
 */
export function sentenceStartBefore(text: string, at: number): number {
  let best = 0;
  for (const m of text.matchAll(/[.?!] |\n/g)) {
    const end = m.index + m[0].length;
    if (end > at) break;
    const ordinal = m[0] === ". " && /\d/.test(text[m.index - 1] ?? "") && /\p{Ll}/u.test(text[end] ?? "");
    if (!ordinal) best = end;
  }
  return best;
}
export interface AnswerPlace { questionId: string; questionNumber: number; start: number; end: number; seekSeconds: number }
/** A known moment of the recording: the transcript position `at` (characters) is said at `seconds`. */
export interface TimeAnchor { at: number; seconds: number }
/**
 * The second at which a transcript position is said. Without anchors: its share of the transcript (a guess). With
 * anchors (measured sentence starts, or subtitle cue starts): the share is taken only between the two known moments
 * around it, so the guess cannot drift across the whole recording. A malformed anchor list is ignored as a whole.
 */
export function secondsAtPosition(position: number, transcriptLength: number, durationSeconds: number, anchors: readonly TimeAnchor[] = []): number {
  const inner = anchors.filter(a => a.at > 0 && a.at < transcriptLength);
  const sound = anchors.every(a => Number.isFinite(a.at) && Number.isFinite(a.seconds) && a.at >= 0 && a.at <= transcriptLength && a.seconds >= 0 && a.seconds <= durationSeconds)
    && inner.every((a, i) => i === 0 || (a.at > inner[i - 1]!.at && a.seconds >= inner[i - 1]!.seconds));
  const points = [{ at: 0, seconds: 0 }, ...(sound ? inner : []), { at: transcriptLength, seconds: durationSeconds }];
  const next = Math.max(1, points.findIndex(p => p.at > position) < 0 ? points.length - 1 : points.findIndex(p => p.at > position));
  const from = points[next - 1]!, to = points[next]!;
  return from.seconds + ((position - from.at) / Math.max(1, to.at - from.at)) * (to.seconds - from.seconds);
}
/**
 * `durationSeconds` and `anchors` describe the normal recording. `tempo` is the one that is playing: a slower (0.87) or
 * faster (1.12) version of the same file, stretched evenly, says every sentence at `seconds / tempo`.
 */
export function answerPlaces(transcript: string, questions: readonly ListeningQuestion[], durationSeconds: number, anchors: readonly TimeAnchor[] = [], tempo = 1): AnswerPlace[] {
  if (!transcript || !(durationSeconds > 0) || !(tempo > 0)) return [];
  const out: AnswerPlace[] = [];
  questions.forEach((q, i) => {
    const ev = q.evidence_fi?.trim();
    if (!ev) return;
    const start = transcript.indexOf(ev);
    if (start < 0 || transcript.indexOf(ev, start + 1) >= 0) return;               // missing or ambiguous: no claim
    // A sentence of free speech may run on for half a minute: a known moment inside it (a caption line) starts closer.
    const sentence = anchors.reduce((at, a) => a.at <= start && a.at > at ? a.at : at, sentenceStartBefore(transcript, start));
    out.push({ questionId: q.id, questionNumber: i + 1, start, end: start + ev.length,
      seekSeconds: Math.max(0, Math.floor(secondsAtPosition(sentence, transcript.length, durationSeconds, anchors) / tempo) - 1) });
  });
  return out;
}

/** The transcript cut into plain and evidence segments (overlapping evidence keeps the earlier span). */
export function answerPlaceSegments(transcript: string, evidence: readonly AnswerPlace[]): { text: string; questionNumber: number | null }[] {
  const out: { text: string; questionNumber: number | null }[] = [];
  let pos = 0;
  for (const e of [...evidence].sort((a, b) => a.start - b.start)) {
    if (e.start < pos) continue;
    if (e.start > pos) out.push({ text: transcript.slice(pos, e.start), questionNumber: null });
    out.push({ text: transcript.slice(e.start, e.end), questionNumber: e.questionNumber });
    pos = e.end;
  }
  if (pos < transcript.length) out.push({ text: transcript.slice(pos), questionNumber: null });
  return out;
}

/**
 * The text of a printed book as the learner reads it. The stored file stays the source's own (Project Gutenberg); on the screen its
 * line ends go (they cut a sentence in the middle, also on a word card), and so do the marks of a plain-text edition: «_word_» for
 * italics, «--» for a dash, and a heading in capitals, because the lesson's title already stands above. No word of the story changes.
 */
export function printedText(raw: string): string {
  const blocks = raw.replace(/\r/g, "").trim().split(/\n[ \t]*\n+/);
  if (blocks.length > 1 && blocks[0] === blocks[0]!.toUpperCase()) blocks.shift();
  return blocks.map(b => b.replace(/\s*\n\s*/g, " ").replace(/_([^_\n]+)_/g, "$1").replace(/ ?--(?= |$)/g, " –").trim()).join("\n\n");
}
