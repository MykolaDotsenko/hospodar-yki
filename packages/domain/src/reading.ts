/**
 * LEARN interactive reading (IV-REQ-05, IV-AC-05, COLOR-14, UIO-03):
 *
 *   questions  text + one question at a time; first answer frozen; no key, no highlight, no model answer
 *   feedback   keys + model answers, and ONLY NOW the exact evidence span of each question highlighted in the text
 *              (with a text label "← питання N"); open answers get the learner's own judgement (self-report)
 *   transfer   writing or speaking task on the same topic without the text → ungraded
 *   done
 *
 * Word glosses on demand (method glosses, IV2-01): a few marked words of the text open ONE Ukrainian meaning at a time
 * (its dictionary form on request). Support, not a key: from the question being answered when the first gloss was
 * opened, every later answer is saved as `supported` and ungraded — never independent evidence (IV2-AC-14).
 *
 * Exam isolation (EXAM-11, YKI-FID-07): items used by an EXAM blueprint are never offered in LEARN.
 *
 * Choices are SHOWN in a per-question order (shownChoices), never the file order: the reading pack never puts its key
 * last, so «not the last one» would have passed as understanding. The answer keeps the option's place in the file.
 */
import { shownChoices } from "./media.ts";

export interface ReadingQuestion {
  id: string; type: "single_choice" | "true_false" | "open"; prompt_fi?: string; statement_fi?: string;
  options_fi?: string[]; correct_index?: number; answer?: boolean; model_answer_fi?: string; evidence_fi: string;
}
/** One word or short phrase of the text and its contextual Ukrainian meaning; `base_uk` names the dictionary form. */
export interface ReadingGloss { term_fi: string; gloss_uk: string; base_uk?: string }
/** Anti-overload: at most this many glossed words per text (IV2-01). */
export const READING_GLOSS_MAX = 8;
export interface ReadingItem {
  id: string; title_fi: string; text_fi: string; questions: ReadingQuestion[];
  speaking_transfer_fi: string; writing_transfer_fi: string; quality_status: string; is_official_exam: boolean;
  /** Draft glosses joined from their own bank (reading-glosses-v1.json); absent = no glosses. */
  glosses?: ReadingGloss[];
}
export type ReadingPhase = "questions" | "feedback" | "transfer" | "done";
export type ReadingJudgement = "same" | "partly" | "different";
export interface ReadingSession {
  itemId: string; phase: ReadingPhase; index: number; answers: Record<string, string>;
  judged: Record<string, ReadingJudgement>; transferKind: "writing" | "speaking"; transfer: string;
  /** Index of the question being answered when the first gloss was opened; it and every later answer are supported. */
  glossFrom?: number;
  /** Glossed words opened, in order, once each (gloss exposure; kept only in the session and its draft). */
  glossed?: string[];
  /**
   * Opened words the learner marked «повторити згодом», in order (words.ts: the text's final save schedules them for the
   * next day). Marking shows nothing new, so it is no support; absent = none marked.
   */
  review?: string[];
}
export type ReadingEvent =
  | { type: "ANSWER"; questionId: string; value: string } | { type: "JUDGE"; questionId: string; judgement: ReadingJudgement }
  | { type: "TO_TRANSFER"; kind: "writing" | "speaking" } | { type: "SUBMIT_TRANSFER"; text: string }
  | { type: "GLOSS"; term: string } | { type: "MARK_WORD"; term: string };

export class ReadingError extends Error {
  constructor(public readonly code: "NOT_ALLOWED" | "EMPTY" | "INVALID" | "NOT_JUDGED", m: string) { super(m); this.name = "ReadingError"; }
}

/** Toggle one word in a session's marked list; an empty list is no list, so the session is as it was before marking. */
export function toggleMarkedWord(marked: readonly string[] | undefined, term: string): string[] | undefined {
  const list = marked ?? [];
  const next = list.includes(term) ? list.filter(t => t !== term) : [...list, term];
  return next.length ? next : undefined;
}
/** The session with this marked list (absent when empty); every other field and its place stays as it was. */
export function withMarkedWords<S extends { review?: string[] }>(s: S, review: string[] | undefined): S {
  if (review) return { ...s, review };
  const { review: _none, ...rest } = s;
  return rest as S;
}

/** Every evidence span must occur exactly once and spans must not overlap, so the highlight is unambiguous. */
export function evidenceSpans(item: Pick<ReadingItem, "text_fi" | "questions">): { questionId: string; start: number; end: number }[] | null {
  const spans = item.questions.map(q => {
    const start = item.text_fi.indexOf(q.evidence_fi);
    return { questionId: q.id, start, end: start + q.evidence_fi.length, count: item.text_fi.split(q.evidence_fi).length - 1 };
  });
  if (spans.some(s => s.count !== 1)) return null;
  const sorted = [...spans].sort((a, b) => a.start - b.start);
  for (let i = 1; i < sorted.length; i++) if (sorted[i]!.start < sorted[i - 1]!.end) return null;
  return sorted.map(({ questionId, start, end }) => ({ questionId, start, end }));
}

const LETTER = /[\p{L}\p{N}]/u;
/**
 * Where the term first stands as a whole word, or -1. A plain search and a look at the two neighbours: a regular expression
 * built for every term cost over half of the time the app needs to open (thousands of terms are checked at the start).
 */
export function wordStart(text: string, term: string): number {
  if (!term) return -1;
  for (let at = text.indexOf(term); at >= 0; at = text.indexOf(term, at + 1))
    if (!LETTER.test(text[at - 1] ?? " ") && !LETTER.test(text[at + term.length] ?? " ")) return at;
  return -1;
}

/** Where each glossed term is marked: its first whole-word occurrence, in text order; null if missing or overlapping. */
export function glossMarks(text: string, glosses: readonly ReadingGloss[]): { term: string; start: number; end: number }[] | null {
  const hits = glosses.map(g => { const start = wordStart(text, g.term_fi); return start >= 0 ? { term: g.term_fi, start, end: start + g.term_fi.length } : null; });
  if (hits.some(h => h === null)) return null;
  const sorted = (hits as { term: string; start: number; end: number }[]).sort((a, b) => a.start - b.start);
  for (let i = 1; i < sorted.length; i++) if (sorted[i]!.start < sorted[i - 1]!.end) return null;
  return sorted;
}

/**
 * The text split into runs, the FIRST whole-word occurrence of each glossed term marked (one mark per word keeps the
 * page calm). Null when a term is missing from the text or two marks would overlap.
 */
export function glossRuns(text: string, glosses: readonly ReadingGloss[]): { text: string; term: string | null }[] | null {
  const sorted = glossMarks(text, glosses);
  if (!sorted) return null;
  const runs: { text: string; term: string | null }[] = [];
  let pos = 0;
  for (const h of sorted) {
    if (h.start > pos) runs.push({ text: text.slice(pos, h.start), term: null });
    runs.push({ text: text.slice(h.start, h.end), term: h.term });
    pos = h.end;
  }
  if (pos < text.length) runs.push({ text: text.slice(pos), term: null });
  return runs;
}

/**
 * A gloss set fits its text: at most READING_GLOSS_MAX, each a short Ukrainian meaning (no Finnish letters) of a whole
 * word that occurs in the text, no word twice, no two marks overlapping. Absent = valid (no glosses). Used for reading
 * texts and listening transcripts alike.
 */
export function validWordGlosses(g: unknown, text: string): boolean {
  if (g === undefined) return true;
  if (!Array.isArray(g) || g.length > READING_GLOSS_MAX) return false;
  const terms = new Set<string>();
  for (const x of g as ReadingGloss[]) {
    if (!x || typeof x.term_fi !== "string" || !x.term_fi.trim() || x.term_fi.length > 40 || terms.has(x.term_fi) ||
        typeof x.gloss_uk !== "string" || x.gloss_uk.length > 80 || !/\p{Script=Cyrillic}/u.test(x.gloss_uk) || /[äöåÄÖÅ]/.test(x.gloss_uk) ||
        (x.base_uk !== undefined && (typeof x.base_uk !== "string" || !x.base_uk.trim() || x.base_uk.length > 120))) return false;
    terms.add(x.term_fi);
  }
  return glossRuns(text, g as ReadingGloss[]) !== null;
}

export function validateReadingItem(x: unknown): x is ReadingItem {
  const i = x as ReadingItem;
  if (!i || !/^[a-z\d_-]{1,90}$/i.test(String(i.id)) || typeof i.text_fi !== "string" || !Array.isArray(i.questions) || i.questions.length < 1 ||
      i.is_official_exam !== false || typeof i.writing_transfer_fi !== "string" || typeof i.speaking_transfer_fi !== "string") return false;
  const okQ = i.questions.every(q => q && /^[a-z\d_-]{1,100}$/i.test(q.id) && typeof q.evidence_fi === "string" && q.evidence_fi.length > 0 && (
    (q.type === "single_choice" && Array.isArray(q.options_fi) && Number.isInteger(q.correct_index) && q.correct_index! >= 0 && q.correct_index! < q.options_fi.length) ||
    (q.type === "true_false" && typeof q.answer === "boolean" && typeof q.statement_fi === "string") ||
    (q.type === "open" && typeof q.model_answer_fi === "string")));
  return okQ && evidenceSpans(i) !== null && validWordGlosses(i.glosses, i.text_fi);
}

/** LEARN pool = reading items minus anything an EXAM blueprint uses (held-out isolation). */
export function learnReadingPool<T extends { id: string }>(items: T[], examBlueprints: { skill_blocks: { skill: string; item_id: string }[] }[]): T[] {
  const examIds = new Set(examBlueprints.flatMap(b => b.skill_blocks.filter(s => s.skill === "reading").map(s => s.item_id)));
  return items.filter(i => !examIds.has(i.id));
}

export function startReading(item: ReadingItem): ReadingSession {
  if (!validateReadingItem(item)) throw new TypeError("Invalid reading item");
  return { itemId: item.id, phase: "questions", index: 0, answers: {}, judged: {}, transferKind: "writing", transfer: "" };
}

export function readingReducer(s: ReadingSession, item: ReadingItem, e: ReadingEvent): ReadingSession {
  if (item.id !== s.itemId) throw new TypeError("Item mismatch");
  const no = (): never => { throw new ReadingError("NOT_ALLOWED", `${e.type} not allowed in ${s.phase}`); };
  switch (e.type) {
    case "ANSWER": {
      const q = item.questions[s.index];
      if (s.phase !== "questions" || !q || q.id !== e.questionId) return no();
      const v = String(e.value ?? "").trim();
      if (!v) throw new ReadingError("EMPTY", "Answer first");
      if (q.type === "single_choice" && !(Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) < q.options_fi!.length)) throw new ReadingError("INVALID", "Choose an option");
      if (q.type === "true_false" && v !== "true" && v !== "false") throw new ReadingError("INVALID", "Choose true or false");
      const index = s.index + 1;                                            // first answer frozen: index moves on
      return { ...s, answers: { ...s.answers, [q.id]: v.slice(0, 600) }, index, phase: index >= item.questions.length ? "feedback" : "questions" };
    }
    case "JUDGE": {
      const q = item.questions.find(x => x.id === e.questionId);
      if (s.phase !== "feedback" || !q || q.type !== "open" || !["same", "partly", "different"].includes(e.judgement)) return no();
      return { ...s, judged: { ...s.judged, [q.id]: e.judgement } };
    }
    case "TO_TRANSFER": {
      if (s.phase !== "feedback") return no();
      if (item.questions.some(q => q.type === "open" && !(q.id in s.judged))) throw new ReadingError("NOT_JUDGED", "Compare your open answers first");
      return { ...s, phase: "transfer", transferKind: e.kind === "speaking" ? "speaking" : "writing" };
    }
    case "GLOSS": {
      const g = item.glosses?.find(x => x.term_fi === e.term);
      if (!g || (s.phase !== "questions" && s.phase !== "feedback")) return no();
      const glossed = s.glossed?.includes(g.term_fi) ? s.glossed : [...(s.glossed ?? []), g.term_fi];
      const glossFrom = s.glossFrom ?? (s.phase === "questions" ? s.index : undefined);    // after the answers a gloss supports nothing
      return { ...s, glossed, ...(glossFrom !== undefined ? { glossFrom } : {}) };
    }
    case "MARK_WORD": {
      // Only a word whose meaning the learner has opened, while the text is on screen (a toggle).
      if ((s.phase !== "questions" && s.phase !== "feedback") || !s.glossed?.includes(e.term)) return no();
      return withMarkedWords(s, toggleMarkedWord(s.review, e.term));
    }
    case "SUBMIT_TRANSFER": {
      if (s.phase !== "transfer") return no();
      const t = e.text.trim();
      if (!t) throw new ReadingError("EMPTY", "Write something first");
      return { ...s, transfer: t.slice(0, 1600), phase: "done" };
    }
  }
}

const correctOf = (q: ReadingQuestion, v: string | undefined) =>
  q.type === "single_choice" ? v === String(q.correct_index) : q.type === "true_false" ? v === String(q.answer) : null;
/** The learner's own choice in Finnish, as it was on screen: a bare key after «Ще не так» reads as the learner's own answer. */
const chosenOf = (q: ReadingQuestion, v: string | undefined): string | null =>
  v === undefined ? null : q.type === "single_choice" ? q.options_fi![Number(v)] ?? null : q.type === "true_false" ? (v === "true" ? "Oikein" : "Väärin") : v;

/** Visibility: text always; keys, model answers and evidence highlight only in feedback; the text is hidden in transfer. */
export function readingView(s: ReadingSession, item: ReadingItem) {
  const q = s.phase === "questions" ? item.questions[s.index] : undefined;
  const reveal = s.phase === "feedback";
  const spans = evidenceSpans(item)!;
  const segments: { text: string; questionNumber: number | null }[] = [];
  if (reveal) {
    let pos = 0;
    for (const sp of spans) {
      if (sp.start > pos) segments.push({ text: item.text_fi.slice(pos, sp.start), questionNumber: null });
      segments.push({ text: item.text_fi.slice(sp.start, sp.end), questionNumber: item.questions.findIndex(x => x.id === sp.questionId) + 1 });
      pos = sp.end;
    }
    if (pos < item.text_fi.length) segments.push({ text: item.text_fi.slice(pos), questionNumber: null });
  } else segments.push({ text: item.text_fi, questionNumber: null });
  return {
    phase: s.phase,
    showText: s.phase !== "transfer" && s.phase !== "done",
    segments,
    question: q ? { id: q.id, type: q.type, n: s.index + 1, of: item.questions.length, prompt_fi: q.prompt_fi ?? q.statement_fi ?? "",
      options_fi: q.type === "single_choice" ? q.options_fi! : q.type === "true_false" ? ["Oikein", "Väärin"] : null,
      choices: q.type === "single_choice" ? shownChoices(q.id, q.options_fi!) : q.type === "true_false" ? shownChoices(q.id, ["Oikein", "Väärin"]) : null } : null,
    results: reveal ? item.questions.map((x, i) => ({ id: x.id, n: i + 1, type: x.type, prompt_fi: x.prompt_fi ?? x.statement_fi ?? "",
      answer: s.answers[x.id] ?? null, chosen_fi: chosenOf(x, s.answers[x.id]), correct: correctOf(x, s.answers[x.id]),
      key_fi: x.type === "single_choice" ? x.options_fi![x.correct_index!]! : x.type === "true_false" ? (x.answer ? "Oikein" : "Väärin") : x.model_answer_fi!,
      judged: s.judged[x.id] ?? null })) : null,
    transfer_fi: s.phase === "transfer" ? (s.transferKind === "speaking" ? item.speaking_transfer_fi : item.writing_transfer_fi) : null,
    transferKind: s.transferKind,
    /** Discard only before the keys: after them a restart would score answers given with the keys known (MOT-07 keys, R7-02). */
    discardable: s.phase === "questions",
    /** Glossable words exist and the text is on screen (questions and feedback). */
    glosses: (s.phase === "questions" || s.phase === "feedback") && item.glosses?.length ? item.glosses : null,
    glossed: s.glossed ?? [],
    /** Opened words marked for review (the gloss box shows the toggle as pressed). */
    review: s.review ?? [],
    /** Question numbers (1-based) whose answers are saved as supported because a gloss was opened before them. */
    supportedFrom: s.glossFrom === undefined ? null : s.glossFrom + 1,
  };
}

/** Objective answers scored (independent first attempt); open answers and transfer ungraded with the learner's judgement. */
export function readingEvidence(s: ReadingSession, item: ReadingItem) {
  if (s.phase !== "done") throw new ReadingError("NOT_ALLOWED", "Not finished");
  return [
    ...item.questions.map((q, i) => {
      const supported = s.glossFrom !== undefined && i >= s.glossFrom;                    // a gloss was open before this answer
      return q.type === "open"
        ? { skill: "reading" as const, taskId: q.id, status: "ungraded" as const, response: `[open; self-judged ${s.judged[q.id] ?? "none"}${supported ? "; after a word gloss" : ""}] ${s.answers[q.id] ?? ""}` }
        : supported
          ? { skill: "reading" as const, taskId: q.id, status: "ungraded" as const, response: `supported:gloss; ${s.answers[q.id] ?? ""}` }
          : { skill: "reading" as const, taskId: q.id, status: "scored" as const, correct: correctOf(q, s.answers[q.id]) === true, response: s.answers[q.id] ?? "" };
    }),
    { skill: s.transferKind, taskId: `${item.id}-transfer`, status: "ungraded" as const, response: `[new task, no text shown] ${s.transfer}` },
  ];
}
