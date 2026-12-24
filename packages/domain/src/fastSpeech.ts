/**
 * «Швидка розмовна фінська» (methods evidence-guided-listening, yki-constructive-alignment, kirja-puhe,
 * prompted-self-repair, spaced-retrieval; research/yki №26 §7): unscripted talk of native speakers at the speed they
 * talk, for the step the published criteria set between levels 3 and 4 of the listening part — fast colloquial speech.
 *
 *   listen   one passage; what the speaker means and how the speaker sees it: two answers, frozen
 *   stop     the recording stops after a few words and the learner writes what was just said (paused transcription)
 *   again    only when something is missing: the own words in their places, one more listening, the line once more
 *   heard    the words as they were said, the same in standard Finnish, what they mean
 *   settle   the whole passage again with the own two answers in it; now each may be changed
 *   key      the keys with the words that carry them, and the text
 *   place    another passage, another voice where there is one: two stops, one try each
 *
 * Seven days later another passage: two answers and three stops, one try, every key after the last answer.
 *
 * Words are counted, not letters: a word written as it sounds («saaks») is as right as its standard form («saako»), and one
 * letter off in a longer word still shows that the word was heard. Spelling is trained elsewhere. What was heard at once
 * and what came with the second listening stay apart, and neither is mixed with understanding.
 *
 * Evidence limits: beginners of Finnish report that known words get lost in the stream (Laakso 2018), and research on
 * English found that listeners catch the little words worst; that stopping and writing makes fast Finnish easier to
 * follow is not measured. No learning effect of this app is claimed or measured here.
 *
 * Storage: the ordinary mission record under the set id, tag `fs run q:1>2/2 w:9>12/14 p:5/7` or `fs d7 q:2/2 w:8/11`.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";
import type { ReadingGloss } from "./reading.ts";

export const FAST_STOPS = 4, FAST_PLACE_STOPS = 2, FAST_CHECK_STOPS = 3, FAST_QUESTIONS = 2;
const MAX_TEXT = 200;

/** One word as it is said and as it is written in standard Finnish; `also_fi`: other ways to write down the same sound. */
export interface FastWord { said_fi: string; standard_fi: string; also_fi?: string[] }
/** The words right before the recording stops; `from`–`to` is what sounds, in seconds of the clip. */
export interface FastStop { from: number; to: number; words: FastWord[]; meaning_uk: string; note_uk?: string }
export interface FastQuestion { fi: string; options_fi: string[]; correct_index: number; evidence_fi: string; why_uk: string }
export interface FastClip { id: string; audio: string; seconds: number; scene_uk: string; text_fi: string; questions: FastQuestion[]; stops: FastStop[]; glosses: ReadingGloss[] }
/** What to listen for next time: a spoken form of this set and what stands behind it. */
export interface FastSound { said_fi: string; standard_fi: string; rule_uk: string }
export interface FastSet { id: string; level: string; topic: string; title_uk: string; focus_uk: string; sounds: FastSound[]; main: FastClip; place: FastClip; delayed_check: { clip: FastClip } }

export type FastMode = "discover" | "check";
export type FastPhase = "listen" | "stop" | "again" | "heard" | "settle" | "key" | "keys" | "done";
export type FastEvent = { type: "ANSWER"; options: number[] } | { type: "WRITE"; text: string } | { type: "CONTINUE" };
export interface FastLine { first: string; second: string | null }
export interface FastSession { setId: string; mode: FastMode; phase: FastPhase; preview: boolean; first: number[] | null; second: number[] | null; lines: FastLine[] }
export type FastHeard = "same" | "near" | "missed";

const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const wordsOf = (text: string): string[] => normalizeFinnish(text).match(/[\p{L}\p{N}]+/gu) ?? [];
const forms = (w: FastWord): string[] => [w.said_fi, w.standard_fi, ...(w.also_fi ?? [])].flatMap(f => wordsOf(f).join("") || []);

/** One letter added, lost or changed. */
function oneOff(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}
const plain = (w: string) => w.replace(/[äå]/g, "a").replace(/ö/g, "o");
/** A word written as said or in standard Finnish; or so near it that it was plainly heard (its dots, or one letter of five). */
function likeness(own: string, w: FastWord): FastHeard {
  const all = forms(w);
  if (all.includes(own)) return "same";
  return all.some(f => plain(f) === plain(own) || (f.length >= 5 && own.length >= 4 && oneOff(f, own))) ? "near" : "missed";
}
/** Which of the words the learner's line holds, in their order: the best match of the two lines. Where a word is written in
 * two («kielen käyttöä») or two as one («suomenkielen»), it was heard all the same: that is spelling. */
export function heardWords(words: readonly FastWord[], text: string): FastHeard[] {
  const own = wordsOf(text), n = words.length, m = own.length, worth = { same: 10, near: 9, missed: 0 };
  const both = (i: number): FastWord | null => i + 1 < n ? { said_fi: words[i]!.said_fi + words[i + 1]!.said_fi, standard_fi: words[i]!.standard_fi + words[i + 1]!.standard_fi } : null;
  // How the next words may meet: one with one, one with two written apart, two with one written together.
  const steps = (i: number, j: number): { di: number; dj: number; like: FastHeard }[] => [
    { di: 1, dj: 1, like: likeness(own[j]!, words[i]!) },
    ...(j + 1 < m ? [{ di: 1, dj: 2, like: likeness(own[j]! + own[j + 1]!, words[i]!) }] : []),
    ...(both(i) ? [{ di: 2, dj: 1, like: likeness(own[j]!, both(i)!) }] : []),
  ].filter(x => x.like !== "missed");
  const best: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    best[i]![j] = Math.max(best[i + 1]![j]!, best[i]![j + 1]!, ...steps(i, j).map(x => x.di * worth[x.like] + best[i + x.di]![j + x.dj]!));
  const out = new Array<FastHeard>(n).fill("missed");
  for (let i = 0, j = 0; i < n && j < m;) {
    const met = steps(i, j).find(x => best[i]![j] === x.di * worth[x.like] + best[i + x.di]![j + x.dj]!);
    if (met) { out.fill(met.like, i, i + met.di); i += met.di; j += met.dj; }
    else if (best[i]![j] === best[i + 1]![j]) i++; else j++;
  }
  return out;
}
export const heardCount = (words: readonly FastWord[], text: string): number => heardWords(words, text).filter(h => h !== "missed").length;
export const saidLine = (s: FastStop): string => s.words.map(w => w.said_fi).join(" ");
export const standardLine = (s: FastStop): string => s.words.map(w => w.standard_fi).filter(Boolean).join(" ");

/** The passages of a run in order, and every stop in it. */
export const fastClips = (set: FastSet, mode: FastMode): FastClip[] => mode === "check" ? [set.delayed_check.clip] : [set.main, set.place];
export const fastStops = (set: FastSet, mode: FastMode): { clip: FastClip; stop: FastStop; at: number }[] =>
  fastClips(set, mode).flatMap(clip => clip.stops.map((stop, at) => ({ clip, stop, at })));

function validStop(s: FastStop, seconds: number, said: string): boolean {
  return Number.isFinite(s.from) && Number.isFinite(s.to) && s.from >= 0 && s.to <= seconds + .05 && s.to - s.from >= .8 && s.to - s.from <= 9 &&
    Array.isArray(s.words) && s.words.length >= 3 && s.words.length <= 7 && s.words.every(w => filled(w.said_fi) && filled(w.standard_fi)) &&
    filled(s.meaning_uk) && said.includes(wordsOf(saidLine(s)).join(" "));
}
function validClip(c: FastClip, questions: number, stops: number): boolean {
  if (!c || !filled(c.id) || !filled(c.audio) || !(c.seconds > 5) || !filled(c.scene_uk) || !filled(c.text_fi)) return false;
  const said = wordsOf(c.text_fi).join(" ");
  return Array.isArray(c.questions) && c.questions.length === questions && c.questions.every(q => filled(q.fi) && filled(q.why_uk) && filled(q.evidence_fi) && c.text_fi.includes(q.evidence_fi) &&
      Array.isArray(q.options_fi) && q.options_fi.length === 3 && new Set(q.options_fi).size === 3 && q.options_fi.every(filled) && Number.isInteger(q.correct_index) && q.correct_index >= 0 && q.correct_index < 3) &&
    Array.isArray(c.stops) && c.stops.length === stops && c.stops.every(s => validStop(s, c.seconds, said)) && c.stops.every((s, i) => i === 0 || s.to > c.stops[i - 1]!.to);
}
export function validateFastSet(s: FastSet): boolean {
  return !!s && /^fs-[a-z-]+$/.test(s.id ?? "") && filled(s.level) && filled(s.topic) && filled(s.title_uk) && filled(s.focus_uk) &&
    Array.isArray(s.sounds) && s.sounds.length >= 2 && s.sounds.length <= 4 && s.sounds.every(x => filled(x.said_fi) && filled(x.standard_fi) && filled(x.rule_uk)) &&
    validClip(s.main, FAST_QUESTIONS, FAST_STOPS) && validClip(s.place, 0, FAST_PLACE_STOPS) && validClip(s.delayed_check?.clip, FAST_QUESTIONS, FAST_CHECK_STOPS) &&
    new Set([s.main.id, s.place.id, s.delayed_check.clip.id]).size === 3;
}

export function createFast(set: FastSet, mode: FastMode, opts: { reviewerPreview?: boolean } = {}): FastSession {
  if (!validateFastSet(set)) throw new TypeError("Invalid fast speech set");
  return { setId: set.id, mode, phase: "listen", preview: !!opts.reviewerPreview, first: null, second: null, lines: [] };
}
/** The stop on screen, counted through the whole run: the one being written, or the one just written. */
export const fastAt = (s: FastSession): number => s.phase === "stop" ? s.lines.length : Math.max(0, s.lines.length - 1);

export function advanceFast(s: FastSession, set: FastSet, ev: FastEvent): FastSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const stops = fastStops(set, s.mode), n = s.lines.length, check = s.mode === "check";
  const read = () => {
    const options = (ev as { options: number[] }).options, of = fastClips(set, s.mode)[0]!.questions;
    if (!Array.isArray(options) || options.length !== of.length || !options.every((o, i) => Number.isInteger(o) && o >= 0 && o < of[i]!.options_fi.length)) throw new RangeError("Every question needs an answer");
    return [...options];
  };
  const text = () => String((ev as { text: string }).text ?? "").slice(0, MAX_TEXT).trim();
  switch (`${s.phase}:${ev.type}`) {
    case "listen:ANSWER": return { ...s, first: read(), phase: "stop" };
    // An empty line is an honest answer: nothing was heard. It is counted as such, never refused.
    case "stop:WRITE": {
      const first = text(), lines = [...s.lines, { first, second: null }];
      if (check) return { ...s, lines, phase: lines.length === stops.length ? "keys" : "stop" };
      const all = heardCount(stops[n]!.stop.words, first) === stops[n]!.stop.words.length;
      return { ...s, lines, phase: !all && n < FAST_STOPS ? "again" : "heard" };
    }
    case "again:WRITE": return { ...s, lines: s.lines.map((l, i) => i === n - 1 ? { ...l, second: text() } : l), phase: "heard" };
    case "heard:CONTINUE": return { ...s, phase: n === FAST_STOPS && !s.second ? "settle" : n === stops.length ? "done" : "stop" };
    case "settle:ANSWER": return { ...s, second: read(), phase: "key" };
    case "key:CONTINUE": return { ...s, phase: "stop" };
    case "keys:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

export interface FastResult { questions: { first: number; second: number; of: number }; words: { first: number; second: number; of: number }; place: { right: number; of: number } | null }
export function fastResult(s: Pick<FastSession, "mode" | "first" | "second" | "lines">, set: FastSet): FastResult {
  const qs = fastClips(set, s.mode)[0]!.questions, right = (a: number[] | null) => (a ?? []).filter((o, i) => o === qs[i]!.correct_index).length;
  const stops = fastStops(set, s.mode), main = s.mode === "check" ? stops.length : FAST_STOPS;
  const sum = (from: number, to: number, line: (l: FastLine) => string) => s.lines.slice(from, to).reduce((k, l, i) => k + heardCount(stops[from + i]!.stop.words, line(l)), 0);
  const of = (from: number, to: number) => s.lines.slice(from, to).reduce((k, _, i) => k + stops[from + i]!.stop.words.length, 0);
  // The second listening may lose a word the first one had: what was heard at all is what counts then.
  const second = s.lines.slice(0, main).reduce((k, l, i) => { const w = stops[i]!.stop.words, a = heardWords(w, l.first), b = heardWords(w, l.second ?? ""); return k + w.filter((_, j) => a[j] !== "missed" || b[j] !== "missed").length; }, 0);
  return { questions: { first: right(s.first), second: right(s.second ?? s.first), of: qs.length }, words: { first: sum(0, main, l => l.first), second, of: of(0, main) },
    place: s.mode === "check" ? null : { right: sum(FAST_STOPS, stops.length, l => l.first), of: of(FAST_STOPS, stops.length) } };
}
/** The spoken words that did not come through at first, in the order of the run: what to listen for next time. */
export function fastMissed(s: Pick<FastSession, "mode" | "lines">, set: FastSet): FastWord[] {
  const stops = fastStops(set, s.mode), seen = new Set<string>();
  return s.lines.flatMap((l, i) => { const w = stops[i]!.stop.words, h = heardWords(w, l.first); return w.filter((_, j) => h[j] === "missed"); })
    .filter(w => normalizeFinnish(w.said_fi) !== normalizeFinnish(w.standard_fi) && !seen.has(w.said_fi) && !!seen.add(w.said_fi));
}

export function fastMissionResult(s: FastSession, set: FastSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done") throw new TypeError("The run is not finished");
  const r = fastResult(s, set), qs = fastClips(set, s.mode)[0]!.questions, said = (a: number[]) => a.map((o, i) => qs[i]!.options_fi[o]).join(" · ");
  const lines = s.lines.map(l => l.first || "—").join(" · ");
  return { taskId: set.id, firstAnswer: said(s.first!), firstCorrect: r.questions.first === r.questions.of,
    grammarTag: s.mode === "check" ? `fs d7 q:${r.questions.first}/${r.questions.of} w:${r.words.first}/${r.words.of}`
      : `fs run q:${r.questions.first}>${r.questions.second}/${r.questions.of} w:${r.words.first}>${r.words.second}/${r.words.of} p:${r.place!.right}/${r.place!.of}`,
    secondAnswer: s.second ? said(s.second) : "", repairCorrect: s.second ? r.questions.second === r.questions.of : null, transferText: lines };
}
/** Saves a finished run; the first run brings the set back with another passage after 7 days, however it went. */
export function completeFast(state: LearnerState, s: FastSession, set: FastSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, fastMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}
/** The two runs still in the recent history (null: not answered, or the record has left it). */
export function fastOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: FastResult | null; check: FastResult | null } {
  const out: { run: FastResult | null; check: FastResult | null } = { run: null, check: null };
  for (const a of attempts) {
    if (a.taskId !== setId) continue;
    const run = /^fs run q:(\d+)>(\d+)\/(\d+) w:(\d+)>(\d+)\/(\d+) p:(\d+)\/(\d+)$/.exec(a.grammarTag)?.slice(1).map(Number);
    const d7 = /^fs d7 q:(\d+)\/(\d+) w:(\d+)\/(\d+)$/.exec(a.grammarTag)?.slice(1).map(Number);
    if (run) out.run = { questions: { first: run[0]!, second: run[1]!, of: run[2]! }, words: { first: run[3]!, second: run[4]!, of: run[5]! }, place: { right: run[6]!, of: run[7]! } };
    if (d7) out.check = { questions: { first: d7[0]!, second: d7[0]!, of: d7[1]! }, words: { first: d7[2]!, second: d7[2]!, of: d7[3]! }, place: null };
  }
  return out;
}

/** What stands unsent on the screen; `heard`: the one listening of this step has sounded to its end. */
export interface FastInput { options: (number | null)[]; text: string; heard: boolean }
export const emptyFastInput = (set: FastSet, mode: FastMode): FastInput => ({ options: fastClips(set, mode)[0]!.questions.map(() => null), text: "", heard: false });
const copyInput = (i: FastInput): FastInput => ({ options: [...i.options], text: i.text, heard: i.heard });
/** An unfinished learner run kept on this device: the learner's own events, replayed on restore (as in guided discovery). */
export interface FastDraft { setId: string; mode: FastMode; reviews: number; events: FastEvent[]; input: FastInput; savedAt: string }
export function replayFast(set: FastSet, mode: FastMode, events: unknown): FastSession | null {
  if (!Array.isArray(events) || events.length > 3 * (FAST_STOPS + FAST_PLACE_STOPS) + 4) return null;
  try {
    let s = createFast(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !["ANSWER", "WRITE", "CONTINUE"].includes(String((e as FastEvent).type))) return null;
      s = advanceFast(s, set, e as FastEvent);
    }
    return s;
  } catch { return null; }
}
const validInput = (i: unknown, set: FastSet, mode: FastMode): i is FastInput => {
  const x = i as FastInput | null, qs = fastClips(set, mode)[0]!.questions;
  return !!x && typeof x === "object" && typeof x.text === "string" && x.text.length <= MAX_TEXT && typeof x.heard === "boolean" && Array.isArray(x.options) && x.options.length === qs.length &&
    x.options.every((o, k) => o === null || (Number.isInteger(o) && o >= 0 && o < qs[k]!.options_fi.length));
};
const started = (events: FastEvent[], input: FastInput) => events.length > 0 || input.heard || input.options.some(o => o !== null);
export function fastDraft(set: FastSet, mode: FastMode, reviews: number, events: FastEvent[], input: FastInput, now: Date = new Date()): FastDraft | null {
  const s = replayFast(set, mode, events);
  if (!s || s.phase === "done" || !validInput(input, set, mode) || !started(events, input)) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), input: copyInput(input), savedAt: now.toISOString() };
}
export function restoreFastDraft(raw: unknown, set: FastSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: FastDraft; session: FastSession } | null {
  const d = raw as FastDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0) || !validInput(d.input, set, mode)) return null;
  const session = replayFast(set, mode, d.events);
  if (!session || session.phase === "done" || !started(d.events, d.input)) return null;
  return { draft: { ...d, events: d.events.map(e => ({ ...e })), input: copyInput(d.input) }, session };
}
