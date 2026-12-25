/**
 * Graded reading library (methods extensive-reading, comprehensible-input; research №24 §3.1, №26 R-L04).
 *
 * Reading for meaning at a level the learner can manage, in volume, with a little accountability — not a test after
 * every paragraph. One text = three questions in a fixed order, each first answer frozen (reading.ts runs it):
 *
 *   1. open      «Mistä tekstissä on kyse?» — the learner's own one-sentence gist, ungraded, compared afterwards
 *   2. choice    the main point of the whole text, asked in words that fit the text (scored without a gloss)
 *   3. choice    a reason, a consequence or an inference from another place (scored without a gloss)
 *
 * then keys with the exact place in the text, then a new speaking or writing situation without the text.
 *
 * What this module adds on top of reading.ts:
 *   - five levels (A2.1 → A2.2 → B1.1 → B1.2 → B2.1), each a step up in length and syntax; B2.1 (YKI keskitaso level 4)
 *     adds argument, inference and nominal/participial structures;
 *   - a suggested level with a reason the learner can read, and a free choice of any other level (agency);
 *   - «на вибір сьогодні»: one of THREE unread texts of the level, of different kinds where possible (limited choice,
 *     Sangers et al. 2025 moderator — not proof of a causal effect);
 *   - a week after a text of a kind (notice, message, news, story, opinion, instructions) the next text of that kind
 *     is offered first: a new text with the same function, not the old one again (№24 §3.1);
 *   - an honest volume count: texts and Finnish words read here. Not XP, not a level, not a YKI score.
 *
 * Nothing here is stored: everything is derived from the learner's saved reading evidence (`<id>-transfer` marks a
 * finished text; `<id>-main` / `<id>-why` first outcomes say how it went). Gloss-supported answers are saved as
 * practice (reading.ts), so a text read with glosses never counts as «без помилок» for moving up.
 */
import { firstOutcomes, knownTaskIds, localDate, plusLocalDays, type LearnerState, type LocalDate } from "./learner.ts";
import { validateReadingItem, type ReadingItem } from "./reading.ts";

export const LIBRARY_LEVELS = ["A2.1", "A2.2", "B1.1", "B1.2", "B2.1"] as const;
export type LibraryLevel = typeof LIBRARY_LEVELS[number];
/** The first suggestion; the short A2.1 texts below it are one choice away, and suggested when A2.2 proves hard. */
export const LIBRARY_START: LibraryLevel = "A2.2";
export const LIBRARY_TEXT_TYPES = ["ilmoitus", "viesti", "uutinen", "kertomus", "mielipide", "ohje"] as const;
export type LibraryTextType = typeof LIBRARY_TEXT_TYPES[number];
/** A week after a text of a kind, a new text of the same kind comes first (№24 §3.1). */
export const SAME_KIND_AFTER_DAYS = 7;
/** Texts in a row at a level read with both answers right at the first try before the next level is suggested. */
export const LEVEL_UP_AFTER = 3;
/** Texts in a row at a level with neither answer right before the level below is suggested. */
export const LEVEL_DOWN_AFTER = 2;
/** How many texts «на вибір сьогодні» offers. */
export const CHOICE_SIZE = 3;

export interface LibraryText extends ReadingItem {
  level: LibraryLevel; text_type: LibraryTextType; text_type_uk: string; theme_uk: string; word_count: number;
}

const OPEN_PROMPT = "Mistä tekstissä on kyse? Kirjoita yksi lause omin sanoin.";
/** A question of its own, not the same sentence over every text: with it the key was found without the text (E03-G05). */
const asks = (prompt: string | undefined): boolean => !!prompt && /^\p{Lu}.{9,}\?$/u.test(prompt.trim());
/** Finnish words of a text, as the library counts them (word_count must match it). */
export const countFinnishWords = (text: string): number => (text.match(/[\p{L}\p{N}-]+/gu) ?? []).length;

export function validateLibraryText(x: unknown): x is LibraryText {
  const t = x as LibraryText;
  if (!validateReadingItem(t) || !LIBRARY_LEVELS.includes(t.level) || !LIBRARY_TEXT_TYPES.includes(t.text_type) ||
      typeof t.text_type_uk !== "string" || !t.text_type_uk.trim() || typeof t.theme_uk !== "string" || !t.theme_uk.trim() ||
      t.word_count !== countFinnishWords(t.text_fi) || !Array.isArray(t.glosses) || t.glosses.length < 1) return false;
  const [gist, main, why, ...rest] = t.questions;
  return rest.length === 0 && !!gist && !!main && !!why &&
    gist.id === `${t.id}-gist` && gist.type === "open" && gist.prompt_fi === OPEN_PROMPT &&
    main.id === `${t.id}-main` && main.type === "single_choice" && asks(main.prompt_fi) && !/^Miksi /.test(main.prompt_fi!) && main.options_fi!.length === 3 &&
    why.id === `${t.id}-why` && why.type === "single_choice" && asks(why.prompt_fi) && why.prompt_fi !== main.prompt_fi && why.options_fi!.length === 3;
}

type State = Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds" | "archivedFirstDiagnostics">;
/** A text is read once its run is saved (its new-situation answer is the last thing a run saves). */
export const isRead = (t: Pick<LibraryText, "id">, known: ReadonlySet<string>): boolean => known.has(`${t.id}-transfer`);

/**
 * How the first reading of a text went: both checked answers right at the first try, one, none, or «supported»
 * (an answer saved as practice: a gloss was open, or it was a repeat). Null = not read.
 */
export type LibraryOutcome = "both" | "one" | "none" | "supported";
export function libraryOutcome(t: Pick<LibraryText, "id">, state: State): LibraryOutcome | null {
  if (!isRead(t, knownTaskIds(state))) return null;
  const first = firstOutcomes(state);
  const a = first.get(`${t.id}-main`), b = first.get(`${t.id}-why`);
  if (a === "practice" || b === "practice") return "supported";
  const right = (a === "key" ? 1 : 0) + (b === "key" ? 1 : 0);
  return right === 2 ? "both" : right === 1 ? "one" : "none";
}

/** When a text was finished: the saved day of its run, or null when it left the recent history (long ago). */
function readAt(t: Pick<LibraryText, "id">, state: Pick<LearnerState, "diagnostics">): Date | null {
  const d = state.diagnostics?.find(x => x.taskId === `${t.id}-transfer`);
  const at = d ? new Date(d.completedAt) : null;
  return at && !Number.isNaN(at.getTime()) ? at : null;
}
/** Read texts in the order they were finished (texts whose day left the history first, in library order). */
function readInOrder<T extends LibraryText>(texts: readonly T[], state: State): T[] {
  const known = knownTaskIds(state);
  const order = new Map((state.diagnostics ?? []).map((d, i) => [d.taskId, i]));
  return texts.filter(t => isRead(t, known))
    .map((t, i) => ({ t, k: order.get(`${t.id}-transfer`) ?? -texts.length + i }))
    .sort((a, b) => a.k - b.k).map(x => x.t);
}

export type LevelReason =
  | { code: "start"; level: LibraryLevel }
  | { code: "up"; level: LibraryLevel; from: LibraryLevel }
  | { code: "down"; level: LibraryLevel; from: LibraryLevel }
  | { code: "finished"; level: LibraryLevel; from: LibraryLevel }
  | { code: "stay"; level: LibraryLevel; clean: number };

/**
 * The suggested level and why (shown to the learner, who may pick any other level). Climb from LIBRARY_START: a level is
 * passed when its last LEVEL_UP_AFTER read texts were all «both», or when every text of it is read. At the level
 * reached, if its last LEVEL_DOWN_AFTER texts were «none», the level below is suggested instead.
 */
export function suggestLevel(texts: readonly LibraryText[], state: State): LevelReason {
  const read = readInOrder(texts, state);
  const known = knownTaskIds(state);
  if (read.length === 0) return { code: "start", level: LIBRARY_START };
  // The climb starts where the learner started reading (a learner who chose B1.1 first is not sent back to A2.2).
  const from = Math.min(...read.map(t => LIBRARY_LEVELS.indexOf(t.level)));
  let reason: LevelReason = { code: "stay", level: LIBRARY_LEVELS[from]!, clean: 0 };
  for (let i = from; i < LIBRARY_LEVELS.length; i++) {
    const level = LIBRARY_LEVELS[i]!, next = LIBRARY_LEVELS[i + 1];
    const at = read.filter(t => t.level === level);
    const last = at.slice(-LEVEL_UP_AFTER).map(t => libraryOutcome(t, state));
    const clean = (() => { let n = 0; for (const o of [...last].reverse()) { if (o !== "both") break; n++; } return n; })();
    const allRead = texts.filter(t => t.level === level).every(t => isRead(t, known));
    if (next && last.length === LEVEL_UP_AFTER && last.every(o => o === "both")) { reason = { code: "up", level: next, from: level }; continue; }
    if (next && allRead) { reason = { code: "finished", level: next, from: level }; continue; }
    const hard = at.slice(-LEVEL_DOWN_AFTER).map(t => libraryOutcome(t, state));
    if (i > 0 && hard.length === LEVEL_DOWN_AFTER && hard.every(o => o === "none")) return { code: "down", level: LIBRARY_LEVELS[i - 1]!, from: level };
    // Just reached and nothing read here yet: say why the learner is here; otherwise how far this level has come.
    return at.length === 0 && (reason.code === "up" || reason.code === "finished") ? reason : { code: "stay", level, clean };
  }
  return reason;
}

/**
 * Kinds of text whose latest reading is at least SAME_KIND_AFTER_DAYS old (or left the history) and that still have
 * an unread text: the next text of such a kind is offered first.
 */
export function sameKindDue(texts: readonly LibraryText[], state: State, today: LocalDate = localDate()): LibraryTextType[] {
  const known = knownTaskIds(state);
  const read = readInOrder(texts, state);
  const out: LibraryTextType[] = [];
  for (const kind of LIBRARY_TEXT_TYPES) {
    const latest = read.filter(t => t.text_type === kind).at(-1);
    if (!latest || !texts.some(t => t.text_type === kind && !isRead(t, known))) continue;
    const at = readAt(latest, state);
    if (at === null || plusLocalDays(at, SAME_KIND_AFTER_DAYS) <= today) out.push(kind);
  }
  return out;
}

export interface LibraryChoice<T extends LibraryText = LibraryText> { text: T; why: "same_kind" | "new_kind" | "more" }
/**
 * «На вибір сьогодні»: up to CHOICE_SIZE unread texts of the level. A text of a kind due for its weekly return comes
 * first; then kinds the learner has read least, one text per kind and theme where possible; library order breaks ties.
 */
export function todaysChoice<T extends LibraryText>(texts: readonly T[], state: State, level: LibraryLevel, today: LocalDate = localDate()): LibraryChoice<T>[] {
  const known = knownTaskIds(state);
  const unread = texts.filter(t => t.level === level && !isRead(t, known));
  const due = new Set(sameKindDue(texts, state, today));
  const readCount = (k: LibraryTextType) => texts.filter(t => t.text_type === k && isRead(t, known)).length;
  const picked: LibraryChoice<T>[] = [];
  const take = (t: T, why: LibraryChoice["why"]) => { if (picked.length < CHOICE_SIZE && !picked.some(p => p.text.id === t.id)) picked.push({ text: t, why }); };
  for (const t of unread) if (due.has(t.text_type) && !picked.some(p => p.text.text_type === t.text_type)) take(t, "same_kind");
  const byNovelty = [...unread].sort((a, b) => readCount(a.text_type) - readCount(b.text_type));
  for (const t of byNovelty) if (!picked.some(p => p.text.text_type === t.text_type || p.text.theme_uk === t.theme_uk)) take(t, "new_kind");
  for (const t of byNovelty) take(t, "more");
  return picked;
}

/** Texts and Finnish words the learner has read in the library (a volume count, not a score). */
export function libraryVolume(texts: readonly LibraryText[], state: State): { texts: number; words: number } {
  const known = knownTaskIds(state);
  const read = texts.filter(t => isRead(t, known));
  return { texts: read.length, words: read.reduce((n, t) => n + t.word_count, 0) };
}
