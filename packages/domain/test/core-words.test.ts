import { describe, expect, it } from "vitest";
import {
  CORE_ROUND, coreCheckDone, coreCheckReducer, coreLook, coreRound, coreStatus, coreWaiting, mostlyKnown, nextCoreGroup, NO_CORE_ANSWERS,
  parseCoreRecord, startCoreCheck, withCoreAnswer, wordKey, type CoreGroup, type CoreRecord, type CoreWordItem,
} from "../src/index.ts";

const word = (n: number, group: CoreGroup): CoreWordItem => ({ id: `cw-${group}-${n}`, group, pos: "noun", word_fi: `sana${group}x${n}`, meaning_uk: "слово", sentence_fi: "Sana.", mark_fi: "Sana", sentence_uk: "Слово." });
const items = [1, 2, 3].flatMap(g => Array.from({ length: 40 }, (_, n) => word(n, g as CoreGroup)));
const none: ReadonlySet<string> = new Set();
const say = (r: CoreRecord, group: number, known: number, unknown: number): CoreRecord => {
  let out = r;
  for (let n = 0; n < known + unknown; n++) out = withCoreAnswer(out, `cw-${group}-${n}`, n < known, "2026-12-24");
  return out;
};

describe("«Базові слова»: which frequent words are known, which go to the dictionary (R8-16, spaced-retrieval)", () => {
  it("own recall first: a word is judged only after its meaning was shown, once, and the round ends with every word answered", () => {
    let c = startCoreCheck(items.slice(0, 2));
    expect(coreCheckReducer(c, { type: "JUDGE", known: true })).toBe(c);                      // not before the meaning
    c = coreCheckReducer(c, { type: "SHOW" });
    expect(coreCheckReducer(c, { type: "SHOW" })).toBe(c);
    c = coreCheckReducer(c, { type: "JUDGE", known: true });
    expect([c.at, c.shown, c.answers]).toEqual([1, false, { "cw-1-0": true }]);
    c = coreCheckReducer(coreCheckReducer(c, { type: "SHOW" }), { type: "JUDGE", known: false });
    expect([coreCheckDone(c), c.answers]).toEqual([true, { "cw-1-0": true, "cw-1-1": false }]);
    expect(coreCheckReducer(c, { type: "SHOW" })).toBe(c);
  });

  it("a word not known waits until it is in the dictionary; there it is being learned, whatever was said here", () => {
    const r = say(NO_CORE_ANSWERS, 1, 1, 2), mine = new Set([wordKey("sana1x2"), wordKey("SANA1X5")]);
    expect([0, 1, 2, 3, 5].map(n => coreStatus(items[n]!, r, mine))).toEqual(["known", "waiting", "learning", "new", "learning"]);
    expect(coreWaiting(items, r, mine).map(i => i.id)).toEqual(["cw-1-1"]);
    expect(coreLook(items, r, mine)[0]).toEqual({ group: 1, total: 40, new: 36, known: 1, waiting: 1, learning: 2 });
  });

  it("a round takes the next words nothing is known about, the most frequent first, and never one from the dictionary", () => {
    const r = say(NO_CORE_ANSWERS, 1, 3, 0), round = coreRound(items, r, new Set([wordKey("sana1x4")]), 1);
    expect(round.length).toBe(CORE_ROUND);
    expect(round.slice(0, 3).map(i => i.id)).toEqual(["cw-1-3", "cw-1-5", "cw-1-6"]);
    expect(coreRound(items, say(r, 1, 40, 0), none, 1)).toEqual([]);
  });

  it("a group that is almost all known is not walked to the end: the next one is offered, the rest stays open", () => {
    const look = (r: CoreRecord) => coreLook(items, r, none);
    expect(nextCoreGroup(look(NO_CORE_ANSWERS))).toBe(1);
    expect(nextCoreGroup(look(say(NO_CORE_ANSWERS, 1, 14, 0)))).toBe(1);                      // not a round yet
    expect(nextCoreGroup(look(say(NO_CORE_ANSWERS, 1, 14, 1)))).toBe(2);
    expect(nextCoreGroup(look(say(NO_CORE_ANSWERS, 1, 13, 2)))).toBe(1);                      // two gaps in fifteen: go on here
    expect(mostlyKnown(look(say(NO_CORE_ANSWERS, 1, 28, 2))[0]!)).toBe(true);
    // every group begun and mostly known: what was left over comes back, the most frequent first; then nothing is left
    const all = [1, 2, 3].reduce((r, g) => say(r, g, 15, 0), NO_CORE_ANSWERS);
    expect(nextCoreGroup(look(all))).toBe(1);
    expect(nextCoreGroup(look([1, 2, 3].reduce((r, g) => say(r, g, 40, 0), NO_CORE_ANSWERS)))).toBeNull();
    expect(coreLook([], NO_CORE_ANSWERS, none)).toEqual([]);
  });

  it("a stored record is read back exactly; a damaged answer is dropped alone, anything else is no record", () => {
    const r = say(NO_CORE_ANSWERS, 2, 1, 1);
    expect(parseCoreRecord(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(parseCoreRecord({ version: 1, words: { "cw-a": { known: true, at: "2026-12-24" }, "cw-b": { known: "yes", at: "2026-12-24" }, "cw-c": { known: true, at: "2026-13-40" }, "<x>": { known: true, at: "2026-12-24" }, "cw-d": null } }))
      .toEqual({ version: 1, words: { "cw-a": { known: true, at: "2026-12-24" } } });
    for (const bad of [null, 5, "x", {}, { version: 2, words: {} }, { version: 1, words: [] }, { version: 1 }]) expect(parseCoreRecord(bad)).toBeNull();
  });
});
