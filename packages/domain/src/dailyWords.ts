/**
 * «Слова на сьогодні» — a daily portion for the dictionary (spaced-retrieval, chunk-learning; R8-16, GL-05): first the
 * words whose day has come, then a few new ones. New words come in the order they are worth learning: what the learner
 * already said they do not know, then the most frequent words, with every third word from the themes the learner chose.
 *
 * Each candidate is recalled before its meaning is shown; a known one is passed over and never learned twice, an unknown
 * one goes to «Мій словник» and is learned there until it is recalled (ownWords.ts), then returns after 1/3/7/14/30 days.
 *
 * The portion is a choice, not a duty: nothing is counted up, lost or reported when a day is skipped. Pure.
 */
import { coreStatus, type CoreRecord } from "./coreWords.ts";
import type { LocalDate } from "./learner.ts";
import { localDate } from "./learner.ts";

/** A portion is learned in rounds of eight, so the choices are half a round, one and one and a half. */
export const DAILY_NEW = [4, 8, 12] as const;
export type DailyNew = (typeof DAILY_NEW)[number];
export const DAILY_NEW_DEFAULT: DailyNew = 8;
/** Every word comes back five times (after 1, 3, 7, 14 and 30 days): what a steady portion adds up to each day. */
export const repeatsADay = (portion: number): number => portion * 5;
export const parseDailyNew = (v: unknown): DailyNew => DAILY_NEW.find(n => n === v) ?? DAILY_NEW_DEFAULT;

export interface Candidate { id: string; word_fi: string }
/** `core` in order of frequency; `themed` in the order of the learner's themes. Two frequent words, then one of a theme. */
export function newWordQueue<T extends Candidate>(core: readonly T[], themed: readonly T[], record: CoreRecord, mine: ReadonlySet<string>): { waiting: T[]; fresh: T[] } {
  const all = [...core, ...themed], of = (status: string, xs: readonly T[]) => xs.filter(w => coreStatus(w, record, mine) === status);
  const a = of("new", core), b = of("new", themed), fresh: T[] = [];
  for (let i = 0, j = 0; i < a.length || j < b.length;) {
    if (i < a.length && (fresh.length % 3 < 2 || j >= b.length)) fresh.push(a[i++]!); else fresh.push(b[j++]!);
  }
  return { waiting: of("waiting", all), fresh };
}
/** Several ordered lists as one: each keeps its order and they run out together, so kinds of words are met side by side. */
export function blend<T>(lists: readonly (readonly T[])[]): T[] {
  return lists.flatMap((xs, k) => xs.map((x, i) => ({ x, at: (i + .5) / xs.length, k }))).sort((a, b) => a.at - b.at || a.k - b.k).map(e => e.x);
}
/** New words of this day, wherever they came from: a word caught in a text counts too. */
export const addedOn = (words: readonly { addedAt: string }[], day: LocalDate): number => words.filter(w => localDate(new Date(w.addedAt)) === day).length;

/** Looking for the portion: one candidate at a time until enough unknown ones are found. */
export interface Pick { ids: readonly string[]; at: number; shown: boolean; want: number; found: readonly string[] }
export type PickEvent = { type: "SHOW" } | { type: "JUDGE"; known: boolean };
/** Words said to be unknown on an earlier day need no second question: they open the portion. */
export const startPick = (queue: { waiting: readonly Candidate[]; fresh: readonly Candidate[] }, want: number): Pick =>
  ({ ids: queue.fresh.map(w => w.id), at: 0, shown: false, want, found: queue.waiting.slice(0, want).map(w => w.id) });
export const pickDone = (p: Pick): boolean => p.found.length >= p.want || p.at >= p.ids.length;
/** The meaning is judged only after it was shown. */
export function pickReducer(p: Pick, e: PickEvent): Pick {
  if (pickDone(p)) return p;
  if (e.type === "SHOW") return p.shown ? p : { ...p, shown: true };
  return p.shown ? { ...p, at: p.at + 1, shown: false, found: e.known ? p.found : [...p.found, p.ids[p.at]!] } : p;
}
