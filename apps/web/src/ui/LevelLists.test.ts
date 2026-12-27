import { describe, expect, it } from "vitest";
import { byTheme, varied } from "./LevelLists.tsx";

const row = (id: number, group?: string) => ({ id, ...(group ? { group } : {}) });
describe("a long list by level", () => {
  it("what stands first comes from different themes; the rest of a long level folds theme by theme, and no row is lost", () => {
    const rows = [...Array(8).keys()].map(i => row(i, "Робота")).concat([row(8, "Дім"), row(9, "Дім"), row(10, "Подорожі"), row(11, "Дім")]);
    expect(varied(rows, 3).map(x => x.id)).toEqual([0, 8, 10]);
    const rest = [...rows, row(12, "Робота"), row(13, "Дім")].filter(x => ![0, 8, 10].includes(x.id));
    expect(byTheme(rest)!.map(t => [t.group, t.rows.map(x => x.id)])).toEqual([["Робота", [1, 2, 3, 4, 5, 6, 7, 12]], ["Дім", [9, 11, 13]]]);
  });
  it("few rows, one theme or no themes stay one fold in the given order", () => {
    expect(varied([row(1), row(2), row(3), row(4)], 3).map(x => x.id)).toEqual([1, 2, 3]);
    expect(varied([row(1, "Дім"), row(2, "Дім"), row(3, "Робота")], 3).map(x => x.id)).toEqual([1, 3, 2]);
    expect(byTheme([row(1, "Дім"), row(2, "Робота")])).toBeNull();
    expect(byTheme([...Array(20).keys()].map(i => row(i)))).toBeNull();
    expect(byTheme([...Array(20).keys()].map(i => row(i, "Дім")))).toBeNull();
  });
});
