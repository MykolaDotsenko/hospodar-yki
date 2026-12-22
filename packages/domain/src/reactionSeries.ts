/**
 * «П'ять ситуацій поспіль» (pragmatic-speech-acts, yki-constructive-alignment, chunk-learning; LEARN-10, R04-L2): short
 * everyday situations answered one after another without help in between, then looked at together.
 *
 *  - five situations of five different speech acts and themes; not yet met ones come first, so a second series is new;
 *  - own answers first: aloud (nobody but the learner hears them) or in writing. No model, tip or phrase before all five are
 *    answered or passed over — the learner keeps going, as one has to when a situation is over in half a minute;
 *  - then one at a time: the act's three moves are checked by the learner on their OWN answer, and only after that check do
 *    the possible answer and the act's set phrases appear;
 *  - at the end one of the acts again in a NEW situation, by default the one with the fewest moves;
 *  - a situation passed over may be answered calmly while looking back; if it is not, its model stays hidden and nothing is
 *    recorded, so it is still a new one next time;
 *  - nothing is scored, no level, no YKI claim: the check is the learner's report.
 *
 * Time is the learner's own choice (none, or an own practice window that never moves the page on by itself).
 */
import type { Skill } from "./learner.ts";
import { togglePhrase } from "./actPhrases.ts";

export interface SpeechAct { id: string; act: string; name_uk: string; moves_uk: string[]; phrases: { fi: string; uk: string }[] }
export interface SeriesItem { id: string; domain: string; act: string; stimulus_fi: string; objective_uk: string; model_answer_fi: string; feedback_uk: string; transfer_prompt_fi: string }
export type SeriesMode = "aloud" | "written";
/** An own practice window in seconds; not an official YKI time. */
export const SERIES_WINDOW_SECONDS = 30;
export const SERIES_SIZE = 5;
export const SERIES_MAX_CHARS = 600;

export function validateSpeechAct(x: unknown): x is SpeechAct {
  const a = x as SpeechAct;
  const words = (v: unknown) => typeof v === "string" && v.trim().length > 0;
  return Boolean(a) && words(a.act) && a.id === `act-${a.act}` && words(a.name_uk) && Array.isArray(a.moves_uk) && a.moves_uk.length === 3 && a.moves_uk.every(m => words(m) && m.endsWith("?"))
    && Array.isArray(a.phrases) && a.phrases.length >= 3 && a.phrases.every(p => words(p?.fi) && words(p?.uk));
}

/**
 * The next series: situations never answered come first, then those whose new situation is still ahead, then the rest;
 * inside that order no act and no theme twice while others are left. Deterministic: the same history gives the same series.
 */
export function pickSeries<T extends SeriesItem>(items: readonly T[], known: ReadonlySet<string>, size = SERIES_SIZE): T[] {
  const rank = (i: T) => known.has(`${i.id}-transfer`) ? 2 : known.has(i.id) ? 1 : 0;
  const left = items.map((i, n) => ({ i, n })).sort((a, b) => rank(a.i) - rank(b.i) || a.n - b.n).map(x => x.i);
  const out: T[] = [];
  const fits: ((i: T) => boolean)[] = [
    i => !out.some(o => o.act === i.act || o.domain === i.domain),
    i => !out.some(o => o.act === i.act),
    () => true,
  ];
  while (out.length < size && left.length > 0) {
    // a new situation of an act already in the series is still better than one answered before
    const best = Math.min(...left.map(rank)), pool = left.filter(i => rank(i) === best);
    const next = fits.map(f => pool.find(f)).find(Boolean)!;
    out.push(next); left.splice(left.indexOf(next), 1);
  }
  return out;
}

export interface SeriesTurn { id: string; answered: boolean; text: string; moves: number[] | null }
export interface SeriesRun {
  mode: SeriesMode; turns: SeriesTurn[];
  phase: "speak" | "review" | "again" | "done";
  at: number;                                       // the situation on the screen while speaking and reviewing
  again: SeriesTurn | null;
  /** Set phrases marked while looking back (card ids, actPhrases.ts): the final save brings them back the next day. */
  marked: string[];
}
export type SeriesEvent =
  | { type: "ANSWER"; text?: string } | { type: "PASS" }
  | { type: "CHECK"; moves: number[] } | { type: "NEXT" }
  | { type: "CHOOSE"; id: string } | { type: "MARK_PHRASE"; id: string } | { type: "FINISH" };
export type SeriesErrorCode = "NOT_ALLOWED" | "EMPTY" | "BAD_CHECK" | "BAD_SERIES";
export class SeriesError extends Error { constructor(public code: SeriesErrorCode, message: string = code) { super(message); this.name = "SeriesError"; } }

export function startSeries(ids: readonly string[], mode: SeriesMode): SeriesRun {
  if (ids.length === 0 || new Set(ids).size !== ids.length) throw new SeriesError("BAD_SERIES");
  return { mode, phase: "speak", at: 0, turns: ids.map(id => ({ id, answered: false, text: "", moves: null })), again: null, marked: [] };
}
const MOVES = 3;
function checked(moves: readonly number[]): number[] {
  if (new Set(moves).size !== moves.length || !moves.every(m => Number.isInteger(m) && m >= 0 && m < MOVES)) throw new SeriesError("BAD_CHECK");
  return [...moves].sort((a, b) => a - b);
}
/** Written answers need words; spoken ones are the learner's own word that they said it. */
function said(run: SeriesRun, text: string | undefined): string {
  const t = (text ?? "").trim().slice(0, SERIES_MAX_CHARS);
  if (run.mode === "written" && !t) throw new SeriesError("EMPTY");
  return run.mode === "written" ? t : "";
}
const withTurn = (run: SeriesRun, at: number, patch: Partial<SeriesTurn>): SeriesTurn[] => run.turns.map((t, i) => (i === at ? { ...t, ...patch } : t));

export function seriesReducer(run: SeriesRun, e: SeriesEvent): SeriesRun {
  const turn = run.turns[run.at];
  switch (e.type) {
    case "ANSWER":
      if (run.phase === "speak" && turn) return forward({ ...run, turns: withTurn(run, run.at, { answered: true, text: said(run, e.text) }) });
      if (run.phase === "review" && turn && !turn.answered) return { ...run, turns: withTurn(run, run.at, { answered: true, text: said(run, e.text) }) };      // now without hurry
      if (run.phase === "again" && run.again && !run.again.answered) return { ...run, again: { ...run.again, answered: true, text: said(run, e.text) } };
      break;
    case "PASS":
      if (run.phase === "speak" && turn) return forward(run);
      break;
    case "CHECK":
      if (run.phase === "review" && turn?.answered && turn.moves === null) return { ...run, turns: withTurn(run, run.at, { moves: checked(e.moves) }) };
      if (run.phase === "again" && run.again?.answered && run.again.moves === null) return { ...run, again: { ...run.again, moves: checked(e.moves) } };
      break;
    case "NEXT":
      if (run.phase === "review" && turn && (!turn.answered || turn.moves !== null))
        return run.at + 1 < run.turns.length ? { ...run, at: run.at + 1 } : run.turns.some(t => t.answered) ? { ...run, phase: "again", again: blank(weakest(run).id) } : { ...run, phase: "done" };
      break;
    case "CHOOSE":
      if (run.phase === "again" && run.again && !run.again.answered && run.turns.some(t => t.id === e.id && t.answered)) return { ...run, again: blank(e.id) };
      break;
    case "MARK_PHRASE":
      if (run.phase === "review" && turn && modelOpen(turn) && typeof e.id === "string") return { ...run, marked: togglePhrase(run.marked, e.id) };
      break;
    case "FINISH":
      if (run.phase === "again" && (!run.again?.answered || run.again.moves !== null)) return { ...run, phase: "done" };
      break;
  }
  throw new SeriesError("NOT_ALLOWED", `${e.type} is not allowed now`);
}
const blank = (id: string): SeriesTurn => ({ id, answered: false, text: "", moves: null });
const forward = (run: SeriesRun): SeriesRun => run.at + 1 < run.turns.length ? { ...run, at: run.at + 1 } : { ...run, phase: "review", at: 0 };
/** What is worth saying once more: the first answered situation with the fewest moves of its act. */
export function weakest(run: SeriesRun): SeriesTurn {
  const answered = run.turns.filter(t => t.answered);
  return answered.reduce((a, b) => (b.moves?.length ?? 0) < (a.moves?.length ?? 0) ? b : a, answered[0]!);
}
/** The model, the tip and the phrases of a turn: only once the learner has checked their own answer. */
export const modelOpen = (turn: SeriesTurn): boolean => turn.answered && turn.moves !== null;

/**
 * Ungraded evidence with the ids the single card uses, so the two never disagree about what the learner has met: the
 * answer is the card's first answer, the last situation its new situation. `seen` = the card was answered before.
 */
export function seriesEvidence(run: SeriesRun, seen: (id: string) => boolean): { skill: Skill; taskId: string; status: "ungraded"; response: string }[] {
  if (run.phase !== "done") throw new SeriesError("NOT_ALLOWED", "Finish the series first");
  const how = run.mode === "aloud" ? "said aloud, not recorded here" : "in writing";
  const row = (t: SeriesTurn, taskId: string, label: string) => ({
    skill: "speaking" as const, taskId, status: "ungraded" as const,
    response: `[${label}; ${how}; own check of the act: ${t.moves?.length ?? 0} of ${MOVES}]${t.text ? ` ${t.text}` : ""}`,
  });
  return [
    ...run.turns.filter(t => t.answered).map(t => row(t, t.id, seen(t.id) ? "series, met before" : "series of situations")),
    ...(run.again?.answered ? [row(run.again, `${run.again.id}-transfer`, "new situation after a series, no model")] : []),
  ];
}

/* ---------- unfinished series on this device ---------- */
export interface SeriesDraft { ids: string[]; mode: SeriesMode; events: SeriesEvent[]; value: string; savedAt: string }
/** Replays the learner's own steps; anything that does not replay exactly (changed bank, foreign data) is refused whole. */
export function restoreSeriesDraft(raw: unknown, exists: (id: string) => boolean): { run: SeriesRun; events: SeriesEvent[]; value: string } | null {
  const d = raw as SeriesDraft;
  try {
    if (!d || !Array.isArray(d.ids) || !d.ids.every(id => typeof id === "string" && exists(id)) || !["aloud", "written"].includes(d.mode) || !Array.isArray(d.events) || d.events.length > 120) return null;
    const run = d.events.reduce(seriesReducer, startSeries(d.ids, d.mode));
    return run.phase === "done" ? null : { run, events: [...d.events], value: typeof d.value === "string" ? d.value.slice(0, SERIES_MAX_CHARS) : "" };
  } catch { return null; }
}
