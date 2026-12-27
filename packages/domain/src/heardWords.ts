/**
 * Where a speech recogniser hesitated (uncertainty-aware-asr, LEARN-10). It hands back its best guess and, when it has them,
 * other guesses for the same sound; a word the guesses do not agree on was not heard clearly. That is all it means: no
 * mistake of the learner, no score, and agreement proves nothing — a recogniser can be wrong with confidence. The service's
 * own confidence number is not used: browsers fill it differently or not at all.
 */
export interface UnsureWord { word: string; others: string[] }
const words = (t: string) => t.normalize("NFC").split(/\s+/u).filter(w => /[\p{L}\d]/u.test(w));
const bare = (w: string) => w.toLocaleLowerCase("fi").replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "");
/** At most this many are named for one answer: more would hide the ones that matter. */
export const UNSURE_MAX = 8;

/** For each word of `best`, the word that stands in its place in `other`: the same one, another one or none. */
function inPlace(best: string[], other: string[]): (string | null)[] {
  const n = best.length, m = other.length, cost = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    cost[i]![j] = Math.min(cost[i - 1]![j - 1]! + (best[i - 1] === other[j - 1] ? 0 : 1), cost[i - 1]![j]! + 1, cost[i]![j - 1]! + 1);
  const out: (string | null)[] = Array(n).fill(null);
  for (let i = n, j = m; i > 0 && j > 0;) {
    if (cost[i]![j] === cost[i - 1]![j - 1]! + (best[i - 1] === other[j - 1] ? 0 : 1)) { out[i - 1] = other[j - 1]!; i--; j--; }
    else if (cost[i]![j] === cost[i - 1]![j]! + 1) i--;
    else j--;
  }
  return out;
}

/** The words of the first guess that another guess hears differently, in the order they were said. */
export function unsureWords(guesses: readonly string[]): UnsureWord[] {
  const [first = "", ...rest] = guesses, shown = words(first), best = shown.map(bare), others = best.map(() => new Set<string>()), open = new Set<number>();
  for (const guess of rest) {
    const place = inPlace(best, words(guess).map(bare));
    place.forEach((w, i) => { if (w === best[i]) return; open.add(i); if (w) others[i]!.add(w); });
  }
  return shown.flatMap((w, i) => open.has(i) ? [{ word: bare(w), others: [...others[i]!].slice(0, 2) }] : []);
}
