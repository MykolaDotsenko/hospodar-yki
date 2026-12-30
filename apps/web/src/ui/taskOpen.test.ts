import { describe, expect, it } from "vitest";
import { isTaskKey } from "./taskOpen.ts";

describe("which screens are an open exercise", () => {
  it("a list, a choice of kinds, a notice and a loading screen keep the menu; an exercise does not", () => {
    for (const key of [null, "list", "library", "kinds", "kind:chunk", "blocked", "crossword"]) expect(isTaskKey(key), String(key)).toBe(false);
    for (const key of ["text:rd-1", "calls:c-1", "path:rule-1", "series", "crossword:own", "gc-1"]) expect(isTaskKey(key), key).toBe(true);
  });
});
