/**
 * «Основа слова» (methods finnish-morph-contrast and explicit-context-grammar, P0 in the canonical 70-method registry;
 * research #30, M02 stem change, M05 consonant gradation, M06 plural): the ending is given, the learner builds the stem
 * in front of it (kauppa → kaupassa, vesi → vedessä, tavata → tapaan). Three short examples, six words in sentences,
 * and among them words that look the same but do not change, so the pattern is decided each time, not copied. The rule
 * comes only with the key of the first word. A wrong first answer is frozen, named as far as it can be told, and gets
 * one own repair before the key; a word that never came out right returns once at the end. Then an own text (ungraded).
 * Seven days later: four NEW words of the same type, all answered before any key or rule (M3-04, M3-09).
 *
 * The case is named on purpose: choosing it from the meaning is another skill, trained apart («Значення → форма»), so a
 * wrong form here is about the stem, never counted as a wrong case (M3-02).
 *
 * Evidence limits: the one controlled study with adult beginners of Finnish that trained word forms (#30, R03-E01) was
 * short (three weeks), analysed 71 of 173 enrolled people and says nothing about writing or speaking at B1; it had no
 * Ukrainian group.
 * No learning effect of this app is claimed or measured here.
 *
 * Storage: the ordinary grammar mission record under the set id, tag `st run w:4/6 s:1` (right first answers; first
 * answers whose ending was right and stem was not). The card counts the runs exactly as for guided discovery.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

const MAX_TEXT = 1600, MAX_WORD = 60;
export const STEM_WORDS = 6;
export const STEM_CHECK_WORDS = 4;

export interface StemExample { lemma_fi: string; form_fi: string; text_fi: string; gloss_uk: string }
export interface StemWord {
  lemma_fi: string; meaning_uk: string;
  /** Which form is asked, with its ending: «де? -ssa / -ssä». The stem is what the learner builds. */
  ask_uk: string;
  prompt_fi: string; stem_fi: string; ending_fi: string; answer_fi: string; accepted_alternatives_fi: string[];
  translation_uk: string; why_uk: string;
}
export interface StemPart { words: StemWord[]; transfer_prompt_uk: string }
export interface StemSet extends StemPart {
  id: string; level: string; part: "nominal" | "verb";
  /** Several types together (interleaving): offered after the sets of one type, never locked. */
  mixed?: boolean;
  title_uk: string; focus_uk: string; examples: StemExample[]; rule_uk: string; delayed_check: StemPart;
}

export type StemMode = "discover" | "check";
export type StemPhase = "word" | "repair" | "key" | "again" | "again_key" | "keys" | "transfer" | "done";
export type StemEvent =
  | { type: "SUBMIT_WORD"; answer: string }
  | { type: "SUBMIT_REPAIR"; answer: string }
  | { type: "SKIP_REPAIR" }
  | { type: "SUBMIT_AGAIN"; answer: string }
  | { type: "CONTINUE" }
  | { type: "SUBMIT_TRANSFER"; answer: string };
export type StemRepair = { answer: string; correct: boolean } | { skipped: true };
export interface StemAnswer { answer: string; correct: boolean; repair: StemRepair | null }
export interface StemSession {
  setId: string; mode: StemMode; phase: StemPhase; preview: boolean;
  /** One frozen first answer per word, in order; its repair beside it. */
  answers: StemAnswer[];
  /** The words that came back at the end of the first run (a guided try, never the first answer). */
  again: Array<{ at: number; answer: string; correct: boolean }>;
  transfer: { answer: string } | null;
}

const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const fold = (s: string) => normalizeFinnish(s).replace(/[äå]/g, "a").replace(/ö/g, "o");
const keysOf = (w: StemWord) => [w.answer_fi, ...w.accepted_alternatives_fi].map(k => normalizeFinnish(k));
export const stemPart = (set: StemSet, mode: StemMode): StemPart => mode === "check" ? set.delayed_check : set;
export function checkStemWord(w: StemWord, answer: unknown): boolean {
  const typed = normalizeFinnish(answer);
  return !!typed && keysOf(w).includes(typed);
}

/**
 * What can be told about a wrong form without guessing (M3-07: anything else stays «other»):
 *  dots    — the letters are right, the dots of ä / ö are not;
 *  lemma   — the dictionary form as it is;
 *  glued   — the ending was added to the dictionary form (or, for a verb, to it without its last letter);
 *  stem    — the ending is right, another stem stands before it;
 *  ending  — the stem is right, the ending is not.
 */
export type StemSlip = "dots" | "lemma" | "glued" | "stem" | "ending" | "other";
export function stemSlip(w: StemWord, answer: unknown, part: StemSet["part"]): StemSlip | null {
  const typed = normalizeFinnish(answer);
  if (!typed || keysOf(w).includes(typed)) return null;
  const lemma = normalizeFinnish(w.lemma_fi), stem = normalizeFinnish(w.stem_fi), ending = normalizeFinnish(w.ending_fi);
  if (keysOf(w).some(k => fold(k) === fold(typed))) return "dots";
  if (typed === lemma) return "lemma";
  if (typed.length > ending.length && typed.endsWith(ending)) {
    const before = typed.slice(0, -ending.length);
    return before === lemma || (part === "verb" && before === lemma.slice(0, -1)) ? "glued" : "stem";
  }
  return typed.startsWith(stem) ? "ending" : "other";
}

function validPart(p: StemPart | undefined, count: number): boolean {
  return !!p && Array.isArray(p.words) && p.words.length === count && filled(p.transfer_prompt_uk) &&
    p.words.every(w => filled(w.lemma_fi) && filled(w.meaning_uk) && filled(w.ask_uk) && filled(w.stem_fi) && filled(w.ending_fi) &&
      w.answer_fi === w.stem_fi + w.ending_fi && w.answer_fi.length <= MAX_WORD && normalizeFinnish(w.answer_fi) !== normalizeFinnish(w.lemma_fi) &&
      w.prompt_fi?.split("___").length === 2 && Array.isArray(w.accepted_alternatives_fi) && w.accepted_alternatives_fi.every(filled) &&
      filled(w.translation_uk) && filled(w.why_uk));
}
export function validateStemSet(s: StemSet): boolean {
  if (!s || !/^st-[a-z-]+$/.test(s.id ?? "") || !filled(s.level) || !["nominal", "verb"].includes(s.part) || !filled(s.title_uk) || !filled(s.focus_uk) || !filled(s.rule_uk)) return false;
  if (!Array.isArray(s.examples) || s.examples.length !== 3 || !s.examples.every(e => filled(e.lemma_fi) && filled(e.form_fi) && filled(e.gloss_uk) &&
    normalizeFinnish(e.text_fi).includes(normalizeFinnish(e.form_fi)))) return false;
  if (!validPart(s, STEM_WORDS) || !validPart(s.delayed_check, STEM_CHECK_WORDS)) return false;
  // the words of the check are new: never an example or a practised word of the same set (M3-04, M3-09)
  const all = [...s.examples, ...s.words, ...s.delayed_check.words].map(w => normalizeFinnish(w.lemma_fi));
  return new Set(all).size === all.length;
}

export function createStem(set: StemSet, mode: StemMode, opts: { reviewerPreview?: boolean } = {}): StemSession {
  if (!validateStemSet(set)) throw new TypeError("Invalid stem set");
  return { setId: set.id, mode, phase: "word", preview: !!opts.reviewerPreview, answers: [], again: [], transfer: null };
}
const missed = (a: StemAnswer) => !a.correct && !(a.repair && "correct" in a.repair && a.repair.correct);
/** The words of a first run that never came out right, still to be asked once more. */
export const stemLeft = (s: StemSession): number[] =>
  s.answers.flatMap((a, i) => missed(a) && !s.again.some(x => x.at === i) ? [i] : []);
/** The word on screen: being answered, or (after a key) just answered. */
export const stemAt = (s: StemSession): number =>
  s.phase === "word" ? s.answers.length : s.phase === "again" ? stemLeft(s)[0]! : s.phase === "again_key" ? s.again[s.again.length - 1]!.at : s.answers.length - 1;

/** One step. Throws on an empty answer or an event that does not belong to the phase (first answers never change). */
export function advanceStem(s: StemSession, set: StemSet, ev: StemEvent): StemSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const { words } = stemPart(set, s.mode);
  const own = (max: number) => {
    const answer = String((ev as { answer?: unknown }).answer ?? "").slice(0, max).trim();
    if (!answer) throw new Error("Empty answer");
    return answer;
  };
  const patchLast = (repair: StemRepair): StemAnswer[] => s.answers.map((a, i) => i === s.answers.length - 1 ? { ...a, repair } : a);
  switch (`${s.phase}:${ev.type}`) {
    case "word:SUBMIT_WORD": {
      const answer = own(MAX_WORD), correct = checkStemWord(words[s.answers.length]!, answer);
      const answers = [...s.answers, { answer, correct, repair: null }];
      // The check keeps every key back until the last word is written: the first key would teach the others.
      const phase: StemPhase = s.mode === "check" ? (answers.length < words.length ? "word" : "keys") : correct ? "key" : "repair";
      return { ...s, answers, phase };
    }
    case "repair:SUBMIT_REPAIR": {
      const answer = own(MAX_WORD);
      return { ...s, phase: "key", answers: patchLast({ answer, correct: checkStemWord(words[s.answers.length - 1]!, answer) }) };
    }
    case "repair:SKIP_REPAIR": return { ...s, phase: "key", answers: patchLast({ skipped: true }) };
    case "key:CONTINUE":
      return { ...s, phase: s.answers.length < words.length ? "word" : stemLeft(s).length > 0 ? "again" : "transfer" };
    case "again:SUBMIT_AGAIN": {
      const answer = own(MAX_WORD), at = stemLeft(s)[0]!;
      return { ...s, phase: "again_key", again: [...s.again, { at, answer, correct: checkStemWord(words[at]!, answer) }] };
    }
    case "again_key:CONTINUE": return { ...s, phase: stemLeft(s).length > 0 ? "again" : "transfer" };
    case "keys:CONTINUE": return { ...s, phase: "transfer" };
    case "transfer:SUBMIT_TRANSFER": return { ...s, phase: "done", transfer: { answer: own(MAX_TEXT) } };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** Right FIRST answers of a run, and how many first answers had the right ending on a wrong stem. */
export interface StemResult { right: number; of: number; stem: number }
export function stemResult(s: Pick<StemSession, "answers" | "mode">, set: StemSet): StemResult {
  const { words } = stemPart(set, s.mode);
  const slips = s.answers.map((a, i) => a.correct ? null : stemSlip(words[i]!, a.answer, set.part));
  return { right: s.answers.filter(a => a.correct).length, of: s.answers.length, stem: slips.filter(x => x === "stem" || x === "glued").length };
}

/** The mission record of a finished learner run. Only first answers count; repairs and the last round stay out of it. */
export function stemMissionResult(s: StemSession, set: StemSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.transfer) throw new TypeError("The run is not finished");
  const r = stemResult(s, set);
  return { taskId: set.id, grammarTag: `st ${s.mode === "check" ? "d7" : "run"} w:${r.right}/${r.of} s:${r.stem}`,
    firstAnswer: s.answers.map(a => a.answer).join(" · "), firstCorrect: r.right === r.of, secondAnswer: "", repairCorrect: null, transferText: s.transfer.answer };
}
/** Saves a finished run; the first run brings the set back for its check after 7 days. */
export function completeStem(state: LearnerState, s: StemSession, set: StemSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, stemMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function stemOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: StemResult | null; check: StemResult | null } {
  const find = (kind: "run" | "d7"): StemResult | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^st (run|d7) w:(\d+)\/(\d+) s:(\d+)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { right: Number(m[2]), of: Number(m[3]), stem: Number(m[4]) };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/** An unfinished learner run kept on this device: the learner's own events, replayed on restore (as in guided discovery). */
export interface StemDraft { setId: string; mode: StemMode; reviews: number; events: StemEvent[]; value: string; savedAt: string }
const EVENTS = ["SUBMIT_WORD", "SUBMIT_REPAIR", "SKIP_REPAIR", "SUBMIT_AGAIN", "CONTINUE", "SUBMIT_TRANSFER"];
const MAX_EVENTS = STEM_WORDS * 5 + 1;                                         // every word: first, repair, on, again, on; then the text
export function replayStem(set: StemSet, mode: StemMode, events: unknown): StemSession | null {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) return null;
  try {
    let s = createStem(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as StemEvent).type))) return null;
      s = advanceStem(s, set, e as StemEvent);
    }
    return s;
  } catch { return null; }
}
export function stemDraft(set: StemSet, mode: StemMode, reviews: number, events: StemEvent[], value: string, now: Date = new Date()): StemDraft | null {
  const s = replayStem(set, mode, events);
  if (!s || s.phase === "done" || events.length === 0) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), value: value.slice(0, MAX_TEXT), savedAt: now.toISOString() };
}
export function restoreStemDraft(raw: unknown, set: StemSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()):
  { draft: StemDraft; session: StemSession } | null {
  const d = raw as StemDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || typeof d.value !== "string" || d.value.length > MAX_TEXT ||
      typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayStem(set, mode, d.events);
  if (!session || session.phase === "done" || d.events.length === 0) return null;
  return { draft: { ...d, events: d.events.map(e => ({ ...e })) }, session };
}
