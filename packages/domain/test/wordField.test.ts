import { describe, expect, it } from "vitest";
import { fieldBeds, gameKind, gameToday, reviewCard, type Card } from "../src/index.ts";

const card = (stage: number, due = "2026-12-27"): Card => ({ stage, due, reviews: stage, failures: 0, lastCorrect: stage > 0, lastReviewed: "" });
const word = (fi: string, stage = 0, due?: string) => ({ fi, uk: "переклад", card: card(stage, due) });
const today = "2026-12-27", noon = new Date(2026, 11, 27, 12);

describe("«Поле слів» (spaced-retrieval, gamification; SENS-09)", () => {
  it("each word stands in the bed of its real break, and a word without a meaning is not sown", () => {
    const beds = fieldBeds([word("talo"), word("kissa", 3), word("koira", 5), word("auto", 3, "2026-12-20"), { ...word("puu"), uk: " " }]);
    expect(beds.map(b => b.days)).toEqual([null, 1, 3, 7, 14, 30]);
    expect(beds.map(b => b.words.map(w => w.fi))).toEqual([["talo"], [], [], ["auto", "kissa"], [], ["koira"]]);
  });
  it("only a word's own review moves it: recalled — one bed on, with a hint — the same bed, missed — sown again; a break of a month moves nothing", () => {
    const bed = (c: Card) => fieldBeds([{ ...word("talo"), card: c }]).find(b => b.words.length > 0)!.days;
    expect(bed(card(2))).toBe(3);
    expect(bed(reviewCard(card(2), "own", noon))).toBe(7);
    expect(bed(reviewCard(card(2), "hint", noon))).toBe(3);
    expect(bed(reviewCard(card(2), "no", noon))).toBeNull();
    expect(bed(card(4, "2026-11-20"))).toBe(14);
  });
});

describe("«Гра на сьогодні» (gamification, spaced-retrieval; GAM-01)", () => {
  const games = ["gc-1", "gc-2", "gr-1", "gx-r-1", "gx-t-1"].map(id => ({ id })), none = new Set<string>(), base = { words: [], games, done: none, backs: [], today } as const;
  it("own words that are due come first, as a crossword; fewer than four, or words not due, do not make one", () => {
    const due = ["talo", "kissa", "koira", "auto"].map(w => word(w, 1));
    expect(gameToday({ ...base, words: due })).toEqual({ kind: "crossword", words: 4 });
    expect(gameToday({ ...base, words: due.slice(1) }).kind).toBe("game");
    expect(gameToday({ ...base, words: due.map(w => word(w.fi, 1, "2026-12-30")) }).kind).toBe("game");
  });
  it("then an own explanation whose day has come, then the kinds of games in turn, and the list when everything is done", () => {
    expect(gameToday({ ...base, backs: ["gx-t-1-back"] })).toEqual({ kind: "back", id: "gx-t-1-back" });
    const kinds = ["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30"].map(d => { const g = gameToday({ ...base, today: d as typeof today }); return g.kind === "game" ? gameKind(g.id) : ""; });
    expect(new Set(kinds)).toEqual(new Set(["gc", "gr", "gx-r", "gx-t"]));
    const first = gameToday(base) as { id: string }, second = gameToday({ ...base, done: new Set([first.id]) }) as { id: string };
    expect(second.id).not.toBe(first.id);
    expect(gameToday({ ...base, done: new Set(games.map(g => g.id)) })).toEqual({ kind: "list" });
  });
});
