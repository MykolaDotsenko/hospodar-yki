/**
 * «Довгі тексти» (methods yki-constructive-alignment, comprehensible-input, prompted-self-repair; IV-04, IV-05, UC-03):
 * whole texts of real-life genres — a notice with its table, two e-mails, a patient guide, an interview, two opinions —
 * laid out as such texts are, each with six questions. How long the texts are and how many questions they carry is a
 * decision of this project, not a rule of the YKI test.
 *
 *   answer      the whole text and all six questions in any order; every answer can be changed until they are frozen together
 *   repair      one missed question at a time: why the chosen option tempts, then the learner finds the deciding sentence
 *               in the named part of the text and chooses again; the key is not shown yet
 *   repair_key  the deciding sentence, the right answer and its reason
 *   review      every question with its key, reasons and place in the text; explained words; the open answer compared by the learner
 *   own         an own message or opinion on the same situation, without the text — ungraded
 *   done
 *
 * Only the first answers are scored, and only the first time a text is read: a second try is a guided repair, and a text
 * read again is practice (keepFirstAttempts). Every wrong option names the trap it sets, so the learner can see what
 * misleads them most; that is a count of their own misses, not a diagnosis.
 *
 * Exam isolation (EXAM-11): the texts are written for LEARN and are in no EXAM blueprint.
 */
import { shownChoices } from "./media.ts";
import { addDiagnostic, keepFirstAttempts, type DiagnosticEvidence, type LearnerState } from "./learner.ts";
import { validWordGlosses, type ReadingGloss, type ReadingJudgement } from "./reading.ts";

export const LONG_TRAPS = ["word", "opposite", "part", "outside"] as const;
/** What a wrong option does: the text's word with another meaning, the opposite, true but beside the question, not in the text. */
export type LongTrap = typeof LONG_TRAPS[number];
export type LongKind = "main" | "detail" | "inference" | "opinion";
export type LongGenre = "notice" | "email" | "guide" | "blog" | "interview" | "opinion" | "news" | "two-opinions" | "column" | "ad" | "voices";
export type LongBlock =
  | { kind: "heading" | "question"; text_fi: string }
  | { kind: "paragraph" | "list"; sentences_fi: string[] }
  | { kind: "meta"; rows_fi: string[][] }
  | { kind: "table"; head_fi: string[]; rows_fi: string[][] };
/** `trap` is absent on the one right option. */
export interface LongOption { text_fi: string; trap?: LongTrap; why_uk: string }
export type LongQuestion = { id: string; kind: LongKind; evidence_fi: string } & (
  | { type: "choice"; prompt_fi: string; options: LongOption[] }
  | { type: "true_false"; statement_fi: string; answer: boolean; trap: LongTrap; why_uk: string }
  | { type: "open"; prompt_fi: string; model_answer_fi: string });
export interface LongText {
  id: string; level: string; theme: string; genre: LongGenre; genre_uk: string; title_fi: string; from_fi: string; word_count: number;
  blocks: LongBlock[]; questions: LongQuestion[]; glosses: ReadingGloss[]; tip_uk: string; own_fi: string; is_official_exam: boolean;
}
export const LONG_QUESTIONS = 6;
export const LONG_ANSWER_MAX = 300;
export const LONG_OWN_MAX = 1600;

/** One printed line: a sentence, a list item or a table row. `unit` numbers the lines a question can rest on. */
export interface LongLine { text: string; start: number; unit: number | null; cells: { text: string; start: number }[] | null }
export interface LongPart { kind: LongBlock["kind"]; lines: LongLine[] }

/** The text as it is printed, every line with its place in `longText` (word meanings are marked by that place). */
export function longParts(t: Pick<LongText, "blocks">): LongPart[] {
  let at = 0, unit = 0;
  const line = (text: string, counted: boolean): LongLine => { const l = { text, start: at, unit: counted ? unit++ : null, cells: null }; at += text.length + 1; return l; };
  const row = (cells: string[], counted: boolean): LongLine => {
    let c = at; const placed = cells.map(text => { const x = { text, start: c }; c += text.length + 1; return x; });
    return { ...line(cells.join(" "), counted), cells: placed };
  };
  const lines = (b: LongBlock): LongLine[] => {
    switch (b.kind) {
      case "heading": case "question": return [line(b.text_fi, false)];
      case "paragraph": case "list": return b.sentences_fi.map(s => line(s, true));
      case "meta": return b.rows_fi.map(r => row(r, false));
      case "table": return [row(b.head_fi, false), ...b.rows_fi.map(r => row(r, true))];
    }
  };
  return t.blocks.map(b => ({ kind: b.kind, lines: lines(b) }));
}
/** The whole text in one string: the sentences of a paragraph stay on one line, everything else starts a new one. */
export function longText(t: Pick<LongText, "blocks">): string {
  return longParts(t).map(p => p.lines.map(l => l.text).join(p.kind === "paragraph" ? " " : "\n")).join("\n");
}
const linesOf = (t: Pick<LongText, "blocks">) => longParts(t).flatMap((p, part) => p.lines.filter(l => l.unit !== null).map(l => ({ unit: l.unit!, text: l.text, part })));
export interface LongUnit { unit: number; text: string }
/** The line a question rests on, and the lines of the same part — where the learner looks for it. */
export function longEvidence(t: Pick<LongText, "blocks">, q: Pick<LongQuestion, "evidence_fi">): { unit: number; near: LongUnit[]; part: number } | null {
  const all = linesOf(t), hits = all.filter(l => l.text.includes(q.evidence_fi));
  if (hits.length !== 1) return null;
  return { unit: hits[0]!.unit, part: hits[0]!.part, near: all.filter(l => l.part === hits[0]!.part).map(({ unit, text }) => ({ unit, text })) };
}
export const longWordCount = (t: Pick<LongText, "blocks">): number => (longText(t).match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) ?? []).length;

const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
export function longTextProblems(t: LongText): string[] {
  const bad: string[] = [], no = (ok: boolean, why: string) => { if (!ok) bad.push(why); };
  if (!t || typeof t !== "object") return ["not a text"];
  no(/^long-[a-z]+-[a-z]+$/.test(t.id ?? ""), "id");
  no([t.level, t.theme, t.genre, t.genre_uk, t.title_fi, t.from_fi, t.tip_uk, t.own_fi].every(filled) && t.is_official_exam === false, "fields");
  const rowsOk = (rows: string[][], width: number) => Array.isArray(rows) && rows.length > 0 && rows.every(r => r.length === width && r.every(filled));
  const okBlock = (b: LongBlock): boolean => {
    switch (b?.kind) {
      case "heading": case "question": return filled(b.text_fi);
      case "paragraph": case "list": return Array.isArray(b.sentences_fi) && b.sentences_fi.length > 0 && b.sentences_fi.every(filled);
      case "meta": return rowsOk(b.rows_fi, 2);
      case "table": return rowsOk([b.head_fi], b.head_fi?.length ?? 0) && rowsOk(b.rows_fi, b.head_fi.length);
      default: return false;
    }
  };
  if (!Array.isArray(t.blocks) || !t.blocks.length || !t.blocks.every(okBlock)) return [...bad, "blocks"];
  no(t.word_count === longWordCount(t), "word count");
  const qs = t.questions ?? [];
  no(qs.length === LONG_QUESTIONS && new Set(qs.map(q => q.id)).size === qs.length && qs.every((q, i) => q.id === `${t.id}-${i + 1}`), "question ids");
  no(qs.filter(q => q.type === "open").length === 1 && qs.at(-1)?.type === "open", "one open question, the last one");
  const units = new Set<number>();
  for (const [i, q] of qs.entries()) {
    if (q.type === "choice") {
      no(filled(q.prompt_fi) && q.options?.length === 3 && q.options.every(o => filled(o.text_fi) && filled(o.why_uk)) && new Set(q.options.map(o => o.text_fi)).size === 3, `options ${i + 1}`);
      no(q.options?.filter(o => o.trap === undefined).length === 1 && q.options.every(o => o.trap === undefined || LONG_TRAPS.includes(o.trap)), `traps ${i + 1}`);
    } else if (q.type === "true_false") no(filled(q.statement_fi) && typeof q.answer === "boolean" && LONG_TRAPS.includes(q.trap) && filled(q.why_uk), `statement ${i + 1}`);
    else no(filled(q.prompt_fi) && filled(q.model_answer_fi), `open ${i + 1}`);
    const e = filled(q.evidence_fi) ? longEvidence(t, q) : null;
    no(!!e, `evidence ${i + 1} is not in exactly one line`);
    if (e) { units.add(e.unit); no(e.near.length > 1, `evidence ${i + 1} is alone in its part`); }
  }
  no(units.size === qs.length, "two questions rest on one line");
  no(Array.isArray(t.glosses) && validWordGlosses(t.glosses, longText(t)), "glosses");
  return bad;
}
export const validateLongText = (t: LongText): boolean => longTextProblems(t).length === 0;

export type LongPhase = "answer" | "repair" | "repair_key" | "review" | "own" | "done";
/** A choice is the option's place in the file; a statement is true or false; the open answer is text ("" = left empty). */
export type LongAnswer = number | boolean | string;
export interface LongRepair { question: number; unit: number; found: boolean; choice: number | null; correct: boolean | null }
export interface LongSession { textId: string; phase: LongPhase; answers: LongAnswer[]; repairs: LongRepair[]; judged: ReadingJudgement | null; own: string }
export type LongEvent = { type: "ANSWER"; answers: (LongAnswer | null)[] } | { type: "REPAIR"; unit: number; choice: number | null }
  | { type: "JUDGE"; judgement: ReadingJudgement } | { type: "CONTINUE" } | { type: "OWN"; text: string };
export class LongReadingError extends Error {
  constructor(public readonly code: "NOT_ALLOWED" | "INCOMPLETE" | "NOT_JUDGED" | "EMPTY", m: string) { super(m); this.name = "LongReadingError"; }
}

export const longKey = (q: LongQuestion): LongAnswer => q.type === "choice" ? q.options.findIndex(o => o.trap === undefined) : q.type === "true_false" ? q.answer : q.model_answer_fi;
/** True, false, or null for the open question: the learner judges that one. */
export const longCorrect = (q: LongQuestion, a: LongAnswer | undefined): boolean | null => q.type === "open" ? null : a === longKey(q);
const TRUE_FALSE = ["Oikein", "Väärin"] as const;
export const longPrompt = (q: LongQuestion): string => q.type === "true_false" ? q.statement_fi : q.prompt_fi;
/** The answer in Finnish, as it stood on screen. */
export const longAnswerText = (q: LongQuestion, a: LongAnswer): string => q.type === "choice" ? q.options[a as number]?.text_fi ?? "" : q.type === "true_false" ? TRUE_FALSE[a ? 0 : 1] : String(a);
/** The buttons of a question in the order they are shown; `value` is the answer they give. Null for the open question. */
export function longChoices(q: LongQuestion): { value: LongAnswer; text_fi: string }[] | null {
  if (q.type === "open") return null;
  if (q.type === "true_false") return TRUE_FALSE.map((text_fi, i) => ({ value: i === 0, text_fi }));
  return shownChoices(q.id, q.options.map(o => o.text_fi)).map(({ index, text_fi }) => ({ value: index, text_fi }));
}
/** The trap a wrong answer fell into. */
export const longTrap = (q: LongQuestion, a: LongAnswer): LongTrap | null =>
  longCorrect(q, a) !== false ? null : q.type === "choice" ? q.options[a as number]?.trap ?? null : q.type === "true_false" ? q.trap : null;

const isAnswer = (q: LongQuestion, a: unknown): a is LongAnswer => q.type === "choice" ? Number.isInteger(a) && (a as number) >= 0 && (a as number) < q.options.length
  : q.type === "true_false" ? typeof a === "boolean" : typeof a === "string";
export const longMissed = (s: Pick<LongSession, "answers">, t: LongText): number[] => t.questions.flatMap((q, i) => longCorrect(q, s.answers[i]) === false ? [i] : []);
/** The missed question on screen: the one being repaired, or the one just repaired. */
export const longRepairAt = (s: LongSession, t: LongText): number => longMissed(s, t)[s.phase === "repair" ? s.repairs.length : s.repairs.length - 1] ?? -1;

export function startLongReading(t: LongText): LongSession {
  if (!validateLongText(t)) throw new TypeError("Invalid long text");
  return { textId: t.id, phase: "answer", answers: [], repairs: [], judged: null, own: "" };
}

export function advanceLongReading(s: LongSession, t: LongText, e: LongEvent): LongSession {
  if (s.textId !== t.id) throw new TypeError("Session belongs to another text");
  switch (`${s.phase}:${e.type}`) {
    case "answer:ANSWER": {
      const raw = (e as { answers: (LongAnswer | null)[] }).answers;
      if (!Array.isArray(raw) || raw.length !== t.questions.length) throw new LongReadingError("INCOMPLETE", "Answer every question");
      const answers = t.questions.map((q, i) => {
        const a = q.type === "open" ? String(raw[i] ?? "").trim().slice(0, LONG_ANSWER_MAX) : raw[i];
        if (!isAnswer(q, a)) throw new LongReadingError("INCOMPLETE", `Question ${i + 1} has no answer`);
        return a;
      });
      const next = { ...s, answers };                                              // all first answers are frozen together
      return { ...next, phase: longMissed(next, t).length ? "repair" : "review" };
    }
    case "repair:REPAIR": {
      const question = longRepairAt(s, t), q = t.questions[question]!, { unit, choice } = e as { unit: number; choice: number | null };
      const where = longEvidence(t, q)!;
      if (!where.near.some(n => n.unit === unit)) throw new LongReadingError("INCOMPLETE", "Choose the sentence");
      if (q.type === "choice" && (!isAnswer(q, choice) || choice === s.answers[question])) throw new LongReadingError("INCOMPLETE", "Choose another answer");
      const picked = q.type === "choice" ? choice : null;                          // of two statements the other one is no choice
      return { ...s, phase: "repair_key", repairs: [...s.repairs, { question, unit, found: unit === where.unit, choice: picked, correct: picked === null ? null : picked === longKey(q) }] };
    }
    case "repair_key:CONTINUE": return { ...s, phase: s.repairs.length < longMissed(s, t).length ? "repair" : "review" };
    case "review:JUDGE": {
      const { judgement } = e as { judgement: ReadingJudgement };
      if (!["same", "partly", "different"].includes(judgement) || !openAnswer(s, t)) throw new LongReadingError("NOT_ALLOWED", "Nothing to compare");
      return { ...s, judged: judgement };
    }
    case "review:CONTINUE":
      if (openAnswer(s, t) && !s.judged) throw new LongReadingError("NOT_JUDGED", "Compare the open answer first");
      return { ...s, phase: "own" };
    case "own:OWN": {
      const own = String((e as { text: string }).text ?? "").trim().slice(0, LONG_OWN_MAX);
      if (!own) throw new LongReadingError("EMPTY", "Write something first");
      return { ...s, own, phase: "done" };
    }
    default: throw new LongReadingError("NOT_ALLOWED", `${e.type} not allowed in ${s.phase}`);
  }
}
/** What the learner wrote to the open question ("" when it was left empty). */
export const openAnswer = (s: Pick<LongSession, "answers">, t: LongText): string => String(s.answers[t.questions.findIndex(q => q.type === "open")] ?? "");

export interface LongCounts { right: number; of: number; repaired: number; missed: number }
/** First tries right, and the missed ones answered right on the second try (a statement counts when its sentence was found). */
export const longCounts = (s: LongSession, t: LongText): LongCounts => {
  const of = t.questions.filter(q => q.type !== "open").length, missed = longMissed(s, t).length;
  return { right: of - missed, of, missed, repaired: s.repairs.filter(r => r.correct ?? r.found).length };
};

/** First answers are scored; the open answer, and the own text written without the source, are not. Second tries are kept nowhere as evidence. */
export function longEvidenceOf(s: LongSession, t: LongText): DiagnosticEvidence[] {
  if (s.phase !== "done" || s.textId !== t.id) throw new LongReadingError("NOT_ALLOWED", "Not finished");
  return [
    ...t.questions.map((q, i): DiagnosticEvidence => q.type === "open"
      ? { skill: "reading", taskId: q.id, status: "ungraded", response: openAnswer(s, t) ? `[open; self-judged ${s.judged ?? "none"}] ${openAnswer(s, t)}` : "[open; left empty]" }
      : { skill: "reading", taskId: q.id, status: "scored", correct: longCorrect(q, s.answers[i]) === true, response: longAnswerText(q, s.answers[i]!) }),
    { skill: "writing", taskId: `${t.id}-transfer`, status: "ungraded", response: `[own text, source not shown] ${s.own}` },
  ];
}
export function completeLongReading(state: LearnerState, s: LongSession, t: LongText, now: Date = new Date()): LearnerState {
  let next = state;
  for (const e of keepFirstAttempts(state, longEvidenceOf(s, t))) next = addDiagnostic(next, e, now);
  return next;
}

/** A trap is named only after this many own misses of one kind: fewer are chance. */
export const LONG_TRAP_MIN = 3;
/** What misled the learner's own first answers in these texts (recent history): the most frequent trap, when one stands out. */
export function longTrapProfile(diagnostics: LearnerState["diagnostics"], texts: readonly LongText[]): { trap: LongTrap; count: number; of: number } | null {
  const by = new Map(texts.flatMap(t => t.questions.map(q => [q.id, q] as const))), n = new Map<LongTrap, number>();
  for (const d of diagnostics) {
    const q = by.get(d.taskId);
    if (!q || d.status !== "scored" || d.correct !== false) continue;
    const trap = q.type === "choice" ? q.options.find(o => o.text_fi === d.response)?.trap : q.type === "true_false" ? q.trap : undefined;
    if (trap) n.set(trap, (n.get(trap) ?? 0) + 1);
  }
  const [top, second] = [...n.entries()].sort((a, b) => b[1] - a[1]);
  if (!top || top[1] < LONG_TRAP_MIN || top[1] === second?.[1]) return null;
  return { trap: top[0], count: top[1], of: [...n.values()].reduce((a, b) => a + b, 0) };
}

/** An unfinished reading kept on this device: the learner's own steps, replayed on restore, and the answers not submitted yet. */
export interface LongDraft { textId: string; events: LongEvent[]; picks: (LongAnswer | null)[]; value: string; savedAt: string }
export function replayLongReading(t: LongText, events: unknown): LongSession | null {
  if (!Array.isArray(events) || events.length > 2 * LONG_QUESTIONS + 12) return null;
  try { return events.reduce((s: LongSession, e: LongEvent) => advanceLongReading(s, t, e), startLongReading(t)); } catch { return null; }
}
const validPicks = (t: LongText, p: unknown): p is (LongAnswer | null)[] => Array.isArray(p) && p.length === t.questions.length &&
  t.questions.every((q, i) => p[i] === null || (isAnswer(q, p[i]) && String(p[i]).length <= LONG_ANSWER_MAX));
export const noLongPicks = (t: LongText): (LongAnswer | null)[] => t.questions.map(() => null);
export function longDraft(t: LongText, events: LongEvent[], picks: (LongAnswer | null)[], value: string, now: Date = new Date()): LongDraft | null {
  const s = replayLongReading(t, events);
  if (!s || s.phase === "done" || !validPicks(t, picks) || (events.length === 0 && picks.every(p => p === null || p === ""))) return null;
  return { textId: t.id, events: events.map(e => ({ ...e })), picks: [...picks], value: value.slice(0, LONG_OWN_MAX), savedAt: now.toISOString() };
}
/** Refused when malformed, when the text has changed, or when the text was finished after the draft was kept. */
export function restoreLongDraft(raw: unknown, t: LongText, state: Pick<LearnerState, "diagnostics">): { draft: LongDraft; session: LongSession } | null {
  const d = raw as LongDraft | null;
  if (!d || typeof d !== "object" || d.textId !== t.id || typeof d.value !== "string" || d.value.length > LONG_OWN_MAX || !validPicks(t, d.picks) ||
      typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  if ((state.diagnostics ?? []).some(x => x.taskId === `${t.id}-transfer` && Date.parse(x.completedAt) >= Date.parse(d.savedAt))) return null;
  const session = replayLongReading(t, d.events);
  return !session || session.phase === "done" ? null : { draft: { ...d, events: d.events.map(e => ({ ...e })), picks: [...d.picks] }, session };
}
