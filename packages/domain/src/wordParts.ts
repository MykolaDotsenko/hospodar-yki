/**
 * «З чого складене слово» (methods chunk-learning, productive-paraphrasing, comprehensible-input in the canonical 70-method
 * registry; QL-01). Finnish texts are full of long compounds and derived words. The learner meets one in a sentence and
 * decides what it means there; the first answer is frozen. Only after a miss come its parts with their meanings, and one
 * more choice; then the key. Then the learner builds words from given parts, and writes an own text. Seven days later:
 * new words and new parts, all answered before any key or rule, so the check asks about the way of reading a word, not about
 * words remembered.
 *
 * A guess from parts can be wrong («käsiala» is not a palm), so the key always goes back to the sentence, and one set is
 * about exactly that. Understanding and building are kept as two results, never one score.
 *
 * Evidence limits (research #26 §14): teaching word parts helped mostly understanding, less the use of words; nothing found
 * was done with adult learners of Finnish. No learning effect of this app is claimed or measured.
 *
 * Storage: the ordinary grammar mission record under the set id, tag `wp run c:4/5 b:2/3`. The card counts the runs exactly
 * as for guided discovery.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

export const PARTS_WORDS = 5;
export const PARTS_BUILD = 3;
export const PARTS_CHECK_WORDS = 3;
export const PARTS_CHECK_BUILD = 2;
/** The rule stands with the key of this word (0-based): the first two are met without it. */
export const PARTS_RULE_AFTER = 1;
const MAX_TEXT = 1600, MAX_WORD = 60;

export interface WordPart { fi: string; uk: string }
export interface PartsWord {
  text_fi: string;
  /** The word as it stands in the sentence, and its dictionary form. */
  word_fi: string; base_fi: string;
  parts: WordPart[]; options_uk: string[]; correct_index: number; why_uk: string;
}
export interface PartsBuild {
  say_uk: string; from: WordPart[];
  /** A sentence with one gap the dictionary form fits. */
  prompt_fi: string; answer_fi: string; accepted_alternatives_fi: string[]; translation_uk: string; why_uk: string;
}
export interface PartsHalf { words: PartsWord[]; build: PartsBuild[]; own_prompt_uk: string }
export interface PartsSet extends PartsHalf {
  id: string; level: string; title_uk: string; focus_uk: string;
  /** The question to ask of such a word, shown after a miss; it never holds the answer. */
  cue_uk: string;
  /** What to check in a word that was built wrong; it never holds the answer. */
  build_cue_uk: string;
  rule_uk: string; delayed_check: PartsHalf;
}

export type PartsMode = "discover" | "check";
export type PartsPhase = "word" | "retry" | "word_key" | "build" | "repair" | "build_key" | "keys" | "own" | "done";
export type PartsEvent =
  | { type: "CHOOSE"; index: number }
  | { type: "CHOOSE_AGAIN"; index: number }
  | { type: "SUBMIT_BUILD"; answer: string }
  | { type: "SUBMIT_REPAIR"; answer: string }
  | { type: "SKIP_REPAIR" }
  | { type: "CONTINUE" }
  | { type: "SUBMIT_OWN"; answer: string };
export interface PartsAnswer { index: number; correct: boolean; again: { index: number; correct: boolean } | null }
export interface BuildAnswer { answer: string; correct: boolean; repair: { answer: string; correct: boolean } | { skipped: true } | null }
export interface PartsSession {
  setId: string; mode: PartsMode; phase: PartsPhase; preview: boolean;
  /** One frozen first answer per word and per built word, in order; the second try beside it. */
  words: PartsAnswer[]; build: BuildAnswer[]; own: { answer: string } | null;
}

const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
/** Every dash a keyboard gives counts as the hyphen of a compound. */
const norm = (x: unknown) => normalizeFinnish(String(x ?? "").replace(/\s*[\u2010-\u2015\u2212]\s*/g, "-").replace(/\s*-\s*/g, "-")).replace(/[.!?]+$/, "");
export const partsHalf = (set: PartsSet, mode: PartsMode): PartsHalf => mode === "check" ? set.delayed_check : set;
export const checkBuild = (b: PartsBuild, answer: unknown): boolean => {
  const typed = norm(answer);
  return !!typed && [b.answer_fi, ...b.accepted_alternatives_fi].some(k => norm(k) === typed);
};
/** What the letters of a missed word show without giving it away: the right letters in two words, a missing or needless hyphen, dots, parts the other way round, two words where one was asked for. */
export type BuildSlip = "apart" | "hyphen" | "dots" | "order" | "two" | null;
export function buildSlip(b: PartsBuild, answer: unknown): BuildSlip {
  const typed = norm(answer), keys = [b.answer_fi, ...b.accepted_alternatives_fi].map(norm);
  if (!typed || keys.includes(typed)) return null;
  const bare = (s: string) => s.replace(/[\s-]+/g, ""), fold = (s: string) => s.replace(/[äå]/g, "a").replace(/ö/g, "o");
  if (/\s/.test(typed) && keys.some(k => bare(k) === bare(typed))) return "apart";
  if (keys.some(k => bare(k) === bare(typed))) return "hyphen";
  if (keys.some(k => fold(k) === fold(typed))) return "dots";
  if (b.from.length === 2 && bare(typed) === bare(norm(b.from[1]!.fi + b.from[0]!.fi))) return "order";
  return /\s/.test(typed) ? "two" : null;
}

const validParts = (ps: WordPart[] | undefined, min: number): boolean => Array.isArray(ps) && ps.length >= min && ps.length <= 3 && ps.every(p => filled(p.fi) && filled(p.uk));
const validWord = (w: PartsWord): boolean => !!w && filled(w.text_fi) && filled(w.word_fi) && filled(w.base_fi) && filled(w.why_uk) && validParts(w.parts, 2) &&
  w.text_fi.split(w.word_fi).length === 2 && Array.isArray(w.options_uk) && w.options_uk.length === 3 && w.options_uk.every(filled) && new Set(w.options_uk).size === 3 &&
  Number.isInteger(w.correct_index) && w.correct_index >= 0 && w.correct_index < 3;
const validBuild = (b: PartsBuild): boolean => !!b && filled(b.say_uk) && filled(b.answer_fi) && filled(b.translation_uk) && filled(b.why_uk) && validParts(b.from, 1) &&
  b.prompt_fi?.split("___").length === 2 && Array.isArray(b.accepted_alternatives_fi) && b.accepted_alternatives_fi.every(filled) &&
  // the word has to be made: no given part is the answer, and the sentence does not hold it
  !b.from.some(p => norm(p.fi) === norm(b.answer_fi)) && !norm(b.prompt_fi).includes(norm(b.answer_fi));
const validHalf = (p: PartsHalf | undefined, words: number, build: number): boolean =>
  !!p && p.words?.length === words && p.words.every(validWord) && p.build?.length === build && p.build.every(validBuild) && filled(p.own_prompt_uk);
export function validatePartsSet(s: PartsSet): boolean {
  if (!s || !/^wp-[a-z-]+$/.test(s.id ?? "") || ![s.level, s.title_uk, s.focus_uk, s.cue_uk, s.build_cue_uk, s.rule_uk].every(filled)) return false;
  if (!validHalf(s, PARTS_WORDS, PARTS_BUILD) || !validHalf(s.delayed_check, PARTS_CHECK_WORDS, PARTS_CHECK_BUILD)) return false;
  // The words of the check are new; and nothing still to be answered stands in the rule or a cue, else a first answer would be a copy.
  const all = [...s.words, ...s.delayed_check.words].map(w => norm(w.base_fi)), told = norm(`${s.rule_uk} ${s.cue_uk} ${s.build_cue_uk}`);
  const ahead = [...all.slice(PARTS_RULE_AFTER + 1), ...[...s.build, ...s.delayed_check.build].map(b => norm(b.answer_fi))];
  const shown = s.delayed_check.words.map(w => norm(w.text_fi)).join(" ");                    // the check shows its sentences before the words to build
  return new Set(all).size === all.length && !ahead.some(w => told.includes(w)) && !s.delayed_check.build.some(b => shown.includes(norm(b.answer_fi)));
}

export function createParts(set: PartsSet, mode: PartsMode, opts: { reviewerPreview?: boolean } = {}): PartsSession {
  if (!validatePartsSet(set)) throw new TypeError("Invalid word-parts set");
  return { setId: set.id, mode, phase: "word", preview: !!opts.reviewerPreview, words: [], build: [], own: null };
}
/** The word or the built word on screen: being answered, or (after a key) just answered. */
export const partsAt = (s: PartsSession): number =>
  s.phase === "word" ? s.words.length : s.phase === "retry" || s.phase === "word_key" ? s.words.length - 1 : s.phase === "build" ? s.build.length : s.build.length - 1;

/** One step. Throws on an empty answer or an event that does not belong to the phase (first answers never change). */
export function advanceParts(s: PartsSession, set: PartsSet, ev: PartsEvent): PartsSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const { words, build } = partsHalf(set, s.mode), check = s.mode === "check";
  const own = (max: number) => {
    const answer = String((ev as { answer?: unknown }).answer ?? "").slice(0, max).trim();
    if (!answer) throw new Error("Empty answer");
    return answer;
  };
  const picked = (w: PartsWord) => {
    const { index } = ev as { index: number };
    if (!(Number.isInteger(index) && index >= 0 && index < w.options_uk.length)) throw new RangeError("No such option");
    return { index, correct: index === w.correct_index };
  };
  switch (`${s.phase}:${ev.type}`) {
    case "word:CHOOSE": {
      const a = picked(words[s.words.length]!), answered: PartsAnswer[] = [...s.words, { ...a, again: null }];
      // The check keeps every key back until the last word is built: a key would teach the next one.
      return { ...s, words: answered, phase: check ? (answered.length < words.length ? "word" : "build") : a.correct ? "word_key" : "retry" };
    }
    case "retry:CHOOSE_AGAIN": {
      const last = s.words[s.words.length - 1]!, again = picked(words[s.words.length - 1]!);
      if (again.index === last.index) throw new RangeError("The same option again");
      return { ...s, words: [...s.words.slice(0, -1), { ...last, again }], phase: "word_key" };
    }
    case "word_key:CONTINUE": return { ...s, phase: s.words.length < words.length ? "word" : "build" };
    case "build:SUBMIT_BUILD": {
      const answer = own(MAX_WORD), correct = checkBuild(build[s.build.length]!, answer), built: BuildAnswer[] = [...s.build, { answer, correct, repair: null }];
      return { ...s, build: built, phase: check ? (built.length < build.length ? "build" : "keys") : correct ? "build_key" : "repair" };
    }
    case "repair:SUBMIT_REPAIR": {
      const answer = own(MAX_WORD), last = s.build[s.build.length - 1]!;
      return { ...s, phase: "build_key", build: [...s.build.slice(0, -1), { ...last, repair: { answer, correct: checkBuild(build[s.build.length - 1]!, answer) } }] };
    }
    case "repair:SKIP_REPAIR": return { ...s, phase: "build_key", build: [...s.build.slice(0, -1), { ...s.build[s.build.length - 1]!, repair: { skipped: true } }] };
    case "build_key:CONTINUE": return { ...s, phase: s.build.length < build.length ? "build" : "own" };
    case "keys:CONTINUE": return { ...s, phase: "own" };
    case "own:SUBMIT_OWN": return { ...s, phase: "done", own: { answer: own(MAX_TEXT) } };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** Right first answers, understanding and building apart. */
export interface PartsResult { words: { right: number; of: number }; build: { right: number; of: number } }
export const partsResult = (s: Pick<PartsSession, "words" | "build">): PartsResult => ({
  words: { right: s.words.filter(a => a.correct).length, of: s.words.length }, build: { right: s.build.filter(a => a.correct).length, of: s.build.length } });

/** The mission record of a finished learner run. Only first answers count; the second tries stay out of it. */
export function partsMissionResult(s: PartsSession, set: PartsSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.own) throw new TypeError("The run is not finished");
  const r = partsResult(s);
  return { taskId: set.id, grammarTag: `wp ${s.mode === "check" ? "d7" : "run"} c:${r.words.right}/${r.words.of} b:${r.build.right}/${r.build.of}`,
    firstAnswer: s.build.map(a => a.answer).join(" · "), firstCorrect: r.words.right === r.words.of && r.build.right === r.build.of, secondAnswer: "", repairCorrect: null,
    transferText: s.own.answer };
}
/** Saves a finished run; the first run brings the set back for its check after 7 days. */
export function completeParts(state: LearnerState, s: PartsSession, set: PartsSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, partsMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function partsOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: PartsResult | null; check: PartsResult | null } {
  const find = (kind: "run" | "d7"): PartsResult | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^wp (run|d7) c:(\d+)\/(\d+) b:(\d+)\/(\d+)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { words: { right: Number(m[2]), of: Number(m[3]) }, build: { right: Number(m[4]), of: Number(m[5]) } };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/** An unfinished learner run kept on this device: the learner's own events, replayed on restore (as in guided discovery). */
export interface PartsDraft { setId: string; mode: PartsMode; reviews: number; events: PartsEvent[]; value: string; savedAt: string }
const EVENTS = ["CHOOSE", "CHOOSE_AGAIN", "SUBMIT_BUILD", "SUBMIT_REPAIR", "SKIP_REPAIR", "CONTINUE", "SUBMIT_OWN"];
const MAX_EVENTS = (PARTS_WORDS + PARTS_BUILD) * 3 + 1;                         // each: first, second try, on; then the own text
export function replayParts(set: PartsSet, mode: PartsMode, events: unknown): PartsSession | null {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) return null;
  try {
    let s = createParts(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as PartsEvent).type))) return null;
      s = advanceParts(s, set, e as PartsEvent);
    }
    return s;
  } catch { return null; }
}
export function partsDraft(set: PartsSet, mode: PartsMode, reviews: number, events: PartsEvent[], value: string, now: Date = new Date()): PartsDraft | null {
  const s = replayParts(set, mode, events);
  if (!s || s.phase === "done" || events.length === 0) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), value: value.slice(0, MAX_TEXT), savedAt: now.toISOString() };
}
export function restorePartsDraft(raw: unknown, set: PartsSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()):
  { draft: PartsDraft; session: PartsSession } | null {
  const d = raw as PartsDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || typeof d.value !== "string" || d.value.length > MAX_TEXT ||
      typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayParts(set, mode, d.events);
  if (!session || session.phase === "done" || d.events.length === 0) return null;
  return { draft: { ...d, events: d.events.map(e => ({ ...e })) }, session };
}
