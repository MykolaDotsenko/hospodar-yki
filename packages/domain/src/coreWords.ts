/**
 * «Базові слова» — a quick look at the most frequent words of Finnish: which of them the learner already knows, and
 * which go to «Мій словник» (methods spaced-retrieval, yki-constructive-alignment; R8-16).
 *
 * One word at a time: the word alone → the learner recalls its meaning → meaning, forms and a sentence are shown → the
 * learner compares and says «знаю» or «ще ні». This only sorts words. It is the learner's own judgement about a meaning
 * just recalled, so it gives no level, no score and no vocabulary size, and it never moves a review schedule: the learning
 * itself — in a sentence, by ear, in writing, with returns — happens in the dictionary (registry
 * «isolated-word-lists-only»: a list is not the lesson).
 *
 * Words come in twelve groups, the most frequent first (7–12 were added later and hold less frequent words, down to about B1). A group in which almost everything is known is not walked to the
 * end: the next one is offered, and the rest of it stays open.
 *
 * Pure and framework independent.
 */
import type { LocalDate } from "./learner.ts";
import { isStoredDate, wordKey } from "./ownWords.ts";

export const CORE_GROUPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
export type CoreGroup = (typeof CORE_GROUPS)[number];
export interface CoreWordItem {
  id: string; group: CoreGroup; pos: "verb" | "noun" | "adjective" | "other";
  word_fi: string; forms_fi?: string; asks_fi?: string; meaning_uk: string; sentence_fi: string; mark_fi: string; sentence_uk: string;
}
/** One round: about a minute or two. */
export const CORE_ROUND = 15;

/** What the learner said about a word, and when. Theme words (`tw-`) and things (`ow-`) are asked in the daily portion (dailyWords.ts). */
export interface CoreAnswer { known: boolean; at: LocalDate }
export interface CoreRecord { version: 1; words: Readonly<Record<string, CoreAnswer>> }
export const NO_CORE_ANSWERS: CoreRecord = { version: 1, words: {} };

/** A stored record, or null when it is not one. One damaged answer is dropped, the others stay. */
export function parseCoreRecord(value: unknown): CoreRecord | null {
  if (typeof value !== "object" || value === null) return null;
  const { version, words } = value as { version?: unknown; words?: unknown };
  if (version !== 1 || typeof words !== "object" || words === null || Array.isArray(words)) return null;
  const good = Object.entries(words as Record<string, unknown>).flatMap(([id, a]) => {
    const { known, at } = (a ?? {}) as { known?: unknown; at?: unknown };
    return /^[a-z][a-z\d]*(?:-[a-z\d]+)+$/.test(id) && typeof known === "boolean" && isStoredDate(at) ? [[id, { known, at }] as const] : [];
  });
  return { version: 1, words: Object.fromEntries(good) };
}
export const withCoreAnswer = (record: CoreRecord, id: string, known: boolean, at: LocalDate): CoreRecord =>
  ({ version: 1, words: { ...record.words, [id]: { known, at } } });

/**
 * Where a word stands. The dictionary comes first: a word the learner keeps there is being learned, whatever was said
 * here. «waiting» = not known and not in the dictionary yet, so it is not lost when a round is left half way.
 */
export type CoreStatus = "new" | "known" | "waiting" | "learning";
/** `mine`: the wordKeys of the dictionary. */
export function coreStatus(item: Pick<CoreWordItem, "id" | "word_fi">, record: CoreRecord, mine: ReadonlySet<string>): CoreStatus {
  if (mine.has(wordKey(item.word_fi))) return "learning";
  const said = record.words[item.id];
  return !said ? "new" : said.known ? "known" : "waiting";
}

export interface CoreGroupLook { group: CoreGroup; total: number; new: number; known: number; waiting: number; learning: number }
export function coreLook(items: readonly CoreWordItem[], record: CoreRecord, mine: ReadonlySet<string>): CoreGroupLook[] {
  return CORE_GROUPS.flatMap(group => {
    const all = items.filter(i => i.group === group);
    if (all.length === 0) return [];
    const look: CoreGroupLook = { group, total: all.length, new: 0, known: 0, waiting: 0, learning: 0 };
    for (const i of all) look[coreStatus(i, record, mine)]++;
    return [look];
  });
}
/** At least one round answered here, and at most one word in a round's worth not known: the learner's gaps are elsewhere. */
export const mostlyKnown = (g: CoreGroupLook): boolean => g.total - g.new >= CORE_ROUND && (g.waiting + g.learning) * CORE_ROUND <= g.total - g.new;
/** The group to go on with: the most frequent one that still hides unknown words; then what was left over. Null = every word was looked at. */
export function nextCoreGroup(look: readonly CoreGroupLook[]): CoreGroup | null {
  const open = look.filter(g => g.new > 0);
  return (open.find(g => !mostlyKnown(g)) ?? open[0])?.group ?? null;
}
/** The words of one round: the next ones of the group that nothing is known about, in the bank's order. */
export const coreRound = (items: readonly CoreWordItem[], record: CoreRecord, mine: ReadonlySet<string>, group: CoreGroup): CoreWordItem[] =>
  items.filter(i => i.group === group && coreStatus(i, record, mine) === "new").slice(0, CORE_ROUND);
/** Words said to be unknown that are not in the dictionary yet. */
export const coreWaiting = (items: readonly CoreWordItem[], record: CoreRecord, mine: ReadonlySet<string>): CoreWordItem[] =>
  items.filter(i => coreStatus(i, record, mine) === "waiting");

export interface CoreCheck { ids: readonly string[]; at: number; shown: boolean; answers: Readonly<Record<string, boolean>> }
export type CoreEvent = { type: "SHOW" } | { type: "JUDGE"; known: boolean };
export const startCoreCheck = (words: readonly Pick<CoreWordItem, "id">[]): CoreCheck => ({ ids: words.map(w => w.id), at: 0, shown: false, answers: {} });
export const coreCheckDone = (c: CoreCheck): boolean => c.at >= c.ids.length;
/** The meaning is judged only after it was shown; a second tap on the same word changes nothing. */
export function coreCheckReducer(c: CoreCheck, e: CoreEvent): CoreCheck {
  if (coreCheckDone(c)) return c;
  if (e.type === "SHOW") return c.shown ? c : { ...c, shown: true };
  return c.shown ? { ...c, at: c.at + 1, shown: false, answers: { ...c.answers, [c.ids[c.at]!]: e.known } } : c;
}
