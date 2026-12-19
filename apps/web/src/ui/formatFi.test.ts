import { expect, test } from "vitest";
import { durationFi } from "./formatFi.ts";

test("a recording's length inside the exam reads as Finnish writes it: «24 s», «1 min», «2 min 23 s», whole seconds", () => {
  expect(durationFi(24)).toBe("24 s");
  expect(durationFi(60)).toBe("1 min");
  expect(durationFi(142.99)).toBe("2 min 23 s");
  expect(durationFi(143)).toBe("2 min 23 s");
  expect(durationFi(-3)).toBe("0 s");
  expect(durationFi(Number.NaN)).toBe("0 s");
});
