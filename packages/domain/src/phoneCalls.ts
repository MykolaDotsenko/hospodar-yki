/**
 * «Розмова телефоном» (LEARN-10; methods negotiation-repair-dialogues, yki-constructive-alignment, pre-task-planning,
 * evidence-guided-listening, spaced-retrieval): a call that does not wait. The partner's line sounds, the learner answers at
 * once, aloud, and the next line follows. One set per life theme; seven days later another call of the same theme.
 *
 * The old samples of the exam's «Keskustelu» are such calls: a recorded partner and 10–25 seconds for each answer (docs/14,
 * research/yki №24). How the digital exam does it is not known, and nothing here claims it.
 *
 *  - Before the call: who, why, and in the first run the course of the talk in Ukrainian. In the check only the aim.
 *  - In the call: one cue at a time, never a Finnish word; at one turn at least the cue only says «answer his question», so the
 *    line has to be understood. A line can be asked for again, as in life; that is counted and never held against anybody.
 *    Whoever still did not catch it may read it: the call goes on, and a thing said in that line is no longer counted as heard.
 *    The partner's lines fit any sensible answer: nothing listens to the learner and nothing pretends to.
 *  - The pace is the learner's own, or, by choice and only aloud, a practice window after which the call goes on by itself.
 *  - After the call: three exact things that were said (first answers frozen; a miss hears its own line again). Only then the
 *    partner's lines are shown, the own answers heard again and checked by the learner against what each turn asked for, and
 *    only after that check the possible answers.
 *  - First run only: something has changed, and the learner leaves a message.
 *
 * What was understood is checked with a key; what was said is the learner's own report: no score, no level, no recognition of
 * speech, and no voice is kept.
 *
 * Storage: the ordinary mission record under the set id, tag `pc run n:2/3 d:4/6`, and one ungraded speaking row per call.
 */
import { checkDetail, type BriefDetail } from "./briefs.ts";
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { addDiagnostic, completeMission, localDate, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

export const CALL_TURNS = 6;
export const CALL_NOTES = 3;
/** The practice windows, as in the old samples; never an official time of 2027. */
export const CALL_WINDOWS = [10, 15, 20, 25] as const;
const MAX_SAID = 400, MAX_NOTE = 60, MAX_AFTER = 1600;

export interface CallTurn {
  /** What the partner says; numbers are words, because the line is voiced as it is written. */ partner_fi: string; partner_uk: string;
  /** What to do in the own turn. */ cue_uk: string;
  /** The cue only sends to the partner's question: the line itself has to be understood. */ open?: true;
  /** The practice window. */ seconds: number;
  /** The question the learner asks themselves about the own answer. */ check_uk: string;
  model_fi: string;
}
export interface PhoneCall {
  id: string; title_uk: string; situation_uk: string; goal_uk: string;
  /** The other person is calling. */ incoming?: true;
  turns: CallTurn[];
  /** Exact things that were said in the call; each stands in one line of the partner. */ notes: BriefDetail[];
}
export interface CallSet { id: string; level: string; place: string; title_uk: string; call: PhoneCall; after_uk: string; delayed_check: { call: PhoneCall } }

export type CallMode = "discover" | "check";
export type CallWay = "aloud" | "written";
export type CallPhase = "ready" | "call" | "notes" | "notesAgain" | "look" | "models" | "after" | "done";
/** The learner's own look at one answer. */
export type CallDid = "yes" | "partly" | "no";
export interface CallSaid { text: string; /** How often this line was asked for again. */ asked: number; /** Its text was opened as help. */ read: boolean }
export type CallEvent =
  | { type: "DIAL"; way: CallWay; timed?: boolean }
  | { type: "SAID"; text?: string; asked: number; read?: boolean }
  | { type: "NOTES"; answers: string[] }
  | { type: "NOTES_AGAIN"; answers: (string | null)[] }
  | { type: "SKIP_AGAIN" }
  | { type: "LOOK"; did: CallDid[] }
  | { type: "CONTINUE" }
  | { type: "AFTER"; answer: string; aloud?: boolean };
export interface CallSession {
  setId: string; mode: CallMode; phase: CallPhase; preview: boolean; way: CallWay | null;
  /** Each answer has its practice window; writing never has one. */ timed: boolean; said: CallSaid[];
  notes: { first: string[]; right: boolean[]; again: (string | null)[] | null; againRight: (boolean | null)[] | null } | null;
  did: CallDid[] | null; after: { answer: string; aloud: boolean } | null;
}

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
/** The line of the partner that says a noted thing; -1 when none or more than one does. */
export function noteTurn(call: Pick<PhoneCall, "turns">, note: Pick<BriefDetail, "evidence_fi">): number {
  const at = call.turns.flatMap((t, i) => filled(note.evidence_fi) && t.partner_fi.includes(note.evidence_fi) ? [i] : []);
  return at.length === 1 && call.turns[at[0]!]!.partner_fi.split(note.evidence_fi).length === 2 ? at[0]! : -1;
}
const latin = /[a-zåäö]{3}/i;
const validTurn = (t: CallTurn): boolean => !!t && [t.partner_fi, t.partner_uk, t.cue_uk, t.check_uk, t.model_fi].every(filled) && !/\d/.test(t.partner_fi) &&
  !latin.test(t.cue_uk) && !latin.test(t.check_uk) && t.check_uk.trim().endsWith("?") && (CALL_WINDOWS as readonly number[]).includes(t.seconds) && (t.open === undefined || t.open === true);
export function validateCall(c: PhoneCall): boolean {
  if (!c || !/^pc-[a-z]+-[12]$/.test(c.id ?? "") || ![c.title_uk, c.situation_uk, c.goal_uk].every(filled) || latin.test(`${c.situation_uk} ${c.goal_uk}`)) return false;
  if (c.turns?.length !== CALL_TURNS || !c.turns.every(validTurn) || !c.turns.some(t => t.open) || c.notes?.length !== CALL_NOTES) return false;
  const cues = c.turns.map(t => t.cue_uk).join(" ");
  return new Set(c.notes.map(n => n.prompt_fi)).size === CALL_NOTES && c.notes.every(n => filled(n.prompt_fi) && filled(n.answer_fi) && Array.isArray(n.accepted_fi) && n.accepted_fi.every(filled) &&
    checkDetail(n, n.answer_fi) && noteTurn(c, n) >= 0 && !cues.includes(n.answer_fi));          // the cues do not give away what has to be heard
}
export function validateCallSet(s: CallSet): boolean {
  return !!s && /^pc-[a-z]+$/.test(s.id ?? "") && [s.level, s.place, s.title_uk, s.after_uk].every(filled) && validateCall(s.call) && validateCall(s.delayed_check?.call) &&
    s.call.id === `${s.id}-1` && s.delayed_check.call.id === `${s.id}-2` && s.title_uk === s.call.title_uk && !latin.test(s.after_uk);
}
export const callOf = (set: CallSet, mode: CallMode): PhoneCall => mode === "check" ? set.delayed_check.call : set.call;

/* ---------- one run ---------- */
export function createCall(set: CallSet, mode: CallMode, opts: { reviewerPreview?: boolean } = {}): CallSession {
  if (!validateCallSet(set)) throw new TypeError("Invalid set of phone calls");
  return { setId: set.id, mode, phase: "ready", preview: !!opts.reviewerPreview, way: null, timed: false, said: [], notes: null, did: null, after: null };
}
/** One step. Throws when something is missing, or when an event does not belong to the phase (first answers never change). */
export function advanceCall(s: CallSession, set: CallSet, ev: CallEvent): CallSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const call = callOf(set, s.mode), note = (x: unknown) => String(x ?? "").slice(0, MAX_NOTE).trim();
  switch (`${s.phase}:${ev.type}`) {
    case "ready:DIAL": {
      const { way, timed } = ev as Extract<CallEvent, { type: "DIAL" }>;
      if (way !== "aloud" && way !== "written") throw new TypeError("Aloud or in writing");
      return { ...s, way, timed: way === "aloud" && timed === true, phase: "call" };
    }
    case "call:SAID": {
      const { text, asked, read } = ev as Extract<CallEvent, { type: "SAID" }>;
      if (!Number.isInteger(asked) || asked < 0 || asked > 99) throw new RangeError("How often the line was asked for again");
      const said = [...s.said, { text: s.way === "written" ? String(text ?? "").slice(0, MAX_SAID).trim() : "", asked, read: read === true }];    // an empty turn is a turn: a call goes on
      return { ...s, said, phase: said.length === call.turns.length ? "notes" : "call" };
    }
    case "notes:NOTES": {
      const { answers } = ev as Extract<CallEvent, { type: "NOTES" }>;
      if (!Array.isArray(answers) || answers.length !== call.notes.length) throw new TypeError("One field for each thing");
      const first = answers.map(note), right = call.notes.map((n, i) => checkDetail(n, first[i]));
      return { ...s, notes: { first, right, again: null, againRight: null }, phase: right.includes(false) ? "notesAgain" : "look" };
    }
    case "notesAgain:NOTES_AGAIN": {
      const { answers } = ev as Extract<CallEvent, { type: "NOTES_AGAIN" }>, n = s.notes!, again = call.notes.map((_, i) => n.right[i] ? null : note(answers?.[i]));
      return { ...s, notes: { ...n, again, againRight: call.notes.map((k, i) => again[i] === null ? null : checkDetail(k, again[i])) }, phase: "look" };
    }
    case "notesAgain:SKIP_AGAIN": return { ...s, phase: "look" };
    case "look:LOOK": {
      const { did } = ev as Extract<CallEvent, { type: "LOOK" }>;
      if (!Array.isArray(did) || did.length !== call.turns.length || !did.every(d => d === "yes" || d === "partly" || d === "no")) throw new TypeError("One look at each answer");
      return { ...s, did: [...did], phase: "models" };
    }
    case "models:CONTINUE": return { ...s, phase: s.mode === "check" ? "done" : "after" };
    case "after:AFTER": {
      const { answer, aloud } = ev as Extract<CallEvent, { type: "AFTER" }>, after = { answer: String(answer ?? "").slice(0, MAX_AFTER).trim(), aloud: aloud === true };
      if (!after.answer && !after.aloud) throw new Error("Empty answer");
      return { ...s, after, phase: "done" };
    }
    case "after:SKIP_AGAIN": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** The things understood at once by ear (with a key; one whose line was read is left out) and the turns the learner says they answered in full (their own report), apart. */
export interface CallResult { notes: { right: number; of: number }; did: { yes: number; of: number } }
export function callResult(s: Pick<CallSession, "mode" | "said" | "notes" | "did">, set: CallSet): CallResult {
  const call = callOf(set, s.mode), heard = (s.notes?.right ?? []).filter((_, i) => !s.said[noteTurn(call, call.notes[i]!)]?.read);
  return { notes: { right: heard.filter(Boolean).length, of: heard.length }, did: { yes: s.did?.filter(d => d === "yes").length ?? 0, of: s.did?.length ?? 0 } };
}
/** What the learner said, as far as it was written. */
const ownWords = (s: CallSession): string => s.said.map(x => x.text).filter(Boolean).join(" / ");
export function callMissionResult(s: CallSession, set: CallSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.notes || !s.did) throw new TypeError("The run is not finished");
  const r = callResult(s, set);
  return { taskId: set.id, grammarTag: `pc ${s.mode === "check" ? "d7" : "run"} n:${r.notes.right}/${r.notes.of} d:${r.did.yes}/${r.did.of}`,
    firstAnswer: s.notes.first.map(x => x || "—").join(" · "), firstCorrect: r.notes.right === CALL_NOTES,
    secondAnswer: "", repairCorrect: null, transferText: s.after?.answer || ownWords(s) || "[said aloud]" };
}
/** Saves a finished run: the mission record, and the call itself as speaking that nobody has judged. */
export function completeCall(state: LearnerState, s: CallSession, set: CallSet, now: Date = new Date()): LearnerState {
  const mission = callMissionResult(s, set), own = ownWords(s), r = callResult(s, set), silent = s.way === "written" && !own;
  let next = completeMission(state, mission, now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  if (!silent) next = addDiagnostic(next, { skill: "speaking", taskId: callOf(set, s.mode).id, status: "ungraded",
    response: `[phone call; ${s.way === "aloud" ? "said aloud, not recorded here" : "in writing"}${s.timed ? ", with practice windows" : ""}; own check: ${r.did.yes} of ${r.did.of}]${own ? ` ${own}` : ""}` }, now);
  return next;
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function callOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: CallResult | null; check: CallResult | null } {
  const find = (kind: "run" | "d7"): CallResult | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^pc (run|d7) n:(\d+)\/(\d+) d:(\d+)\/(\d+)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { notes: { right: Number(m[2]), of: Number(m[3]) }, did: { yes: Number(m[4]), of: Number(m[5]) } };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/* ---------- an unfinished run ---------- */
/** What stands in the open fields. */
export interface CallInput { text: string; notes: string[]; did: (CallDid | "")[]; after: string }
export interface CallDraft { setId: string; mode: CallMode; reviews: number; events: CallEvent[]; input: CallInput; savedAt: string }
const EVENTS = ["DIAL", "SAID", "NOTES", "NOTES_AGAIN", "SKIP_AGAIN", "LOOK", "CONTINUE", "AFTER"], LONGEST_RUN = CALL_TURNS + 6;
const goodInput = (x: CallInput | undefined): x is CallInput => !!x && typeof x === "object" && typeof x.text === "string" && x.text.length <= MAX_SAID && typeof x.after === "string" && x.after.length <= MAX_AFTER &&
  Array.isArray(x.notes) && x.notes.length <= CALL_NOTES && x.notes.every(v => typeof v === "string" && v.length <= MAX_NOTE) &&
  Array.isArray(x.did) && x.did.length <= CALL_TURNS && x.did.every(v => ["", "yes", "partly", "no"].includes(v));
export function replayCall(set: CallSet, mode: CallMode, events: unknown): CallSession | null {
  if (!Array.isArray(events) || events.length > LONGEST_RUN) return null;
  try {
    let s = createCall(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as CallEvent).type))) return null;
      s = advanceCall(s, set, e as CallEvent);
    }
    return s;
  } catch { return null; }
}
export function callDraft(set: CallSet, mode: CallMode, reviews: number, events: CallEvent[], input: CallInput, now: Date = new Date()): CallDraft | null {
  const s = replayCall(set, mode, events);
  return !s || s.phase === "done" || events.length === 0 ? null : { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })),
    input: { text: input.text.slice(0, MAX_SAID), notes: input.notes.map(x => x.slice(0, MAX_NOTE)), did: [...input.did], after: input.after.slice(0, MAX_AFTER) }, savedAt: now.toISOString() };
}
export function restoreCallDraft(raw: unknown, set: CallSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: CallDraft; session: CallSession } | null {
  const d = raw as CallDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || !goodInput(d.input) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayCall(set, mode, d.events);
  return session && session.phase !== "done" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: { ...d.input, notes: [...d.input.notes], did: [...d.input.did] } }, session } : null;
}
