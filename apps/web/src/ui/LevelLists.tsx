import type { ReactElement } from "react";
import { countUk } from "./formatUk.ts";

/**
 * A long list by level: one line per level with how much of it is done, the learner's level open. Open first is the level
 * of something unfinished, else the first level with new tasks from the highest one already practised here.
 */
export interface LevelRow { level: string; done: boolean; unfinished?: boolean; row: ReactElement }
const ROWS_SHOWN = 3;
export function LevelLists({ label, noun, testId, items }: { label: string; noun: [string, string, string]; testId: string; items: LevelRow[] }) {
  const levels = [...new Set(items.map(x => x.level))].sort();
  const reached = items.filter(x => x.done).map(x => x.level).sort().at(-1) ?? "";
  const fresh = (l: string) => items.some(x => x.level === l && !x.done);
  const start = items.find(x => x.unfinished)?.level ?? levels.find(l => l >= reached && fresh(l)) ?? levels.find(fresh) ?? levels[0];
  return (
    <div data-testid={testId}>
      {levels.map(level => {
        const all = items.filter(x => x.level === level);
        const rank = (x: LevelRow) => x.unfinished ? 0 : x.done ? 2 : 1;
        const rows = [...all].sort((x, y) => rank(x) - rank(y)).map(x => x.row);
        const passed = all.filter(x => x.done).length, rest = rows.slice(ROWS_SHOWN);
        return (
          <details key={level} className="part-rest" open={level === start} data-testid={`${testId}-${level}`}>
            <summary><span>{level} · {countUk(all.length, noun)}{passed > 0 && ` · пройдено ${passed}`}</span></summary>
            <ul className="choices" aria-label={`${label} ${level}`}>{rows.slice(0, ROWS_SHOWN)}</ul>
            {rest.length > 0 && <details className="part-rest">
              <summary>Ще {countUk(rest.length, noun)}</summary>
              <ul className="choices" aria-label={`${label} ${level}: решта`}>{rest}</ul>
            </details>}
          </details>
        );
      })}
    </div>
  );
}
