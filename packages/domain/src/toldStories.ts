/**
 * «Розкажи, як було» (methods yki-constructive-alignment, explicit-context-grammar, task-repetition-transfer, pre-task-planning,
 * contrast-uk-fi, spaced-retrieval): telling what happened (kertominen). One set per life theme.
 *
 * First run: a told story is heard and its five events are put in the order they happened; the story itself goes back in
 * time, so the order it is told in is never the answer. Then four gaps, where the meaning decides the past tense. Then the
 * learner's own story on another topic, with a few key words if wanted, and once more for another listener. Seven days
 * later: a new story of the learner's own first, without plan or phrases, then three new gaps.
 *
 * The first order and the first forms are frozen. A miss gets one more try with what the answer itself shows (the meaning
 * the written tense would have had, the auxiliary, the dots), never the key. The own story is not judged by the program:
 * no level, no score, no recognition of speech.
 *
 * Storage: the ordinary mission record under the set id, tag `ta run o:1 t:3/4`.
 */
import { briefSentences, sentenceOf } from "./briefs.ts";
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

export const STORY_EVENTS = 5;
export const TENSES_IN_SET = 4;
export const TENSES_IN_CHECK = 3;
export const PLAN_FIELDS = 4;
const MAX_FORM = 120, MAX_PLAN = 200, MAX_TOLD = 1600;

export const PAST_TENSES = ["imperfekti", "perfekti", "pluskvamperfekti"] as const;
export type PastTense = (typeof PAST_TENSES)[number];
/** What the sentence says about time; it alone decides the tense. */
export const TENSE_OF_SENSE = Object.freeze({ still: "perfekti", so_far: "perfekti", not_yet: "perfekti", then: "imperfekti", closed: "imperfekti", before: "pluskvamperfekti" } as const);
export type TimeSense = keyof typeof TENSE_OF_SENSE;
export interface TenseGap {
  id: string; sense: TimeSense; context_uk: string; before_fi: string; after_fi: string; verb_fi: string;
  forms_fi: Record<PastTense, string>; /** Other ways to write the key. */ accepted_fi: string[]; why_uk: string;
}
export interface StoryEvent { fi: string; /** The words of the story that say it. */ evidence_fi: string }
export interface ToldStory {
  id: string; teller_fi: string; situation_uk: string; text_fi: string; translation_uk: string;
  /** In the order things happened, which is not the order they are told in. */ events: StoryEvent[];
  /** The places of the events on the screen. */ shown: number[];
  /** The words that show time. */ links_fi: string[];
}
export interface ToldSet {
  id: string; level: string; place: string; title_uk: string; story: ToldStory; tenses: TenseGap[]; own_fi: string; own_uk: string; again_uk: string;
  delayed_check: { tenses: TenseGap[]; own_fi: string; own_uk: string };
}
export type ToldMode = "discover" | "check";
export type ToldPhase = "order" | "orderAgain" | "story" | "tenses" | "tensesAgain" | "forms" | "plan" | "tell" | "again" | "done";
export interface Told { answer: string; aloud: boolean }
export type ToldEvent =
  | { type: "ORDER"; order: number[] }
  | { type: "ORDER_AGAIN"; order: number[] }
  | { type: "TENSES"; answers: string[] }
  | { type: "TENSES_AGAIN"; answers: (string | null)[] }
  | { type: "SKIP_AGAIN" }
  | { type: "CONTINUE" }
  | { type: "PLAN"; plan: string[] }
  | { type: "TELL"; answer: string; aloud?: boolean };
export interface ToldSession {
  setId: string; mode: ToldMode; phase: ToldPhase; preview: boolean;
  order: { first: number[]; right: boolean; again: number[] | null; againRight: boolean | null } | null;
  tenses: { first: string[]; right: boolean[]; again: (string | null)[] | null; againRight: (boolean | null)[] | null } | null;
  plan: string[]; told: Told | null; toldAgain: Told | null;
}

/* ---------- the order of events ---------- */
const isOrder = (x: unknown): x is number[] => Array.isArray(x) && x.length === STORY_EVENTS && [...x].sort().every((v, i) => v === i);
const inTime = (x: readonly number[]) => x.every((v, i) => v === i);
/** The events in the order the story tells them. */
export const toldOrder = (s: Pick<ToldStory, "text_fi" | "events">): number[] => s.events.map((_, i) => i).sort((a, b) => s.text_fi.indexOf(s.events[a]!.evidence_fi) - s.text_fi.indexOf(s.events[b]!.evidence_fi));
/** The fewest events that have to move for the order to be right; of equals, those the story tells out of their turn. */
export function outOfPlace(order: readonly number[], story: Pick<ToldStory, "text_fi" | "events">): number[] {
  const told = toldOrder(story), back = new Set(told.filter((e, i) => told.slice(0, i).some(x => x > e)));
  let best: number[] = [], bestBack = Infinity;
  for (let mask = 0; mask < 1 << order.length; mask++) {
    const kept = order.filter((_, i) => mask & (1 << i));
    if (!kept.every((v, i) => i === 0 || kept[i - 1]! < v)) continue;
    const backs = kept.filter(e => back.has(e)).length;
    if (kept.length > best.length || (kept.length === best.length && backs < bestBack)) { best = kept; bestBack = backs; }
  }
  return order.filter(e => !best.includes(e)).sort((a, b) => told.indexOf(a) - told.indexOf(b));
}

/* ---------- the tense a meaning asks for ---------- */
export const tenseKey = (g: TenseGap): string => g.forms_fi[TENSE_OF_SENSE[g.sense]];
/** The form alone, or the whole sentence written out. */
const written = (g: TenseGap, x: unknown): string => {
  const said = normalizeFinnish(String(x ?? "").slice(0, MAX_FORM)), before = normalizeFinnish(g.before_fi), after = normalizeFinnish(g.after_fi);
  const form = before && said.startsWith(`${before} `) && (!after || said.endsWith(after)) ? said.slice(before.length, after ? -after.length : undefined).trim() : said;
  // «on jo asunut», «oli lähtenyt jo»: «already» belongs to a compound past and is no other form. After a negation or beside «vasta» it would be wrong.
  const words = form.split(" "), at = words.indexOf("jo");
  return at > 0 && words.length > 2 && !words[0]!.startsWith("ei") && !/(^|\s)(jo|vasta)(\s|$)/.test(`${before} ${after}`) ? words.filter((_, i) => i !== at).join(" ") : form;
};
export const checkTense = (g: TenseGap, x: unknown): boolean => { const said = written(g, x); return [tenseKey(g), ...g.accepted_fi].some(k => normalizeFinnish(k) === said); };
/** What a missed form itself shows: another past tense, only the dots, only the auxiliary, only the main verb; null when none of these. */
export type TenseSlip = "empty" | PastTense | "dots" | "aux" | "main" | null;
export function tenseSlip(g: TenseGap, x: unknown): TenseSlip {
  const said = written(g, x);
  if (!said) return "empty";
  if (checkTense(g, x)) return null;
  const other = PAST_TENSES.find(t => normalizeFinnish(g.forms_fi[t]) === said);
  if (other) return other;
  const fold = (s: string) => normalizeFinnish(s).replace(/[äå]/g, "a").replace(/ö/g, "o"), keys = [tenseKey(g), ...g.accepted_fi].map(normalizeFinnish);
  if (keys.some(k => fold(k) === fold(said))) return "dots";
  const split = (s: string): [string, string] => { const w = s.split(" "); return [w.slice(0, -1).join(" "), w[w.length - 1]!]; };
  const [aux, main] = split(said);
  if (TENSE_OF_SENSE[g.sense] !== "imperfekti") for (const k of keys) {
    const [a, m] = split(k);
    if (m === main) return "aux";
    if (a === aux) return "main";
  }
  return null;
}

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const once = (text: string, part: string) => filled(part) && text.split(part).length === 2;
const validGap = (g: TenseGap): boolean => !!g && [g.id, g.context_uk, g.verb_fi, g.why_uk].every(filled) && typeof g.before_fi === "string" && typeof g.after_fi === "string" && filled(g.before_fi + g.after_fi) &&
  Object.hasOwn(TENSE_OF_SENSE, g.sense) && PAST_TENSES.every(t => filled(g.forms_fi?.[t])) && new Set(PAST_TENSES.map(t => normalizeFinnish(g.forms_fi[t]))).size === 3 &&
  Array.isArray(g.accepted_fi) && g.accepted_fi.every(filled) && !PAST_TENSES.some(t => t !== TENSE_OF_SENSE[g.sense] && g.accepted_fi.some(k => normalizeFinnish(k) === normalizeFinnish(g.forms_fi[t])));
const validStory = (s: ToldStory): boolean => !!s && [s.id, s.teller_fi, s.situation_uk, s.text_fi, s.translation_uk].every(filled) && !/\d/.test(s.text_fi) &&
  s.events?.length === STORY_EVENTS && s.events.every(e => filled(e.fi) && once(s.text_fi, e.evidence_fi) && sentenceOf(s, e.evidence_fi) >= 0) &&
  !inTime(toldOrder(s)) && isOrder(s.shown) && !inTime(s.shown) && s.shown.join() !== toldOrder(s).join() &&           // neither the screen nor the telling gives the order away
  Array.isArray(s.links_fi) && s.links_fi.length >= 3 && s.links_fi.every(l => filled(l) && s.text_fi.includes(l));
export function validateToldSet(s: ToldSet): boolean {
  if (!s || !/^ta-[a-z]+$/.test(s.id ?? "") || ![s.level, s.place, s.title_uk, s.own_fi, s.own_uk, s.again_uk, s.delayed_check?.own_fi, s.delayed_check?.own_uk].every(filled)) return false;
  if (!validStory(s.story) || s.tenses?.length !== TENSES_IN_SET || s.delayed_check.tenses?.length !== TENSES_IN_CHECK) return false;
  const all = [...s.tenses, ...s.delayed_check.tenses];
  // Each run asks for all three tenses, so no run can be answered by one habit.
  return all.every(validGap) && new Set(all.map(g => g.id)).size === all.length && s.own_fi !== s.delayed_check.own_fi &&
    [s.tenses, s.delayed_check.tenses].every(run => new Set(run.map(g => TENSE_OF_SENSE[g.sense])).size === 3);
}
export const tensesOf = (set: ToldSet, mode: ToldMode): TenseGap[] => mode === "check" ? set.delayed_check.tenses : set.tenses;
export const storySentences = (s: Pick<ToldStory, "text_fi">) => briefSentences(s.text_fi);

/* ---------- one run ---------- */
export function createTold(set: ToldSet, mode: ToldMode, opts: { reviewerPreview?: boolean } = {}): ToldSession {
  if (!validateToldSet(set)) throw new TypeError("Invalid set of told stories");
  // A week later the own story comes first: nothing on the page has reminded of a form yet.
  return { setId: set.id, mode, phase: mode === "check" ? "tell" : "order", preview: !!opts.reviewerPreview, order: null, tenses: null, plan: [], told: null, toldAgain: null };
}
/** One step. Throws when something is missing, or when an event does not belong to the phase (first answers never change). */
export function advanceTold(s: ToldSession, set: ToldSet, ev: ToldEvent): ToldSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const gaps = tensesOf(set, s.mode), check = s.mode === "check";
  const form = (x: unknown) => String(x ?? "").slice(0, MAX_FORM).trim();
  switch (`${s.phase}:${ev.type}`) {
    case "order:ORDER": {
      const { order } = ev as Extract<ToldEvent, { type: "ORDER" }>;
      if (!isOrder(order)) throw new RangeError("Every event once");
      return { ...s, order: { first: [...order], right: inTime(order), again: null, againRight: null }, phase: inTime(order) ? "story" : "orderAgain" };
    }
    case "orderAgain:ORDER_AGAIN": {
      const { order } = ev as Extract<ToldEvent, { type: "ORDER_AGAIN" }>;
      if (!isOrder(order) || order.join() === s.order!.first.join()) throw new RangeError("Another order of every event");
      return { ...s, order: { ...s.order!, again: [...order], againRight: inTime(order) }, phase: "story" };
    }
    case "orderAgain:SKIP_AGAIN": return { ...s, phase: "story" };
    case "story:CONTINUE": return { ...s, phase: "tenses" };
    case "tenses:TENSES": {
      const { answers } = ev as Extract<ToldEvent, { type: "TENSES" }>;
      if (!Array.isArray(answers) || answers.length !== gaps.length) throw new TypeError("One field for each sentence");
      const first = answers.map(form), right = gaps.map((g, i) => checkTense(g, first[i]));      // an empty field says «I do not know»: honest, and a miss
      return { ...s, tenses: { first, right, again: null, againRight: null }, phase: check ? "done" : right.includes(false) ? "tensesAgain" : "forms" };
    }
    case "tensesAgain:TENSES_AGAIN": {
      const { answers } = ev as Extract<ToldEvent, { type: "TENSES_AGAIN" }>, t = s.tenses!, again = gaps.map((_, i) => t.right[i] ? null : form(answers?.[i]));
      return { ...s, tenses: { ...t, again, againRight: gaps.map((g, i) => again[i] === null ? null : checkTense(g, again[i])) }, phase: "forms" };
    }
    case "tensesAgain:SKIP_AGAIN": return { ...s, phase: "forms" };
    case "forms:CONTINUE": return { ...s, phase: "plan" };
    case "plan:PLAN": {
      const { plan } = ev as Extract<ToldEvent, { type: "PLAN" }>;                                // a few key words, or none: planning is offered, not required
      return { ...s, plan: Array.from({ length: PLAN_FIELDS }, (_, i) => String(plan?.[i] ?? "").slice(0, MAX_PLAN).trim()), phase: "tell" };
    }
    case "tell:TELL": case "again:TELL": {
      const { answer: typed, aloud } = ev as Extract<ToldEvent, { type: "TELL" }>, told: Told = { answer: String(typed ?? "").slice(0, MAX_TOLD).trim(), aloud: aloud === true };
      if (!told.answer && !told.aloud) throw new Error("Empty answer");                           // told aloud is enough; no sound is kept
      return s.phase === "again" ? { ...s, toldAgain: told, phase: "done" } : { ...s, told, phase: check ? "tenses" : "again" };
    }
    case "again:SKIP_AGAIN": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** The order (null in the check, which has none) and the right first forms, apart. */
export interface ToldResult { order: boolean | null; tenses: { right: number; of: number } }
export const toldResult = (s: Pick<ToldSession, "order" | "tenses">): ToldResult => ({ order: s.order ? s.order.right : null, tenses: { right: s.tenses?.right.filter(Boolean).length ?? 0, of: s.tenses?.right.length ?? 0 } });
/** The mission record of a finished learner run. Only first answers count; the own story is kept as written and never scored. */
export function toldMissionResult(s: ToldSession, set: ToldSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.told || !s.tenses) throw new TypeError("The run is not finished");
  const r = toldResult(s);
  return { taskId: set.id, grammarTag: s.mode === "check" ? `ta d7 t:${r.tenses.right}/${r.tenses.of}` : `ta run o:${r.order ? 1 : 0} t:${r.tenses.right}/${r.tenses.of}`,
    firstAnswer: s.tenses.first.map(x => x || "—").join(" · "), firstCorrect: r.order !== false && r.tenses.right === r.tenses.of,
    secondAnswer: "", repairCorrect: null, transferText: s.told.answer || "[said aloud]" };
}
/** Saves a finished run; the first run brings the set back for its check after 7 days. */
export function completeTold(state: LearnerState, s: ToldSession, set: ToldSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, toldMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}
/** The two runs still in the recent history (null: not done, or the record has left it), each with the story as it was written then. */
export function toldOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: (ToldResult & { told: string | null }) | null; check: (ToldResult & { told: string | null }) | null } {
  const find = (kind: "run" | "d7") => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^ta (run|d7)(?: o:([01]))? t:(\d+)\/(\d+)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { order: m[2] === undefined ? null : m[2] === "1", tenses: { right: Number(m[3]), of: Number(m[4]) }, told: a.transferText === "[said aloud]" ? null : a.transferText };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/* ---------- an unfinished run ---------- */
/** What stands in the open fields. */
export interface ToldInput { order: number[]; tenses: string[]; plan: string[]; told: string; /** The recording of this step really sounded: an answer chosen before it says nothing about that. */ heard?: true }
export interface ToldDraft { setId: string; mode: ToldMode; reviews: number; events: ToldEvent[]; input: ToldInput; savedAt: string }
const EVENTS = ["ORDER", "ORDER_AGAIN", "TENSES", "TENSES_AGAIN", "SKIP_AGAIN", "CONTINUE", "PLAN", "TELL"], LONGEST_RUN = 9;
const texts = (x: unknown, max: number, each: number) => Array.isArray(x) && x.length <= max && x.every(v => typeof v === "string" && v.length <= each);
const goodInput = (x: ToldInput | undefined): x is ToldInput => !!x && typeof x === "object" && Array.isArray(x.order) && x.order.length <= STORY_EVENTS && new Set(x.order).size === x.order.length &&
  x.order.every(v => Number.isInteger(v) && v >= 0 && v < STORY_EVENTS) && texts(x.tenses, TENSES_IN_SET, MAX_FORM) && texts(x.plan, PLAN_FIELDS, MAX_PLAN) && typeof x.told === "string" && x.told.length <= MAX_TOLD && (x.heard === undefined || x.heard === true);
export function replayTold(set: ToldSet, mode: ToldMode, events: unknown): ToldSession | null {
  if (!Array.isArray(events) || events.length > LONGEST_RUN) return null;
  try {
    let s = createTold(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as ToldEvent).type))) return null;
      s = advanceTold(s, set, e as ToldEvent);
    }
    return s;
  } catch { return null; }
}
export function toldDraft(set: ToldSet, mode: ToldMode, reviews: number, events: ToldEvent[], input: ToldInput, now: Date = new Date()): ToldDraft | null {
  const s = replayTold(set, mode, events), kept: ToldInput = { order: [...input.order], tenses: input.tenses.map(x => x.slice(0, MAX_FORM)), plan: input.plan.map(x => x.slice(0, MAX_PLAN)), told: input.told.slice(0, MAX_TOLD), ...(input.heard && { heard: true as const }) };
  const touched = events.length > 0 || kept.order.length > 0 || kept.told.trim() !== "";
  return !s || s.phase === "done" || !touched ? null : { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), input: kept, savedAt: now.toISOString() };
}
export function restoreToldDraft(raw: unknown, set: ToldSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: ToldDraft; session: ToldSession } | null {
  const d = raw as ToldDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || !goodInput(d.input) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayTold(set, mode, d.events);
  return session && session.phase !== "done" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: { ...d.input, order: [...d.input.order], tenses: [...d.input.tenses], plan: [...d.input.plan] } }, session } : null;
}
