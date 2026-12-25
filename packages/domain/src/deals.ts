/**
 * «Домовитися» (IV-07, IV-REQ-07; methods information-gap-decisions, negotiation-repair-dialogues, pre-task-planning,
 * evidence-guided-listening, spaced-retrieval): a talk in which each side knows something the other does not. The learner has
 * a card only they can see (days, money, limits); the partner has the offer. Neither is enough: the learner has to tell, ask,
 * notice what does not fit, and decide several times. Each decision changes what the partner says next and how it ends.
 *
 *  - The talk is a graph: the partner's line → the own answer (aloud or in writing) → at a decision the learner marks which way
 *    they went → the partner's next line follows THAT way. Nothing reads or listens to the learner; the mark is their own word,
 *    and it is given only after the answer, so the ways never tell beforehand what could be said.
 *  - The partner does not know the card: an offer may break it, and nothing on the screen says so. Whoever notices, says it.
 *  - After the talk: exact things the partner said (first answers frozen; a miss hears its own line again), then, for each row
 *    of the card, whether what was agreed keeps it, gives it up, or it was never spoken of. Both have a key, because both follow
 *    from the way that was gone. To give something up is a decision, not a mistake; not to have seen it is what the key shows.
 *  - Then the own answers are looked at by the learner, possible answers follow, and with them the ways not gone.
 *  - Seven days later: another talk of the same theme, with another card.
 *
 * Finnish that was said is the learner's own report: no score, no level, no recognition of speech, and no voice is kept.
 *
 * Storage: the ordinary mission record under the set id, tag `dl run n:2/3 f:4/5 d:5/6`, and one ungraded speaking row.
 */
import { checkDetail, type BriefDetail } from "./briefs.ts";
import type { CallDid, CallSaid, CallWay } from "./phoneCalls.ts";
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { addDiagnostic, completeMission, localDate, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

/** How long a way through a talk is, in own answers, and how many of them are decisions. */
export const DEAL_TURNS = { min: 4, max: 7 } as const;
export const DEAL_DECISIONS_MIN = 2;
const MAX_SAID = 400, MAX_NOTE = 60;

/** One row of the card. */
export interface DealFact { id: string; uk: string }
export interface DealWay {
  /** What the learner decided, in a few words; shown only after the own answer, and only where there is a choice. */ label_uk?: string;
  /** The next line of the partner: a node or an end. */ to: string;
  /** Rows of the card this answer keeps or gives up. */ keeps?: string[]; breaks?: string[];
  model_fi: string;
}
export interface DealNode {
  id: string;
  /** What the partner says; numbers are words, because the line is voiced as it is written. */ partner_fi: string; partner_uk: string;
  /** What to do in the own answer, never how. */ cue_uk: string;
  /** The question the learner asks themselves about the own answer. */ check_uk: string;
  ways: DealWay[];
  /** An exact thing this line says. */ note?: BriefDetail;
}
export interface DealEnd { id: string; partner_fi: string; partner_uk: string; /** What came of it. */ agreed_uk: string; note?: BriefDetail }
export interface Deal {
  id: string; title_uk: string; situation_uk: string; goal_uk: string;
  /** Only the learner sees it; the partner's lines never quote it. */ card: DealFact[];
  /** The first node is where the talk begins. */ nodes: DealNode[]; ends: DealEnd[];
}
export interface DealSet { id: string; level: string; place: string; title_uk: string; talk: Deal; delayed_check: { talk: Deal } }

export type DealMode = "discover" | "check";
export type DealPhase = "ready" | "talk" | "way" | "close" | "notes" | "notesAgain" | "card" | "look" | "models" | "done";
/** What became of a row of the card. */
export type FactFate = "kept" | "broken" | "open";
export const FACT_FATES: readonly FactFate[] = ["kept", "broken", "open"];
export interface DealSaid extends CallSaid { node: string; /** The way that was gone. */ way: number }
/** The talk alone, without what comes before and after it: the same steps in «Домовитися» and inside a longer matter. */
export interface TalkState {
  way: CallWay | null;
  /** The node being answered, or the end that was reached. */ at: string;
  said: DealSaid[]; /** Said, but not yet marked which way it went. */ open: CallSaid | null;
  /** How the partner's last line was heard; null until then. */ closing: { asked: number; read: boolean } | null;
}
export type TalkEvent =
  | { type: "SAID"; text?: string; asked: number; read?: boolean }
  | { type: "WAY"; way: number }
  | { type: "HEARD"; asked: number; read?: boolean };
export type DealEvent =
  | { type: "BEGIN"; way: CallWay }
  | TalkEvent
  | { type: "NOTES"; answers: string[] }
  | { type: "NOTES_AGAIN"; answers: (string | null)[] }
  | { type: "SKIP_AGAIN" }
  | { type: "CARD"; fates: FactFate[] }
  | { type: "LOOK"; did: CallDid[] }
  | { type: "CONTINUE" };
export interface DealSession extends TalkState {
  dealId: string; phase: DealPhase;
  notes: { first: string[]; right: boolean[]; again: (string | null)[] | null; againRight: (boolean | null)[] | null } | null;
  card: { first: FactFate[]; right: boolean[] } | null;
  did: CallDid[] | null;
}

/* ---------- the graph ---------- */
export const dealNode = (d: Deal, id: string): DealNode | undefined => d.nodes.find(n => n.id === id);
export const dealEnd = (d: Deal, id: string): DealEnd | undefined => d.ends.find(e => e.id === id);
/** Every way through the talk, as the ways taken at each node. */
export function dealPaths(d: Deal): { steps: { node: DealNode; way: number }[]; end: DealEnd }[] {
  const out: { steps: { node: DealNode; way: number }[]; end: DealEnd }[] = [];
  const walk = (id: string, steps: { node: DealNode; way: number }[]) => {
    const end = dealEnd(d, id), node = dealNode(d, id);
    if (end) { out.push({ steps, end }); return; }
    if (!node || steps.length >= DEAL_TURNS.max) throw new RangeError(`A talk goes on for ever or nowhere: ${d.id} ${id}`);
    node.ways.forEach((w, way) => walk(w.to, [...steps, { node, way }]));
  };
  walk(d.nodes[0]!.id, []);
  return out;
}
/** What became of each row of the card on the way gone: the last word about it counts. */
export const dealFates = (d: Deal, steps: readonly { node: string; way: number }[]): FactFate[] => d.card.map(f => {
  let fate: FactFate = "open";
  for (const s of steps) {
    const w = dealNode(d, s.node)?.ways[s.way];
    if (w?.breaks?.includes(f.id)) fate = "broken"; else if (w?.keeps?.includes(f.id)) fate = "kept";
  }
  return fate;
});
/** The answer that decided about each row (its place among the answers), or null when the row was never spoken of. */
export const dealDecider = (d: Deal, steps: readonly { node: string; way: number }[]): (number | null)[] => d.card.map(f => {
  let last: number | null = null;
  steps.forEach((s, i) => { const w = dealNode(d, s.node)?.ways[s.way]; if (w?.keeps?.includes(f.id) || w?.breaks?.includes(f.id)) last = i; });
  return last;
});
/** The exact things that were said on the way gone, each with the line that says it. */
export function dealNotes(d: Deal, steps: readonly { node: string }[], end: string): { at: string; note: BriefDetail }[] {
  const lines = [...steps.map(s => dealNode(d, s.node)), dealEnd(d, end)];
  return lines.flatMap(l => l?.note ? [{ at: l.id, note: l.note }] : []);
}

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const latin = /[a-zåäö]{3}/i;
const strings = (x: unknown): x is string[] => x === undefined || Array.isArray(x) && x.length > 0 && x.every(filled);
const validNote = (line: string, n: BriefDetail | undefined): boolean => n === undefined || !!n && filled(n.prompt_fi) && filled(n.answer_fi) && Array.isArray(n.accepted_fi) && n.accepted_fi.every(filled) &&
  filled(n.evidence_fi) && line.split(n.evidence_fi).length === 2 && checkDetail(n, n.answer_fi);
const validLine = (l: { partner_fi: string; partner_uk: string; note?: BriefDetail }): boolean => filled(l.partner_fi) && filled(l.partner_uk) && !/\d/.test(l.partner_fi) && validNote(l.partner_fi, l.note);
/** Why a talk cannot be used, in words for whoever writes it; an empty list is a talk that works. */
export function dealProblems(d: Deal): string[] {
  const bad: string[] = [], say = (ok: unknown, what: string) => { if (!ok) bad.push(what); };
  if (!d || !/^[a-z]+(-[a-z\d]+)+$/.test(d.id ?? "") || !Array.isArray(d.nodes) || !Array.isArray(d.ends) || !Array.isArray(d.card) || d.nodes.length === 0) return ["not a talk"];
  say([d.title_uk, d.situation_uk, d.goal_uk].every(filled), "title, situation and goal"); say(!latin.test(`${d.situation_uk} ${d.goal_uk}`), "Finnish in the situation");
  const ids = [...d.nodes, ...d.ends].map(l => l.id), rows = d.card.map(f => f.id);
  say(ids.every(i => /^[a-z]\d?$/.test(i)) && new Set(ids).size === ids.length, "ids of the lines");
  say(rows.length >= 3 && rows.length <= 6 && new Set(rows).size === rows.length && d.card.every(f => filled(f.uk) && !latin.test(f.uk)), "three to six rows of the card, in Ukrainian");
  for (const l of [...d.nodes, ...d.ends]) say(validLine(l), `line ${l.id}`);
  for (const e of d.ends) say(filled(e.agreed_uk) && !latin.test(e.agreed_uk), `what came of ${e.id}`);
  for (const n of d.nodes) {
    say(filled(n.cue_uk) && !latin.test(n.cue_uk) && filled(n.check_uk) && !latin.test(n.check_uk) && n.check_uk.trim().endsWith("?"), `cue and check of ${n.id}`);
    say(Array.isArray(n.ways) && n.ways.length >= 1 && n.ways.length <= 3, `ways of ${n.id}`);
    for (const w of n.ways ?? []) {
      say(filled(w.model_fi) && ids.includes(w.to), `way of ${n.id} to ${w.to}`);
      say(n.ways.length === 1 ? w.label_uk === undefined : filled(w.label_uk) && w.label_uk.length <= 70 && !latin.test(w.label_uk), `label of a way of ${n.id}`);
      say(strings(w.keeps) && strings(w.breaks) && [...w.keeps ?? [], ...w.breaks ?? []].every(f => rows.includes(f)) && !(w.keeps ?? []).some(f => w.breaks?.includes(f)), `rows of the card at ${n.id}`);
    }
    say(new Set(n.ways.map(w => w.label_uk)).size === n.ways.length, `labels of ${n.id} differ`);
  }
  if (bad.length) return bad;
  let paths: ReturnType<typeof dealPaths>;
  try { paths = dealPaths(d); } catch (e) { return [(e as Error).message]; }
  const met = new Set(paths.flatMap(p => [...p.steps.map(s => s.node.id), p.end.id]));
  say(ids.every(i => met.has(i)), "every line is met on some way"); say(d.ends.length >= 2, "at least two ends");
  const cues = d.nodes.map(n => n.cue_uk).join(" ");
  for (const p of paths) {
    const name = [...p.steps.map(s => `${s.node.id}${s.way}`), p.end.id].join(">"), steps = p.steps.map(s => ({ node: s.node.id, way: s.way }));
    say(p.steps.length >= DEAL_TURNS.min, `${name}: too short`);
    say(p.steps.filter(s => s.node.ways.length > 1).length >= DEAL_DECISIONS_MIN, `${name}: too few decisions`);
    const notes = dealNotes(d, steps, p.end.id);
    say(notes.length >= 2 && notes.length <= 4 && new Set(notes.map(n => n.note.prompt_fi)).size === notes.length, `${name}: two to four exact things, not ${notes.length}`);
    say(notes.every(n => !cues.includes(n.note.answer_fi)), `${name}: a cue gives a key away`);
    say(dealFates(d, steps).filter(f => f !== "open").length >= 2, `${name}: the card hardly matters`);
  }
  // On some way each row is kept, and somewhere the card can be given up: otherwise there was nothing to notice.
  const fates = paths.map(p => dealFates(d, p.steps.map(s => ({ node: s.node.id, way: s.way }))));
  d.card.forEach((f, i) => say(fates.some(x => x[i] === "kept"), `row ${f.id} can be kept`));
  say(fates.some(x => x.includes("broken")), "some way gives a row up"); say(fates.some(x => !x.includes("broken")), "some way gives nothing up");
  return bad;
}
export const validateDeal = (d: Deal): boolean => dealProblems(d).length === 0;
export function validateDealSet(s: DealSet): boolean {
  return !!s && /^dl-[a-z]+$/.test(s.id ?? "") && [s.level, s.place, s.title_uk].every(filled) && validateDeal(s.talk) && validateDeal(s.delayed_check?.talk) &&
    s.talk.id === `${s.id}-1` && s.delayed_check.talk.id === `${s.id}-2` && s.title_uk === s.talk.title_uk;
}
export const dealOf = (set: DealSet, mode: DealMode): Deal => mode === "check" ? set.delayed_check.talk : set.talk;

/* ---------- one talk ---------- */
export const startTalk = (d: Deal, way: CallWay | null = null): TalkState => ({ way, at: d.nodes[0]!.id, said: [], open: null, closing: null });
/** What the talk waits for: an own answer, the way it went, or the partner's last line; null once that was heard. */
export const talkStage = (t: TalkState, d: Deal): "talk" | "way" | "close" | null => t.closing ? null : dealEnd(d, t.at) ? "close" : t.open ? "way" : "talk";
/** One step of the talk itself. Throws when the event does not belong to where it stands. */
export function stepTalk(t: TalkState, d: Deal, ev: TalkEvent): TalkState {
  const count = (n: unknown) => { if (!Number.isInteger(n) || (n as number) < 0 || (n as number) > 99) throw new RangeError("How often the line was asked for again"); return n as number; };
  const go = (said: CallSaid, way: number): TalkState => ({ ...t, open: null, said: [...t.said, { ...said, node: t.at, way }], at: dealNode(d, t.at)!.ways[way]!.to });
  switch (`${talkStage(t, d)}:${ev.type}`) {
    case "talk:SAID": {
      const { text, asked, read } = ev as Extract<TalkEvent, { type: "SAID" }>;
      const said: CallSaid = { text: t.way === "written" ? String(text ?? "").slice(0, MAX_SAID).trim() : "", asked: count(asked), read: read === true };
      return dealNode(d, t.at)!.ways.length === 1 ? go(said, 0) : { ...t, open: said };
    }
    case "way:WAY": {
      const { way } = ev as Extract<TalkEvent, { type: "WAY" }>;
      if (!Number.isInteger(way) || !dealNode(d, t.at)!.ways[way]) throw new RangeError("No such way");
      return go(t.open!, way);
    }
    case "close:HEARD": {
      const { asked, read } = ev as Extract<TalkEvent, { type: "HEARD" }>;
      return { ...t, closing: { asked: count(asked), read: read === true } };
    }
    default: throw new Error(`Event ${ev.type} does not belong to this place of the talk`);
  }
}
export function createDeal(d: Deal): DealSession {
  if (!validateDeal(d)) throw new TypeError("Invalid talk");
  return { ...startTalk(d), dealId: d.id, phase: "ready", notes: null, card: null, did: null };
}
/** One step. Throws when something is missing, or when an event does not belong to the phase (first answers never change). */
export function advanceDeal(s: DealSession, d: Deal, ev: DealEvent): DealSession {
  if (s.dealId !== d.id) throw new TypeError("Session belongs to another talk");
  const note = (x: unknown) => String(x ?? "").slice(0, MAX_NOTE).trim(), notes = () => dealNotes(d, s.said, s.at).map(n => n.note);
  if (ev.type === "SAID" || ev.type === "WAY" || ev.type === "HEARD") {
    if (s.phase !== "talk" && s.phase !== "way" && s.phase !== "close") throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
    const next = { ...s, ...stepTalk(s, d, ev) };
    return { ...next, phase: talkStage(next, d) ?? "notes" };
  }
  switch (`${s.phase}:${ev.type}`) {
    case "ready:BEGIN": {
      const { way } = ev as Extract<DealEvent, { type: "BEGIN" }>;
      if (way !== "aloud" && way !== "written") throw new TypeError("Aloud or in writing");
      return { ...s, way, phase: "talk" };
    }
    case "notes:NOTES": {
      const { answers } = ev as Extract<DealEvent, { type: "NOTES" }>, asked = notes();
      if (!Array.isArray(answers) || answers.length !== asked.length) throw new TypeError("One field for each thing");
      const first = answers.map(note), right = asked.map((n, i) => checkDetail(n, first[i]));
      return { ...s, notes: { first, right, again: null, againRight: null }, phase: right.includes(false) ? "notesAgain" : "card" };
    }
    case "notesAgain:NOTES_AGAIN": {
      const { answers } = ev as Extract<DealEvent, { type: "NOTES_AGAIN" }>, n = s.notes!, asked = notes(), again = asked.map((_, i) => n.right[i] ? null : note(answers?.[i]));
      return { ...s, notes: { ...n, again, againRight: asked.map((k, i) => again[i] === null ? null : checkDetail(k, again[i])) }, phase: "card" };
    }
    case "notesAgain:SKIP_AGAIN": return { ...s, phase: "card" };
    case "card:CARD": {
      const { fates } = ev as Extract<DealEvent, { type: "CARD" }>, key = dealFates(d, s.said);
      if (!Array.isArray(fates) || fates.length !== key.length || !fates.every(f => FACT_FATES.includes(f))) throw new TypeError("One answer for each row of the card");
      return { ...s, card: { first: [...fates], right: key.map((k, i) => k === fates[i]) }, phase: "look" };
    }
    case "look:LOOK": {
      const { did } = ev as Extract<DealEvent, { type: "LOOK" }>;
      if (!Array.isArray(did) || did.length !== s.said.length || !did.every(x => x === "yes" || x === "partly" || x === "no")) throw new TypeError("One look at each answer");
      return { ...s, did: [...did], phase: "models" };
    }
    case "models:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}
/** The ways not gone at the decisions that were met: what the partner would have said. */
export function dealElsewhere(s: Pick<TalkState, "said">, d: Deal): { node: DealNode; way: DealWay; next: DealNode | DealEnd }[] {
  return s.said.flatMap(x => {
    const node = dealNode(d, x.node)!;
    return node.ways.flatMap((way, i) => i === x.way || node.ways.length === 1 || way.to === node.ways[x.way]!.to ? [] : [{ node, way, next: (dealNode(d, way.to) ?? dealEnd(d, way.to))! }]);
  });
}

/** Three results, said apart: heard (with a key; a line that was read is left out), the own card (with a key), and said (the learner's own report). */
export interface DealResult { notes: { right: number; of: number }; card: { right: number; of: number }; did: { yes: number; of: number } }
export function dealResult(s: DealSession, d: Deal): DealResult {
  const asked = dealNotes(d, s.said, s.at), heard = (s.notes?.right ?? []).filter((_, i) => !(asked[i]!.at === s.at ? s.closing?.read : s.said.find(x => x.node === asked[i]!.at)?.read));
  return { notes: { right: heard.filter(Boolean).length, of: heard.length }, card: { right: s.card?.right.filter(Boolean).length ?? 0, of: s.card?.right.length ?? 0 },
    did: { yes: s.did?.filter(x => x === "yes").length ?? 0, of: s.did?.length ?? 0 } };
}
/** What the learner said, as far as it was written. */
export const dealOwnWords = (s: Pick<TalkState, "said">): string => s.said.map(x => x.text).filter(Boolean).join(" / ");

/* ---------- a set: the record and an unfinished run ---------- */
export function dealMissionResult(s: DealSession, set: DealSet, mode: DealMode): MissionResult {
  if (s.phase !== "done" || !s.notes || !s.card || !s.did) throw new TypeError("The talk is not finished");
  const r = dealResult(s, dealOf(set, mode));
  return { taskId: set.id, grammarTag: `dl ${mode === "check" ? "d7" : "run"} n:${r.notes.right}/${r.notes.of} f:${r.card.right}/${r.card.of} d:${r.did.yes}/${r.did.of}`,
    firstAnswer: s.notes.first.map(x => x || "—").join(" · "), firstCorrect: !s.notes.right.includes(false) && r.notes.of === s.notes.right.length && r.card.right === r.card.of,
    secondAnswer: "", repairCorrect: null, transferText: dealOwnWords(s) || "[said aloud]" };
}
/** Saves a finished talk: the mission record, and the talk itself as speaking that nobody has judged. */
export function completeDeal(state: LearnerState, s: DealSession, set: DealSet, mode: DealMode, now: Date = new Date()): LearnerState {
  const mission = dealMissionResult(s, set, mode), own = dealOwnWords(s), d = dealOf(set, mode), r = dealResult(s, d);
  let next = completeMission(state, mission, now);
  if (mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  if (s.way !== "written" || own) next = addDiagnostic(next, { skill: "speaking", taskId: d.id, status: "ungraded",
    response: `[talk with own facts; ${s.way === "aloud" ? "said aloud, not recorded here" : "in writing"}; own check: ${r.did.yes} of ${r.did.of}]${own ? ` ${own}` : ""}` }, now);
  return next;
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function dealOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: DealResult | null; check: DealResult | null } {
  const find = (kind: "run" | "d7"): DealResult | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^dl (run|d7) n:(\d+)\/(\d+) f:(\d+)\/(\d+) d:(\d+)\/(\d+)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) { const [n, no, f, fo, y, yo] = m.slice(2).map(Number) as [number, number, number, number, number, number]; return { notes: { right: n, of: no }, card: { right: f, of: fo }, did: { yes: y, of: yo } }; }
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/** What stands in the open fields. */
export interface DealInput { text: string; notes: string[]; card: (FactFate | "")[]; did: (CallDid | "")[] }
export const EMPTY_DEAL_INPUT: DealInput = { text: "", notes: [], card: [], did: [] };
export interface DealDraft { setId: string; mode: DealMode; reviews: number; events: DealEvent[]; input: DealInput; savedAt: string }
const EVENTS = ["BEGIN", "SAID", "WAY", "HEARD", "NOTES", "NOTES_AGAIN", "SKIP_AGAIN", "CARD", "LOOK", "CONTINUE"], LONGEST_RUN = 2 * DEAL_TURNS.max + 7;
export const goodDealInput = (x: DealInput | undefined): x is DealInput => !!x && typeof x === "object" && typeof x.text === "string" && x.text.length <= MAX_SAID &&
  Array.isArray(x.notes) && x.notes.length <= 4 && x.notes.every(v => typeof v === "string" && v.length <= MAX_NOTE) &&
  Array.isArray(x.card) && x.card.length <= 6 && x.card.every(v => v === "" || FACT_FATES.includes(v)) &&
  Array.isArray(x.did) && x.did.length <= DEAL_TURNS.max && x.did.every(v => ["", "yes", "partly", "no"].includes(v));
export const trimDealInput = (x: DealInput): DealInput => ({ text: x.text.slice(0, MAX_SAID), notes: x.notes.map(v => (v ?? "").slice(0, MAX_NOTE)), card: x.card.map(v => v ?? ""), did: x.did.map(v => v ?? "") });
export function replayDeal(d: Deal, events: unknown): DealSession | null {
  if (!Array.isArray(events) || events.length > LONGEST_RUN) return null;
  try {
    let s = createDeal(d);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as DealEvent).type))) return null;
      s = advanceDeal(s, d, e as DealEvent);
    }
    return s;
  } catch { return null; }
}
export function dealDraft(set: DealSet, mode: DealMode, reviews: number, events: DealEvent[], input: DealInput, now: Date = new Date()): DealDraft | null {
  const s = replayDeal(dealOf(set, mode), events);
  return !s || s.phase === "done" || events.length === 0 ? null : { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), input: trimDealInput(input), savedAt: now.toISOString() };
}
export function restoreDealDraft(raw: unknown, set: DealSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: DealDraft; session: DealSession } | null {
  const d = raw as DealDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || !goodDealInput(d.input) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayDeal(dealOf(set, mode), d.events);
  return session && session.phase !== "done" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: trimDealInput(d.input) }, session } : null;
}
