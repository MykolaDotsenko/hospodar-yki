/**
 * «Справжня фінська» (methods evidence-guided-listening, extensive-reading, yki-constructive-alignment, prompted-self-repair,
 * spaced-retrieval; CURATED-09/10): one life theme in short real pieces, texts people really published and recordings of people
 * really talking, in turn. Each piece has two questions: what it is about or what the author thinks, and one exact thing.
 *
 * The first answers are frozen. A missed one is sent to its own place in the piece, never to the key, and may be answered once
 * more; only then come the key, the words and, for a recording, its text. After the last piece the learner puts words of the
 * texts just read into the right form. Seven days later: one new text and one new recording, answered before any key.
 *
 * Reading, listening and forms stay three results; there is no total and no level.
 *
 * Storage: the ordinary mission record under the theme id, tag `rf run p:2,1,2,2,1 g:4/5`: right first answers piece by piece, then the forms.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

export const REAL_PIECES = 5, REAL_CHECK_PIECES = 2, REAL_QUESTIONS = 2, REAL_GAPS = 5;
const MAX_WORD = 60;

export interface RealQuestion {
  prompt_fi: string; options_fi: string[]; correct_index: number;
  /** The words of the piece that prove the key. */
  evidence_fi: string;
  /** Recordings only: where those words sound, in seconds. */
  span?: [number, number];
  why_uk: string;
}
export interface RealGloss { term: string; base_uk: string }
export interface RealPiece {
  id: string; kind: "read" | "hear"; genre_uk: string; title_uk: string; text_fi: string; glosses: RealGloss[]; questions: RealQuestion[];
  /** Which text or recording this is: the credit and the file are looked up by it. */
  source_id: string;
  /** What the learner must know before reading: when a dated text was written, what has changed since. */
  note_uk?: string;
}
export interface RealGap {
  piece_id: string; before_fi: string; answer_fi: string; after_fi: string; base_fi: string; hint_uk: string;
  /** Other forms equally right in this very sentence. */
  accepted_fi: string[]; why_uk: string;
}
export interface RealTheme {
  id: string; level: string; place: string; title_uk: string; pieces: RealPiece[]; gaps: RealGap[]; delayed_check: { pieces: RealPiece[] };
}
export type RealMode = "discover" | "check";
export interface RealAnswer { first: number[]; right: boolean[]; /** The second try holds only what was missed; null when none was due or it was skipped. */ again: (number | null)[] | null }
export type RealPhase = "piece" | "again" | "key" | "keys" | "gaps" | "gapkey" | "done";
export type RealEvent =
  | { type: "ANSWER"; picks: number[] }
  | { type: "ANSWER_AGAIN"; picks: (number | null)[] }
  | { type: "SKIP_AGAIN" }
  | { type: "CONTINUE" }
  | { type: "WRITE"; words: string[] };
export interface RealSession { themeId: string; mode: RealMode; phase: RealPhase; preview: boolean; answers: RealAnswer[]; words: string[] | null }

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const once = (text: string, part: string) => filled(part) && text.split(part).length === 2;
const validQuestion = (q: RealQuestion, p: RealPiece): boolean => !!q && filled(q.prompt_fi) && filled(q.why_uk) && q.options_fi?.length === 3 && q.options_fi.every(filled) && new Set(q.options_fi).size === 3 &&
  Number.isInteger(q.correct_index) && q.correct_index >= 0 && q.correct_index < 3 && once(p.text_fi, q.evidence_fi) &&
  (p.kind === "read" ? q.span === undefined : Array.isArray(q.span) && q.span.length === 2 && q.span.every(Number.isFinite) && q.span[0] >= 0 && q.span[1] > q.span[0]);
const validPiece = (p: RealPiece): boolean => !!p && /^rf-[a-z]+-\d$/.test(p.id ?? "") && (p.kind === "read" || p.kind === "hear") && [p.genre_uk, p.title_uk, p.text_fi, p.source_id].every(filled) && (p.note_uk === undefined || filled(p.note_uk)) &&
  Array.isArray(p.glosses) && p.glosses.length > 0 && p.glosses.every(g => p.text_fi.includes(g?.term) && filled(g.term) && filled(g.base_uk)) &&
  p.questions?.length === REAL_QUESTIONS && p.questions.every(q => validQuestion(q, p));
export const realGapText = (g: Pick<RealGap, "before_fi" | "answer_fi" | "after_fi">): string => g.before_fi + g.answer_fi + g.after_fi;
export function validateRealTheme(t: RealTheme): boolean {
  if (!t || !/^rf-[a-z]+$/.test(t.id ?? "") || ![t.level, t.place, t.title_uk].every(filled)) return false;
  if (t.pieces?.length !== REAL_PIECES || t.delayed_check?.pieces?.length !== REAL_CHECK_PIECES || t.gaps?.length !== REAL_GAPS) return false;
  const all = [...t.pieces, ...t.delayed_check.pieces], reads = new Map(t.pieces.filter(p => p.kind === "read").map(p => [p.id, p]));
  return all.every(validPiece) && new Set(all.map(p => p.id)).size === all.length && new Set(all.map(p => p.source_id)).size === all.length &&
    // never two of one kind in a row, and the check asks both kinds
    [t.pieces, t.delayed_check.pieces].every(run => run.every((p, i) => p.kind === (i % 2 ? "hear" : "read"))) &&
    t.gaps.every(g => [g.answer_fi, g.base_fi, g.hint_uk, g.why_uk].every(filled) && Array.isArray(g.accepted_fi) && g.accepted_fi.every(filled) && once(reads.get(g.piece_id)?.text_fi ?? "", realGapText(g)));
}
export const realPieces = (t: RealTheme, mode: RealMode): RealPiece[] => mode === "check" ? t.delayed_check.pieces : t.pieces;
export const checkGap = (g: Pick<RealGap, "answer_fi" | "accepted_fi">, written: unknown): boolean => {
  const typed = normalizeFinnish(written);
  return !!typed && [g.answer_fi, ...g.accepted_fi].some(x => normalizeFinnish(x) === typed);
};

/* ---------- one run ---------- */
export function createReal(t: RealTheme, mode: RealMode, opts: { reviewerPreview?: boolean } = {}): RealSession {
  if (!validateRealTheme(t)) throw new TypeError("Invalid theme of real Finnish");
  return { themeId: t.id, mode, phase: "piece", preview: !!opts.reviewerPreview, answers: [], words: null };
}
/** The piece on screen: being answered, or (after its answers) just answered. */
export const realAt = (s: RealSession): number => s.phase === "piece" ? s.answers.length : s.answers.length - 1;

/** One step. Throws when something is left unanswered, or when an event does not belong to the phase (first answers never change). */
export function advanceReal(s: RealSession, t: RealTheme, ev: RealEvent): RealSession {
  if (s.themeId !== t.id) throw new TypeError("Session belongs to another theme");
  const pieces = realPieces(t, s.mode), check = s.mode === "check";
  const option = (i: unknown): i is number => Number.isInteger(i) && (i as number) >= 0 && (i as number) < 3;
  switch (`${s.phase}:${ev.type}`) {
    case "piece:ANSWER": {
      const { picks } = ev as Extract<RealEvent, { type: "ANSWER" }>, p = pieces[s.answers.length]!;
      if (!Array.isArray(picks) || picks.length !== p.questions.length || !picks.every(option)) throw new RangeError("One option for each question");
      const right = p.questions.map((q, i) => picks[i] === q.correct_index), answers = [...s.answers, { first: [...picks], right, again: null }];
      return { ...s, answers, phase: check ? (answers.length < pieces.length ? "piece" : "keys") : right.includes(false) ? "again" : "key" };
    }
    case "again:ANSWER_AGAIN": {
      const { picks } = ev as Extract<RealEvent, { type: "ANSWER_AGAIN" }>, last = s.answers[s.answers.length - 1]!;
      if (!Array.isArray(picks) || picks.length !== last.first.length || !last.right.every((ok, i) => ok ? picks[i] === null : option(picks[i]) && picks[i] !== last.first[i])) throw new RangeError("Another option for each missed question, and only for it");
      return { ...s, answers: [...s.answers.slice(0, -1), { ...last, again: [...picks] }], phase: "key" };
    }
    case "again:SKIP_AGAIN": return { ...s, phase: "key" };
    case "key:CONTINUE": return { ...s, phase: s.answers.length < pieces.length ? "piece" : "gaps" };
    case "gaps:WRITE": {
      const { words } = ev as Extract<RealEvent, { type: "WRITE" }>;
      if (!Array.isArray(words) || words.length !== t.gaps.length) throw new TypeError("One field for each sentence");
      return { ...s, words: words.map(w => String(w ?? "").slice(0, MAX_WORD).trim()), phase: "gapkey" };   // an empty field says «I do not know»: honest, and a miss
    }
    case "gapkey:CONTINUE": case "keys:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

interface Count { right: number; of: number }
/** Right first answers: read, heard and put into the right form, apart. */
export interface RealResult { read: Count; hear: Count; gaps: Count; /** Each piece in its order. */ pieces: readonly Count[] }
const total = (all: readonly Count[]): Count => all.reduce((a, c) => ({ right: a.right + c.right, of: a.of + c.of }), { right: 0, of: 0 });
/** The pieces of a run alternate, a text first (validateRealTheme), so the kinds need no theme to be told apart. */
const byKind = (pieces: readonly Count[], gaps: Count): RealResult => ({ read: total(pieces.filter((_, i) => i % 2 === 0)), hear: total(pieces.filter((_, i) => i % 2 === 1)), gaps, pieces });
export function realResult(s: Pick<RealSession, "answers" | "mode" | "words">, t: RealTheme): RealResult {
  return byKind(s.answers.map(a => ({ right: a.right.filter(Boolean).length, of: a.right.length })),
    { right: (s.words ?? []).filter((w, i) => checkGap(t.gaps[i]!, w)).length, of: s.words?.length ?? 0 });
}
/** The mission record of a finished learner run. Only first answers count. */
export function realMissionResult(s: RealSession, t: RealTheme): MissionResult {
  if (s.themeId !== t.id) throw new TypeError("Session belongs to another theme");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done") throw new TypeError("The run is not finished");
  const r = realResult(s, t), all = [r.read, r.hear, r.gaps];
  return { taskId: t.id, grammarTag: `rf ${s.mode === "check" ? "d7" : "run"} p:${r.pieces.map(c => c.right).join(",")} g:${r.gaps.right}/${r.gaps.of}`,
    firstAnswer: s.answers.map(a => a.first.map(x => x + 1).join(",")).join(" · "),
    firstCorrect: all.every(c => c.right === c.of), secondAnswer: "", repairCorrect: null, transferText: s.words?.filter(Boolean).join(" · ") || "[no written answer]" };
}
/** Saves a finished run; the first run brings the theme back for its check after 7 days. */
export function completeReal(state: LearnerState, s: RealSession, t: RealTheme, now: Date = new Date()): LearnerState {
  const next = completeMission(state, realMissionResult(s, t), now);
  if (s.mode === "discover") next.cards[t.id] = { ...next.cards[t.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function realOutcomes(themeId: string, attempts: LearnerState["attempts"]): { run: RealResult | null; check: RealResult | null } {
  const find = (kind: "run" | "d7"): RealResult | null => {
    for (const a of attempts) {
      const m = a.taskId === themeId ? /^rf (run|d7) p:([\d,]+) g:(\d+)\/(\d+)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return byKind(m[2]!.split(",").map(n => ({ right: Number(n), of: REAL_QUESTIONS })), { right: Number(m[3]), of: Number(m[4]) });
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/* ---------- an unfinished run ---------- */
/** What stands open: the chosen options of a piece, or the words of the sentences. */
export interface RealInput { picks: (number | null)[]; words: string[]; /** The recording of this step really sounded: an answer chosen before it says nothing about that. */ heard?: true }
export interface RealDraft { themeId: string; mode: RealMode; reviews: number; events: RealEvent[]; input: RealInput; savedAt: string }
const EVENTS = ["ANSWER", "ANSWER_AGAIN", "SKIP_AGAIN", "CONTINUE", "WRITE"];
const goodInput = (x: RealInput | undefined): x is RealInput => !!x && typeof x === "object" && Array.isArray(x.picks) && x.picks.length <= REAL_QUESTIONS && x.picks.every(p => p === null || [0, 1, 2].includes(p)) &&
  Array.isArray(x.words) && x.words.length <= REAL_GAPS && x.words.every(w => typeof w === "string" && w.length <= MAX_WORD) && (x.heard === undefined || x.heard === true);
export function replayReal(t: RealTheme, mode: RealMode, events: unknown): RealSession | null {
  if (!Array.isArray(events) || events.length > REAL_PIECES * 3 + 2) return null;
  try {
    let s = createReal(t, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as RealEvent).type))) return null;
      s = advanceReal(s, t, e as RealEvent);
    }
    return s;
  } catch { return null; }
}
export function realDraft(t: RealTheme, mode: RealMode, reviews: number, events: RealEvent[], input: RealInput, now: Date = new Date()): RealDraft | null {
  const s = replayReal(t, mode, events), kept: RealInput = { picks: [...input.picks], words: input.words.map(w => w.slice(0, MAX_WORD)), ...(input.heard && { heard: true as const }) };
  const touched = events.length > 0 || kept.picks.some(p => p !== null);
  return !s || s.phase === "done" || !touched ? null : { themeId: t.id, mode, reviews, events: events.map(e => ({ ...e })), input: kept, savedAt: now.toISOString() };
}
export function restoreRealDraft(raw: unknown, t: RealTheme, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: RealDraft; session: RealSession } | null {
  const d = raw as RealDraft | null;
  if (!d || typeof d !== "object" || d.themeId !== t.id || !goodInput(d.input) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(t, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[t.id]?.reviews ?? 0)) return null;
  const session = replayReal(t, mode, d.events);
  return session && session.phase !== "done" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: { ...d.input, picks: [...d.input.picks], words: [...d.input.words] } }, session } : null;
}
