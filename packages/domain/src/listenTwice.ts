/**
 * «Послухати двічі» (methods yki-constructive-alignment, evidence-guided-listening, unseen-diagnostics, spaced-retrieval;
 * QL-07; research/yki №26 §7): the questions first, then a recording of real voices, heard twice.
 *
 *  1. first  — the questions are read before anything sounds. One listening from beginning to end; every answer is given, or
 *              left empty, and may be marked «not sure». These answers are frozen.
 *  2. second — the same questions with the own answers in them, the unsure ones named. One more listening; now every
 *              statement has an answer, because a guess costs nothing in the exam and an empty place is lost.
 *  3. keys   — why each statement holds or not, with its place in the recording; the learner compares the own short answers
 *              with a possible one.
 *
 * Seven days later another recording, the same way; nothing about it is shown before.
 *
 * What was right after the first and after the second listening stay two results: the first is what the learner understood
 * alone, the second what checking adds or spoils. A false statement that was believed and a true one that was not are named
 * apart, because they ask for different practice: the first repeats words of the recording, the second says the same thing
 * in other words. Open answers are compared by the learner, never graded. The official page says that recordings of this
 * level are heard twice; how the real screen looks and how long the pauses are is not known, and nothing here claims it.
 *
 * With a clock, when the learner chooses it before the questions are seen (yki-constructive-alignment, digital-task-literacy;
 * research/yki №26 §7, item 19): seconds to read the questions, the recording, seconds to answer, twice in a row. The seconds
 * are those the practice test of the Finnish National Agency for Education gives; the live test has not published its own.
 * When the time is up the answers are taken as they stand, so an empty place may be left, and it is named apart from a wrong
 * answer. The clock can be taken away at any moment; the keys and the comparison never have one.
 *
 * Storage: the ordinary mission record under the set id, tag `tl run c:2>3/4 o:1+1/2 u:1` (` r`: the recording was known;
 * ` t`: with the clock to the end of the second listening).
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { completeMission, localDate, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

export const TWICE_CLAIMS = 4, TWICE_OPEN = 2;
const MAX_OPEN = 160, MAX_EVENTS = 4;
/** Seconds to read the questions, to answer one statement and to answer one open question. */
export const TWICE_PACE = { read: 20, claim: 10, open: 20 } as const;
/** Seconds to answer after a listening. */
export const twiceAnswerSeconds = (l: TwiceListen): number => l.items.reduce((n, i) => n + TWICE_PACE[i.kind], 0);

export interface TwiceClaim { kind: "claim"; fi: string; holds: boolean; /** The words of the recording that decide it. */ evidence_fi: string; why_uk: string }
export interface TwiceOpen { kind: "open"; fi: string; answer_fi: string; /** What an answer has to contain. */ need_uk: string; evidence_fi: string }
export type TwiceItem = TwiceClaim | TwiceOpen;
export interface TwiceListen {
  id: string; /** The listening lesson whose recording this is. */ lesson: string; /** The passage, in seconds; absent: the whole recording. */ span?: [number, number];
  scene_uk: string; items: TwiceItem[];
}
export type TwiceKind = "story" | "talk";
export interface TwiceSet { id: string; kind: TwiceKind; level: string; place: string; title_uk: string; listen: TwiceListen; delayed_check: { listen: TwiceListen } }
export type TwiceMode = "discover" | "check";
export type TwicePhase = "first" | "second" | "keys" | "done";
/** A statement: holds or not; an open question: the written words; null or "": left empty. */
export type TwiceAnswer = boolean | string | null;
export type TwiceLook = "yes" | "partly" | "no";
export type TwiceEvent =
  | { type: "FIRST"; answers: TwiceAnswer[]; unsure: number[]; /** With the clock. */ pace?: boolean }
  | { type: "SECOND"; answers: TwiceAnswer[]; pace?: boolean; /** The clock took the answers. */ up?: boolean }
  | { type: "LOOK"; looks: (TwiceLook | null)[] };
export interface TwiceSession {
  setId: string; mode: TwiceMode; phase: TwicePhase; preview: boolean;
  /** With the clock from the first listening to the end of the second. */ pace: boolean;
  first: TwiceAnswer[] | null; unsure: number[]; second: TwiceAnswer[] | null; /** The learner's own comparison of the open answers. */ looks: (TwiceLook | null)[] | null;
}

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const cyrillic = /[а-яіїєґ]/i;
const finnish = (x: unknown): x is string => filled(x) && !cyrillic.test(x);
export function validateTwiceListen(l: TwiceListen): boolean {
  if (!l || !filled(l.id) || !filled(l.lesson) || !filled(l.scene_uk) || !Array.isArray(l.items) || l.items.length !== TWICE_CLAIMS + TWICE_OPEN) return false;
  if (l.span !== undefined && !(Array.isArray(l.span) && l.span.length === 2 && l.span.every(Number.isFinite) && l.span[0] >= 0 && l.span[1] > l.span[0])) return false;
  const claims = l.items.filter((i): i is TwiceClaim => i.kind === "claim"), open = l.items.filter((i): i is TwiceOpen => i.kind === "open");
  return claims.length === TWICE_CLAIMS && open.length === TWICE_OPEN && new Set(l.items.map(i => i.fi)).size === l.items.length &&
    new Set(claims.map(c => c.holds)).size === 2 &&                                 // never all true and never all false
    l.items.every(i => finnish(i.fi) && finnish(i.evidence_fi)) && claims.every(c => typeof c.holds === "boolean" && filled(c.why_uk)) &&
    open.every(o => finnish(o.answer_fi) && filled(o.need_uk));
}
export function validateTwiceSet(s: TwiceSet): boolean {
  return !!s && /^tl-[a-z]+$/.test(s.id ?? "") && (s.kind === "story" || s.kind === "talk") && [s.level, s.place, s.title_uk].every(filled) &&
    validateTwiceListen(s.listen) && validateTwiceListen(s.delayed_check?.listen) && s.listen.id === `${s.id}-1` && s.delayed_check.listen.id === `${s.id}-2` &&
    s.listen.lesson !== s.delayed_check.listen.lesson;                              // the check is never the same recording
}
export const twiceOf = (set: TwiceSet, mode: TwiceMode): TwiceListen => mode === "check" ? set.delayed_check.listen : set.listen;

/* ---------- one run ---------- */
export function createTwice(set: TwiceSet, mode: TwiceMode, opts: { reviewerPreview?: boolean } = {}): TwiceSession {
  if (!validateTwiceSet(set)) throw new TypeError("Invalid listening set");
  return { setId: set.id, mode, phase: "first", preview: !!opts.reviewerPreview, pace: false, first: null, unsure: [], second: null, looks: null };
}
function readAnswers(l: TwiceListen, answers: unknown, complete: boolean): TwiceAnswer[] {
  if (!Array.isArray(answers) || answers.length !== l.items.length) throw new TypeError("One answer for each question");
  return l.items.map((item, i) => {
    const a = answers[i] as TwiceAnswer;
    if (item.kind === "open") {
      if (a !== null && typeof a !== "string") throw new TypeError("An open question is answered in words");
      return String(a ?? "").slice(0, MAX_OPEN).trim();
    }
    if (a !== null && typeof a !== "boolean") throw new TypeError("A statement holds or does not");
    if (a === null && complete) throw new TypeError("Every statement gets an answer");
    return a;
  });
}
/** The statements still without an answer: the places to name when the last answers are given. */
export const twiceEmpty = (l: TwiceListen, answers: readonly TwiceAnswer[]): number[] => l.items.flatMap((x, i) => x.kind === "claim" && typeof answers[i] !== "boolean" ? [i] : []);
/** The open answers that have words in them: these the learner compares. */
export const twiceToCompare = (s: Pick<TwiceSession, "second">, l: TwiceListen): number[] => l.items.flatMap((x, i) => x.kind === "open" && s.second?.[i] ? [i] : []);
/** One step. Throws when something is missing, or when an event does not belong to the phase (given answers never change). */
export function advanceTwice(s: TwiceSession, set: TwiceSet, ev: TwiceEvent): TwiceSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const l = twiceOf(set, s.mode);
  switch (`${s.phase}:${ev.type}`) {
    case "first:FIRST": {
      const { answers, unsure, pace } = ev as Extract<TwiceEvent, { type: "FIRST" }>, first = readAnswers(l, answers, false);
      if (!Array.isArray(unsure) || new Set(unsure).size !== unsure.length || !unsure.every(i => Number.isInteger(i) && i >= 0 && i < l.items.length)) throw new TypeError("Unsure places of the task");
      return { ...s, pace: pace === true, first, unsure: [...unsure].sort((a, b) => a - b), phase: "second" };
    }
    case "second:SECOND": {
      const { answers, pace, up } = ev as Extract<TwiceEvent, { type: "SECOND" }>, timed = s.pace && pace === true;
      return { ...s, pace: timed, second: readAnswers(l, answers, !(timed && up === true)), phase: "keys" };   // only the clock may leave a statement empty
    }
    case "keys:LOOK": {
      const { looks } = ev as Extract<TwiceEvent, { type: "LOOK" }>, own = twiceToCompare(s, l);
      if (!Array.isArray(looks) || looks.length !== l.items.length || !looks.every((x, i) => own.includes(i) ? x === "yes" || x === "partly" || x === "no" : x === null)) throw new TypeError("Compare every written answer");
      return { ...s, looks: [...looks], phase: "done" };
    }
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** The statements after the first and after the second listening, and the learner's own comparison of the open answers, apart. */
export interface TwiceResult { claims: { first: number; second: number; of: number }; open: { yes: number; partly: number; of: number }; /** Wrong at first though not marked as unsure. */ sureWrong: number }
export function twiceResult(s: Pick<TwiceSession, "mode" | "first" | "second" | "unsure" | "looks">, set: TwiceSet): TwiceResult {
  const l = twiceOf(set, s.mode), right = (answers: TwiceAnswer[] | null) => l.items.filter((x, i) => x.kind === "claim" && answers?.[i] === x.holds).length;
  return { claims: { first: right(s.first), second: right(s.second), of: TWICE_CLAIMS },
    open: { yes: (s.looks ?? []).filter(x => x === "yes").length, partly: (s.looks ?? []).filter(x => x === "partly").length, of: TWICE_OPEN },
    sureWrong: l.items.filter((x, i) => x.kind === "claim" && typeof s.first?.[i] === "boolean" && s.first[i] !== x.holds && !s.unsure.includes(i)).length };
}
/** What the second listening did to the statements, and which kind of miss is left. Item numbers. */
export interface TwiceChange { fixed: number[]; spoiled: number[]; /** False, and believed. */ believed: number[]; /** True, and not recognised. */ missed: number[]; /** No answer: the time was up. */ empty: number[] }
export function twiceChange(s: Pick<TwiceSession, "mode" | "first" | "second">, set: TwiceSet): TwiceChange {
  const items = twiceOf(set, s.mode).items, out: TwiceChange = { fixed: [], spoiled: [], believed: [], missed: [], empty: [] };
  items.forEach((x, i) => {
    if (x.kind !== "claim") return;
    const before = s.first?.[i] === x.holds, after = s.second?.[i] === x.holds;
    if (!before && after) out.fixed.push(i);
    if (before && !after) out.spoiled.push(i);
    if (typeof s.second?.[i] !== "boolean") out.empty.push(i);
    else if (!after) (x.holds ? out.missed : out.believed).push(i);
  });
  return out;
}
const written = (l: TwiceListen, answers: TwiceAnswer[] | null): string => l.items.map((_, i) => { const a = answers?.[i]; return a === true ? "oikein" : a === false ? "väärin" : a || "—"; }).join(" · ").slice(0, 900);
/** `met`: the learner had already worked with this recording in a lesson, so the run is a repeat and says so. */
export function twiceMissionResult(s: TwiceSession, set: TwiceSet, met = false): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.first || !s.second) throw new TypeError("The run is not finished");
  const r = twiceResult(s, set), l = twiceOf(set, s.mode), firstCorrect = r.claims.first === r.claims.of;
  return { taskId: set.id, grammarTag: `tl ${s.mode === "check" ? "d7" : "run"} c:${r.claims.first}>${r.claims.second}/${r.claims.of} o:${r.open.yes}+${r.open.partly}/${r.open.of} u:${r.sureWrong}${met ? " r" : ""}${s.pace ? " t" : ""}`,
    firstAnswer: written(l, s.first), firstCorrect, secondAnswer: written(l, s.second), repairCorrect: firstCorrect ? null : r.claims.second === r.claims.of,
    transferText: twiceToCompare(s, l).map(i => String(s.second![i])).join(" · ") || "[no written answer]" };
}
/** Saves a finished run; the first one brings the set back after 7 days, with another recording. */
export function completeTwice(state: LearnerState, s: TwiceSession, set: TwiceSet, now: Date = new Date(), met = false): LearnerState {
  const next = completeMission(state, twiceMissionResult(s, set, met), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}
export interface TwiceOutcome extends TwiceResult { /** The recording was known from a lesson. */ met: boolean; /** With the clock. */ pace: boolean }
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function twiceOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: TwiceOutcome | null; check: TwiceOutcome | null } {
  const find = (kind: "run" | "d7"): TwiceOutcome | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^tl (run|d7) c:(\d+)>(\d+)\/(\d+) o:(\d+)\+(\d+)\/(\d+) u:(\d+)( r)?( t)?$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { claims: { first: Number(m[2]), second: Number(m[3]), of: Number(m[4]) }, open: { yes: Number(m[5]), partly: Number(m[6]), of: Number(m[7]) }, sureWrong: Number(m[8]), met: !!m[9], pace: !!m[10] };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/* ---------- an unfinished run ---------- */
/** What stands in the open fields, and whether the listening of this step is over (an answer kept was given after it). */
export interface TwiceInput { answers: TwiceAnswer[]; unsure: number[]; looks: (TwiceLook | null)[]; heard: boolean;
  /** With the clock or without; null: not chosen yet, so the questions are not shown. */ pace: boolean | null; /** Seconds left to answer; null: that time is not running. */ left: number | null }
export const emptyTwiceInput = (l: TwiceListen): TwiceInput => ({ answers: l.items.map(x => x.kind === "claim" ? null : ""), unsure: [], looks: l.items.map(() => null), heard: false, pace: null, left: null });
export interface TwiceDraft { setId: string; mode: TwiceMode; reviews: number; events: TwiceEvent[]; input: TwiceInput; savedAt: string }
const EVENTS = ["FIRST", "SECOND", "LOOK"];
const goodInput = (x: TwiceInput | undefined, l: TwiceListen): x is TwiceInput => !!x && typeof x === "object" && typeof x.heard === "boolean" &&
  (x.pace === undefined || x.pace === null || typeof x.pace === "boolean") && (x.left === undefined || x.left === null || (Number.isInteger(x.left) && x.left >= 0 && x.left <= twiceAnswerSeconds(l))) &&
  Array.isArray(x.answers) && x.answers.length === l.items.length && x.answers.every((a, i) => l.items[i]!.kind === "claim" ? a === null || typeof a === "boolean" : typeof a === "string" && a.length <= MAX_OPEN) &&
  Array.isArray(x.unsure) && x.unsure.every(i => Number.isInteger(i) && i >= 0 && i < l.items.length) && Array.isArray(x.looks) && x.looks.length === l.items.length && x.looks.every(v => v === null || v === "yes" || v === "partly" || v === "no");
export function replayTwice(set: TwiceSet, mode: TwiceMode, events: unknown): TwiceSession | null {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) return null;
  try {
    let s = createTwice(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as TwiceEvent).type))) return null;
      s = advanceTwice(s, set, e as TwiceEvent);
    }
    return s;
  } catch { return null; }
}
const copy = (x: TwiceInput): TwiceInput => ({ answers: x.answers.map(a => typeof a === "string" ? a.slice(0, MAX_OPEN) : a), unsure: [...x.unsure], looks: [...x.looks], heard: x.heard, pace: x.pace ?? false, left: x.left ?? null });
/** A run worth keeping: past the first step, heard once, or with an answer in it. */
export function twiceDraft(set: TwiceSet, mode: TwiceMode, reviews: number, events: TwiceEvent[], input: TwiceInput, now: Date = new Date()): TwiceDraft | null {
  const s = replayTwice(set, mode, events), touched = events.length > 0 || input.heard || input.unsure.length > 0 || input.answers.some(a => typeof a === "boolean" || !!a?.trim());
  return !s || s.phase === "done" || !touched ? null : { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), input: copy(input), savedAt: now.toISOString() };
}
export function restoreTwiceDraft(raw: unknown, set: TwiceSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: TwiceDraft; session: TwiceSession } | null {
  const d = raw as TwiceDraft | null, mode = discoveryModeNow(discoveryStatus(set, state, today));
  if (!d || typeof d !== "object" || d.setId !== set.id || !mode || d.mode !== mode || !goodInput(d.input, twiceOf(set, mode)) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayTwice(set, mode, d.events);
  return session && session.phase !== "done" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: copy(d.input) }, session } : null;
}
