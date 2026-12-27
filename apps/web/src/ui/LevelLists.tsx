import type { ReactElement } from "react";
import { countUk } from "./formatUk.ts";

/** What stands first: one row of every theme in turn, in the order given; without themes the order stays. */
export function varied<T extends { group?: string }>(rows: readonly T[], n: number): T[] {
  const first: T[] = [], seen = new Set<string>();
  for (const x of rows) if (first.length < n && x.group && !seen.has(x.group)) { seen.add(x.group); first.push(x); }
  for (const x of rows) if (first.length < n && !first.includes(x)) first.push(x);
  return first;
}
/** The rest theme by theme, in the order the themes first appear. Null when one fold is enough. */
export function byTheme<T extends { group?: string }>(rows: readonly T[]): { group: string; rows: T[] }[] | null {
  const groups = [...new Set(rows.map(x => x.group))];
  if (rows.length <= THEMED_FROM || groups.length < 2 || groups.some(g => !g)) return null;
  return groups.map(g => ({ group: g!, rows: rows.filter(x => x.group === g) }));
}
/**
 * A long list by level: one line per level with how much of it is done, the learner's level open. Open first is the level
 * of something unfinished, else the first level with new tasks from the highest one already practised here.
 */
export interface LevelRow { level: string; done: boolean; unfinished?: boolean; row: ReactElement;
  /** A theme in Ukrainian: a level with many rows folds the rest theme by theme, and what stands first comes from different themes. */ group?: string }
const ROWS_SHOWN = 3, THEMED_FROM = 10;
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
        const sorted = [...all].sort((x, y) => rank(x) - rank(y));
        // Something unfinished first, then new tasks of different themes; what is done fills up only when nothing else is left.
        const shown = [0, 1, 2].flatMap(r => varied(sorted.filter(x => rank(x) === r), ROWS_SHOWN)).slice(0, ROWS_SHOWN);
        const passed = all.filter(x => x.done).length, rest = sorted.filter(x => !shown.includes(x)), themes = byTheme(rest);
        return (
          <details key={level} className="part-rest" open={level === start} data-testid={`${testId}-${level}`}>
            <summary><span>{level} · {countUk(all.length, noun)}{passed > 0 && ` · пройдено ${passed}`}</span></summary>
            <ul className="choices" aria-label={`${label} ${level}`}>{shown.map(x => x.row)}</ul>
            {themes?.map(t => <details key={t.group} className="part-rest">
              <summary><span>{t.group} · {shown.some(x => x.group === t.group) && "ще "}{countUk(t.rows.length, noun)}</span></summary>
              <ul className="choices" aria-label={`${label} ${level}: ${t.group}`}>{t.rows.map(x => x.row)}</ul>
            </details>)}
            {!themes && rest.length > 0 && <details className="part-rest">
              <summary>Ще {countUk(rest.length, noun)}</summary>
              <ul className="choices" aria-label={`${label} ${level}: решта`}>{rest.map(x => x.row)}</ul>
            </details>}
          </details>
        );
      })}
    </div>
  );
}
