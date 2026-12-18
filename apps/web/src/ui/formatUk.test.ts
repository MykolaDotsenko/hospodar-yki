import { describe, expect, it } from "vitest";
import { countUk, durationUk } from "./formatUk.ts";

describe("Ukrainian lengths and counts for learner labels", () => {
  it("a clip length is minutes and seconds, never a decimal minute", () => {
    expect(durationUk(24)).toBe("24 с");
    expect(durationUk(60)).toBe("1 хв");
    expect(durationUk(144)).toBe("2 хв 24 с");
    expect(durationUk(23.6)).toBe("24 с");
    expect(durationUk(-3)).toBe("0 с");
    expect(durationUk(Number.NaN)).toBe("0 с");
  });
  it("the noun agrees with the number", () => {
    const q = ["питання", "питання", "питань"] as const;
    expect([1, 2, 4, 5, 11, 12, 21, 22, 25].map(n => countUk(n, q))).toEqual(
      ["1 питання", "2 питання", "4 питання", "5 питань", "11 питань", "12 питань", "21 питання", "22 питання", "25 питань"]);
    expect(countUk(1, ["хвилина", "хвилини", "хвилин"])).toBe("1 хвилина");
    expect(countUk(3, ["хвилина", "хвилини", "хвилин"])).toBe("3 хвилини");
  });
});
