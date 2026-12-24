/**
 * «Двом слухачам» (methods pragmatic-speech-acts, yki-constructive-alignment, task-repetition-transfer, pre-task-planning,
 * spaced-retrieval; research/yki №26 §7, item 12): one and the same matter, said aloud first to somebody close and then to
 * somebody who represents an office. In the published criteria for speaking, telling formal and informal speech apart and
 * fitting what is said to the listener are part of the step between levels 3 and 4.
 *
 *   first    the matter is read; somebody close speaks first, and the learner tells it
 *   second   the same matter to the other listener, who says «te»
 *   ask      that listener asks one general question, heard and not printed; the learner answers at once
 *   look     the learner listens back and marks three things that are there or not
 *   lines    six lines of such talks: to whom does each one fit — one, the other, or both?
 *   key      the keys, how three lines change with the listener, and a possible answer to each turn
 *   again    the second listener once more, with what was missing
 *
 * Seven days later another matter with two other listeners: the same turns and the look, then the lines and every key at the
 * end; no help before that.
 *
 * The learner's own Finnish is never judged: the three marks are the learner's own, and only the six lines have a key. The key
 * follows this talk — how the listener has just spoken — and never says that «sinä» is wrong in Finland as such: who is called
 * «te» is not settled among native speakers either.
 *
 * Evidence limits: teaching how to speak to different listeners helps, by a meta-analysis of 29 studies, and output practice is
 * what makes speaking quicker (Li & Taguchi 2014, 50 learners of Chinese); no study of Finnish, of this very exercise or of its
 * effect after weeks was found. No learning effect of this app is claimed or measured here.
 *
 * Storage: the ordinary mission record under the set id, tag `tl run l:5/6 m:2/3 q:heard` or `tl d7 l:4/6 m:3/3 q:read`, and
 * the turn to the second listener as speaking that nobody has judged. The voice is never stored.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { addDiagnostic, completeMission, localDate, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

export const LISTENER_LINES = 6, LISTENER_LOOKS = 3, LISTENER_SHIFTS = 3;
const MAX_TEXT = 4000, MAX_RUN_EVENTS = 12;

/** To whom a line fits in this talk: the close one, the other one, or both alike. */
export type ListenerChoice = "a" | "b" | "both";
export const LISTENER_CHOICES: readonly ListenerChoice[] = ["a", "b", "both"];
export interface ListenerLine { fi: string; to: ListenerChoice; why_uk: string }
export interface ListenerPerson {
  /** Who it is, in the nominative: «колега, з якою ти на «ти»». */ who_uk: string;
  /** To whom, in the dative and short: «колезі». */ to_uk: string;
  /** The line this person opens with; «sinä» or «te» is heard in it. */ opens_fi: string;
}
export interface ListenerMatter {
  id: string; title_uk: string;
  /** What has happened and what the learner wants: the same for both listeners. */ situation_fi: string;
  a: ListenerPerson; b: ListenerPerson;
  /** What the second listener cannot know unless it is said. */ tell_uk: string;
  /** The general question of the second listener. */ ask: { fi: string; uk: string };
  lines: ListenerLine[];
  models: { a_fi: string; b_fi: string; ask_fi: string };
  words: { fi: string; uk: string }[];
}
/** One thing said twice: words of the two possible answers, and what has changed. */
export interface ListenerShift { a_fi: string; b_fi: string; uk: string }
export interface ListenerSet { id: string; level: string; place: string; title_uk: string; main: ListenerMatter; shifts: ListenerShift[]; delayed_check: { matter: ListenerMatter } }

export type ListenerMode = "discover" | "check";
export type ListenerPhase = "first" | "second" | "ask" | "look" | "lines" | "key" | "again" | "done";
/** What is looked for in the own answers: one way of address to the end; what the other listener does not know; what is wanted. */
export type ListenerLook = "address" | "told" | "wish";
export const LISTENER_LOOK_ORDER: readonly ListenerLook[] = ["address", "told", "wish"];
export interface SaidTurn { text: string; aloud: boolean }
export type ListenerEvent =
  | { type: "SAY"; text?: string; aloud?: boolean }
  /** The answer to the question; `read`: its text was opened before answering. */
  | { type: "REPLY"; text?: string; aloud?: boolean; read: boolean }
  | { type: "LOOK"; there: boolean[] }
  | { type: "SORT"; to: ListenerChoice[] }
  | { type: "CONTINUE" }
  | { type: "SKIP" };
export interface ListenerSession {
  setId: string; mode: ListenerMode; phase: ListenerPhase; preview: boolean;
  a: SaidTurn | null; b: SaidTurn | null; reply: (SaidTurn & { read: boolean }) | null;
  /** The learner's own marks, in the order of LISTENER_LOOK_ORDER. */ there: boolean[] | null;
  sorted: ListenerChoice[] | null; again: SaidTurn | null;
}

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const finnish = (x: unknown): x is string => filled(x) && !/[а-яіїєґ]/i.test(x);
const isChoice = (x: unknown): x is ListenerChoice => LISTENER_CHOICES.includes(x as ListenerChoice);
const tokens = (fi: string): string[] => fi.toLocaleLowerCase("fi").match(/\p{L}+/gu) ?? [];
/** «Te» to one person is heard in the pronoun, in the verb («voitte») or in the possessive ending («asianne»); «sinne» is a place. */
const PLACES = new Set(["sinne", "tänne", "tuonne", "minne", "jonne"]), NOUNS = new Set(["jatko", "katko"]);
export const saysTe = (fi: string): boolean => tokens(fi).some(w => /^(?:te|teidän|teille|teiltä|teitä|teillä|teistä|teihin|teidät)$/.test(w) || (/(?:tte|nne)(?:k[oö])?$/.test(w) && !PLACES.has(w)));
export const saysSina = (fi: string): boolean => tokens(fi).some(w => /^(?:sinä|sinu\p{L}*|sun|sulla|sulle|sulta|sua|susta|sut|sä|oot)$/u.test(w) || (/tk[oö]$/.test(w) && !NOUNS.has(w)));
export function validateListenerMatter(m: ListenerMatter): boolean {
  if (!m || ![m.id, m.title_uk, m.tell_uk, m.ask?.uk].every(filled) || !finnish(m.situation_fi) || !finnish(m.ask?.fi)) return false;
  for (const p of [m.a, m.b]) if (!p || !filled(p.who_uk) || !filled(p.to_uk) || !finnish(p.opens_fi)) return false;
  // What makes the key defensible is heard at once: one listener says «sinä», the other «te».
  if (!saysSina(m.a.opens_fi) || saysTe(m.a.opens_fi) || !saysTe(m.b.opens_fi) || saysSina(m.b.opens_fi)) return false;
  if (!Array.isArray(m.lines) || m.lines.length !== LISTENER_LINES || !m.lines.every(l => finnish(l.fi) && isChoice(l.to) && filled(l.why_uk)) || new Set(m.lines.map(l => l.fi)).size !== LISTENER_LINES) return false;
  if (!LISTENER_CHOICES.every(c => m.lines.filter(l => l.to === c).length >= 1)) return false;
  if (!m.models || ![m.models.a_fi, m.models.b_fi, m.models.ask_fi].every(finnish) || saysSina(m.models.b_fi) || saysTe(m.models.a_fi)) return false;
  return Array.isArray(m.words) && m.words.length > 0 && m.words.every(w => finnish(w.fi) && filled(w.uk));
}
export function validateListenerSet(s: ListenerSet): boolean {
  if (!s || !/^tl-[a-z-]+$/.test(s.id ?? "") || ![s.level, s.place, s.title_uk].every(filled)) return false;
  if (!validateListenerMatter(s.main) || !validateListenerMatter(s.delayed_check?.matter) || s.main.id !== `${s.id}-1` || s.delayed_check.matter.id !== `${s.id}-2`) return false;
  // The three pairs are words of the possible answers, so what is explained is what is heard.
  return Array.isArray(s.shifts) && s.shifts.length === LISTENER_SHIFTS && s.shifts.every(p => finnish(p.a_fi) && finnish(p.b_fi) && filled(p.uk) && s.main.models.a_fi.includes(p.a_fi) && s.main.models.b_fi.includes(p.b_fi));
}
export const listenerMatter = (set: ListenerSet, mode: ListenerMode): ListenerMatter => mode === "check" ? set.delayed_check.matter : set.main;

/* ---------- one run ---------- */
export function createListeners(set: ListenerSet, mode: ListenerMode, opts: { reviewerPreview?: boolean } = {}): ListenerSession {
  if (!validateListenerSet(set)) throw new TypeError("Invalid two-listener set");
  return { setId: set.id, mode, phase: "first", preview: !!opts.reviewerPreview, a: null, b: null, reply: null, there: null, sorted: null, again: null };
}
function turnOf(ev: { text?: string; aloud?: boolean }): SaidTurn {
  const text = String(ev.text ?? "").slice(0, MAX_TEXT).trim(), aloud = ev.aloud === true;
  if (!text && !aloud) throw new Error("Empty answer");
  return { text, aloud };
}
/** One step. Throws when something is missing, or when an event does not belong to the phase (first answers never change). */
export function advanceListeners(s: ListenerSession, set: ListenerSet, ev: ListenerEvent): ListenerSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const check = s.mode === "check";
  switch (`${s.phase}:${ev.type}`) {
    case "first:SAY": return { ...s, a: turnOf(ev as Extract<ListenerEvent, { type: "SAY" }>), phase: "second" };
    case "second:SAY": return { ...s, b: turnOf(ev as Extract<ListenerEvent, { type: "SAY" }>), phase: "ask" };
    case "ask:REPLY": {
      const e = ev as Extract<ListenerEvent, { type: "REPLY" }>;
      return { ...s, reply: { ...turnOf(e), read: e.read === true }, phase: "look" };
    }
    case "look:LOOK": {
      const { there } = ev as Extract<ListenerEvent, { type: "LOOK" }>;
      if (!Array.isArray(there) || there.length !== LISTENER_LOOKS || !there.every(x => typeof x === "boolean")) throw new TypeError("One mark for each thing");
      return { ...s, there: [...there], phase: "lines" };
    }
    case "lines:SORT": {
      const { to } = ev as Extract<ListenerEvent, { type: "SORT" }>;
      if (!Array.isArray(to) || to.length !== LISTENER_LINES || !to.every(isChoice)) throw new TypeError("One listener for each line");
      return { ...s, sorted: [...to], phase: "key" };
    }
    case "key:CONTINUE": return { ...s, phase: check ? "done" : "again" };
    case "again:SAY": return { ...s, again: turnOf(ev as Extract<ListenerEvent, { type: "SAY" }>), phase: "done" };
    case "again:SKIP": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** The lines (with a key) and the learner's own marks, apart; `asked`: the question was answered by ear, or after its text was opened. */
export interface ListenerResult { lines: { right: number; of: number }; there: { yes: number; of: number }; asked: "heard" | "read" }
export function listenerResult(s: Pick<ListenerSession, "mode" | "sorted" | "there" | "reply">, set: ListenerSet): ListenerResult {
  const m = listenerMatter(set, s.mode);
  return { lines: { right: m.lines.filter((l, i) => s.sorted?.[i] === l.to).length, of: LISTENER_LINES }, there: { yes: (s.there ?? []).filter(Boolean).length, of: LISTENER_LOOKS }, asked: s.reply?.read ? "read" : "heard" };
}
/** What the learner found missing in the own answers: it goes into the second telling. */
export const listenerMissing = (s: Pick<ListenerSession, "there">): ListenerLook[] => LISTENER_LOOK_ORDER.filter((_, i) => s.there?.[i] === false);
export function listenerMissionResult(s: ListenerSession, set: ListenerSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.b || !s.sorted || !s.there) throw new TypeError("The run is not finished");
  const r = listenerResult(s, set), last = s.again ?? s.b;
  return { taskId: set.id, grammarTag: `tl ${s.mode === "check" ? "d7" : "run"} l:${r.lines.right}/${r.lines.of} m:${r.there.yes}/${r.there.of} q:${r.asked}`,
    firstAnswer: s.sorted.join(" · "), firstCorrect: r.lines.right === r.lines.of, secondAnswer: "", repairCorrect: null, transferText: last.text || "[said aloud]" };
}
/** Saves a finished run: the mission record, and the first turn to the second listener as speaking that nobody has judged. */
export function completeListeners(state: LearnerState, s: ListenerSession, set: ListenerSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, listenerMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return addDiagnostic(next, { skill: "speaking", taskId: listenerMatter(set, s.mode).id, status: "ungraded", response: s.b!.text || "[said aloud, not recorded here]" }, now);
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function listenerOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: ListenerResult | null; check: ListenerResult | null } {
  const find = (kind: "run" | "d7"): ListenerResult | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^tl (run|d7) l:(\d+)\/(\d+) m:(\d+)\/(\d+) q:(heard|read)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { lines: { right: Number(m[2]), of: Number(m[3]) }, there: { yes: Number(m[4]), of: Number(m[5]) }, asked: m[6] as "heard" | "read" };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/* ---------- an unfinished run ---------- */
/** What stands in the open fields: the text, the marks, the lines given out so far, and whether the question was heard and opened. */
export interface ListenerInput { text: string; there: (boolean | null)[]; to: (ListenerChoice | null)[]; heard: boolean; read: boolean }
export const emptyListenerInput = (): ListenerInput => ({ text: "", there: Array.from({ length: LISTENER_LOOKS }, () => null), to: Array.from({ length: LISTENER_LINES }, () => null), heard: false, read: false });
export interface ListenerDraft { setId: string; mode: ListenerMode; reviews: number; events: ListenerEvent[]; input: ListenerInput; savedAt: string }
const EVENTS = ["SAY", "REPLY", "LOOK", "SORT", "CONTINUE", "SKIP"];
const goodInput = (x: ListenerInput | undefined): x is ListenerInput => !!x && typeof x === "object" && typeof x.text === "string" && x.text.length <= MAX_TEXT && typeof x.heard === "boolean" && typeof x.read === "boolean" &&
  Array.isArray(x.there) && x.there.length === LISTENER_LOOKS && x.there.every(v => v === null || typeof v === "boolean") && Array.isArray(x.to) && x.to.length === LISTENER_LINES && x.to.every(v => v === null || isChoice(v));
export function replayListeners(set: ListenerSet, mode: ListenerMode, events: unknown): ListenerSession | null {
  if (!Array.isArray(events) || events.length > MAX_RUN_EVENTS) return null;
  try {
    let s = createListeners(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as ListenerEvent).type))) return null;
      s = advanceListeners(s, set, e as ListenerEvent);
    }
    return s;
  } catch { return null; }
}
/** A run worth keeping: past the first step, or with a letter in it. */
export function listenerDraft(set: ListenerSet, mode: ListenerMode, reviews: number, events: ListenerEvent[], input: ListenerInput, now: Date = new Date()): ListenerDraft | null {
  const s = replayListeners(set, mode, events);
  if (!s || s.phase === "done" || (events.length === 0 && !input.text.trim())) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), savedAt: now.toISOString(), input: { ...input, text: input.text.slice(0, MAX_TEXT), there: [...input.there], to: [...input.to] } };
}
export function restoreListenerDraft(raw: unknown, set: ListenerSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: ListenerDraft; session: ListenerSession } | null {
  const d = raw as ListenerDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || !goodInput(d.input) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayListeners(set, mode, d.events);
  return session && session.phase !== "done" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: { ...d.input, there: [...d.input.there], to: [...d.input.to] } }, session } : null;
}
