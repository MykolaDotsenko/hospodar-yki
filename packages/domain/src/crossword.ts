/**
 * «Кросворд» (methods spaced-retrieval, keyword-mnemonic-retrieval, gamification; LE-01; owner decision DEC-08): the words
 * the learner is keeping, laid across each other. A word is recalled from its meaning and typed whole; the letters of the
 * words that cross it are the hint the game itself gives.
 *
 * The first answer of a word is the only one the schedule sees, as in every other exercise of «Мій словник»: recalled with
 * no letter and no hint open — recalled alone; with a letter or a hint — recalled with help, so it returns sooner; anything
 * else — not recalled. When the grid is full, the words that did not come by themselves may be written once more into empty
 * squares. No points, no timer. Evidence and its limits: research/gameplay/04-games-with-own-words-2026-12.md.
 */
import { checkSpelling, wordKey, WORD_SESSION_SIZE, type Recall, type SpellingVerdict, type StudyWord } from "./ownWords.ts";
import { mixed, seeded } from "./gameWords.ts";

export const CROSS_COLS = 10, CROSS_ROWS = 9, CROSS_MIN_WORDS = 4;
/** `n` is the number in the grid; a word that goes across and one that goes down can share it. */
export interface CrossWord { key: string; letters: string; x: number; y: number; down: boolean; n: number }
export interface Crossword { cols: number; rows: number; words: CrossWord[] }

/** The letters of an entry as they stand in squares; null for a phrase, a hyphenated word and a word too long or too short. */
export function crossable(fi: string): string | null {
  const w = wordKey(fi);
  return /^\p{Script=Latin}+$/u.test(w) && [...w].length >= 3 && [...w].length <= CROSS_COLS ? w : null;
}

type Spot = Omit<CrossWord, "n">;
const cellsOf = (w: Spot): [number, number, string][] => [...w.letters].map((ch, i) => w.down ? [w.x, w.y + i, ch] : [w.x + i, w.y, ch]);
const at = (x: number, y: number) => `${x},${y}`;

/** One attempt: the first word in the middle, then each next word where it crosses most, never touching another one sideways. */
function layOut(words: readonly { key: string; letters: string }[], size: number): Spot[] {
  const placed: Spot[] = [], grid = new Map<string, { ch: string; across: boolean; down: boolean }>();
  const box = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const put = (w: Spot) => {
    placed.push(w);
    for (const [x, y, ch] of cellsOf(w)) {
      const was = grid.get(at(x, y));
      grid.set(at(x, y), { ch, across: !w.down || !!was?.across, down: w.down || !!was?.down });
      box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y);
    }
  };
  const fits = (w: Spot): number => {
    const cells = cellsOf(w), [dx, dy] = w.down ? [0, 1] : [1, 0], [ax, ay] = cells[0]!, [bx, by] = cells.at(-1)!;
    if (Math.max(box.x1, bx) - Math.min(box.x0, ax) >= CROSS_COLS || Math.max(box.y1, by) - Math.min(box.y0, ay) >= CROSS_ROWS) return 0;
    if (grid.has(at(ax - dx, ay - dy)) || grid.has(at(bx + dx, by + dy))) return 0;
    let crossed = 0;
    for (const [x, y, ch] of cells) {
      const was = grid.get(at(x, y));
      if (was) { if (was.ch !== ch || (w.down ? was.down : was.across)) return 0; crossed++; }
      else if (grid.has(at(x + dy, y + dx)) || grid.has(at(x - dy, y - dx))) return 0;
    }
    return crossed;
  };
  // a word that found no place may find one once more words lie there: the wanted ones are tried twice before the spare ones
  for (const w of [...words.slice(0, size), ...words.slice(0, size), ...words.slice(size)]) {
    if (placed.length === size) break;
    if (placed.some(p => p.key === w.key)) continue;
    if (!placed.length) { put({ ...w, x: 0, y: 0, down: false }); box.x1 = [...w.letters].length - 1; continue; }
    let best: { spot: Spot; score: number } | null = null;
    for (const p of placed) for (const [x, y, ch] of cellsOf(p)) [...w.letters].forEach((c, i) => {
      if (c !== ch) return;
      const spot: Spot = { ...w, down: !p.down, x: p.down ? x - i : x, y: p.down ? y : y - i }, crossed = fits(spot);
      if (!crossed) return;
      const ends = cellsOf(spot), wide = Math.max(box.x1, ends.at(-1)![0]) - Math.min(box.x0, spot.x), high = Math.max(box.y1, ends.at(-1)![1]) - Math.min(box.y0, spot.y);
      const score = crossed * 100 - wide - high * 2;                                                  // a low grid leaves room for the phone's keyboard
      if (!best || score > best.score) best = { spot, score };
    });
    if (best) put((best as { spot: Spot }).spot);
  }
  return placed.map(w => ({ ...w, x: w.x - box.x0, y: w.y - box.y0 }));
}

/**
 * A crossword of up to `size` of these words; the earlier a word stands in the list, the sooner it is taken. The same words
 * and the same seed give the same grid. Null when fewer than four words can be joined.
 */
export function buildCrossword(words: readonly Pick<StudyWord, "key" | "fi">[], seed: number, size: number = WORD_SESSION_SIZE): Crossword | null {
  const seen = new Set<string>(), pool: { key: string; letters: string }[] = [];
  for (const w of words) { const letters = crossable(w.fi); if (letters && !seen.has(letters)) { seen.add(letters); pool.push({ key: w.key, letters }); } }
  if (pool.length < CROSS_MIN_WORDS) return null;
  const next = seeded(seed), rank = new Map(pool.map((w, i) => [w.key, i]));
  let best: { spots: Spot[]; score: number } | null = null;
  for (let turn = 0; turn < 60; turn++) {
    // the first `size` words come first in every attempt; the others only fill what is left
    const spots = layOut([...mixed(pool.slice(0, size), next).sort((a, b) => turn % 2 ? 0 : b.letters.length - a.letters.length), ...mixed(pool.slice(size, size * 4), next)], size);
    const wanted = spots.filter(s => rank.get(s.key)! < size).length, crossings = spots.reduce((n, s) => n + s.letters.length, 0) - new Set(spots.flatMap(s => cellsOf(s).map(([x, y]) => at(x, y)))).size;
    const score = wanted * 1000 + spots.length * 100 + crossings;
    if (!best || score > best.score) best = { spots, score };
  }
  const spots = best!.spots;
  if (spots.length < CROSS_MIN_WORDS) return null;
  const starts = [...new Set(spots.map(s => s.y * CROSS_COLS + s.x))].sort((a, b) => a - b);
  const out = spots.map(s => ({ ...s, n: starts.indexOf(s.y * CROSS_COLS + s.x) + 1 })).sort((a, b) => a.n - b.n || Number(a.down) - Number(b.down));
  const cells = out.flatMap(cellsOf);
  return { cols: Math.max(...cells.map(c => c[0])) + 1, rows: Math.max(...cells.map(c => c[1])) + 1, words: out };
}

/* ---- playing it ---- */

export interface CrossPlay {
  /** The words that stand in the grid now, and how they got there. */
  open: Record<string, "written" | "shown">;
  /** The first answer of each word: the one that goes to the schedule. */
  first: Record<string, Recall>;
  /** Hints opened for a word, and its last wrong answer. */
  hints: Record<string, number>;
  missed: Record<string, { text: string; verdict: SpellingVerdict | "size" }>;
  /** The second round: these words were taken out of the full grid to be written once more. */
  again: string[] | null;
}
export type CrossEvent = { type: "WRITE"; key: string; text: string } | { type: "HINT"; key: string } | { type: "SHOW"; key: string } | { type: "AGAIN" };
export const startCrossword = (): CrossPlay => ({ open: {}, first: {}, hints: {}, missed: {}, again: null });

const isOpen = (p: CrossPlay, key: string) => Object.hasOwn(p.open, key);
/** Every square of the grid that has a letter now. */
export function openLetters(c: Crossword, p: Pick<CrossPlay, "open">): Map<string, string> {
  return new Map(c.words.filter(w => Object.hasOwn(p.open, w.key)).flatMap(w => cellsOf(w).map(([x, y, ch]) => [at(x, y), ch] as const)));
}
/** One word, square by square: the letter that is open there, or null. */
export function lettersOf(c: Crossword, p: Pick<CrossPlay, "open">, key: string): (string | null)[] {
  const open = openLetters(c, p), w = c.words.find(x => x.key === key);
  return w ? cellsOf(w).map(([x, y]) => open.get(at(x, y)) ?? null) : [];
}
export const wordCells = (w: CrossWord): string[] => cellsOf(w).map(([x, y]) => at(x, y));

/** What a word recalled now would count as: a letter of another word or an opened hint is help. */
export const crossHelp = (c: Crossword, p: CrossPlay, key: string): boolean => (p.hints[key] ?? 0) > 0 || lettersOf(c, p, key).some(Boolean);

export function playCrossword(c: Crossword, p: CrossPlay, word: Pick<StudyWord, "key" | "fi" | "mark" | "sentence_fi"> | null, e: CrossEvent): CrossPlay {
  if (e.type === "AGAIN") {
    const back = toWriteAgain(c, p);
    return back.length && isFull(c, p) && !p.again ? { ...p, again: back, open: Object.fromEntries(Object.entries(p.open).filter(([k]) => !back.includes(k))), hints: {}, missed: {} } : p;
  }
  if (!word || word.key !== e.key || isOpen(p, e.key) || !c.words.some(w => w.key === e.key)) return p;
  const first = (r: Recall) => Object.hasOwn(p.first, e.key) ? p.first : { ...p.first, [e.key]: r };
  const { [e.key]: _gone, ...missed } = p.missed;
  switch (e.type) {
    case "HINT": return { ...p, hints: { ...p.hints, [e.key]: (p.hints[e.key] ?? 0) + 1 } };
    case "SHOW": return { ...p, open: { ...p.open, [e.key]: "shown" }, first: first("no"), missed };
    case "WRITE": {
      const text = wordKey(e.text);
      if (!text) return p;
      const verdict = checkSpelling(text, word, "name");
      // another word that has no room in these squares is no answer yet (a synonym, usually); a letter too few in the right word is one
      if (verdict === "different" && [...text].length !== [...wordKey(word.fi)].length) return { ...p, missed: { ...p.missed, [e.key]: { text, verdict: "size" } } };
      return verdict === "exact" ? { ...p, open: { ...p.open, [e.key]: "written" }, first: first(crossHelp(c, p, e.key) ? "hint" : "own"), missed }
        : { ...p, first: first("no"), missed: { ...p.missed, [e.key]: { text, verdict } } };
    }
  }
}
export const isFull = (c: Crossword, p: CrossPlay): boolean => c.words.every(w => isOpen(p, w.key));
/** The words of a full grid whose first answer was not the word. */
export const toWriteAgain = (c: Crossword, p: CrossPlay): string[] => c.words.filter(w => p.first[w.key] === "no").map(w => w.key);
export const crosswordOver = (c: Crossword, p: CrossPlay): boolean => isFull(c, p) && (p.again !== null || toWriteAgain(c, p).length === 0);

/** The word to offer next: one with no letters yet, so that it can still be recalled alone; words already tried come last. */
export function nextWord(c: Crossword, p: CrossPlay, after: string | null = null): string | null {
  const left = c.words.filter(w => !isOpen(p, w.key)), others = left.filter(w => w.key !== after);
  const cost = (w: CrossWord) => (Object.hasOwn(p.missed, w.key) ? 100 : 0) + lettersOf(c, p, w.key).filter(Boolean).length;
  return ([...(others.length ? others : left)].sort((a, b) => cost(a) - cost(b))[0] ?? null)?.key ?? null;
}
