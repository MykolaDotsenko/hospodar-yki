import { describe, expect, it } from "vitest";
import { addedOn, DAILY_NEW, DAILY_NEW_DEFAULT, newWordQueue, NO_CORE_ANSWERS, parseCoreRecord, parseDailyNew, pickDone, pickReducer, repeatsADay, startPick, withCoreAnswer } from "../src/index.ts";

const w = (id: string) => ({ id, word_fi: id.slice(3) }), core = ["cw-a", "cw-b", "cw-c", "cw-d"].map(w), themed = ["tw-x", "tw-y"].map(w), none = new Set<string>();

describe("«Слова на сьогодні»: a daily portion of new words (spaced-retrieval, R8-16)", () => {
  it("frequent words come first and every third is from the learner's themes; what is known or already in the dictionary is not asked again", () => {
    expect(newWordQueue(core, themed, NO_CORE_ANSWERS, none).fresh.map(x => x.id)).toEqual(["cw-a", "cw-b", "tw-x", "cw-c", "cw-d", "tw-y"]);
    const said = withCoreAnswer(withCoreAnswer(NO_CORE_ANSWERS, "cw-a", true, "2026-12-01"), "tw-x", false, "2026-12-01"), q = newWordQueue(core, themed, said, new Set(["b"]));
    expect(q.waiting.map(x => x.id)).toEqual(["tw-x"]);
    expect(q.fresh.map(x => x.id)).toEqual(["cw-c", "cw-d", "tw-y"]);
    expect(parseCoreRecord(JSON.parse(JSON.stringify(said)))).toEqual(said);
  });
  it("the search asks one word at a time, judges only after the meaning was shown, and stops when the portion is full", () => {
    let p = startPick({ waiting: [w("cw-z")], fresh: core }, 3);
    expect(p.found).toEqual(["cw-z"]);
    expect(pickReducer(p, { type: "JUDGE", known: false })).toBe(p);
    for (const known of [true, false, false]) p = pickReducer(pickReducer(p, { type: "SHOW" }), { type: "JUDGE", known });
    expect([p.found, p.at, pickDone(p)]).toEqual([["cw-z", "cw-b", "cw-c"], 3, true]);
    expect(pickReducer(p, { type: "SHOW" })).toBe(p);
    expect(pickDone(startPick({ waiting: [], fresh: [] }, 4))).toBe(true);
  });
  it("the portion is a stored choice, says what it adds up to, and counts today's words whatever their source", () => {
    expect([parseDailyNew(4), parseDailyNew(7), parseDailyNew(undefined)]).toEqual([4, DAILY_NEW_DEFAULT, DAILY_NEW_DEFAULT]);
    expect(DAILY_NEW.map(repeatsADay)).toEqual([20, 40, 60]);
    expect(addedOn([{ addedAt: "2026-12-26T06:00:00.000Z" }, { addedAt: "2026-12-25T12:00:00.000Z" }], "2026-12-26")).toBe(1);
  });
});
