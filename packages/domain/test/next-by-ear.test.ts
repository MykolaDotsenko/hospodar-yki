import { describe, expect, it } from "vitest";
import { earLevel, nextByEar, type EarRecording } from "../src/listening.ts";

const rec = (id: string, place: string | null, level: string, seconds = 200): EarRecording => ({ id, place, level, seconds });
const pool = [
  rec("work-easy", "work", "A2.2"), rec("work-long", "work", "B1", 400), rec("work-short", "work", "B1", 275),
  rec("home-near", "housing", "B1", 90), rec("free", null, "B1+", 60),
];
const none = new Set<string>();

describe("one new recording to hear after something watched (IV2-02)", () => {
  it("the same theme comes before a nearer level or a shorter recording", () => {
    expect(nextByEar({ place: "work", level: "B1" }, pool, none)).toEqual({ id: "work-short", samePlace: true });
    expect(nextByEar({ place: "work", level: "B1" }, pool, new Set(["work-short", "work-long"]))).toEqual({ id: "work-easy", samePlace: true });
  });
  it("nothing left in the theme: the nearest level of another one, and it says so", () => {
    expect(nextByEar({ place: "culture", level: "B1" }, pool, none)).toEqual({ id: "home-near", samePlace: false });
    expect(nextByEar({ place: null, level: "B1+" }, pool, none)).toEqual({ id: "free", samePlace: false });   // no theme is not a shared theme
  });
  it("of two equally near levels the easier one", () => {
    expect(nextByEar({ place: "x", level: "B1" }, [rec("up", "x", "B1+", 50), rec("down", "x", "A2.2", 300)], none)!.id).toBe("down");
  });
  it("a recording already answered is never offered; nothing new left means no offer", () => {
    expect(nextByEar({ place: "work", level: "B1" }, pool, new Set(pool.map(r => r.id)))).toBeNull();
    expect(nextByEar({ place: "work", level: "B1" }, [], none)).toBeNull();
  });
  it("the choice does not depend on the order of the bank, and an unknown level is an error, not a guess", () => {
    expect(nextByEar({ place: "work", level: "B1" }, [...pool].reverse(), none)!.id).toBe("work-short");
    expect(earLevel("C1")).toBeNull();
    expect(() => nextByEar({ place: "work", level: "C1" }, pool, none)).toThrow(/unknown level/);
    expect(() => nextByEar({ place: "work", level: "B1" }, [rec("bad", "work", "hard")], none)).toThrow(/unknown level/);
  });
});
