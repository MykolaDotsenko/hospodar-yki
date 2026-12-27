/**
 * «Поле слів» and «Гра на сьогодні» (spaced-retrieval, gamification; SENS-09, IV2-06, GAM-01).
 *
 * The field shows one true thing: how long a break each word of «Мій словник» already stands. A word moves only by its own
 * review, so the picture cannot be earned by tapping, and a day off changes nothing in it. The game of the day is chosen from
 * what is due: own words first, then an own explanation to guess, then the kinds of games in turn. Pure.
 */
import { crossable, CROSS_MIN_WORDS } from "./crossword.ts";
import { INTERVAL_DAYS, localDate, type LocalDate } from "./learner.ts";
import { wordReady, wordsDue, type StudyWord } from "./ownWords.ts";

/** `days`: the break the words of this bed are on; null — sown, not recalled yet (or sown again after a miss). */
export interface FieldBed<T> { step: number; days: number | null; words: T[] }
export const FIELD_STEPS = INTERVAL_DAYS.length;

export function fieldBeds<T extends Pick<StudyWord, "fi" | "uk" | "card">>(words: readonly T[]): FieldBed<T>[] {
  const ready = words.filter(wordReady);
  return Array.from({ length: FIELD_STEPS + 1 }, (_, step) => ({ step, days: step === 0 ? null : INTERVAL_DAYS[step - 1]!, words: ready.filter(w => w.card.stage === step).sort((a, b) => a.card.due.localeCompare(b.card.due) || a.fi.localeCompare(b.fi, "fi")) }));
}

/** The kind of a game by its id: gc, gr, gf, gk, gp, and gx-r / gx-t for riddles and explained words. */
export const gameKind = (id: string): string => id.startsWith("gx-") ? id.slice(0, 4) : id.slice(0, 2);
export type GameToday = { kind: "crossword"; words: number } | { kind: "back"; id: string } | { kind: "game"; id: string } | { kind: "list" };

/** `games` in the order of the list, `done` — the ids already played, `backs` — own explanations that may be guessed today. */
export function gameToday({ words, games, done, backs, today = localDate() }: {
  words: readonly Pick<StudyWord, "fi" | "uk" | "card">[]; games: readonly { id: string }[]; done: ReadonlySet<string>; backs: readonly string[]; today?: LocalDate;
}): GameToday {
  const letters = new Set(wordsDue(words, today).map(w => crossable(w.fi)).filter(x => x !== null));
  if (letters.size >= CROSS_MIN_WORDS) return { kind: "crossword", words: letters.size };
  if (backs[0]) return { kind: "back", id: backs[0] };
  const left = games.filter(g => !done.has(g.id)), kinds = [...new Set(left.map(g => gameKind(g.id)))];
  if (kinds.length === 0) return { kind: "list" };
  // another kind every day and after every game played
  const turn = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86_400_000) + games.length - left.length, kind = kinds[turn % kinds.length];
  return { kind: "game", id: left.find(g => gameKind(g.id) === kind)!.id };
}
