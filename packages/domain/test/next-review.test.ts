import { describe, expect, it } from "vitest";
import { blankState, completeMission, nextReviewDay } from "../src/index.ts";

const D = new Date("2026-12-18T10:00:00+02:00");
const miss = (s: ReturnType<typeof blankState>, taskId: string, when = D) =>
  completeMission(s, { taskId, firstAnswer: "x", firstCorrect: false, transferText: "Oma lause." }, when);

describe("«Сьогодні» never says «nothing planned» when a review waits tomorrow", () => {
  it("a missed task comes back tomorrow: the next review day is tomorrow with one task; nothing is due today", () => {
    const s = miss(blankState(), "b1-g-001");
    expect(nextReviewDay(s, () => true, "2026-12-18")).toEqual({ day: "2026-12-19", count: 1 });
  });
  it("counts only the earliest day, only cards the app still has content for, and none on or before today", () => {
    let s = miss(blankState(), "b1-g-001");
    s = miss(s, "b1-g-002");
    const right = { taskId: "b1-g-003", firstAnswer: "x", firstCorrect: true, transferText: "Oma lause." };
    s = completeMission(completeMission(s, right, D), right, D);                     // two right in a row → stage 2, three days
    expect(s.cards["b1-g-003"]!.due).toBe("2026-12-21");
    expect(nextReviewDay(s, () => true, "2026-12-18")).toEqual({ day: "2026-12-19", count: 2 });
    expect(nextReviewDay(s, id => id !== "b1-g-002", "2026-12-18")).toEqual({ day: "2026-12-19", count: 1 });
    expect(nextReviewDay(s, () => true, "2026-12-19")?.day).not.toBe("2026-12-19");   // due today is «today», not «next»
    expect(nextReviewDay(blankState(), () => true, "2026-12-18")).toBeNull();
  });
});
