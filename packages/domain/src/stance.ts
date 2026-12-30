/**
 * «Ставлення й натяк» (methods evidence-guided-listening, yki-constructive-alignment, graduated-task-sequencing,
 * spaced-retrieval; research/yki №26 §7): longer unscripted talk of native speakers, where the words alone do not say
 * everything — a joke that praises, a modest «no», a complaint made small. For the step above level 3 of the listening part.
 *
 *   listen   the questions are read first, without options; one listening from beginning to end
 *   ask      three answers — what the talk is about, how the speaker sees it, why or what is hinted — frozen
 *   again    the passage in parts, as often as wanted: in which part is the attitude heard? Now the answers may be changed
 *   key      the keys, the words that give the attitude away and what each of them does, the text
 *   own      in Finnish, in own words: what the speaker thinks and why
 *   compare  a possible answer beside the own one, and what an answer has to have in it
 *
 * Seven days later another speaker: the same three questions, one listening, the key at the end.
 *
 * How the speaker sees it is counted apart from the rest: it is the thing trained here. Own Finnish is never graded.
 *
 * Evidence limits: studies of other languages found hints and irony the last thing learners understand, and that teaching
 * helps with some of them; nothing of that is measured for Finnish or for this app. The public description of level 4 that
 * was read speaks of tempo, topics and lost details — it does not name attitude, and nothing here claims that it does.
 *
 * Storage: the ordinary mission record under the set id, tag `sn run q:1>2/3 s:0>1 p:1` or `sn d7 q:2/3 s:1`.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";
import type { ReadingGloss } from "./reading.ts";

/** What is asked, in this order; the second one is what the exercise is about. */
export const STANCE_KINDS = ["gist", "stance", "reason"] as const;
export type StanceKind = (typeof STANCE_KINDS)[number];
export const STANCE_AT = 1;
const OPTIONS = 3, MAX_OWN = 600, MIN_OWN_WORDS = 4;

export interface StanceQuestion { kind: StanceKind; fi: string; options_fi: string[]; correct_index: number; evidence_fi: string; why_uk: string }
/** A piece of the passage, in seconds of the clip; the pieces follow one another and together are the whole text. */
export interface StancePart { from: number; to: number; text_fi: string }
/** Words of the talk that give the attitude away, and what they do. */
export interface StanceCue { fi: string; shows_uk: string }
export interface StanceClip {
  id: string; audio: string; seconds: number; /** Who speaks and about what; never how. */ scene_uk: string; parts: StancePart[]; questions: StanceQuestion[];
  /** The part — or parts — where the attitude is heard best. */ place: { right: number[]; why_uk: string }; cues: StanceCue[];
  /** A possible answer to «what does the speaker think, and why», and what an answer has to have in it. */ view_fi: string; need_uk: string[]; glosses: ReadingGloss[];
}
export interface StanceSet { id: string; level: string; topic: string; title_uk: string; /** What kind of hint to listen for, shown with the key. */ rule_uk: string; main: StanceClip; delayed_check: { clip: StanceClip } }

export type StanceMode = "discover" | "check";
export type StancePhase = "listen" | "ask" | "again" | "key" | "own" | "compare" | "done";
export type StanceEvent = { type: "HEARD" } | { type: "ANSWER"; options: number[] } | { type: "AGAIN"; place: number; options: number[] } | { type: "WRITE"; text: string } | { type: "CONTINUE" };
export interface StanceSession { setId: string; mode: StanceMode; phase: StancePhase; preview: boolean; first: number[] | null; second: number[] | null; place: number | null; own: string | null }

const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const finnish = (x: unknown): x is string => filled(x) && !/[а-яіїєґ]/i.test(x);
export const stanceText = (c: Pick<StanceClip, "parts">): string => c.parts.map(p => p.text_fi).join(" ");
export const stanceClip = (set: StanceSet, mode: StanceMode): StanceClip => mode === "check" ? set.delayed_check.clip : set.main;
const wordsOf = (s: string) => normalizeFinnish(s).match(/[\p{L}\p{N}]+/gu)?.length ?? 0;

export function validateStanceClip(c: StanceClip): boolean {
  if (!c || !filled(c.id) || !filled(c.audio) || !(c.seconds > 5) || !filled(c.scene_uk) || !finnish(c.view_fi)) return false;
  if (!Array.isArray(c.parts) || c.parts.length < 3 || c.parts.length > 5 || !c.parts.every((p, i) => finnish(p.text_fi) && p.to > p.from && p.from >= (i === 0 ? 0 : c.parts[i - 1]!.to - .001) && p.to <= c.seconds + .05)) return false;
  const text = stanceText(c), says = (x: unknown) => finnish(x) && text.includes(x);
  return Array.isArray(c.questions) && c.questions.length === STANCE_KINDS.length && c.questions.every((q, i) => q.kind === STANCE_KINDS[i] && finnish(q.fi) && filled(q.why_uk) && says(q.evidence_fi) &&
      Array.isArray(q.options_fi) && q.options_fi.length === OPTIONS && new Set(q.options_fi).size === OPTIONS && q.options_fi.every(finnish) && Number.isInteger(q.correct_index) && q.correct_index >= 0 && q.correct_index < OPTIONS) &&
    !!c.place && filled(c.place.why_uk) && Array.isArray(c.place.right) && c.place.right.length > 0 && c.place.right.length < c.parts.length && new Set(c.place.right).size === c.place.right.length && c.place.right.every(i => Number.isInteger(i) && i >= 0 && i < c.parts.length) &&
    Array.isArray(c.cues) && c.cues.length >= 2 && c.cues.length <= 4 && c.cues.every(x => says(x.fi) && filled(x.shows_uk)) &&
    // A place that is right has a cue in it: the learner is never told «here» without words that show it.
    c.place.right.every(i => c.cues.some(x => c.parts[i]!.text_fi.includes(x.fi))) &&
    Array.isArray(c.need_uk) && c.need_uk.length >= 2 && c.need_uk.length <= 3 && c.need_uk.every(filled) && Array.isArray(c.glosses);
}
export function validateStanceSet(s: StanceSet): boolean {
  return !!s && /^sn-[a-z-]+$/.test(s.id ?? "") && [s.level, s.topic, s.title_uk, s.rule_uk].every(filled) && validateStanceClip(s.main) && validateStanceClip(s.delayed_check?.clip) &&
    s.main.id !== s.delayed_check.clip.id && s.main.audio !== s.delayed_check.clip.audio;
}

export function createStance(set: StanceSet, mode: StanceMode, opts: { reviewerPreview?: boolean } = {}): StanceSession {
  if (!validateStanceSet(set)) throw new TypeError("Invalid attitude set");
  return { setId: set.id, mode, phase: "listen", preview: !!opts.reviewerPreview, first: null, second: null, place: null, own: null };
}
/** One step. Throws when something is missing, or when an event does not belong to the phase (given answers never change). */
export function advanceStance(s: StanceSession, set: StanceSet, ev: StanceEvent): StanceSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const clip = stanceClip(set, s.mode), check = s.mode === "check";
  const read = (options: unknown): number[] => {
    if (!Array.isArray(options) || options.length !== clip.questions.length || !options.every(o => Number.isInteger(o) && o >= 0 && o < OPTIONS)) throw new RangeError("Every question needs an answer");
    return [...options];
  };
  switch (`${s.phase}:${ev.type}`) {
    case "listen:HEARD": return { ...s, phase: "ask" };
    case "ask:ANSWER": return { ...s, first: read((ev as { options: number[] }).options), phase: check ? "key" : "again" };
    case "again:AGAIN": {
      const { place, options } = ev as Extract<StanceEvent, { type: "AGAIN" }>;
      if (!Number.isInteger(place) || place < 0 || place >= clip.parts.length) throw new RangeError("One part of the passage");
      return { ...s, place, second: read(options), phase: "key" };
    }
    case "key:CONTINUE": return { ...s, phase: check ? "done" : "own" };
    case "own:WRITE": {
      const own = String((ev as { text: string }).text ?? "").slice(0, MAX_OWN).trim();
      if (!stanceEnough(own)) throw new RangeError("A few words of one's own");
      return { ...s, own, phase: "compare" };
    }
    case "compare:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}
/** Enough words to compare with anything. */
export const stanceEnough = (text: string): boolean => wordsOf(text) >= MIN_OWN_WORDS;

/** All three answers, and apart from them the one about the attitude; `place`: found where it is heard (null in the check). */
export interface StanceResult { questions: { first: number; second: number; of: number }; stance: { first: boolean; second: boolean }; place: boolean | null }
export function stanceResult(s: Pick<StanceSession, "mode" | "first" | "second" | "place">, set: StanceSet): StanceResult {
  const clip = stanceClip(set, s.mode), ok = (a: number[] | null, i: number) => a?.[i] === clip.questions[i]!.correct_index, second = s.second ?? s.first;
  const right = (a: number[] | null) => clip.questions.filter((_, i) => ok(a, i)).length;
  return { questions: { first: right(s.first), second: right(second), of: clip.questions.length }, stance: { first: ok(s.first, STANCE_AT), second: ok(second, STANCE_AT) },
    place: s.mode === "check" || s.place === null ? null : clip.place.right.includes(s.place) };
}
export function stanceMissionResult(s: StanceSession, set: StanceSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.first) throw new TypeError("The run is not finished");
  const r = stanceResult(s, set), qs = stanceClip(set, s.mode).questions, said = (a: number[]) => a.map((o, i) => qs[i]!.options_fi[o]).join(" · "), n = (b: boolean) => b ? 1 : 0;
  return { taskId: set.id, firstAnswer: said(s.first), firstCorrect: r.questions.first === r.questions.of,
    grammarTag: s.mode === "check" ? `sn d7 q:${r.questions.first}/${r.questions.of} s:${n(r.stance.first)}`
      : `sn run q:${r.questions.first}>${r.questions.second}/${r.questions.of} s:${n(r.stance.first)}>${n(r.stance.second)} p:${n(!!r.place)}`,
    secondAnswer: s.second ? said(s.second) : "", repairCorrect: s.second ? r.questions.second === r.questions.of : null, transferText: s.own ?? "[no written answer]" };
}
/** Saves a finished run; the first run brings the set back with another speaker after 7 days, however it went. */
export function completeStance(state: LearnerState, s: StanceSession, set: StanceSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, stanceMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}
/** The two runs still in the recent history (null: not answered, or the record has left it). */
export function stanceOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: StanceResult | null; check: StanceResult | null } {
  const out: { run: StanceResult | null; check: StanceResult | null } = { run: null, check: null };
  for (const a of attempts) {
    if (a.taskId !== setId) continue;
    const run = /^sn run q:(\d+)>(\d+)\/(\d+) s:([01])>([01]) p:([01])$/.exec(a.grammarTag)?.slice(1).map(Number);
    const d7 = /^sn d7 q:(\d+)\/(\d+) s:([01])$/.exec(a.grammarTag)?.slice(1).map(Number);
    if (run) out.run = { questions: { first: run[0]!, second: run[1]!, of: run[2]! }, stance: { first: run[3] === 1, second: run[4] === 1 }, place: run[5] === 1 };
    if (d7 && !out.check) out.check = { questions: { first: d7[0]!, second: d7[0]!, of: d7[1]! }, stance: { first: d7[2] === 1, second: d7[2] === 1 }, place: null };
  }
  return out;
}

/** What stands unsent on the screen. */
export interface StanceInput { options: (number | null)[]; place: number | null; text: string }
export const emptyStanceInput = (): StanceInput => ({ options: STANCE_KINDS.map(() => null), place: null, text: "" });
const copyInput = (i: StanceInput): StanceInput => ({ options: [...i.options], place: i.place, text: i.text.slice(0, MAX_OWN) });
/** An unfinished learner run kept on this device: the learner's own events, replayed on restore (as in guided discovery). */
export interface StanceDraft { setId: string; mode: StanceMode; reviews: number; events: StanceEvent[]; input: StanceInput; savedAt: string }
const EVENTS = ["HEARD", "ANSWER", "AGAIN", "WRITE", "CONTINUE"], MAX_EVENTS = 7;
export function replayStance(set: StanceSet, mode: StanceMode, events: unknown): StanceSession | null {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) return null;
  try {
    let s = createStance(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as StanceEvent).type))) return null;
      s = advanceStance(s, set, e as StanceEvent);
    }
    return s;
  } catch { return null; }
}
const goodInput = (x: unknown, clip: StanceClip): x is StanceInput => {
  const i = x as StanceInput | null;
  return !!i && typeof i === "object" && typeof i.text === "string" && i.text.length <= MAX_OWN && Array.isArray(i.options) && i.options.length === clip.questions.length &&
    i.options.every(o => o === null || (Number.isInteger(o) && o >= 0 && o < OPTIONS)) && (i.place === null || (Number.isInteger(i.place) && i.place >= 0 && i.place < clip.parts.length));
};
/** A run worth keeping: heard to its end at least once. */
export function stanceDraft(set: StanceSet, mode: StanceMode, reviews: number, events: StanceEvent[], input: StanceInput, now: Date = new Date()): StanceDraft | null {
  const s = replayStance(set, mode, events);
  return !s || s.phase === "done" || events.length === 0 ? null : { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), input: copyInput(input), savedAt: now.toISOString() };
}
export function restoreStanceDraft(raw: unknown, set: StanceSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: StanceDraft; session: StanceSession } | null {
  const d = raw as StanceDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0) || !goodInput(d.input, stanceClip(set, mode))) return null;
  const session = replayStance(set, mode, d.events);
  if (!session || session.phase === "done" || d.events.length === 0) return null;
  return { draft: { ...d, events: d.events.map(e => ({ ...e })), input: copyInput(d.input) }, session };
}
