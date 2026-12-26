/**
 * «Хто є хто» (gamification, cefr-mediation-paraphrase, information-gap-decisions; SENS-09): a small logic puzzle whose clues are
 * Finnish sentences. Each clue also exists as a rule a machine can read, so the app can name the clue an answer breaks, and a
 * test proves that every puzzle has exactly one solution.
 */
/** `«group:value»`, both from 0; group 0 is the people. */
export type PuzzleItem = string;
export type ClueRule =
  | ["same", PuzzleItem, PuzzleItem] | ["not", PuzzleItem, PuzzleItem] | ["either", PuzzleItem, PuzzleItem, PuzzleItem]
  /** The first stands before (lower than) the second in an ordered group; with a number, exactly so many places before. */
  | ["before", PuzzleItem, PuzzleItem, number, number?];
export interface PuzzleClue { fi: string; uk: string; rules: ClueRule[] }
export interface PuzzleGroup { name_fi: string; name_uk: string; values_fi: string[]; values_uk: string[] }
export interface Puzzle { id: string; level: string; title_uk: string; intro_fi: string; intro_uk: string; groups: PuzzleGroup[]; clues: PuzzleClue[]; words: [string, string][] }
/** For each group after the people: the value of each person (null while open). */
export type PuzzleAnswer = readonly (readonly (number | null)[])[];

const at = (p: PuzzleItem): [number, number] => p.split(":").map(Number) as [number, number];
const owner = (a: PuzzleAnswer, p: PuzzleItem): number => { const [g, v] = at(p); return g === 0 ? v : a[g - 1]!.indexOf(v); };
export function ruleHolds(r: ClueRule, a: PuzzleAnswer): boolean {
  const x = owner(a, r[1]), y = owner(a, r[2]);
  if (r[0] === "same") return x === y;
  if (r[0] === "not") return x !== y;
  if (r[0] === "either") return x === y || x === owner(a, r[3]);
  const place = (who: number) => (r[3] === 0 ? who : a[r[3] - 1]![who]!), d = place(y) - place(x);
  return r[4] === undefined ? d > 0 : d === r[4];
}
export const fullAnswer = (p: Puzzle, a: PuzzleAnswer): boolean => a.length === p.groups.length - 1 && a.every(g => g.length === p.groups[0]!.values_fi.length && g.every(v => v !== null) && new Set(g).size === g.length);
/** The first clue a full answer breaks, or null when everything fits. */
export const brokenClue = (p: Puzzle, a: PuzzleAnswer): number | null => { const i = p.clues.findIndex(c => !c.rules.every(r => ruleHolds(r, a))); return i < 0 ? null : i; };
const orders = (n: number): number[][] => n === 0 ? [[]] : orders(n - 1).flatMap(o => Array.from({ length: n }, (_, i) => [...o.slice(0, i), n - 1, ...o.slice(i)]));
export function puzzleSolutions(p: Puzzle, without: number | null = null): number[][][] {
  const all = orders(p.groups[0]!.values_fi.length), clues = p.clues.filter((_, i) => i !== without);
  const go = (k: number): number[][][] => k === 0 ? [[]] : go(k - 1).flatMap(rest => all.map(o => [...rest, o]));
  return go(p.groups.length - 1).filter(a => clues.every(c => c.rules.every(r => ruleHolds(r, a))));
}
export function puzzleProblems(p: Puzzle): string[] {
  const out: string[] = [], n = p.groups[0]?.values_fi.length ?? 0;
  if (n < 3 || n > 4 || p.groups.length < 2 || p.groups.some(g => g.values_fi.length !== n || g.values_uk.length !== n || new Set(g.values_fi).size !== n)) return ["groups"];
  const items = (r: ClueRule): PuzzleItem[] => r.slice(1, r[0] === "either" ? 4 : 3) as PuzzleItem[];
  for (const c of p.clues) if (c.rules.length === 0 || c.rules.flatMap(items).some(x => { const [g, v] = at(x); return !(g >= 0 && g < p.groups.length && v >= 0 && v < n); })) out.push(`clue: ${c.fi}`);
  if (out.length > 0) return out;
  const found = puzzleSolutions(p).length;
  if (found !== 1) out.push(`solutions: ${found}`);
  // a clue nobody needs is only more to read: each must decide something
  p.clues.forEach((c, i) => { if (puzzleSolutions(p, i).length === 1) out.push(`not needed: ${c.fi}`); });
  return out;
}
