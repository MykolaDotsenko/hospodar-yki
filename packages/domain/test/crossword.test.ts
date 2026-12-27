import { describe, expect, it } from "vitest";
import { buildCrossword, CROSS_COLS, CROSS_ROWS, crossable, crosswordOver, isFull, lettersOf, nextWord, playCrossword, startCrossword, toWriteAgain, wordCells, type CrossEvent, type Crossword, type CrossPlay } from "../src/index.ts";

const FI = "avain hissi keittiö ikkuna naapuri vuokra parveke talo sänky pöytä lamppu matto kerros remontti asunto huone".split(" ");
const words = FI.map(fi => ({ key: `o-${fi}`, fi, mark: "", sentence_fi: "" }));
const wordOf = (key: string) => words.find(w => w.key === key)!;
const cw = buildCrossword(words, 7)!;
const play = (c: Crossword, events: CrossEvent[], from: CrossPlay = startCrossword()) => events.reduce((p, e) => playCrossword(c, p, "key" in e ? wordOf(e.key) : null, e), from);
const right = (key: string): CrossEvent => ({ type: "WRITE", key, text: wordOf(key).fi });

/** Every run of two or more letters in the grid must be one of its words. */
function runs(c: Crossword): string[] {
  const grid = new Map<string, string>();
  for (const w of c.words) wordCells(w).forEach((cell, i) => { expect(grid.get(cell) ?? w.letters[i]).toBe(w.letters[i]); grid.set(cell, w.letters[i]!); });
  const out: string[] = [];
  for (const down of [false, true]) for (let a = 0; a < (down ? c.cols : c.rows); a++) {
    let run = "";
    for (let b = 0; b <= (down ? c.rows : c.cols); b++) { const ch = grid.get(down ? `${a},${b}` : `${b},${a}`); if (ch) run += ch; else { if (run.length > 1) out.push(run); run = ""; } }
  }
  return out.sort();
}

describe("the crossword grid (spaced-retrieval, gamification)", () => {
  it("takes whole single words only: no phrase, hyphen, number or word that does not fit", () => {
    expect(crossable("Avain")).toBe("avain");
    for (const no of ["varata aika", "e-kirja", "yö", "asuntolaina", "ключ", "K2"]) expect(crossable(no), no).toBeNull();
  });
  it("whatever the seed: every line of letters is one of the words, all are joined, the grid fits a phone, and the first words of the list are taken first", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const c = buildCrossword(words, seed)!;
      expect(c.words.length, `seed ${seed}`).toBeGreaterThanOrEqual(7);
      expect(runs(c)).toEqual(c.words.map(w => w.letters).sort());
      expect(c.cols).toBeLessThanOrEqual(CROSS_COLS); expect(c.rows).toBeLessThanOrEqual(CROSS_ROWS);
      expect(c.words.every(w => w.x >= 0 && w.y >= 0)).toBe(true);
      expect(c.words.filter(w => FI.slice(0, 8).includes(w.letters)).length).toBeGreaterThanOrEqual(5);
      const met = new Set([c.words[0]!.key]);
      for (let grew = true; grew;) { grew = false; for (const w of c.words) if (!met.has(w.key) && c.words.some(o => met.has(o.key) && wordCells(o).some(x => wordCells(w).includes(x)))) { met.add(w.key); grew = true; } }
      expect(met.size).toBe(c.words.length);
    }
    expect(buildCrossword(words, 7)).toEqual(cw);
  });
  it("too few words, or words with no letter in common, give no crossword instead of a broken one", () => {
    expect(buildCrossword(words.slice(0, 3), 1)).toBeNull();
    expect(buildCrossword(["talo", "varata aika", "e-kirja", "olla ylpeä", "lamppu"].map(fi => ({ key: fi, fi })), 1)).toBeNull();
    expect(buildCrossword(["aaa", "bbb", "ccc", "ddd"].map(fi => ({ key: fi, fi })), 1)).toBeNull();
  });
});

describe("the crossword's answers (LE-01, DEC-08)", () => {
  const a = cw.words[0]!, crossing = cw.words.find(w => w.down !== a.down && wordCells(w).some(c => wordCells(a).includes(c)))!;
  it("recalled with an empty line counts as recalled alone; with a letter of another word, or a hint, as recalled with help", () => {
    const one = play(cw, [right(a.key)]);
    expect(one.first[a.key]).toBe("own");
    expect(lettersOf(cw, one, crossing.key).filter(Boolean)).toHaveLength(1);
    expect(play(cw, [right(crossing.key)], one).first[crossing.key]).toBe("hint");
    expect(play(cw, [{ type: "HINT", key: a.key }, right(a.key)]).first[a.key]).toBe("hint");
  });
  it("the first answer never changes: a wrong word stays not recalled although it is written right afterwards, and nothing wrong enters the grid", () => {
    const wrong = play(cw, [{ type: "WRITE", key: a.key, text: "x".repeat(a.letters.length) }]);
    expect(wrong.first[a.key]).toBe("no"); expect(wrong.open).toEqual({}); expect(wrong.missed[a.key]).toEqual({ text: "x".repeat(a.letters.length), verdict: "different" });
    const later = play(cw, [right(a.key)], wrong);
    expect(later.first[a.key]).toBe("no"); expect(later.open[a.key]).toBe("written"); expect(later.missed).toEqual({});
    expect(play(cw, [{ type: "WRITE", key: a.key, text: "  " }])).toEqual(startCrossword());
  });
  it("another word that has no room in the squares is not an answer yet; the right word with a letter missing is", () => {
    const long = play(cw, [{ type: "WRITE", key: a.key, text: "ihantoinensana" }]);
    expect(long.first).toEqual({}); expect(long.missed[a.key]!.verdict).toBe("size");
    expect(play(cw, [right(a.key)], long).first[a.key]).toBe("own");
    const short = play(cw, [{ type: "WRITE", key: a.key, text: a.letters.slice(0, -1) }]);
    expect(short.first[a.key]).toBe("no"); expect(short.missed[a.key]!.verdict).toBe("close");
  });
  it("words shown or missed are taken out of the full grid once, to be written again; the first answers stay as they were", () => {
    const [x, y, ...rest] = cw.words.map(w => w.key), full = play(cw, [{ type: "SHOW", key: x! }, { type: "WRITE", key: y!, text: wordOf(y!).fi.slice(1) }, right(y!), ...rest.map(right)]);
    expect(isFull(cw, full)).toBe(true); expect(crosswordOver(cw, full)).toBe(false);
    expect(toWriteAgain(cw, full)).toEqual([x, y]);
    const again = play(cw, [{ type: "AGAIN" }], full);
    expect(isFull(cw, again)).toBe(false); expect(again.open[x!]).toBeUndefined(); expect(again.open[rest[0]!]).toBe("written");
    const done = play(cw, [right(x!), right(y!)], again);
    expect(crosswordOver(cw, done)).toBe(true); expect(done.first).toEqual(full.first);
    expect(play(cw, [{ type: "AGAIN" }], done)).toEqual(done);
    expect(crosswordOver(cw, play(cw, cw.words.map(w => right(w.key))))).toBe(true);
  });
  it("the next word offered is one that can still be recalled without letters; a word just missed waits", () => {
    const one = play(cw, [right(a.key)]), next = nextWord(cw, one)!;
    expect(lettersOf(cw, one, next).some(Boolean)).toBe(false);
    const missed = play(cw, [{ type: "WRITE", key: next, text: wordOf(next).fi.slice(1) }], one);
    expect(nextWord(cw, missed)).not.toBe(next);
    expect(nextWord(cw, play(cw, cw.words.map(w => right(w.key))))).toBeNull();
  });
});
