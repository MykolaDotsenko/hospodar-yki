/**
 * «Довгі й короткі звуки» (methods high-variability-phonetics and finnish-quantity-dual-track, P0; phonemic-minimal-pairs,
 * P1; research #32 R05-L1): the learner HEARS a real phrase read by a native speaker and decides which of two real Finnish
 * words was said — the two differ only in how long one sound is (sitä / siitä, auton / autoon, aika / aikaa). The first
 * answer is frozen and only then come the text, both meanings and the same phrase in other voices. After eight phrases the
 * learner writes one more phrase by ear and says two of them aloud beside the model. Seven days later: four new phrases
 * in voices this set has not used, before any key — the method's measurement («точність на нових дикторах»).
 *
 * Perception, spelling and pronunciation stay apart: choices are counted against the key, the written phrase is compared
 * letter by letter, and speaking is never judged (R04; perceptual gains do not guarantee pronunciation — R05-E02).
 *
 * Evidence limits: training with several voices improves the perception of L2 contrasts on average (R05-E01), the Finnish
 * quantity studies are small, and a phrase also gives meaning cues that an isolated word would not. No learning effect of
 * this app is claimed or measured here.
 *
 * Storage: the ordinary grammar mission record under the set id, tag `ql run r:6/8 v:5 w:1` (right first choices, voices
 * heard before the answers, the written word). The card counts the runs exactly as for guided discovery.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

const MAX_TEXT = 400;
export const SOUND_ITEMS = 8;
export const SOUND_CHECK_ITEMS = 4;
/** Two real Finnish words that differ only in the length of one sound. */
export interface SoundPair { short_fi: string; long_fi: string; short_uk: string; long_uk: string }
export interface SoundItem { text_fi: string; target_fi: string; translation_uk: string; why_uk: string }
export interface SoundDictation { text_fi: string; target_fi: string; translation_uk: string }
export interface SoundPart { items: SoundItem[]; dictation: SoundDictation }
export interface SoundSet extends SoundPart {
  id: string; level: string; title_uk: string; focus_uk: string; rule_uk: string; pairs: SoundPair[];
  /** Places (0-based) of the two phrases said aloud beside the model at the end of the first run. */
  say: number[];
  delayed_check: SoundPart;
}

export type SoundMode = "discover" | "check";
export type SoundLength = "short" | "long";
export type SoundPhase = "listen" | "key" | "write" | "written" | "say" | "done";
export type SoundEvent = { type: "CHOOSE"; heard: SoundLength } | { type: "CONTINUE" } | { type: "SUBMIT_WRITTEN"; answer: string };
export interface SoundSession {
  setId: string; mode: SoundMode; phase: SoundPhase; preview: boolean;
  /** One frozen first answer per phrase, in order. */
  answers: Array<{ heard: SoundLength; correct: boolean }>;
  written: { answer: string; correct: boolean } | null;
}

const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const wordsOf = (text: string): string[] => normalizeFinnish(text).match(/[\p{L}\p{N}-]+/gu) ?? [];
/** A word with every doubled letter written once: words with the same skeleton differ only in length. */
export const lengthSkeleton = (word: string): string => normalizeFinnish(word).replace(/(\p{L})\1+/gu, "$1");
export const soundPart = (set: SoundSet, mode: SoundMode): SoundPart => mode === "check" ? set.delayed_check : set;
/** The pair a phrase asks about, and which of its two words is really said. */
export function soundPairOf(set: SoundSet, item: { target_fi: string }): { pair: SoundPair; said: SoundLength } | null {
  const t = normalizeFinnish(item.target_fi);
  for (const pair of set.pairs) {
    if (normalizeFinnish(pair.short_fi) === t) return { pair, said: "short" };
    if (normalizeFinnish(pair.long_fi) === t) return { pair, said: "long" };
  }
  return null;
}

function validPart(set: SoundSet, p: SoundPart | undefined, count: number): boolean {
  return !!p && Array.isArray(p.items) && p.items.length === count &&
    p.items.every(i => filled(i.text_fi) && filled(i.target_fi) && filled(i.translation_uk) && filled(i.why_uk) &&
      wordsOf(i.text_fi).filter(w => w === normalizeFinnish(i.target_fi)).length === 1 && soundPairOf(set, i) !== null) &&
    // both lengths are really heard: a run of one length only would reward always pressing the same button
    (["short", "long"] as const).every(l => p.items.filter(i => soundPairOf(set, i)!.said === l).length >= Math.floor(count / 4)) &&
    !!p.dictation && filled(p.dictation.text_fi) && filled(p.dictation.translation_uk) &&
    wordsOf(p.dictation.text_fi).includes(normalizeFinnish(p.dictation.target_fi));
}
export function validateSoundSet(s: SoundSet): boolean {
  return !!s && /^ql-[a-z-]+$/.test(s.id ?? "") && filled(s.level) && filled(s.title_uk) && filled(s.focus_uk) && filled(s.rule_uk) &&
    Array.isArray(s.pairs) && s.pairs.length >= 1 && s.pairs.every(p => filled(p.short_uk) && filled(p.long_uk) &&
      filled(p.short_fi) && filled(p.long_fi) && p.short_fi.length < p.long_fi.length && lengthSkeleton(p.short_fi) === lengthSkeleton(p.long_fi)) &&
    validPart(s, s, SOUND_ITEMS) && validPart(s, s.delayed_check, SOUND_CHECK_ITEMS) &&
    Array.isArray(s.say) && s.say.length === 2 && new Set(s.say).size === 2 && s.say.every(i => Number.isInteger(i) && i >= 0 && i < SOUND_ITEMS);
}

/** The letters of a word whose length differs from the pair's other word: `siitä` against `sitä` → s·**ii**·tä. */
export function lengthLetters(word: string, other: string): Array<{ text: string; cue: boolean }> {
  const runs = (w: string) => normalizeFinnish(w).match(/(\p{L})\1*|[^\p{L}]/gu) ?? [];
  const a = runs(word), b = runs(other);
  if (a.length !== b.length) return [{ text: word, cue: false }];
  let at = 0;
  return a.reduce<Array<{ text: string; cue: boolean }>>((out, r, i) => {
    const text = word.slice(at, at += r.length), cue = r !== b[i], last = out[out.length - 1];
    if (last && last.cue === cue) last.text += text; else out.push({ text, cue });
    return out;
  }, []);
}

export function createSound(set: SoundSet, mode: SoundMode, opts: { reviewerPreview?: boolean } = {}): SoundSession {
  if (!validateSoundSet(set)) throw new TypeError("Invalid sound length set");
  return { setId: set.id, mode, phase: "listen", preview: !!opts.reviewerPreview, answers: [], written: null };
}
/** The phrase on screen: the one being answered, or (phase «key») the one just answered. */
export const soundAt = (s: SoundSession): number => s.phase === "key" ? s.answers.length - 1 : s.answers.length;

export function advanceSound(s: SoundSession, set: SoundSet, ev: SoundEvent): SoundSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const { items, dictation } = soundPart(set, s.mode);
  switch (`${s.phase}:${ev.type}`) {
    case "listen:CHOOSE": {
      const { heard } = ev as { heard: SoundLength };
      if (heard !== "short" && heard !== "long") throw new RangeError("No such option");
      const answers = [...s.answers, { heard, correct: soundPairOf(set, items[s.answers.length]!)!.said === heard }];
      // The check shows no key before its last answer: a key would train the very voices and words being checked.
      return { ...s, answers, phase: s.mode === "discover" ? "key" : answers.length < items.length ? "listen" : "write" };
    }
    case "key:CONTINUE": return { ...s, phase: s.answers.length < items.length ? "listen" : "write" };
    case "write:SUBMIT_WRITTEN": {
      const answer = String((ev as { answer: string }).answer ?? "").slice(0, MAX_TEXT).trim();
      if (!answer) throw new Error("Empty answer");
      return { ...s, phase: "written", written: { answer, correct: wordsOf(answer).includes(normalizeFinnish(dictation.target_fi)) } };
    }
    case "written:CONTINUE": return { ...s, phase: s.mode === "discover" ? "say" : "done" };
    case "say:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

export interface SoundCount { right: number; of: number }
export interface SoundHeard extends SoundCount { short: SoundCount; long: SoundCount }
/** Right first choices, also apart for phrases with the short and with the long word (which way the ear is mistaken). */
export function soundHeard(s: Pick<SoundSession, "answers">): SoundHeard {
  const count = (said: SoundLength | null): SoundCount => {
    const of = s.answers.filter(a => said === null || (a.correct ? a.heard : a.heard === "short" ? "long" : "short") === said);
    return { right: of.filter(a => a.correct).length, of: of.length };
  };
  return { ...count(null), short: count("short"), long: count("long") };
}

/** Words of the phrase the learner wrote with another length of a sound: heard `siitä`, written `sitä`. */
export function lengthSlips(original: string, own: string): Array<{ said: string; written: string }> {
  const left = wordsOf(own);
  const rest = wordsOf(original).filter(w => { const i = left.indexOf(w); if (i < 0) return true; left.splice(i, 1); return false; });
  return rest.flatMap(said => {
    const i = left.findIndex(w => lengthSkeleton(w) === lengthSkeleton(said));
    return i < 0 ? [] : [{ said, written: left.splice(i, 1)[0]! }];
  });
}

/** The record of a finished learner run: `voices` is how many different speakers were heard before the answers. */
export function soundMissionResult(s: SoundSession, set: SoundSet, voices: number): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.written) throw new TypeError("The run is not finished");
  if (!Number.isInteger(voices) || voices < 1) throw new RangeError("voices");
  const { items } = soundPart(set, s.mode), h = soundHeard(s);
  const chosen = s.answers.map((a, i) => { const { pair } = soundPairOf(set, items[i]!)!; return a.heard === "short" ? pair.short_fi : pair.long_fi; });
  return { taskId: set.id, grammarTag: `ql ${s.mode === "check" ? "d7" : "run"} r:${h.right}/${h.of} v:${voices} w:${s.written.correct ? 1 : 0}`,
    firstAnswer: chosen.join(" · "), firstCorrect: h.right === h.of, secondAnswer: "", repairCorrect: null, transferText: s.written.answer };
}
/** Saves a finished run; the first run brings the set back for its check after 7 days, however it went. */
export function completeSound(state: LearnerState, s: SoundSession, set: SoundSet, voices: number, now: Date = new Date()): LearnerState {
  const next = completeMission(state, soundMissionResult(s, set, voices), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}

export interface SoundOutcome { heard: SoundCount; voices: number; written: boolean }
/** The two runs still in the recent history (null: not answered, or the record has left it). */
export function soundOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: SoundOutcome | null; check: SoundOutcome | null } {
  const find = (kind: "run" | "d7"): SoundOutcome | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^ql (run|d7) r:(\d+)\/(\d+) v:(\d+) w:([01])$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { heard: { right: Number(m[2]), of: Number(m[3]) }, voices: Number(m[4]), written: m[5] === "1" };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/** An unfinished learner run kept on this device: the learner's own events, replayed on restore (as in guided discovery). */
export interface SoundDraft { setId: string; mode: SoundMode; reviews: number; events: SoundEvent[]; value: string; savedAt: string }
export function replaySound(set: SoundSet, mode: SoundMode, events: unknown): SoundSession | null {
  if (!Array.isArray(events) || events.length > 2 * SOUND_ITEMS + 3) return null;
  try {
    let s = createSound(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !["CHOOSE", "CONTINUE", "SUBMIT_WRITTEN"].includes(String((e as SoundEvent).type))) return null;
      s = advanceSound(s, set, e as SoundEvent);
    }
    return s;
  } catch { return null; }
}
export function soundDraft(set: SoundSet, mode: SoundMode, reviews: number, events: SoundEvent[], value: string, now: Date = new Date()): SoundDraft | null {
  const s = replaySound(set, mode, events);
  if (!s || s.phase === "done" || events.length === 0) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), value: value.slice(0, MAX_TEXT), savedAt: now.toISOString() };
}
export function restoreSoundDraft(raw: unknown, set: SoundSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()):
  { draft: SoundDraft; session: SoundSession } | null {
  const d = raw as SoundDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || typeof d.value !== "string" || d.value.length > MAX_TEXT ||
      typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replaySound(set, mode, d.events);
  if (!session || session.phase === "done" || d.events.length === 0) return null;
  return { draft: { ...d, events: d.events.map(e => ({ ...e })) }, session };
}
