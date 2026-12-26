/**
 * How each game goes, as a list of what the learner did (gamification, SENS-09): the state of a game is always its events
 * played again, so a game left half-way comes back exactly as it was, and nothing an event says can be changed later.
 */
import { followWords, type CourierAt, type CourierRun, type CourierTrip } from "./gameCourier.ts";
import { sameRoom, tidyByWords, type RoomMove, type RoomSpot, type RoomState, type RoomTask } from "./gameRoom.ts";
import { brokenClue, fullAnswer, type Puzzle, type PuzzleAnswer } from "./gamePuzzles.ts";
import { forbiddenWords, isTheWord, toldWordCount, TOLD_MIN_WORDS, type Riddle, type ToldWord } from "./gameWordsTold.ts";
import type { GameEnd } from "./games.ts";

export type GameEvent = string;
const after = (e: GameEvent, name: string): string | null => e.startsWith(`${name}:`) ? e.slice(name.length + 1) : null;

/* ---- «Кур'єр»: find the house from what is said ---- */
export interface FollowRun { /** The text was open before the first answer. */ read: boolean; text: boolean; taps: string[]; phase: "find" | "again" | "done"; right: boolean }
export function replayFollow(t: CourierTrip, events: readonly GameEvent[]): FollowRun {
  const r: FollowRun = { read: false, text: false, taps: [], phase: "find", right: false };
  for (const e of events) {
    const tap = after(e, "tap");
    if (e === "text") { r.text = true; if (r.taps.length === 0) r.read = true; }
    else if (tap !== null && r.phase !== "done" && t.town.places.includes(tap)) {
      r.taps.push(tap);
      if (r.taps.length === 1) r.right = tap === t.goal;
      r.text = true;
      r.phase = tap === t.goal || r.taps.length === 2 ? "done" : "again";
    }
  }
  return r;
}
export const followEnd = (t: CourierTrip, events: readonly GameEvent[]): GameEnd | null => {
  const r = replayFollow(t, events);
  return r.phase !== "done" ? null : { taskId: t.id, answer: { skill: r.read ? "reading" : "listening", correct: r.right, text: r.taps.join(", ") } };
};

/* ---- «Кімната»: put the things where the words say ---- */
export interface PutRun { step: number; room: RoomState; phase: "ask" | "again" | "shown" | "done"; read: boolean; text: boolean; firsts: boolean[]; wrong: { thing: string; to: RoomSpot } | null; said: string[] }
export function replayPut(t: RoomTask, events: readonly GameEvent[]): PutRun {
  const steps = t.steps ?? [], r: PutRun = { step: 0, room: t.start, phase: steps.length > 0 ? "ask" : "done", read: false, text: false, firsts: [], wrong: null, said: [] };
  const on = (where = steps[r.step]!.to) => { const s = steps[r.step]!; r.room = { ...r.room, [s.thing]: where }; r.step++; r.wrong = null; r.text = false; r.phase = r.step < steps.length ? "ask" : "done"; };
  for (const e of events) {
    const put = after(e, "put"), s = steps[r.step];
    if (!s) break;
    if (e === "text") { r.text = true; if (r.phase === "ask") r.read = true; }
    else if (e === "next" && r.phase === "shown") on();
    else if (put !== null && (r.phase === "ask" || r.phase === "again")) {
      const [thing, to] = put.split(">") as [string, string], later = steps.slice(r.step + 1);
      // between the bed and the table is beside the table too: right, and it stays there unless a later sentence needs the place
      const beside = s.to === "table-beside" && to === "between" && !Object.values(r.room).includes("between"), right = thing === s.thing && (to === s.to || beside), stays = beside && !later.some(x => x.to === "between");
      if (r.phase === "ask") { r.firsts.push(right); r.said.push(put); }
      if (right) on(stays ? to : s.to); else { r.wrong = { thing, to }; r.text = true; r.phase = r.phase === "ask" ? "again" : "shown"; }
    }
  }
  return r;
}
export const putEnd = (t: RoomTask, events: readonly GameEvent[]): GameEnd | null => {
  const r = replayPut(t, events);
  return r.phase !== "done" ? null : { taskId: t.id, answer: { skill: r.read ? "reading" : "listening", correct: r.firsts.every(Boolean), text: `${r.firsts.filter(Boolean).length}/${r.firsts.length}: ${r.said.join(", ")}` } };
};

/* ---- the learner's own words move the courier or the room ---- */
export interface GuideRun { at: CourierAt; log: { text: string; run: CourierRun }[]; blocks: number; stops: number; again: number; done: boolean }
export function replayGuide(t: CourierTrip, events: readonly GameEvent[]): GuideRun {
  const fresh = (again: number): GuideRun => ({ at: t.from, log: [], blocks: 0, stops: 0, again, done: false });
  let r = fresh(0), moved = false;
  for (const e of events) {
    const text = after(e, "say");
    if (r.done) break;
    if (e === "reset") { r = fresh(r.again + 1); moved = false; }
    else if (text !== null) {
      const run = followWords(t.town, r.at, text, t.goal, moved);
      r = { ...r, at: run.at, log: [...r.log, { text, run }], blocks: r.blocks + run.blocks, stops: r.stops + (run.steps.some(s => s.ask) ? 1 : 0), done: run.found === t.goal };
      moved = run.moved;
    }
  }
  return r;
}
export interface TellRun { room: RoomState; log: { text: string; moves: RoomMove[] }[]; steps: number; stops: number; again: number; done: boolean }
export function replayTell(t: RoomTask, events: readonly GameEvent[]): TellRun {
  const fresh = (again: number): TellRun => ({ room: t.start, log: [], steps: 0, stops: 0, again, done: false });
  let r = fresh(0), last: string | null = null;
  for (const e of events) {
    const text = after(e, "say");
    if (r.done) break;
    if (e === "reset") { r = fresh(r.again + 1); last = null; }
    else if (text !== null) {
      const run = tidyByWords(r.room, text, last);
      last = run.moves.map(m => m.thing).filter(Boolean).at(-1) ?? last;
      r = { ...r, room: run.room, log: [...r.log, { text, moves: run.moves }], steps: r.steps + run.moves.filter(m => m.to && !m.ask).length, stops: r.stops + (run.moves.some(m => m.ask) ? 1 : 0), done: sameRoom(run.room, t.target!) };
    }
  }
  return r;
}
const spoken = (log: readonly { text: string }[]) => log.map(l => l.text).join(" / ");
export const guideEnd = (t: CourierTrip, events: readonly GameEvent[]): GameEnd | null => { const r = replayGuide(t, events); return r.done ? { taskId: t.id, told: { text: spoken(r.log), steps: r.blocks, stops: r.stops } } : null; };
export const tellEnd = (t: RoomTask, events: readonly GameEvent[]): GameEnd | null => { const r = replayTell(t, events); return r.done ? { taskId: t.id, told: { text: spoken(r.log), steps: r.steps, stops: r.stops } } : null; };

/* ---- «Хто є хто» ---- */
export interface PuzzleRun { checks: { answer: PuzzleAnswer; broken: number | null }[]; done: boolean; solved: boolean }
export function replayPuzzle(p: Puzzle, events: readonly GameEvent[]): PuzzleRun {
  const r: PuzzleRun = { checks: [], done: false, solved: false };
  for (const e of events) {
    if (r.done) break;
    const check = after(e, "check");
    if (e === "show" && r.checks.length > 0) r.done = true;
    else if (check !== null) {
      let answer: PuzzleAnswer;
      try { answer = JSON.parse(check) as PuzzleAnswer; } catch { continue; }
      if (!Array.isArray(answer) || !answer.every(Array.isArray) || !fullAnswer(p, answer)) continue;
      const broken = brokenClue(p, answer);
      r.checks.push({ answer, broken });
      if (broken === null) { r.done = true; r.solved = true; }
    }
  }
  return r;
}
export const puzzleEnd = (p: Puzzle, events: readonly GameEvent[]): GameEnd | null => {
  const r = replayPuzzle(p, events);
  return r.done ? { taskId: p.id, answer: { skill: "reading", correct: r.checks[0]!.broken === null, text: `checks: ${r.checks.length}${r.solved ? "" : ", shown"}` } } : null;
};

/* ---- «Поясни слово» ---- */
export interface RiddleRun { clues: number; guesses: { word: string; at: number }[]; done: boolean; /** With how many clues it was guessed. */ solved: number | null; /** The text was open before the first guess. */ read: boolean; text: boolean; /** The first guess was the word: only this is evidence, a later one had a «no» and one more clue. */ first: boolean }
export function replayRiddle(x: Riddle, events: readonly GameEvent[]): RiddleRun {
  const r: RiddleRun = { clues: 1, guesses: [], done: false, solved: null, read: false, text: false, first: false };
  for (const e of events) {
    if (r.done) break;
    const word = after(e, "guess");
    if (e === "text") { r.text = true; if (r.guesses.length === 0) r.read = true; }
    else if (e === "clue" && r.clues < x.clues.length) r.clues++;
    else if (e === "show" && r.clues === x.clues.length) r.done = true;
    else if (word !== null) {
      r.guesses.push({ word, at: r.clues });
      if (r.guesses.length === 1) r.first = isTheWord(x, word);
      if (isTheWord(x, word)) { r.done = true; r.solved = r.clues; } else if (r.clues < x.clues.length) r.clues++;
    }
  }
  return r;
}
export const riddleEnd = (x: Riddle, events: readonly GameEvent[]): GameEnd | null => {
  const r = replayRiddle(x, events);
  return r.done ? { taskId: x.id, answer: { skill: r.read ? "reading" : "listening", correct: r.first, text: `clues: ${r.clues}; ${r.guesses.map(g => g.word).join(", ")}` } } : null;
};
/** What keeps an explanation from being sent: a word that may not be used, or hardly any words at all. */
export type ToldLook = { ok: true } | { ok: false; forbidden: string[]; short: boolean };
export function lookAtTold(x: ToldWord, text: string, lexicon: Parameters<typeof forbiddenWords>[2]): ToldLook {
  const forbidden = forbiddenWords(text, x, lexicon), short = toldWordCount(text) < TOLD_MIN_WORDS;
  return forbidden.length === 0 && !short ? { ok: true } : { ok: false, forbidden, short };
}

/** An unfinished game: what was done, what stands in the field, and which new task it was. */
export interface GameDraft { id: string; seed: number | null; size: number; events: GameEvent[]; value: string; savedAt: string }
export const GAME_EVENTS_MAX = 80, GAME_VALUE_MAX = 600;
export function goodGameDraft(raw: unknown, id: string): GameDraft | null {
  const d = raw as GameDraft | null;
  return d && typeof d === "object" && d.id === id && (d.seed === null || Number.isInteger(d.seed)) && [1, 2, 3, 4, 5].includes(d.size) && Array.isArray(d.events) && d.events.length <= GAME_EVENTS_MAX
    && d.events.every(e => typeof e === "string" && e.length <= GAME_VALUE_MAX + 10) && typeof d.value === "string" && d.value.length <= GAME_VALUE_MAX ? d : null;
}
