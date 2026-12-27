import type { MouseEvent } from "react";
import { openLetters, wordCells, type Crossword, type CrossPlay } from "@hospodar/domain";

const CELL = 32, PAD = 2;
/**
 * The squares of a crossword. A tap on a square chooses its word, a second tap the word that crosses it there; the list of
 * clues beside it does the same for a keyboard and a screen reader, so the picture itself is one image with a summary.
 */
export function CrosswordGrid({ cross, play, chosen, onPick, label }: { cross: Crossword; play: Pick<CrossPlay, "open">; chosen: string | null; onPick?: (key: string) => void; label: string }) {
  const letters = openLetters(cross, play), now = new Set(cross.words.filter(w => w.key === chosen).flatMap(wordCells));
  const cells = new Map<string, number | null>();
  for (const w of cross.words) wordCells(w).forEach((c, i) => cells.set(c, i === 0 ? w.n : cells.get(c) ?? null));
  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const cell = (e.target as Element).closest("[data-cell]")?.getAttribute("data-cell");
    const here = cell ? cross.words.filter(w => wordCells(w).includes(cell)) : [];
    const next = here.length > 1 && here[0]!.key === chosen ? here[1] : here[0];
    if (next && onPick) onPick(next.key);
  };
  return (
    <svg className="cross-grid" viewBox={`0 0 ${cross.cols * CELL + 2 * PAD} ${cross.rows * CELL + 2 * PAD}`} style={{ maxWidth: `${cross.cols * 2.4}rem` }} role="img" aria-label={label} data-testid="cross-grid" onClick={onPick && pick}>
      {[...cells].sort(([a], [b]) => Number(now.has(a)) - Number(now.has(b))).map(([c, n]) => {
        const [x, y] = c.split(",").map(Number) as [number, number], ch = letters.get(c);
        return (
          <g key={c} data-cell={c} data-now={now.has(c) ? "yes" : undefined} transform={`translate(${x * CELL + PAD} ${y * CELL + PAD})`}>
            <rect width={CELL} height={CELL} />
            {n && <text className="cross-n" x="3" y="10">{n}</text>}
            {ch && <text className="cross-ch" x={CELL / 2} y="24" textAnchor="middle" lang="fi">{ch}</text>}
          </g>);
      })}
    </svg>
  );
}
