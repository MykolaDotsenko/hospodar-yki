/**
 * «На час» for writing and speaking (methods yki-constructive-alignment, digital-task-literacy, prompted-self-repair,
 * spaced-retrieval; LEARN-10, LEARN-11, QL-07; research/yki №26 §7, item 19): one text, or four spoken answers in a row, with
 * a practice clock or without one.
 *
 *  1. start — the learner chooses the time, or no clock at all. The task is not shown before: reading it takes time too.
 *  2. work  — writing: one text. Speaking: something that happened, two situations, an opinion, each with its time to prepare
 *             and its time to speak. When the time is up the answer is taken as it stands and never changes again.
 *  3. look  — now what the task asked for is named, and for each point the learner shows the own sentence that does it, or
 *             says that it is missing (aloud: yes or no).
 *  4. fix   — no clock: the points that are missing, useful words and a possible answer are all there. The text is completed;
 *             of the four spoken answers the learner says one again. Can be passed over.
 *  5. again — only when something was missing in what has been completed: the second look at those points.
 *
 * Seven days later another task of the same kind, the same way.
 *
 * What was there within the time and what was there without the clock stay two results: a point that only needed more time is
 * another matter than one that was overlooked with minutes to spare (`timedAdvice`). All marks are the learner's own; nothing
 * is graded, and there is no level. The minutes are this project's practice time: the practice test of the Finnish National
 * Agency for Education gives 60 minutes for three texts (research/yki №29), and nobody has said how a text's own share looks.
 * The seconds for speaking are the ones that practice test uses; whether the live test keeps them is not published.
 *
 * Storage: the ordinary mission record under the set id, tag `ct run p:2>3/4 s:780 w:52 l:15 u:0` (points in time > at the
 * end / of; seconds for each answer; words of a text; minutes, or the pace of speaking in tenths, 0: no clock; answers that
 * the clock ended). The own first answers also stand as writing or speaking that nobody has judged; a voice never does.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { ownSentences, taskPoints, type TaskPart } from "./examTasks.ts";
import { addDiagnostic, completeMission, localDate, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

export type TimedSkill = "writing" | "speaking";
export type TimedTaskKind = "friend" | "office" | "opinion" | "tell" | "situation";
export interface TimedTask { id: string; kind: TimedTaskKind; title_uk: string; parts: TaskPart[]; /** Useful for this very answer: shown once the first one is given. */ words: { fi: string; uk: string }[]; model_fi: string }
export interface TimedRound { id: string; tasks: TimedTask[] }
export interface TimedSet { id: string; skill: TimedSkill; kind: "friend" | "office" | "opinion" | "talk"; level: string; place: string; title_uk: string; run: TimedRound; delayed_check: { run: TimedRound } }
export type TimedMode = "discover" | "check";
export type TimedPhase = "start" | "work" | "look" | "fix" | "again" | "done";

/** Practice minutes for one text; the second number is about its share of the hour the practice test gives for three. */
export const TIMED_MINUTES: Readonly<Record<"friend" | "office" | "opinion", readonly number[]>> = { friend: [10, 15], office: [10, 15], opinion: [15, 25] };
/** The words asked for, as in the practice test: 40, 40 and 70. */
export const TIMED_MIN_WORDS: Readonly<Record<"friend" | "office" | "opinion", number>> = { friend: 40, office: 40, opinion: 70 };
/** Seconds to prepare and to speak, as the practice test gives them (research/yki, observation of 25.12.2026). */
export const TIMED_SECONDS: Readonly<Record<"tell" | "situation" | "opinion", { prep: number; answer: number }>> = { tell: { prep: 60, answer: 90 }, situation: { prep: 22, answer: 25 }, opinion: { prep: 120, answer: 120 } };
/** The pace of a spoken round in tenths: as in the practice test, or half as much time again. */
export const TIMED_PACES: readonly number[] = [10, 15];
export const TIMED_TURNS: readonly TimedTaskKind[] = ["tell", "situation", "situation", "opinion"];
const MAX_TEXT = 4000, MAX_SECONDS = 9999, MAX_EVENTS = 10;

export type TimedClock = "off" | "on" | "up";
export type TimedEvent =
  | { type: "START"; /** Minutes for a text, the pace of a spoken round; null: no clock. */ time: number | null }
  | { type: "TEXT"; text: string; seconds: number; clock: TimedClock }
  | { type: "TURN"; /** False: the learner passed it over, or said nothing. */ said: boolean; /** Seconds spoken. */ seconds: number; clock: TimedClock }
  | { type: "LOOK"; at: number[][] }
  | { type: "FIX"; /** Which of the answers is given once more. */ task: number; text?: string; aloud?: boolean }
  | { type: "SKIP" }
  | { type: "AGAIN"; at: (number | null)[] };
export interface TimedAnswer { text: string; aloud: boolean; seconds: number; /** The clock ended it. */ up: boolean }
export interface TimedSession {
  setId: string; mode: TimedMode; phase: TimedPhase; preview: boolean; time: number | null;
  /** The first answers, in the order of the tasks; they never change. */ first: TimedAnswer[];
  /** For each task and point: the own sentence that does it, 0 for «said», -1 for «not there». */ look: number[][] | null;
  fixed: { task: number; text: string; aloud: boolean } | null;
  /** The second look at the completed answer: only the points that were missing. */ again: (number | null)[] | null;
}

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const cyrillic = /[а-яіїєґ]/i;
const finnish = (x: unknown): x is string => filled(x) && !cyrillic.test(x);
export function timedTaskProblems(t: TimedTask): string[] {
  if (!t || !filled(t.id) || !filled(t.title_uk)) return ["id or title"];
  if (!Array.isArray(t.parts) || !t.parts.length || !t.parts.every(p => finnish(p?.fi) && (p.point_uk === undefined || (filled(p.point_uk) && cyrillic.test(p.point_uk))))) return ["parts"];
  const bad: string[] = [], n = taskPoints(t).length, want = t.kind === "situation" ? [2, 2] : [3, 4];
  if (n < want[0]! || n > want[1]!) bad.push(`${n} points`);
  if (t.kind !== "tell" && !t.parts.some(p => !p.point_uk)) bad.push("nothing tells the situation");
  if (!Array.isArray(t.words) || t.words.length < 3 || !t.words.every(w => finnish(w?.fi) && filled(w.uk))) bad.push("words");
  if (!finnish(t.model_fi)) bad.push("possible answer");
  return bad;
}
export function timedSetProblems(s: TimedSet): string[] {
  if (!s || (s.skill !== "writing" && s.skill !== "speaking") || !(s.skill === "writing" ? /^ct-w-[a-z-]+$/ : /^ct-s-[a-z-]+$/).test(s.id ?? "") || ![s.level, s.place, s.title_uk].every(filled)) return ["set"];
  if (s.skill === "speaking" ? s.kind !== "talk" : !(s.kind in TIMED_MINUTES)) return ["kind"];
  const want = s.skill === "speaking" ? TIMED_TURNS : [s.kind];
  return [s.run, s.delayed_check?.run].flatMap((r, i) => {
    if (r?.id !== `${s.id}-${i + 1}` || !Array.isArray(r.tasks) || r.tasks.length !== want.length || !r.tasks.every((t, k) => t?.kind === want[k] && t.id === `${r.id}${"abcd"[k]}`)) return [`${s.id}: round ${i + 1}`];
    return r.tasks.flatMap(t => timedTaskProblems(t).map(p => `${t.id}: ${p}`));
  });
}
export const validateTimedSet = (s: TimedSet): boolean => timedSetProblems(s).length === 0;
export const timedRound = (set: TimedSet, mode: TimedMode): TimedRound => mode === "check" ? set.delayed_check.run : set.run;
/** What may be chosen before the start: minutes for a text, paces for a spoken round. */
export const timedChoices = (set: Pick<TimedSet, "skill" | "kind">): readonly number[] => set.skill === "speaking" ? TIMED_PACES : TIMED_MINUTES[set.kind as "friend"];
/** Seconds of one spoken answer at a pace. */
export function timedWindow(kind: TimedTaskKind, pace: number): { prep: number; answer: number } {
  const w = TIMED_SECONDS[kind as "tell"], at = (n: number) => Math.round(n * pace / 10);
  return { prep: at(w.prep), answer: at(w.answer) };
}
/** Whole minutes of a spoken round at a pace, preparing and speaking together. */
export const timedRoundMinutes = (pace: number): number => Math.round(TIMED_TURNS.reduce((n, k) => { const w = timedWindow(k, pace); return n + w.prep + w.answer; }, 0) / 60);

/* ---------- one run ---------- */
export function createTimed(set: TimedSet, mode: TimedMode, opts: { reviewerPreview?: boolean } = {}): TimedSession {
  if (!validateTimedSet(set)) throw new TypeError("Invalid timed set");
  return { setId: set.id, mode, phase: "start", preview: !!opts.reviewerPreview, time: null, first: [], look: null, fixed: null, again: null };
}
/** How many own sentences there are to point at: an answer said aloud only has «said», an empty one has nothing. */
const places = (a: Pick<TimedAnswer, "text" | "aloud">): number => a.text ? ownSentences(a.text).length : a.aloud ? 1 : 0;
const goodPlace = (x: unknown, a: Pick<TimedAnswer, "text" | "aloud">): x is number => Number.isInteger(x) && (x as number) >= -1 && (x as number) < places(a);
const goodSeconds = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= MAX_SECONDS;
const goodClock = (c: unknown, time: number | null): c is TimedClock => c === "off" || ((c === "on" || c === "up") && time !== null);
/** The points of a task that are missing in the first answer: places in the list of its points. */
export const timedMissing = (s: Pick<TimedSession, "look">, task: number): number[] => (s.look?.[task] ?? []).flatMap((x, i) => x === -1 ? [i] : []);
/** The answer to give again: the one with the most missing points; of equal ones the first; with nothing missing, the longest task. */
export function timedToRepeat(s: Pick<TimedSession, "look">): number {
  const missing = (s.look ?? []).map((_, i) => timedMissing(s, i).length), most = Math.max(...missing, 0);
  return most > 0 ? missing.indexOf(most) : Math.max(0, missing.length - 1);
}
/** One step. Throws when something is missing, or when an event does not belong to the phase (first answers never change). */
export function advanceTimed(s: TimedSession, set: TimedSet, ev: TimedEvent): TimedSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const tasks = timedRound(set, s.mode).tasks;
  switch (`${s.phase}:${ev.type}`) {
    case "start:START": {
      const { time } = ev as Extract<TimedEvent, { type: "START" }>;
      if (time !== null && !timedChoices(set).includes(time)) throw new TypeError("Unknown time");
      return { ...s, time, phase: "work" };
    }
    case "work:TEXT": {
      const e = ev as Extract<TimedEvent, { type: "TEXT" }>, text = String(e.text ?? "").slice(0, MAX_TEXT).trim();
      if (set.skill !== "writing" || !goodSeconds(e.seconds) || !goodClock(e.clock, s.time)) throw new TypeError("A text, its time and the clock");
      if (!text && e.clock !== "up") throw new Error("Empty answer");                       // only the clock may take an empty page
      return { ...s, time: e.clock === "off" ? null : s.time, first: [{ text, aloud: false, seconds: e.seconds, up: e.clock === "up" }], phase: "look" };
    }
    case "work:TURN": {
      const e = ev as Extract<TimedEvent, { type: "TURN" }>;
      if (set.skill !== "speaking" || typeof e.said !== "boolean" || !goodSeconds(e.seconds) || !goodClock(e.clock, s.time)) throw new TypeError("Said or not, its time and the clock");
      const first = [...s.first, { text: "", aloud: e.said, seconds: e.said ? e.seconds : 0, up: e.said && e.clock === "up" }];
      return { ...s, time: e.clock === "off" ? null : s.time, first, phase: first.length === tasks.length ? "look" : "work" };
    }
    case "look:LOOK": {
      const { at } = ev as Extract<TimedEvent, { type: "LOOK" }>;
      if (!Array.isArray(at) || at.length !== tasks.length || !at.every((row, k) => Array.isArray(row) && row.length === taskPoints(tasks[k]!).length && row.every(x => goodPlace(x, s.first[k]!)))) throw new TypeError("One look for each point");
      return { ...s, look: at.map(r => [...r]), phase: "fix" };
    }
    case "fix:FIX": {
      const e = ev as Extract<TimedEvent, { type: "FIX" }>, text = String(e.text ?? "").slice(0, MAX_TEXT).trim(), aloud = set.skill === "speaking" && e.aloud === true;
      if (!Number.isInteger(e.task) || e.task < 0 || e.task >= tasks.length) throw new TypeError("Which answer is given again");
      if (!text && !aloud) throw new Error("Empty answer");
      return { ...s, fixed: { task: e.task, text, aloud }, phase: timedMissing(s, e.task).length > 0 ? "again" : "done" };
    }
    case "fix:SKIP": return { ...s, phase: "done" };
    case "again:AGAIN": {
      const { at } = ev as Extract<TimedEvent, { type: "AGAIN" }>, { task } = s.fixed!, missing = timedMissing(s, task);
      if (!Array.isArray(at) || at.length !== s.look![task]!.length || !at.every((x, i) => missing.includes(i) ? goodPlace(x, s.fixed!) : x === null)) throw new TypeError("One look for each missing point");
      return { ...s, again: [...at], phase: "done" };
    }
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

const words = (text: string): number => text.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)?.length ?? 0;
/** What was there within the time, and at the end, by the learner's own marks. */
export interface TimedResult { points: { first: number; last: number; of: number }; seconds: number[]; /** Words of the first text; 0 when it was said. */ words: number; /** Minutes, or the pace in tenths; 0: no clock. */ time: number; /** Answers the clock ended. */ up: number; /** Answers not given at all. */ empty: number }
export function timedResult(s: Pick<TimedSession, "first" | "look" | "again" | "time">): TimedResult {
  const all = (s.look ?? []).flat(), first = all.filter(x => x !== -1).length, more = (s.again ?? []).filter(x => x !== null && x !== -1).length;
  return { points: { first, last: first + more, of: all.length }, seconds: s.first.map(a => a.seconds), words: words(s.first[0]?.text ?? ""), time: s.time ?? 0, up: s.first.filter(a => a.up).length, empty: s.first.filter(a => !a.text && !a.aloud).length };
}
/**
 * What this run itself shows about the use of time, one thing only, the one that matters most:
 *  - `empty`   an answer was not given at all;
 *  - `plan`    the time ran out and something asked is missing;
 *  - `reread`  something is missing although there was time left, or no clock at all;
 *  - `short`   everything is there, but a long spoken answer ended before half of its time;
 *  - `late`    everything is there, but the time ran out before the text could be checked;
 *  - `check`   everything is there with a good part of the time left: it can go into checking;
 *  - `good`    everything is there.
 */
export type TimedAdvice = "empty" | "plan" | "reread" | "short" | "late" | "check" | "good";
export function timedAdvice(s: Pick<TimedSession, "first" | "look" | "again" | "time" | "mode">, set: TimedSet): TimedAdvice {
  const r = timedResult(s), missing = r.points.of - r.points.first, tasks = timedRound(set, s.mode).tasks;
  if (r.empty > 0) return "empty";
  if (missing > 0) return s.first.some((a, k) => a.up && timedMissing(s, k).length > 0) ? "plan" : "reread";
  if (set.skill === "speaking") return s.time !== null && s.first.some((a, k) => tasks[k]!.kind !== "situation" && a.seconds < timedWindow(tasks[k]!.kind, s.time!).answer / 2) ? "short" : "good";
  if (s.time === null) return "good";
  return r.up > 0 ? "late" : s.time * 60 - r.seconds[0]! >= s.time * 60 / 4 ? "check" : "good";
}
const SAID = "[said aloud]", NOTHING = "—";
export function timedMissionResult(s: TimedSession, set: TimedSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.look) throw new TypeError("The run is not finished");
  const r = timedResult(s);
  return { taskId: set.id, grammarTag: `ct ${s.mode === "check" ? "d7" : "run"} p:${r.points.first}>${r.points.last}/${r.points.of} s:${r.seconds.map(n => set.skill === "speaking" ? Math.min(n, 999) : n).join("+")} w:${r.words} l:${r.time} u:${r.up}`,
    firstAnswer: s.first.map(a => a.text || (a.aloud ? SAID : NOTHING)).join(" · "), firstCorrect: r.points.first === r.points.of, secondAnswer: "", repairCorrect: null,
    transferText: s.fixed?.text || (s.fixed?.aloud ? SAID : "") || s.first.at(-1)!.text || (s.first.some(a => a.aloud) ? SAID : "[nothing written]") };
}
/** Saves a finished run: the mission record, and every first answer as writing or speaking that nobody has judged. */
export function completeTimed(state: LearnerState, s: TimedSession, set: TimedSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, timedMissionResult(s, set), now), tasks = timedRound(set, s.mode).tasks;
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return s.first.reduce((st, a, k) => a.text || a.aloud ? addDiagnostic(st, { skill: set.skill, taskId: tasks[k]!.id, status: "ungraded", response: a.text || "[said aloud, not recorded here]" }, now) : st, next);
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function timedOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: Omit<TimedResult, "empty"> | null; check: Omit<TimedResult, "empty"> | null } {
  const find = (kind: "run" | "d7") => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^ct (run|d7) p:(\d+)>(\d+)\/(\d+) s:([\d+]+) w:(\d+) l:(\d+) u:(\d+)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { points: { first: Number(m[2]), last: Number(m[3]), of: Number(m[4]) }, seconds: m[5]!.split("+").map(Number), words: Number(m[6]), time: Number(m[7]), up: Number(m[8]) };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/* ---------- an unfinished run ---------- */
/** What stands in the open fields: the text, its seconds and whether the clock is on, the looks, and which answer is given again. */
export interface TimedInput { text: string; seconds: number; clock: boolean; at: (number | null)[][]; again: number | null }
export const emptyTimedInput = (round: TimedRound): TimedInput => ({ text: "", seconds: 0, clock: false, at: round.tasks.map(t => taskPoints(t).map(() => null)), again: null });
/** Seconds left for a text; null: no clock. */
export const timedLeft = (minutes: number | null, x: Pick<TimedInput, "seconds" | "clock">): number | null => minutes === null || !x.clock ? null : Math.max(0, minutes * 60 - x.seconds);
export interface TimedDraft { setId: string; mode: TimedMode; reviews: number; events: TimedEvent[]; input: TimedInput; savedAt: string }
const EVENTS = ["START", "TEXT", "TURN", "LOOK", "FIX", "SKIP", "AGAIN"];
const goodInput = (x: TimedInput | undefined, round: TimedRound): x is TimedInput => !!x && typeof x === "object" && typeof x.text === "string" && x.text.length <= MAX_TEXT && goodSeconds(x.seconds) && typeof x.clock === "boolean" &&
  Array.isArray(x.at) && x.at.length === round.tasks.length && x.at.every((r, k) => Array.isArray(r) && r.length === taskPoints(round.tasks[k]!).length && r.every(v => v === null || (Number.isInteger(v) && v >= -1 && v < 200))) &&
  (x.again === null || (Number.isInteger(x.again) && x.again >= 0 && x.again < round.tasks.length));
export function replayTimed(set: TimedSet, mode: TimedMode, events: unknown): TimedSession | null {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) return null;
  try {
    let s = createTimed(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as TimedEvent).type))) return null;
      s = advanceTimed(s, set, e as TimedEvent);
    }
    return s;
  } catch { return null; }
}
const copy = (x: TimedInput): TimedInput => ({ text: x.text.slice(0, MAX_TEXT), seconds: x.seconds, clock: x.clock, at: x.at.map(r => [...r]), again: x.again });
/** A run worth keeping: one that has been started. The time already spent is kept, the time away from the page is not counted. */
export function timedDraft(set: TimedSet, mode: TimedMode, reviews: number, events: TimedEvent[], input: TimedInput, now: Date = new Date()): TimedDraft | null {
  const s = replayTimed(set, mode, events);
  return !s || s.phase === "done" || s.phase === "start" ? null : { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), input: copy(input), savedAt: now.toISOString() };
}
export function restoreTimedDraft(raw: unknown, set: TimedSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: TimedDraft; session: TimedSession } | null {
  const d = raw as TimedDraft | null, mode = discoveryModeNow(discoveryStatus(set, state, today));
  if (!d || typeof d !== "object" || d.setId !== set.id || !mode || d.mode !== mode || !goodInput(d.input, timedRound(set, mode)) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayTimed(set, mode, d.events);
  return session && session.phase !== "done" && session.phase !== "start" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: copy(d.input) }, session } : null;
}
