/**
 * «Речення двома голосами» (methods high-variability-phonetics P0 and shadowing P1; research #32 R05: several real
 * voices, new voices in the check): a whole sentence of news or travel advice, read by two different native speakers.
 * The learner hears the first voice without any text and decides what the sentence says; then hears the SAME sentence in
 * the second voice and writes the words missing from it. Both answers are frozen before the key brings the text, the
 * translation and both voices. At the end two sentences are said aloud beside the model. Seven days later: two sentences
 * this set has not used, both answered before any key.
 *
 * Meaning, words by ear and pronunciation stay apart: choices are counted against the key, the missing words are compared
 * word by word, and speaking is never judged (R04).
 *
 * Evidence limits: training with several voices improves the perception of L2 sounds on average (R05-E01); that it also
 * helps whole sentences of Finnish is a plausible extension, not a measured one. Read sentences are not conversation. No
 * learning effect of this app is claimed or measured here.
 *
 * Storage: the ordinary grammar mission record under the set id, tag `vx run m:3/4 g:2/4 v:6` (meaning right at once,
 * gaps written right, voices heard before the answers). The card counts the runs exactly as for guided discovery.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

const MAX_TEXT = 400;
export const VOICE_ITEMS = 4;
export const VOICE_CHECK_ITEMS = 2;
export interface VoiceSentence {
  text_fi: string; question_fi: string; options_fi: string[]; correct_index: number;
  /** Two to four neighbouring words of the sentence, written by ear. */
  gap_fi: string; translation_uk: string; why_uk: string;
}
export interface VoiceSet {
  id: string; level: string; topic: string; title_uk: string; focus_uk: string; items: VoiceSentence[];
  /** Places (0-based) of the two sentences said aloud at the end of the first run. */
  say: number[];
  delayed_check: { items: VoiceSentence[] };
}

export type VoiceMode = "discover" | "check";
export type VoicePhase = "listen" | "gap" | "key" | "keys" | "say" | "done";
export type VoiceEvent = { type: "CHOOSE"; option: number } | { type: "SUBMIT_GAP"; answer: string } | { type: "CONTINUE" };
/** One sentence as answered: the frozen choice, then the frozen words (null until written). */
export interface VoiceAnswer { option: number; correct: boolean; gap: { answer: string; correct: boolean } | null }
export interface VoiceSession { setId: string; mode: VoiceMode; phase: VoicePhase; preview: boolean; answers: VoiceAnswer[] }

const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const wordsOf = (text: string): string[] => normalizeFinnish(text).match(/[\p{L}\p{N}-]+/gu) ?? [];
export const voiceItems = (set: VoiceSet, mode: VoiceMode): VoiceSentence[] => mode === "check" ? set.delayed_check.items : set.items;
/** The sentence around its missing words. */
export function voiceGapParts(item: Pick<VoiceSentence, "text_fi" | "gap_fi">): [string, string] {
  const at = item.text_fi.indexOf(item.gap_fi);
  return [item.text_fi.slice(0, at), item.text_fi.slice(at + item.gap_fi.length)];
}

function validSentence(i: VoiceSentence): boolean {
  if (!filled(i.text_fi) || !filled(i.question_fi) || !filled(i.gap_fi) || !filled(i.translation_uk) || !filled(i.why_uk)) return false;
  const n = wordsOf(i.gap_fi).length, shown = [i.question_fi, ...(i.options_fi ?? [])].map(normalizeFinnish);
  return i.text_fi.split(i.gap_fi).length === 2 && n >= 2 && n <= 4 && !/[.,!?]/.test(i.gap_fi) &&
    Array.isArray(i.options_fi) && i.options_fi.length === 3 && i.options_fi.every(filled) && new Set(i.options_fi).size === 3 &&
    Number.isInteger(i.correct_index) && i.correct_index >= 0 && i.correct_index < 3 &&
    // the question is read before the words are written: it must not spell them, nor a word of the same stem
    shown.every(t => !t.includes(normalizeFinnish(i.gap_fi))) && !stems(i.gap_fi).some(g => shown.flatMap(stems).includes(g));
}
/** The first five letters of every longer word: enough to tell that «matkatoimistolle» gives away «matkatoimiston». */
const stems = (t: string) => wordsOf(t).filter(w => w.length > 3).map(w => w.slice(0, 5));
export function validateVoiceSet(s: VoiceSet): boolean {
  const part = (items: VoiceSentence[] | undefined, count: number) => Array.isArray(items) && items.length === count && items.every(validSentence) &&
    items.some(i => i.correct_index !== items[0]!.correct_index);                            // one button is never always right
  return !!s && /^vx-[a-z-]+$/.test(s.id ?? "") && filled(s.level) && filled(s.topic) && filled(s.title_uk) && filled(s.focus_uk) &&
    part(s.items, VOICE_ITEMS) && part(s.delayed_check?.items, VOICE_CHECK_ITEMS) &&
    Array.isArray(s.say) && s.say.length === 2 && new Set(s.say).size === 2 && s.say.every(i => Number.isInteger(i) && i >= 0 && i < VOICE_ITEMS);
}

export function createVoiceRun(set: VoiceSet, mode: VoiceMode, opts: { reviewerPreview?: boolean } = {}): VoiceSession {
  if (!validateVoiceSet(set)) throw new TypeError("Invalid voice sentence set");
  return { setId: set.id, mode, phase: "listen", preview: !!opts.reviewerPreview, answers: [] };
}
/** The sentence on screen: the one being answered, or (phases «gap» and «key») the one just answered. */
export const voiceAt = (s: VoiceSession): number => s.phase === "listen" ? s.answers.length : s.answers.length - 1;

export function advanceVoiceRun(s: VoiceSession, set: VoiceSet, ev: VoiceEvent): VoiceSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const items = voiceItems(set, s.mode), all = s.answers.length === items.length;
  switch (`${s.phase}:${ev.type}`) {
    case "listen:CHOOSE": {
      const { option } = ev as { option: number }, item = items[s.answers.length]!;
      if (!Number.isInteger(option) || option < 0 || option >= item.options_fi.length) throw new RangeError("No such option");
      return { ...s, phase: "gap", answers: [...s.answers, { option, correct: option === item.correct_index, gap: null }] };
    }
    case "gap:SUBMIT_GAP": {
      const answer = String((ev as { answer: string }).answer ?? "").slice(0, MAX_TEXT).trim(), at = voiceAt(s);
      if (!answer) throw new Error("Empty answer");
      const gap = { answer, correct: wordsOf(answer).join(" ") === wordsOf(items[at]!.gap_fi).join(" ") };
      // The check shows its keys together after the last answer; the first run after every sentence.
      return { ...s, answers: s.answers.map((a, i) => i === at ? { ...a, gap } : a), phase: s.mode === "discover" ? "key" : all ? "keys" : "listen" };
    }
    case "key:CONTINUE": return { ...s, phase: all ? "say" : "listen" };
    case "keys:CONTINUE":
    case "say:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

export interface VoiceCounts { meaning: { right: number; of: number }; gaps: { right: number; of: number } }
export const voiceCounts = (s: Pick<VoiceSession, "answers">): VoiceCounts => ({
  meaning: { right: s.answers.filter(a => a.correct).length, of: s.answers.length },
  gaps: { right: s.answers.filter(a => a.gap?.correct).length, of: s.answers.filter(a => a.gap).length },
});

/** The record of a finished learner run: `voices` is how many different speakers were heard before the answers. */
export function voiceMissionResult(s: VoiceSession, set: VoiceSet, voices: number): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done") throw new TypeError("The run is not finished");
  if (!Number.isInteger(voices) || voices < 1) throw new RangeError("voices");
  const { meaning: m, gaps: g } = voiceCounts(s), items = voiceItems(set, s.mode);
  return { taskId: set.id, grammarTag: `vx ${s.mode === "check" ? "d7" : "run"} m:${m.right}/${m.of} g:${g.right}/${g.of} v:${voices}`,
    firstAnswer: s.answers.map((a, i) => items[i]!.options_fi[a.option]).join(" · "), firstCorrect: m.right === m.of,
    secondAnswer: "", repairCorrect: null, transferText: s.answers.map(a => a.gap!.answer).join(" · ") };
}
/** Saves a finished run; the first run brings the set back for its check after 7 days, however it went. */
export function completeVoiceRun(state: LearnerState, s: VoiceSession, set: VoiceSet, voices: number, now: Date = new Date()): LearnerState {
  const next = completeMission(state, voiceMissionResult(s, set, voices), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}
/** The two runs still in the recent history (null: not answered, or the record has left it). */
export function voiceOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: VoiceCounts | null; check: VoiceCounts | null } {
  const find = (kind: "run" | "d7"): VoiceCounts | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^vx (run|d7) m:(\d+)\/(\d+) g:(\d+)\/(\d+) v:\d+$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { meaning: { right: Number(m[2]), of: Number(m[3]) }, gaps: { right: Number(m[4]), of: Number(m[5]) } };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/** An unfinished learner run kept on this device: the learner's own events, replayed on restore (as in guided discovery). */
export interface VoiceDraft { setId: string; mode: VoiceMode; reviews: number; events: VoiceEvent[]; value: string; savedAt: string }
export function replayVoiceRun(set: VoiceSet, mode: VoiceMode, events: unknown): VoiceSession | null {
  if (!Array.isArray(events) || events.length > 3 * VOICE_ITEMS + 1) return null;
  try {
    let s = createVoiceRun(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !["CHOOSE", "SUBMIT_GAP", "CONTINUE"].includes(String((e as VoiceEvent).type))) return null;
      s = advanceVoiceRun(s, set, e as VoiceEvent);
    }
    return s;
  } catch { return null; }
}
export function voiceDraft(set: VoiceSet, mode: VoiceMode, reviews: number, events: VoiceEvent[], value: string, now: Date = new Date()): VoiceDraft | null {
  const s = replayVoiceRun(set, mode, events);
  if (!s || s.phase === "done" || events.length === 0) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), value: value.slice(0, MAX_TEXT), savedAt: now.toISOString() };
}
export function restoreVoiceDraft(raw: unknown, set: VoiceSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()):
  { draft: VoiceDraft; session: VoiceSession } | null {
  const d = raw as VoiceDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || typeof d.value !== "string" || d.value.length > MAX_TEXT ||
      typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayVoiceRun(set, mode, d.events);
  if (!session || session.phase === "done" || d.events.length === 0) return null;
  return { draft: { ...d, events: d.events.map(e => ({ ...e })) }, session };
}
