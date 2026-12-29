/**
 * «Справа на 20 хвилин» (task-based, information-gap-decisions, negotiation-repair-dialogues, writing-revision, spaced-retrieval;
 * IV-07, LEARN-10, LEARN-11): one matter of everyday life from its beginning to its end, about twenty minutes. Unlike «Ціла
 * справа» of a place (scenario.ts), which leads through separate tasks, everything here hangs together: the same card, the
 * same people, and what was agreed in one step is what goes wrong in the next.
 *
 *  1. Read three offers and find the one that suits the own card; say what is wrong with the two others.
 *  2. Hear a voice message: the plan does not work as it stands. Two exact things to write down; a miss hears its place again.
 *  3. Talk it over: the branching talk of «Домовитися» (deals.ts), with the same card.
 *  4. Then the conditions change once more. Write to the partner; only after that say which way was chosen and see a possible text.
 *  5. The other side: now the learner is the one who answers, with facts the writer does not know.
 *  Seven days later: the whole matter told to somebody else, from memory.
 *
 * Read and heard things have keys, because they follow from the texts and the card; first answers never change. What the
 * learner says and writes has none: three questions the learner answers about it. No score of the whole, no level, no voice kept.
 *
 * Storage: the ordinary mission record under the matter id, tag `mt run r:3/3 v:2/2 n:2/3 f:4/5 d:5/6`; one scored row for
 * reading and one for listening (first answers), ungraded rows for the talk and the two texts.
 */
import { checkDetail, type BriefDetail } from "./briefs.ts";
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { dealFates, dealNotes, dealOwnWords, dealProblems, FACT_FATES, startTalk, stepTalk, talkStage, type Deal, type DealFact, type FactFate, type TalkEvent, type TalkState } from "./deals.ts";
import { addDiagnostic, completeMission, keepFirstAttempts, localDate, plusLocalDays, type DiagnosticEvidence, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";
import type { CallDid, CallWay } from "./phoneCalls.ts";

const MAX_TEXT = 1500, MAX_NOTE = 60, OWN_MIN = 15;
export const MATTER_CHECKS = 3;

export interface MatterOffer { id: string; title_fi: string; text_fi: string }
export interface MatterText { intro_uk: string; from_uk: string; text_fi: string; text_uk: string }
export interface MatterWay { /** What the learner decided. */ label_uk: string; model_fi: string }
export interface Matter {
  id: string; level: string; place: string; title_uk: string; role_uk: string; goal_uk: string;
  /** The same rows as in the talk: only the learner sees them. */ card: DealFact[];
  read: { intro_uk: string; offers: MatterOffer[]; fits: string; others: { offer: string; breaks: string; evidence_fi: string }[] };
  voice: MatterText & { details: BriefDetail[] };
  talk: Deal;
  change: MatterText & { task_uk: string; ways: MatterWay[]; checks_uk: string[] };
  /** The other side: who the learner is now, what only that side knows, and what somebody asks of them. */
  switch: { role_uk: string; card: string[]; text_fi: string; text_uk: string; task_uk: string; checks_uk: string[]; model_fi: string };
  later: { task_uk: string; checks_uk: string[]; model_fi: string };
}
export type MatterMode = "discover" | "check";
export type MatterPhase = "ready" | "read" | "readKey" | "voice" | "voiceAgain" | "voiceKey" | "talk" | "facts" | "talkKey"
  | "write" | "chose" | "writeLook" | "reply" | "replyLook" | "tell" | "tellLook" | "done";
/** The five steps the learner sees at the top, and the phases each of them holds. */
export const MATTER_STEPS: readonly (readonly MatterPhase[])[] = [["read", "readKey"], ["voice", "voiceAgain", "voiceKey"], ["talk", "facts", "talkKey"], ["write", "chose", "writeLook"], ["reply", "replyLook"]];
export const matterStep = (p: MatterPhase): number | null => { const i = MATTER_STEPS.findIndex(s => s.includes(p)); return i < 0 ? null : i; };
export type MatterEvent =
  | { type: "BEGIN"; way: CallWay }
  | { type: "READ"; fits: string; breaks: string[] }
  | { type: "VOICE"; answers: string[]; read?: boolean }
  | { type: "VOICE_AGAIN"; answers: (string | null)[] }
  | { type: "SKIP_AGAIN" }
  | TalkEvent
  | { type: "FACTS"; answers: string[]; fates: FactFate[] }
  | { type: "WRITE"; text: string }
  | { type: "CHOSE"; way: number }
  | { type: "REPLY"; text?: string }
  | { type: "TELL"; text?: string }
  | { type: "LOOK"; did: CallDid[] }
  | { type: "CONTINUE" };
export interface MatterSession {
  matterId: string; mode: MatterMode; phase: MatterPhase; way: CallWay | null;
  read: { fits: string; breaks: string[]; right: boolean[] } | null;
  voice: { first: string[]; right: boolean[]; read: boolean; again: (string | null)[] | null; againRight: (boolean | null)[] | null } | null;
  talk: TalkState | null;
  facts: { notes: string[]; notesRight: boolean[]; fates: FactFate[]; fatesRight: boolean[] } | null;
  text: string; chose: number | null; reply: string; told: string;
  /** The own look at the text, at the answer of the other side, or at the story told later. */ writeDid: CallDid[] | null; replyDid: CallDid[] | null; tellDid: CallDid[] | null;
}

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const latin = /[a-zåäö]{3}/i, questions = (x: unknown) => Array.isArray(x) && x.length === MATTER_CHECKS && x.every(q => filled(q) && !latin.test(q) && q.trim().endsWith("?"));
const once = (text: string, part: unknown) => filled(part) && text.split(part).length === 2;
/** Why a matter cannot be used, in words for whoever writes it; an empty list is a matter that works. */
export function matterProblems(m: Matter): string[] {
  const bad: string[] = [], say = (ok: unknown, what: string) => { if (!ok) bad.push(what); };
  if (!m || !/^mt-[a-z]+$/.test(m.id ?? "") || !m.read || !m.voice || !m.talk || !m.change || !m.switch || !m.later) return ["not a matter"];
  say([m.level, m.place, m.title_uk, m.role_uk, m.goal_uk].every(filled) && !latin.test(`${m.title_uk} ${m.role_uk} ${m.goal_uk}`), "title, role and goal in Ukrainian");
  for (const p of dealProblems(m.talk)) bad.push(`talk: ${p}`);
  say(m.talk.id === `${m.id}-1` && JSON.stringify(m.talk.card) === JSON.stringify(m.card), "the talk has the same card");
  const { offers, fits, others } = m.read, rows = m.card.map(f => f.id), ids = offers.map(o => o.id);
  say(offers.length === 3 && new Set(ids).size === 3 && offers.every(o => filled(o.title_fi) && filled(o.text_fi)), "three offers");
  say(ids.includes(fits) && others.length === 2 && others.every(o => o.offer !== fits && ids.includes(o.offer) && rows.includes(o.breaks)) && new Set(others.map(o => o.offer)).size === 2 && others[0]?.breaks !== others[1]?.breaks, "one offer suits, the two others break one row each");
  for (const o of others) say(once(offers.find(x => x.id === o.offer)?.text_fi ?? "", o.evidence_fi), `where offer ${o.offer} breaks the card`);
  for (const [name, t] of [["voice", m.voice], ["change", m.change]] as const) say([t.intro_uk, t.from_uk, t.text_fi, t.text_uk].every(filled) && !latin.test(`${t.intro_uk} ${t.from_uk} ${t.text_uk}`), `${name}: texts`);
  say(!/\d/.test(m.voice.text_fi), "voice: numbers are words");
  say(m.voice.details.length === 2 && m.voice.details.every(d => filled(d.prompt_fi) && once(m.voice.text_fi, d.evidence_fi) && checkDetail(d, d.answer_fi)), "voice: two exact things");
  say(filled(m.change.task_uk) && m.change.ways.length >= 2 && m.change.ways.length <= 3 && m.change.ways.every(w => filled(w.label_uk) && !latin.test(w.label_uk) && filled(w.model_fi)), "change: two or three ways");
  say(questions(m.change.checks_uk) && questions(m.switch.checks_uk) && questions(m.later.checks_uk), "three questions about each own text");
  say([m.switch.role_uk, m.switch.text_fi, m.switch.text_uk, m.switch.task_uk, m.switch.model_fi, m.later.task_uk, m.later.model_fi].every(filled) && m.switch.card.length >= 2 && m.switch.card.every(filled), "the other side and the story");
  // What the learner is asked to do never tells which way to go.
  say(m.change.ways.every(w => !m.change.task_uk.includes(w.label_uk)), "the task gives a way away");
  return bad;
}
export const validateMatter = (m: Matter): boolean => matterProblems(m).length === 0;

/* ---------- one run ---------- */
export function createMatter(m: Matter, mode: MatterMode): MatterSession {
  if (!validateMatter(m)) throw new TypeError("Invalid matter");
  return { matterId: m.id, mode, phase: "ready", way: null, read: null, voice: null, talk: null, facts: null, text: "", chose: null, reply: "", told: "", writeDid: null, replyDid: null, tellDid: null };
}
const own = (x: unknown) => String(x ?? "").slice(0, MAX_TEXT).trim(), note = (x: unknown) => String(x ?? "").slice(0, MAX_NOTE).trim();
/** One step. Throws when something is missing, or when an event does not belong to the phase (first answers never change). */
export function advanceMatter(s: MatterSession, m: Matter, ev: MatterEvent): MatterSession {
  if (s.matterId !== m.id) throw new TypeError("Session belongs to another matter");
  if (ev.type === "SAID" || ev.type === "WAY" || ev.type === "HEARD") {
    if (s.phase !== "talk") throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
    const talk = stepTalk(s.talk!, m.talk, ev);
    return { ...s, talk, phase: talkStage(talk, m.talk) === null ? "facts" : "talk" };
  }
  const did = (): CallDid[] => {
    const { did } = ev as Extract<MatterEvent, { type: "LOOK" }>;
    if (!Array.isArray(did) || did.length !== MATTER_CHECKS || !did.every(x => x === "yes" || x === "partly" || x === "no")) throw new TypeError("One answer to each question");
    return [...did];
  };
  /** Something of one's own comes first: written with a few words, or said aloud (then the text stays empty). */
  const words = (x: unknown) => { const t = own(x); if (s.way === "written" && t.length < OWN_MIN) throw new RangeError("Write a few words first"); return s.way === "written" ? t : ""; };
  switch (`${s.phase}:${ev.type}`) {
    case "ready:BEGIN": {
      const { way } = ev as Extract<MatterEvent, { type: "BEGIN" }>;
      if (way !== "aloud" && way !== "written") throw new TypeError("Aloud or in writing");
      return { ...s, way, phase: s.mode === "check" ? "tell" : "read" };
    }
    case "read:READ": {
      const { fits, breaks } = ev as Extract<MatterEvent, { type: "READ" }>, rows = m.card.map(f => f.id);
      if (!m.read.offers.some(o => o.id === fits) || !Array.isArray(breaks) || breaks.length !== 2 || !breaks.every(b => rows.includes(b))) throw new TypeError("One offer, and one row for each of the others");
      const others = m.read.offers.filter(o => o.id !== fits);
      // The rows are asked about the two offers the learner turned down; the one that suits breaks none, so it can never be right there.
      return { ...s, read: { fits, breaks: [...breaks], right: [fits === m.read.fits, ...others.map((o, i) => m.read.others.find(x => x.offer === o.id)?.breaks === breaks[i])] }, phase: "readKey" };
    }
    case "readKey:CONTINUE": return { ...s, phase: "voice" };
    case "voice:VOICE": {
      const { answers, read } = ev as Extract<MatterEvent, { type: "VOICE" }>, d = m.voice.details;
      if (!Array.isArray(answers) || answers.length !== d.length) throw new TypeError("One field for each thing");
      const first = answers.map(note), right = d.map((x, i) => checkDetail(x, first[i]));
      return { ...s, voice: { first, right, read: read === true, again: null, againRight: null }, phase: right.includes(false) && read !== true ? "voiceAgain" : "voiceKey" };
    }
    case "voiceAgain:VOICE_AGAIN": {
      const { answers } = ev as Extract<MatterEvent, { type: "VOICE_AGAIN" }>, v = s.voice!, again = v.right.map((ok, i) => ok ? null : note(answers?.[i]));
      return { ...s, voice: { ...v, again, againRight: again.map((a, i) => a === null ? null : checkDetail(m.voice.details[i]!, a)) }, phase: "voiceKey" };
    }
    case "voiceAgain:SKIP_AGAIN": return { ...s, phase: "voiceKey" };
    case "voiceKey:CONTINUE": return { ...s, talk: startTalk(m.talk, s.way), phase: "talk" };
    case "facts:FACTS": {
      const { answers, fates } = ev as Extract<MatterEvent, { type: "FACTS" }>, t = s.talk!, asked = dealNotes(m.talk, t.said, t.at), key = dealFates(m.talk, t.said);
      if (!Array.isArray(answers) || answers.length !== asked.length) throw new TypeError("One field for each thing");
      if (!Array.isArray(fates) || fates.length !== key.length || !fates.every(f => FACT_FATES.includes(f))) throw new TypeError("One answer for each row of the card");
      const notes = answers.map(note);
      return { ...s, facts: { notes, notesRight: asked.map((a, i) => checkDetail(a.note, notes[i])), fates: [...fates], fatesRight: key.map((k, i) => k === fates[i]) }, phase: "talkKey" };
    }
    case "talkKey:CONTINUE": return { ...s, phase: "write" };
    case "write:WRITE": {
      const text = own((ev as Extract<MatterEvent, { type: "WRITE" }>).text);
      if (text.length < OWN_MIN) throw new RangeError("Write a few words first");
      return { ...s, text, phase: "chose" };
    }
    case "chose:CHOSE": {
      const { way } = ev as Extract<MatterEvent, { type: "CHOSE" }>;
      if (!Number.isInteger(way) || !m.change.ways[way]) throw new RangeError("No such way");
      return { ...s, chose: way, phase: "writeLook" };
    }
    case "writeLook:LOOK": return { ...s, writeDid: did(), phase: "reply" };
    case "reply:REPLY": return { ...s, reply: words((ev as Extract<MatterEvent, { type: "REPLY" }>).text), phase: "replyLook" };
    case "replyLook:LOOK": return { ...s, replyDid: did(), phase: "done" };
    case "tell:TELL": return { ...s, told: words((ev as Extract<MatterEvent, { type: "TELL" }>).text), phase: "tellLook" };
    case "tellLook:LOOK": return { ...s, tellDid: did(), phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** Five results, said apart. Whatever was read instead of heard is left out of what was heard. */
export interface MatterResult { read: Part; voice: Part; notes: Part; card: Part; did: Part }
interface Part { right: number; of: number }
const part = (x: readonly boolean[]): Part => ({ right: x.filter(Boolean).length, of: x.length });
export function matterResult(s: MatterSession, m: Matter): MatterResult {
  const t = s.talk, asked = t ? dealNotes(m.talk, t.said, t.at) : [];
  const heard = (s.facts?.notesRight ?? []).filter((_, i) => !(asked[i]!.at === t!.at ? t!.closing?.read : t!.said.find(x => x.node === asked[i]!.at)?.read));
  return { read: part(s.read?.right ?? []), voice: part(s.voice && !s.voice.read ? s.voice.right : []), notes: part(heard), card: part(s.facts?.fatesRight ?? []),
    did: part([...s.writeDid ?? [], ...s.replyDid ?? [], ...s.tellDid ?? []].map(x => x === "yes")) };
}

/* ---------- the record and an unfinished run ---------- */
const TAG = /^mt (run|d7)(?: r:(\d+)\/(\d+) v:(\d+)\/(\d+) n:(\d+)\/(\d+) f:(\d+)\/(\d+))? d:(\d+)\/(\d+)$/;
export function matterMissionResult(s: MatterSession, m: Matter): MissionResult {
  if (s.phase !== "done") throw new TypeError("The matter is not finished");
  const r = matterResult(s, m), n = (p: Part) => `${p.right}/${p.of}`;
  if (s.mode === "check") return { taskId: m.id, grammarTag: `mt d7 d:${n(r.did)}`, firstAnswer: s.told || "[said aloud]", firstCorrect: r.did.right === r.did.of, secondAnswer: "", repairCorrect: null, transferText: s.told || "[said aloud]" };
  return { taskId: m.id, grammarTag: `mt run r:${n(r.read)} v:${n(r.voice)} n:${n(r.notes)} f:${n(r.card)} d:${n(r.did)}`,
    firstAnswer: [...s.voice!.first, ...s.facts!.notes].map(x => x || "—").join(" · "), firstCorrect: [r.read, r.voice, r.notes, r.card].every(p => p.right === p.of) && r.voice.of === 2,
    secondAnswer: "", repairCorrect: null, transferText: s.text };
}
/** Saves a finished run: the mission record, first answers read and heard once as scored, own speech and texts ungraded. */
export function completeMatter(state: LearnerState, s: MatterSession, m: Matter, now: Date = new Date()): LearnerState {
  let next = completeMission(state, matterMissionResult(s, m), now);
  const looked = (d: CallDid[] | null) => `own check: ${d!.filter(x => x === "yes").length} of ${d!.length}`, way = s.way === "aloud" ? "said aloud, not recorded here" : "in writing";
  if (s.mode === "check") return addDiagnostic(next, { skill: s.way === "aloud" ? "speaking" : "writing", taskId: `${m.id}-told`, status: "ungraded", response: `[matter told from memory; ${way}; ${looked(s.tellDid)}] ${s.told}`.trim() }, now);
  next.cards[m.id] = { ...next.cards[m.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  const talk = dealOwnWords(s.talk!);
  const rows: DiagnosticEvidence[] = [
    { skill: "reading", taskId: `${m.id}-offers`, status: "scored", correct: !s.read!.right.includes(false), response: [s.read!.fits, ...s.read!.breaks].join(" · ") },
    s.voice!.read ? { skill: "listening", taskId: `${m.id}-voice`, status: "ungraded", response: "supported: the message was read" }
      : { skill: "listening", taskId: `${m.id}-voice`, status: "scored", correct: !s.voice!.right.includes(false), response: s.voice!.first.join(" · ") },
    { skill: "speaking", taskId: m.talk.id, status: "ungraded", response: `[talk with own facts; ${way}] ${talk}`.trim() },
    { skill: "writing", taskId: `${m.id}-change`, status: "ungraded", response: `[${looked(s.writeDid)}] ${s.text}` },
    { skill: s.way === "aloud" ? "speaking" : "writing", taskId: `${m.id}-reply`, status: "ungraded", response: `[the other side; ${way}; ${looked(s.replyDid)}] ${s.reply}`.trim() },
  ];
  for (const r of keepFirstAttempts(state, rows)) next = addDiagnostic(next, r, now);
  return next;
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function matterOutcomes(id: string, attempts: LearnerState["attempts"]): { run: MatterResult | null; told: Part | null } {
  let run: MatterResult | null = null, told: Part | null = null;
  for (const a of attempts) {
    const x = a.taskId === id ? TAG.exec(a.grammarTag) : null, p = (i: number): Part => ({ right: Number(x![i]), of: Number(x![i + 1]) });
    if (x?.[1] === "run" && x[2] && !run) run = { read: p(2), voice: p(4), notes: p(6), card: p(8), did: p(10) };
    if (x?.[1] === "d7" && !told) told = p(10);
  }
  return { run, told };
}

/** What stands in the open fields. */
export interface MatterInput { text: string; fits: string; breaks: string[]; notes: string[]; card: (FactFate | "")[]; did: (CallDid | "")[]; /** The message was asked for as a text. */ read: boolean; /** The recording of this step really sounded: an answer chosen before it says nothing about that. */ heard?: true }
export const EMPTY_MATTER_INPUT: MatterInput = { text: "", fits: "", breaks: [], notes: [], card: [], did: [], read: false };
export interface MatterDraft { matterId: string; mode: MatterMode; reviews: number; events: MatterEvent[]; input: MatterInput; savedAt: string }
const EVENTS = ["BEGIN", "READ", "VOICE", "VOICE_AGAIN", "SKIP_AGAIN", "SAID", "WAY", "HEARD", "FACTS", "WRITE", "CHOSE", "REPLY", "TELL", "LOOK", "CONTINUE"], LONGEST_RUN = 32;
const texts = (x: unknown, n: number, max: number) => Array.isArray(x) && x.length <= n && x.every(v => typeof v === "string" && v.length <= max);
export const goodMatterInput = (x: MatterInput | undefined): x is MatterInput => !!x && typeof x === "object" && typeof x.text === "string" && x.text.length <= MAX_TEXT && typeof x.fits === "string" && x.fits.length <= 5 &&
  texts(x.breaks, 2, 20) && texts(x.notes, 4, MAX_NOTE) && texts(x.card, 6, 10) && x.card.every(v => v === "" || FACT_FATES.includes(v)) && texts(x.did, MATTER_CHECKS, 10) && x.did.every(v => ["", "yes", "partly", "no"].includes(v)) && typeof x.read === "boolean" && (x.heard === undefined || x.heard === true);
export const trimMatterInput = (x: MatterInput): MatterInput => ({ text: x.text.slice(0, MAX_TEXT), fits: x.fits, breaks: x.breaks.map(v => v ?? ""), notes: x.notes.map(v => (v ?? "").slice(0, MAX_NOTE)), card: x.card.map(v => v ?? ""), did: x.did.map(v => v ?? ""), read: x.read, ...(x.heard && { heard: true as const }) });
export function replayMatter(m: Matter, mode: MatterMode, events: unknown): MatterSession | null {
  if (!Array.isArray(events) || events.length > LONGEST_RUN) return null;
  try {
    let s = createMatter(m, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as MatterEvent).type))) return null;
      s = advanceMatter(s, m, e as MatterEvent);
    }
    return s;
  } catch { return null; }
}
export function matterDraft(m: Matter, mode: MatterMode, reviews: number, events: MatterEvent[], input: MatterInput, now: Date = new Date()): MatterDraft | null {
  const s = replayMatter(m, mode, events);
  return !s || s.phase === "done" || events.length === 0 ? null : { matterId: m.id, mode, reviews, events: events.map(e => ({ ...e })), input: trimMatterInput(input), savedAt: now.toISOString() };
}
export function restoreMatterDraft(raw: unknown, m: Matter, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: MatterDraft; session: MatterSession } | null {
  const d = raw as MatterDraft | null;
  if (!d || typeof d !== "object" || d.matterId !== m.id || !goodMatterInput(d.input) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(m, state, today));
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[m.id]?.reviews ?? 0)) return null;
  const session = replayMatter(m, mode, d.events);
  return session && session.phase !== "done" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: trimMatterInput(d.input) }, session } : null;
}
