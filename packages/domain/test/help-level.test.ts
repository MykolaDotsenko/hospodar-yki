import { describe, expect, it } from "vitest";
import { helpLevel, type LearnerState } from "../src/index.ts";

const items = [..."abcdefgh"].map((id, i) => ({ id, tag: i % 2 ? "elatiivi" : "illatiivi", ...(id === "g" ? { spoken_forms_fi: ["kotii"] } : {}) }));
const said = (...a: [string, boolean, string?][]) => ({ attempts: a.map(([taskId, firstCorrect, firstAnswer = "x"], n) => ({ taskId, firstCorrect, firstAnswer, completedAt: `2026-12-0${n + 1}T09:00:00.000Z` })) }) as unknown as Pick<LearnerState, "attempts">;
const at = (s: Pick<LearnerState, "attempts">, id = "h", tag = "elatiivi") => helpLevel(s, id, tag, ["illatiivi", "elatiivi"], items);

describe("help after a miss fades with the learner's own right first answers (LE-03, SENS-06, AC-49)", () => {
  it("example → question → own: nothing right yet, something right, the form known and three in a row", () => {
    expect(at(said())).toBe("example");
    expect(at(said(["b", false]))).toBe("example");
    expect(at(said(["b", true]))).toBe("question");
    expect(at(said(["b", true], ["a", true]))).toBe("question");
    expect(at(said(["b", true], ["a", true], ["d", true]))).toBe("own");
  });
  it("the help comes back with a miss, and fades again only after three more", () => {
    expect(at(said(["b", true], ["a", true], ["d", true], ["c", false]))).toBe("question");
    expect(at(said(["b", true], ["c", false], ["a", true], ["d", true], ["e", true]))).toBe("own");
  });
  it("a form never right has its example, however well the rest of the family goes", () => {
    expect(at(said(["a", true], ["c", true], ["e", true]))).toBe("example");
  });
  it("a repeat, the task itself, another family and a spoken form are no evidence", () => {
    expect(at(said(["b", false], ["b", true], ["b", true]))).toBe("example");
    expect(at(said(["h", true]))).toBe("example");
    expect(at(said(["zz", true]))).toBe("example");
    expect(at(said(["b", true], ["a", true], ["d", true], ["g", false, "kotii"]))).toBe("own");
  });
});
