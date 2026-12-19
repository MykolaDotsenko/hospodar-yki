/**
 * Echo player cues (method shadowing, docs/29 stage 5): automatic phrase boundaries on licensed human recordings are
 * used only when they are ordered, phrase-sized and inside the recording; anything else is refused (no guessed cut).
 */
import { describe, expect, it } from "vitest";
import { ECHO_CUE_MAX_SECONDS, echoIndex, validEchoCues } from "../src/index.ts";

describe("echo player cues: phrase-sized, in order, inside the recording — or refused", () => {
  it("accepts ordered, non-overlapping phrases inside the recording (touching ends are fine)", () => {
    expect(validEchoCues([[0, 0.78], [1.47, 2.41], [2.41, 4]], 50)).toBe(true);
    expect(validEchoCues([[3.7, 7.14], [9.81, 19.64]], 50.94)).toBe(true);
  });
  it("refuses empty, unordered, overlapping, too short, too long, outside or malformed cues", () => {
    const bad: unknown[] = [
      [], null, "0-1", [[1, 2], [0.5, 3]], [[1, 2], [1.9, 3]], [[1, 1.1]], [[0, ECHO_CUE_MAX_SECONDS + 0.5]],
      [[49, 51]], [[-1, 1]], [[0, 1, 2]], [["0", "1"]], [[0, Number.NaN]], [[0, Infinity]],
    ];
    for (const c of bad) expect(validEchoCues(c, 50)).toBe(false);
    expect(validEchoCues([[0, 1]], 0)).toBe(false);
  });
  it("the phrase index stays inside the recording", () => {
    expect([-1, 0, 3, 9, 2.7].map(i => echoIndex(i, 4))).toEqual([0, 0, 3, 3, 2]);
    expect(echoIndex(5, 0)).toBe(0);
  });
});
