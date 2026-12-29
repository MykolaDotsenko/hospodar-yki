/**
 * «Кілька текстів разом» (methods yki-constructive-alignment, unseen-diagnostics, spaced-retrieval; QL-07;
 * research/yki №26 §7): three short texts of different genres and twelve questions of the kinds the reading part uses,
 * worked through in the learner's own order, with a practice clock or without one.
 *
 *  1. plan   — what kinds of texts and questions there are; the learner chooses the time, or no clock at all.
 *  2. round  — the texts in any order, back and forth. When the time is up, or the learner is ready, the answers are frozen;
 *              what is still empty stays empty.
 *  3. look   — the same questions without a clock: the empty and the unsure places are named. Now every question with a key
 *              gets an answer, because a guess costs nothing in the exam and an empty place is lost.
 *  4. keys   — why each answer holds, with its place in the text; the learner compares the own open answers with a possible one.
 *
 * Seven days later three other texts, the same way.
 *
 * What was right in the first round and what was right without the clock stay two results. A place left empty and then answered
 * right was a matter of time; a place wrong both times was not. The time spent on each text is shown beside that. The minutes
 * are this project's practice time: 20 minutes for twelve questions is about the pace of the practice test (60 minutes, 33 questions,
 * research/yki/oph-practice-test-observation-2026-12-25.json); whether the exam itself keeps it is not known.
 *
 * Storage: the ordinary mission record under the set id, tag `kt run k:6>8/9 o:2+1/3 t:210+240+330 e:3 l:15`
 * (keyed answers, own comparison of the open ones, seconds for each text, places left empty in the round, minutes; 0: no clock).
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { completeMission, localDate, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";
import { longAnswerText, longCorrect, longEvidence, longKey, longText, longTrap, longWordCount, LONG_ANSWER_MAX, LONG_TRAPS, type LongAnswer, type LongBlock, type LongGenre, type LongQuestion, type LongTrap } from "./longReading.ts";
import { validWordGlosses, type ReadingGloss } from "./reading.ts";

export const PACK_TEXTS = 3, PACK_QUESTIONS = 4, PACK_KEYED = 9;
export const PACK_MINUTES: readonly number[] = [15, 20];
const PACK_ALL = PACK_TEXTS * PACK_QUESTIONS, MAX_SECONDS = 9999, MAX_EVENTS = 4;

/** An open question also says what its answer has to contain. */
export type PackQuestion = LongQuestion & { need_uk?: string };
export interface PackText {
  id: string; level: string; genre: LongGenre; genre_uk: string; title_fi: string; from_fi: string; word_count: number;
  blocks: LongBlock[]; glosses: ReadingGloss[]; questions: PackQuestion[];
}
export interface TextPack { id: string; texts: PackText[] }
export interface PackSet { id: string; skill: "reading"; level: string; title_uk: string; pack: TextPack; delayed_check: { pack: TextPack } }
export type PackMode = "discover" | "check";
export type PackPhase = "plan" | "round" | "look" | "keys" | "done";
/** As in the long texts; null or "": left empty. */
export type PackAnswer = LongAnswer | null;
export type PackLook = "yes" | "partly" | "no";
export type PackEvent =
  | { type: "START"; /** Minutes for the round; null: no clock. */ minutes: number | null }
  | { type: "ROUND"; answers: PackAnswer[]; unsure: number[]; /** Seconds spent with each text open. */ seconds: number[]; /** Did the clock run to the end of the round, and did it end the round? */ clock: "off" | "on" | "up" }
  | { type: "LOOK"; answers: PackAnswer[] }
  | { type: "COMPARE"; looks: (PackLook | null)[] };
export interface PackSession {
  setId: string; mode: PackMode; phase: PackPhase; preview: boolean; /** Null: no clock, or the learner took it away. */ minutes: number | null;
  first: PackAnswer[] | null; unsure: number[]; seconds: number[]; /** The clock ended the round. */ timeUp: boolean;
  second: PackAnswer[] | null; looks: (PackLook | null)[] | null;
}

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const cyrillic = /[а-яіїєґ]/i;
const finnish = (x: unknown): x is string => filled(x) && !cyrillic.test(x);
const rowsOk = (rows: unknown, width?: number) => Array.isArray(rows) && rows.length > 0 && rows.every(r => Array.isArray(r) && r.length === (width ?? r.length) && r.length > 1 && r.every(finnish));
const blockOk = (b: LongBlock): boolean => b?.kind === "heading" || b?.kind === "question" ? finnish(b.text_fi)
  : b?.kind === "paragraph" || b?.kind === "list" ? Array.isArray(b.sentences_fi) && b.sentences_fi.length > 0 && b.sentences_fi.every(finnish)
  : b?.kind === "meta" ? rowsOk(b.rows_fi, 2) : b?.kind === "table" ? rowsOk([b.head_fi]) && rowsOk(b.rows_fi, b.head_fi.length) : false;
function questionProblem(t: PackText, q: PackQuestion): string | null {
  if (q.type === "choice") {
    if (!finnish(q.prompt_fi) || q.options?.length !== 3 || !q.options.every(o => finnish(o.text_fi) && filled(o.why_uk)) || new Set(q.options.map(o => o.text_fi)).size !== 3) return "options";
    if (q.options.filter(o => o.trap === undefined).length !== 1 || !q.options.every(o => o.trap === undefined || LONG_TRAPS.includes(o.trap))) return "traps";
  } else if (q.type === "true_false") { if (!finnish(q.statement_fi) || typeof q.answer !== "boolean" || !LONG_TRAPS.includes(q.trap) || !filled(q.why_uk)) return "statement"; }
  else if (q.type !== "open" || !finnish(q.prompt_fi) || !finnish(q.model_answer_fi) || !filled(q.need_uk)) return "open question";
  return filled(q.evidence_fi) && longEvidence(t, q) ? null : "evidence is not in exactly one line";
}
export function packTextProblems(t: PackText): string[] {
  if (!t || typeof t !== "object" || !Array.isArray(t.blocks) || !t.blocks.length || !t.blocks.every(blockOk)) return ["blocks"];
  const bad: string[] = [], qs = t.questions ?? [];
  if (![t.level, t.genre, t.genre_uk].every(filled) || !finnish(t.title_fi) || !finnish(t.from_fi)) bad.push("fields");
  if (t.word_count !== longWordCount(t)) bad.push(`word count ${longWordCount(t)}`);
  if (qs.length !== PACK_QUESTIONS || !qs.every((q, i) => q.id === `${t.id}-${i + 1}`)) return [...bad, "question ids"];
  qs.forEach((q, i) => { const p = questionProblem(t, q); if (p) bad.push(`${i + 1}: ${p}`); });
  // The label is shown after a wrong answer: a true statement is never «not in the text», and «true, but not what was asked» fits no statement.
  qs.forEach((q, i) => { if (q.type === "true_false" && (q.trap === "part" || (q.answer && q.trap === "outside"))) bad.push(`${i + 1}: the label would tell something untrue of the text`); });
  const at = qs.map(q => longEvidence(t, q)?.unit ?? -1);
  if (at.some((x, i) => i > 0 && x <= at[i - 1]!)) bad.push("the questions follow the text, one line for each");
  if (!Array.isArray(t.glosses) || t.glosses.length === 0 || !validWordGlosses(t.glosses, longText(t))) bad.push("glosses");
  return bad;
}
export function packProblems(p: TextPack): string[] {
  if (!p || !Array.isArray(p.texts) || p.texts.length !== PACK_TEXTS) return ["texts"];
  const bad = p.texts.flatMap((t, i) => [...(t?.id === `${p.id}${"abc"[i]}` ? [] : ["id"]), ...packTextProblems(t)].map(x => `${t?.id}: ${x}`));
  if (bad.length) return bad;
  const qs = packQuestions(p), said = qs.filter(q => q.type === "true_false");
  if (qs.filter(q => q.type !== "open").length !== PACK_KEYED) bad.push("nine questions with a key and three open ones");
  if (new Set(said.map(q => q.type === "true_false" && q.answer)).size !== 2) bad.push("statements all true or all false");
  if (new Set(p.texts.map(t => t.genre)).size !== PACK_TEXTS) bad.push("three different genres");
  return bad;
}
export const validatePackSet = (s: PackSet): boolean => !!s && /^kt-[a-z]+$/.test(s.id ?? "") && s.skill === "reading" && filled(s.level) && filled(s.title_uk) &&
  s.pack?.id === `${s.id}-1` && s.delayed_check?.pack?.id === `${s.id}-2` && packProblems(s.pack).length === 0 && packProblems(s.delayed_check.pack).length === 0;
export const packOf = (set: PackSet, mode: PackMode): TextPack => mode === "check" ? set.delayed_check.pack : set.pack;
/** The twelve questions in the order of the texts: their place here is the number the learner sees, less one. */
export const packQuestions = (p: TextPack): PackQuestion[] => p.texts.flatMap(t => t.questions);
export const packTextOf = (question: number): number => Math.floor(question / PACK_QUESTIONS);
export const packWords = (p: TextPack): number => p.texts.reduce((n, t) => n + t.word_count, 0);

/* ---------- one run ---------- */
export function createPack(set: PackSet, mode: PackMode, opts: { reviewerPreview?: boolean } = {}): PackSession {
  if (!validatePackSet(set)) throw new TypeError("Invalid set of texts");
  return { setId: set.id, mode, phase: "plan", preview: !!opts.reviewerPreview, minutes: null, first: null, unsure: [], seconds: [0, 0, 0], timeUp: false, second: null, looks: null };
}
const fits = (q: PackQuestion, a: unknown): a is PackAnswer => a === null || (q.type === "choice" ? Number.isInteger(a) && (a as number) >= 0 && (a as number) < q.options.length : q.type === "true_false" ? typeof a === "boolean" : typeof a === "string");
function readAnswers(qs: PackQuestion[], answers: unknown, complete: boolean): PackAnswer[] {
  if (!Array.isArray(answers) || answers.length !== qs.length) throw new TypeError("One answer for each question");
  return qs.map((q, i) => {
    const a: unknown = answers[i];
    if (!fits(q, a)) throw new TypeError(`Answer ${i + 1} does not fit its question`);
    if (q.type === "open") return String(a ?? "").trim().slice(0, LONG_ANSWER_MAX);
    if (a === null && complete) throw new TypeError("Every question with a key gets an answer");
    return a;
  });
}
export const packBlank = (a: PackAnswer | undefined): boolean => a === null || a === undefined || (typeof a === "string" && !a.trim());
/** The places without an answer; `keyed`: only those that have a key and so must not stay empty at the end. */
export const packEmpty = (qs: readonly PackQuestion[], answers: readonly PackAnswer[], keyed = false): number[] => qs.flatMap((q, i) => packBlank(answers[i]) && (!keyed || q.type !== "open") ? [i] : []);
/** The open answers that have words in them: these the learner compares. */
export const packToCompare = (s: Pick<PackSession, "second">, p: TextPack): number[] => packQuestions(p).flatMap((q, i) => q.type === "open" && !packBlank(s.second?.[i]) ? [i] : []);
const seconds = (x: unknown): x is number[] => Array.isArray(x) && x.length === PACK_TEXTS && x.every(n => Number.isInteger(n) && n >= 0 && n <= MAX_SECONDS);
const places = (x: unknown): x is number[] => Array.isArray(x) && new Set(x).size === x.length && x.every(i => Number.isInteger(i) && i >= 0 && i < PACK_ALL);
/** One step. Throws when something is missing, or when an event does not belong to the phase (given answers never change). */
export function advancePack(s: PackSession, set: PackSet, ev: PackEvent): PackSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const pack = packOf(set, s.mode), qs = packQuestions(pack);
  switch (`${s.phase}:${ev.type}`) {
    case "plan:START": {
      const { minutes } = ev as Extract<PackEvent, { type: "START" }>;
      if (minutes !== null && !PACK_MINUTES.includes(minutes)) throw new TypeError("Unknown time");
      return { ...s, minutes, phase: "round" };
    }
    case "round:ROUND": {
      const e = ev as Extract<PackEvent, { type: "ROUND" }>, first = readAnswers(qs, e.answers, false);
      if (!places(e.unsure) || !seconds(e.seconds) || !["off", "on", "up"].includes(e.clock) || (e.clock !== "off" && s.minutes === null)) throw new TypeError("Unsure places, time and clock of the round");
      return { ...s, first, unsure: [...e.unsure].sort((a, b) => a - b), seconds: [...e.seconds], minutes: e.clock === "off" ? null : s.minutes, timeUp: e.clock === "up", phase: "look" };
    }
    case "look:LOOK": return { ...s, second: readAnswers(qs, (ev as Extract<PackEvent, { type: "LOOK" }>).answers, true), phase: "keys" };
    case "keys:COMPARE": {
      const { looks } = ev as Extract<PackEvent, { type: "COMPARE" }>, own = packToCompare(s, pack);
      if (!Array.isArray(looks) || looks.length !== qs.length || !looks.every((x, i) => own.includes(i) ? x === "yes" || x === "partly" || x === "no" : x === null)) throw new TypeError("Compare every written answer");
      return { ...s, looks: [...looks], phase: "done" };
    }
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** The answers with a key in the round and without the clock, and the learner's own comparison of the open ones, apart. */
export interface PackResult { keyed: { first: number; second: number; of: number }; open: { yes: number; partly: number; of: number }; /** Places left empty in the round. */ empty: number; seconds: number[]; /** 0: no clock. */ minutes: number }
type Answered = Pick<PackSession, "mode" | "first" | "second" | "unsure" | "looks" | "seconds" | "minutes">;
export function packResult(s: Answered, set: PackSet): PackResult {
  const qs = packQuestions(packOf(set, s.mode)), right = (answers: PackAnswer[] | null) => qs.filter((q, i) => longCorrect(q, answers?.[i] ?? undefined) === true).length;
  return { keyed: { first: right(s.first), second: right(s.second), of: PACK_KEYED },
    open: { yes: (s.looks ?? []).filter(x => x === "yes").length, partly: (s.looks ?? []).filter(x => x === "partly").length, of: PACK_ALL - PACK_KEYED },
    empty: s.first ? packEmpty(qs, s.first).length : 0, seconds: [...s.seconds], minutes: s.minutes ?? 0 };
}
/** How a place left empty stands in the record. */
const EMPTY_TEXT = "—";
/** Right first answers with a key, each text apart: which kind of text was harder (taskLabels.ts). A place left empty says
 *  that time ran out, not that the text was hard, so it is not asked here. Read from the answers as they were stored; null
 *  when they cannot be told apart with certainty. */
export function packParts(attempts: LearnerState["attempts"], set: PackSet, mode: PackSession["mode"]): { right: number; of: number }[] | null {
  const a = attempts.find(x => x.taskId === set.id && x.grammarTag.startsWith(mode === "check" ? "kt d7 " : "kt run ")), qs = packQuestions(packOf(set, mode));
  const said = a?.firstAnswer.split(" · ") ?? [];
  if (said.length !== qs.length) return null;                                       // no record, or a written answer holds the separator itself
  const out = Array.from({ length: PACK_TEXTS }, () => ({ right: 0, of: 0 }));
  qs.forEach((q, i) => { if (q.type !== "open" && said[i] !== EMPTY_TEXT) { const t = out[packTextOf(i)]!; t.of++; if (said[i] === longAnswerText(q, longKey(q)!)) t.right++; } });
  return out;
}
/** What this run itself shows: question numbers less one. */
export interface PackFindings {
  /** Empty in the round, right without the clock: time was missing, not understanding. */ late: number[];
  /** Wrong in the round, right at the second look. */ fixed: number[];
  /** Right in the round, then changed for a wrong one. */ spoiled: number[];
  /** Wrong at the end too: not a matter of time; `trap`: what the chosen answer rests on. */ stuck: { at: number; trap: LongTrap }[];
  /** The same, but the first answer was not marked as unsure: it seemed certain. */ sureWrong: number[];
  /** The text that took at least half of the time while another one was left with an empty place; null: none did. */ slow: number | null;
}
export function packFindings(s: Answered, set: PackSet): PackFindings {
  const qs = packQuestions(packOf(set, s.mode)), out: PackFindings = { late: [], fixed: [], spoiled: [], stuck: [], sureWrong: [], slow: null };
  qs.forEach((q, i) => {
    if (q.type === "open") return;
    const a = s.first?.[i], b = s.second?.[i], before = longCorrect(q, a ?? undefined) === true, after = longCorrect(q, b ?? undefined) === true;
    if (after && packBlank(a)) out.late.push(i); else if (after && !before) (s.unsure.includes(i) ? out.fixed : out.sureWrong).push(i);
    if (before && !after) out.spoiled.push(i);
    if (!before && !after && !packBlank(b)) out.stuck.push({ at: i, trap: longTrap(q, b!)! });
  });
  const all = s.seconds.reduce((n, x) => n + x, 0), most = s.seconds.indexOf(Math.max(...s.seconds));
  if (all >= 60 && s.seconds[most]! * 2 >= all && s.first && packEmpty(qs, s.first).some(i => packTextOf(i) !== most)) out.slow = most;
  return out;
}
const written = (qs: PackQuestion[], answers: PackAnswer[] | null): string => qs.map((q, i) => { const a = answers?.[i]; return packBlank(a) ? EMPTY_TEXT : longAnswerText(q, a!); }).join(" · ").slice(0, 900);
export function packMissionResult(s: PackSession, set: PackSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.first || !s.second) throw new TypeError("The run is not finished");
  const r = packResult(s, set), pack = packOf(set, s.mode), qs = packQuestions(pack), firstCorrect = r.keyed.first === r.keyed.of;
  return { taskId: set.id, grammarTag: `kt ${s.mode === "check" ? "d7" : "run"} k:${r.keyed.first}>${r.keyed.second}/${r.keyed.of} o:${r.open.yes}+${r.open.partly}/${r.open.of} t:${r.seconds.join("+")} e:${r.empty} l:${r.minutes}`,
    firstAnswer: written(qs, s.first), firstCorrect, secondAnswer: written(qs, s.second), repairCorrect: firstCorrect ? null : r.keyed.second === r.keyed.of,
    transferText: packToCompare(s, pack).map(i => String(s.second![i])).join(" · ") || "[no written answer]" };
}
/** Saves a finished run; the first one brings the set back after 7 days, with three other texts. */
export function completePack(state: LearnerState, s: PackSession, set: PackSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, packMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function packOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: PackResult | null; check: PackResult | null } {
  const find = (kind: "run" | "d7"): PackResult | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^kt (run|d7) k:(\d+)>(\d+)\/(\d+) o:(\d+)\+(\d+)\/(\d+) t:(\d+)\+(\d+)\+(\d+) e:(\d+) l:(\d+)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) { const n = m.slice(2).map(Number); return { keyed: { first: n[0]!, second: n[1]!, of: n[2]! }, open: { yes: n[3]!, partly: n[4]!, of: n[5]! }, seconds: [n[6]!, n[7]!, n[8]!], empty: n[9]!, minutes: n[10]! }; }
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/* ---------- an unfinished run ---------- */
/** What stands in the open fields: the answers, the text on screen, the time spent on each and whether the clock is on. */
export interface PackInput { answers: PackAnswer[]; unsure: number[]; looks: (PackLook | null)[]; seconds: number[]; at: number; clock: boolean }
export const emptyPackInput = (p: TextPack): PackInput => ({ answers: packQuestions(p).map(q => q.type === "open" ? "" : null), unsure: [], looks: packQuestions(p).map(() => null), seconds: [0, 0, 0], at: 0, clock: false });
/** Seconds left in the round; null: no clock. */
export const packLeft = (minutes: number | null, x: Pick<PackInput, "seconds" | "clock">): number | null => minutes === null || !x.clock ? null : Math.max(0, minutes * 60 - x.seconds.reduce((n, s) => n + s, 0));
export interface PackDraft { setId: string; mode: PackMode; reviews: number; events: PackEvent[]; input: PackInput; savedAt: string }
const EVENTS = ["START", "ROUND", "LOOK", "COMPARE"];
const goodInput = (x: PackInput | undefined, p: TextPack): x is PackInput => {
  const qs = packQuestions(p);
  return !!x && typeof x === "object" && Array.isArray(x.answers) && x.answers.length === qs.length && x.answers.every((a, i) => fits(qs[i]!, a) && (typeof a !== "string" || a.length <= LONG_ANSWER_MAX)) &&
    places(x.unsure) && seconds(x.seconds) && Number.isInteger(x.at) && x.at >= 0 && x.at < PACK_TEXTS && typeof x.clock === "boolean" &&
    Array.isArray(x.looks) && x.looks.length === qs.length && x.looks.every(v => v === null || v === "yes" || v === "partly" || v === "no");
};
export function replayPack(set: PackSet, mode: PackMode, events: unknown): PackSession | null {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) return null;
  try {
    let s = createPack(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as PackEvent).type))) return null;
      s = advancePack(s, set, e as PackEvent);
    }
    return s;
  } catch { return null; }
}
const copy = (x: PackInput): PackInput => ({ answers: x.answers.map(a => typeof a === "string" ? a.slice(0, LONG_ANSWER_MAX) : a), unsure: [...x.unsure], looks: [...x.looks], seconds: [...x.seconds], at: x.at, clock: x.clock });
/** A run worth keeping: one that has been started. The time already spent is kept, the time away from the page is not counted. */
export function packDraft(set: PackSet, mode: PackMode, reviews: number, events: PackEvent[], input: PackInput, now: Date = new Date()): PackDraft | null {
  const s = replayPack(set, mode, events);
  return !s || s.phase === "done" || s.phase === "plan" ? null : { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), input: copy(input), savedAt: now.toISOString() };
}
export function restorePackDraft(raw: unknown, set: PackSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: PackDraft; session: PackSession } | null {
  const d = raw as PackDraft | null, mode = discoveryModeNow(discoveryStatus(set, state, today));
  if (!d || typeof d !== "object" || d.setId !== set.id || !mode || d.mode !== mode || !goodInput(d.input, packOf(set, mode)) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayPack(set, mode, d.events);
  return session && session.phase !== "done" && session.phase !== "plan" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: copy(d.input) }, session } : null;
}
