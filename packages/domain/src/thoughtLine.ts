/**
 * «Хід думки» (methods yki-constructive-alignment, graduated-task-sequencing, prompted-self-repair, spaced-retrieval in the
 * canonical 70-method registry; research/yki/26 §7). One opinion text in which the writer agrees, objects, tells a story and
 * hints. The published criteria say that a reader at level 4 sees how the things said in a text are connected and draws
 * conclusions from it, so every question asks for that and none for a detail that can be found by its word.
 *
 *   read     the text and five questions, one of each kind: what the writer wants to say in all, why something is told, what
 *            a word or thought refers to, what follows though it is not said, with what attitude it is said
 *   map      what does each paragraph do? One description is left over. Nothing is said yet about the five answers
 *   look     the map with its key, and the missed questions once more; still no key to them
 *   keys     every question with its key, reason and sentence
 *   own      the writer's position in own words and an own opinion, in Finnish — ungraded
 *   compare  a possible answer beside it
 *
 * Seven days later another text with the same five kinds of questions, without the map; the keys come after the last answer.
 *
 * Only first answers count; the map and the second look are a guided repair. No level is named.
 * Storage: the ordinary mission record under the set id, tag `ak run q:3>5/5 m:4/5 x:rt` (right at first and after the
 * second look; paragraphs placed right; the kinds missed at first), and the own answer as an ungraded writing sample.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { addDiagnostic, completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";
import { longEvidence, longText, longWordCount, type LongText } from "./longReading.ts";
import { mixedOrder } from "./media.ts";
import { validWordGlosses, type ReadingGloss } from "./reading.ts";

export const THOUGHT_KINDS = ["main", "role", "link", "infer", "tone"] as const;
export type ThoughtKind = typeof THOUGHT_KINDS[number];
const LETTER: Record<ThoughtKind, string> = { main: "m", role: "r", link: "l", infer: "i", tone: "t" };
export const THOUGHT_QUESTIONS = 5, THOUGHT_OPTIONS = 3;
const MAX_TEXT = 2000;

export interface ThoughtQuestion { kind: ThoughtKind; fi: string; options_fi: string[]; correct_index: number; why_uk: string; /** The sentence the answer rests on. */ evidence_fi: string }
/** What a paragraph does, and the words in it that show it. */
export interface ThoughtMove { uk: string; cue_fi: string; shows_uk: string }
export interface ThoughtText { title_fi: string; from_fi: string; scene_uk: string; paragraphs_fi: string[][]; questions: ThoughtQuestion[]; glosses: ReadingGloss[] }
export interface ThoughtFirst extends ThoughtText { /** One for each paragraph, in their order. */ moves: ThoughtMove[]; /** Fits no paragraph. */ extra_move_uk: string; own: { model_fi: string; need_uk: string[] } }
export interface ThoughtSet { id: string; skill: "reading"; level: string; title_uk: string; first: ThoughtFirst; delayed_check: ThoughtText }

export type ThoughtMode = "discover" | "check";
export type ThoughtPhase = "read" | "map" | "look" | "keys" | "own" | "compare" | "done";
export type ThoughtEvent =
  | { type: "READ"; answers: number[] }
  | { type: "MAP"; places: number[] }
  | { type: "LOOK"; answers: number[] }
  | { type: "OWN"; text: string }
  | { type: "CONTINUE" };
export interface ThoughtSession {
  setId: string; mode: ThoughtMode; phase: ThoughtPhase; preview: boolean;
  first: number[] | null;
  /** The description given to each paragraph, by its place in the bank (`moves.length`: the one that fits none). */
  map: number[] | null;
  /** After the second look; answers that were right at first stay as they were. */
  second: number[] | null;
  text: string | null;
}

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const finnish = (x: unknown): x is string => filled(x) && !/[а-яіїєґ]/i.test(x);
const wordsOf = (text: string): string[] => normalizeFinnish(text).match(/[\p{L}\p{N}]+(?:[-:’'][\p{L}\p{N}]+)*/gu) ?? [];
/** The text in the form the long texts are printed in. */
export const thoughtText = (t: ThoughtText): Pick<LongText, "title_fi" | "from_fi" | "blocks"> =>
  ({ title_fi: t.title_fi, from_fi: t.from_fi, blocks: t.paragraphs_fi.map(sentences_fi => ({ kind: "paragraph", sentences_fi })) });
export const thoughtWords = (t: ThoughtText): number => longWordCount(thoughtText(t));
export const thoughtPart = (set: ThoughtSet, mode: ThoughtMode): ThoughtText => mode === "check" ? set.delayed_check : set.first;
/** Question numbers (from 1) by the line of the printed text each answer rests on. */
export function thoughtMarks(t: ThoughtText): Map<number, number[]> {
  const out = new Map<number, number[]>();
  t.questions.forEach((q, i) => { const at = longEvidence(thoughtText(t), q); if (at) out.set(at.unit, [...out.get(at.unit) ?? [], i + 1]); });
  return out;
}
/** The longest run of words two sentences share. */
function shared(a: string, b: string): number {
  const x = wordsOf(a), y = wordsOf(b);
  let most = 0;
  for (let i = 0; i < x.length; i++) for (let j = 0; j < y.length; j++) { let n = 0; while (x[i + n] !== undefined && x[i + n] === y[j + n]) n++; most = Math.max(most, n); }
  return most;
}
export function thoughtTextProblems(t: ThoughtText): string[] {
  if (!t || ![t.title_fi, t.from_fi].every(finnish) || !filled(t.scene_uk) || !Array.isArray(t.paragraphs_fi) || t.paragraphs_fi.length < 4 || !t.paragraphs_fi.every(p => Array.isArray(p) && p.length > 0 && p.every(finnish))) return ["text"];
  const all = t.paragraphs_fi.flat(), bad: string[] = [];
  if (new Set(all).size !== all.length) bad.push("a sentence stands twice");
  if (!Array.isArray(t.glosses) || t.glosses.length === 0 || !validWordGlosses(t.glosses, longText(thoughtText(t)))) bad.push("glosses");
  if (t.questions?.length !== THOUGHT_QUESTIONS || THOUGHT_KINDS.some(k => t.questions.filter(q => q.kind === k).length !== 1)) return [...bad, "one question of each kind"];
  t.questions.forEach((q, i) => {
    const at = (x: string) => bad.push(`question ${i + 1}: ${x}`);
    if (!finnish(q.fi) || q.options_fi?.length !== THOUGHT_OPTIONS || !q.options_fi.every(finnish) || new Set(q.options_fi).size !== THOUGHT_OPTIONS || !filled(q.why_uk) || !Number.isInteger(q.correct_index) || q.correct_index < 0 || q.correct_index >= THOUGHT_OPTIONS) return at("fields");
    if (!all.includes(q.evidence_fi)) at("the evidence is not in the text");
    // The thought, not the words of the text: matching words must not be enough.
    if (q.options_fi.some(o => all.some(s => shared(o, s) >= 4))) at("copied from the text");
  });
  return bad;
}
export function thoughtSetProblems(s: ThoughtSet): string[] {
  if (!s || !/^ak-[a-z-]+$/.test(s.id ?? "") || s.skill !== "reading" || !filled(s.level) || !filled(s.title_uk)) return ["fields"];
  const bad = [...thoughtTextProblems(s.first), ...thoughtTextProblems(s.delayed_check).map(x => `check: ${x}`)];
  if (bad.length) return bad;
  const { first } = s, names = [...(first.moves ?? []).map(m => m.uk), first.extra_move_uk];
  if (first.moves?.length !== first.paragraphs_fi.length || !names.every(filled) || new Set(names).size !== names.length) return ["map"];
  first.moves.forEach((m, i) => { if (!finnish(m.cue_fi) || !filled(m.shows_uk) || first.paragraphs_fi[i]!.join(" ").split(m.cue_fi).length !== 2) bad.push(`map ${i + 1}: the words are not in the paragraph once`); });
  if (!first.own || !finnish(first.own.model_fi) || first.own.model_fi.length > MAX_TEXT || !Array.isArray(first.own.need_uk) || first.own.need_uk.length < 2 || !first.own.need_uk.every(filled)) bad.push("own answer");
  // M3-04: the check is another text.
  if (first.title_fi === s.delayed_check.title_fi || first.paragraphs_fi.flat().some(x => s.delayed_check.paragraphs_fi.flat().includes(x))) bad.push("the check repeats the first text");
  return bad;
}
export const validateThoughtSet = (s: ThoughtSet): boolean => thoughtSetProblems(s).length === 0;
/** The descriptions in the order they are shown; `index` is the place in the bank (the last one fits no paragraph). */
export const thoughtMoves = (set: ThoughtSet): { index: number; text_uk: string }[] =>
  mixedOrder(`${set.id}-map`, set.first.moves.length + 1).map(index => ({ index, text_uk: set.first.moves[index]?.uk ?? set.first.extra_move_uk }));

/* ---------- one run ---------- */
export function createThought(set: ThoughtSet, mode: ThoughtMode, opts: { reviewerPreview?: boolean } = {}): ThoughtSession {
  if (!validateThoughtSet(set)) throw new TypeError("Invalid set");
  return { setId: set.id, mode, phase: "read", preview: !!opts.reviewerPreview, first: null, map: null, second: null, text: null };
}
/** The questions answered wrong at first. */
export const thoughtMissed = (s: Pick<ThoughtSession, "first" | "mode">, set: ThoughtSet): number[] => thoughtPart(set, s.mode).questions.flatMap((q, i) => s.first && s.first[i] !== q.correct_index ? [i] : []);
function whole(answers: unknown, of: number, below: number): number[] {
  if (!Array.isArray(answers) || answers.length !== of || !answers.every(a => Number.isInteger(a) && a >= 0 && a < below)) throw new TypeError("One answer for each");
  return [...answers as number[]];
}
/** One step. Throws when an answer is missing or an event does not belong to the phase (given answers never change). */
export function advanceThought(s: ThoughtSession, set: ThoughtSet, ev: ThoughtEvent): ThoughtSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  switch (`${s.phase}:${ev.type}`) {
    case "read:READ": return { ...s, first: whole((ev as { answers: unknown }).answers, THOUGHT_QUESTIONS, THOUGHT_OPTIONS), phase: s.mode === "check" ? "keys" : "map" };
    case "map:MAP": {
      const map = whole((ev as { places: unknown }).places, set.first.moves.length, set.first.moves.length + 1);
      if (new Set(map).size !== map.length) throw new TypeError("A description belongs to one paragraph");
      return { ...s, map, phase: thoughtMissed(s, set).length > 0 ? "look" : "keys" };
    }
    case "look:LOOK": {
      const second = whole((ev as { answers: unknown }).answers, THOUGHT_QUESTIONS, THOUGHT_OPTIONS), missed = thoughtMissed(s, set);
      return { ...s, second: second.map((a, i) => missed.includes(i) ? a : s.first![i]!), phase: "keys" };
    }
    case "keys:CONTINUE": return { ...s, phase: s.mode === "check" ? "done" : "own" };
    case "own:OWN": {
      const text = String((ev as { text: unknown }).text ?? "").slice(0, MAX_TEXT).trim();
      if (wordsOf(text).length === 0) throw new Error("Empty answer");
      return { ...s, text, phase: "compare" };
    }
    case "compare:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

export interface ThoughtResult { first: number; second: number; of: number; /** Paragraphs placed right (null: no map in this run). */ map: { right: number; of: number } | null; missed: ThoughtKind[] }
export function thoughtResult(s: Pick<ThoughtSession, "mode" | "first" | "second" | "map">, set: ThoughtSet): ThoughtResult {
  const { questions } = thoughtPart(set, s.mode), right = (a: number[] | null) => questions.filter((q, i) => a?.[i] === q.correct_index).length;
  return { first: right(s.first), second: right(s.second ?? s.first), of: questions.length, map: s.map ? { right: s.map.filter((m, i) => m === i).length, of: s.map.length } : null,
    missed: thoughtMissed(s, set).map(i => questions[i]!.kind) };
}
const written = (t: ThoughtText, answers: readonly number[]): string => t.questions.map((q, i) => `${q.fi} — ${q.options_fi[answers[i]!]}`).join(" · ").slice(0, 900);
export function thoughtMissionResult(s: ThoughtSession, set: ThoughtSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.first) throw new TypeError("The run is not finished");
  const r = thoughtResult(s, set), part = thoughtPart(set, s.mode);
  return { taskId: set.id, grammarTag: `ak ${s.mode === "check" ? "d7" : "run"} q:${r.first}>${r.second}/${r.of} m:${r.map ? `${r.map.right}/${r.map.of}` : "-"} x:${r.missed.map(k => LETTER[k]).join("") || "-"}`,
    firstAnswer: written(part, s.first), firstCorrect: r.first === r.of, secondAnswer: s.second ? written(part, s.second) : "", repairCorrect: s.second ? r.second === r.of : null, transferText: s.text ?? "[no written answer]" };
}
/** Saves a finished run: the record, the own answer (first run) as an ungraded writing sample, and the return after 7 days. */
export function completeThought(state: LearnerState, s: ThoughtSession, set: ThoughtSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, thoughtMissionResult(s, set), now);
  if (s.mode === "check") return next;
  next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return addDiagnostic(next, { skill: "writing", taskId: `${set.id}-1`, status: "ungraded", response: s.text! }, now);
}
const TAG = /^ak (run|d7) q:(\d+)>(\d+)\/(\d+) m:(?:(\d+)\/(\d+)|-) x:([mrlit]+|-)$/;
function readTag(tag: string): { kind: "run" | "d7"; result: ThoughtResult } | null {
  const m = TAG.exec(tag);
  if (!m) return null;
  return { kind: m[1] as "run" | "d7", result: { first: +m[2]!, second: +m[3]!, of: +m[4]!, map: m[5] ? { right: +m[5], of: +m[6]! } : null, missed: THOUGHT_KINDS.filter(k => m[7]!.includes(LETTER[k])) } };
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function thoughtOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: ThoughtResult | null; check: ThoughtResult | null } {
  const find = (kind: "run" | "d7") => attempts.reduce<ThoughtResult | null>((got, a) => { const r = got || a.taskId !== setId ? null : readTag(a.grammarTag); return got ?? (r?.kind === kind ? r.result : null); }, null);
  return { run: find("run"), check: find("d7") };
}
/** First answers by kind of question over the texts still in the recent history: a count, not a diagnosis. */
export function thoughtByKind(attempts: LearnerState["attempts"]): { texts: number; right: Record<ThoughtKind, number> } {
  const runs = attempts.flatMap(a => { const r = a.taskId.startsWith("ak-") ? readTag(a.grammarTag) : null; return r ? [r.result] : []; });
  return { texts: runs.length, right: Object.fromEntries(THOUGHT_KINDS.map(k => [k, runs.filter(r => !r.missed.includes(k)).length])) as Record<ThoughtKind, number> };
}

/* ---------- an unfinished run ---------- */
/** What stands in the open fields. */
export interface ThoughtInput { answers: (number | null)[]; places: (number | null)[]; text: string }
export const emptyThoughtInput = (set: ThoughtSet): ThoughtInput => ({ answers: Array<null>(THOUGHT_QUESTIONS).fill(null), places: set.first.moves.map(() => null), text: "" });
export interface ThoughtDraft { setId: string; mode: ThoughtMode; reviews: number; events: ThoughtEvent[]; input: ThoughtInput; savedAt: string }
const EVENTS = ["READ", "MAP", "LOOK", "OWN", "CONTINUE"], MAX_EVENTS = 6;
const open = (xs: unknown, of: number, below: number) => Array.isArray(xs) && xs.length === of && xs.every(x => x === null || (Number.isInteger(x) && x >= 0 && x < below));
const goodInput = (x: ThoughtInput | undefined, set: ThoughtSet): x is ThoughtInput => !!x && typeof x === "object" && typeof x.text === "string" && x.text.length <= MAX_TEXT &&
  open(x.answers, THOUGHT_QUESTIONS, THOUGHT_OPTIONS) && open(x.places, set.first.moves.length, set.first.moves.length + 1);
export function replayThought(set: ThoughtSet, mode: ThoughtMode, events: unknown): ThoughtSession | null {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) return null;
  try {
    let s = createThought(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as ThoughtEvent).type))) return null;
      s = advanceThought(s, set, e as ThoughtEvent);
    }
    return s;
  } catch { return null; }
}
/** A run worth keeping: past the first step, or with something answered in it. */
export function thoughtDraft(set: ThoughtSet, mode: ThoughtMode, reviews: number, events: ThoughtEvent[], input: ThoughtInput, now: Date = new Date()): ThoughtDraft | null {
  const s = replayThought(set, mode, events);
  if (!s || s.phase === "done" || (events.length === 0 && input.answers.every(a => a === null))) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), input: { answers: [...input.answers], places: [...input.places], text: input.text.slice(0, MAX_TEXT) }, savedAt: now.toISOString() };
}
export function restoreThoughtDraft(raw: unknown, set: ThoughtSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: ThoughtDraft; session: ThoughtSession } | null {
  const d = raw as ThoughtDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0) || !goodInput(d.input, set)) return null;
  const session = replayThought(set, mode, d.events);
  return session && session.phase !== "done" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: { answers: [...d.input.answers], places: [...d.input.places], text: d.input.text } }, session } : null;
}
