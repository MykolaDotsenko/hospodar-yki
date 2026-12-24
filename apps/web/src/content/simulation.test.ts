import { describe, expect, it } from "vitest";
import type { ExamSkill, PrepAttempt } from "@hospodar/domain";
import { examBlueprints, setSizeOf } from "./exam.ts";
import { readyFormats } from "./simulation.ts";

const ALL: ExamSkill[] = ["reading", "listening", "writing", "speaking"];
const fullSets = examBlueprints.filter(b => setSizeOf(b.id) === "full").map(b => b.id);
const done = (blueprintId: string, day: string, skills: ExamSkill[] | null = null): PrepAttempt => ({ sessionId: `s-${blueprintId}-${day}`, blueprintId, contentVersion: "v", skills, startedAt: `${day}T08:00:00Z`, finishedAt: `${day}T10:00:00Z`,
  bySkill: Object.fromEntries(ALL.map(k => [k, { correct: 0, objective: 0, ungraded: 0, unanswered: 0 }])) } as unknown as PrepAttempt);

describe("the ready formats of «Симуляція YKI» (EXAM-PILLAR-01, TZ-EXAM-07/13/14)", () => {
  it("a full one of 56 questions and a middle one run like the test day: reading with its hour, writing with the 55 minutes of the paper test, then listening and speaking by themselves; a short one without a clock; all sound twice, close a finished part and go only forward in speaking", () => {
    const [full, middle, short] = readyFormats([], ALL, "2026-12-23");
    expect([full, middle, short].map(f => [f!.size, f!.timed])).toEqual([["full", true], ["large", true], ["mini", false]]);
    expect(full!.parts.map(p => [p.skill, p.tasks])).toEqual([["reading", 28], ["writing", 3], ["listening", 28], ["speaking", 12]]);
    for (const f of [full!, middle!]) {
      expect(f.tasks).toBe(f.parts.reduce((n, p) => n + p.tasks, 0));
      expect(f.total).toBe(f.parts.reduce((n, p) => n + p.minutes, 0));
      expect(f.choices).toMatchObject({ likeExam: true, reviewScreen: true });
      const minutes = (k: ExamSkill) => f.parts.find(p => p.skill === k)!.minutes;
      expect(f.choices.partMinutes).toEqual({ reading: minutes("reading"), writing: 55 });          // the other two have no clock: their steps make the time
      for (const k of ["listening", "speaking"] as const) expect(minutes(k)).toBeGreaterThan(4);
    }
    expect(full!.parts[0]!.minutes).toBe(60);
    expect(full!.total).toBeGreaterThan(middle!.total);
    expect(short!.choices).toMatchObject({ reviewScreen: false });
    expect([short!.choices.partMinutes, short!.choices.likeExam]).toEqual([undefined, undefined]);
    for (const f of [full!, middle!, short!]) expect(f.choices).toMatchObject({ plays: 2, sectionLock: true, speakingForward: true });
  });
  it("takes a set not seen yet for these parts; when none is left, the one seen longest ago, and says it is a repeat", () => {
    const first = readyFormats([], ALL, "2026-12-23")[0]!;
    expect(first.seen).toEqual([]);
    const second = readyFormats([done(first.blueprintId, "2026-12-01")], ALL, "2026-12-23")[0]!;
    expect(second.blueprintId).not.toBe(first.blueprintId);
    const history = fullSets.map((id, i) => done(id, `2026-12-${String(10 + (i + 1) % fullSets.length).padStart(2, "0")}`));
    const again = readyFormats(history, ALL, "2026-12-23")[0]!;
    expect(again.blueprintId).toBe(fullSets.at(-1));                                    // seen on the 10th, the longest ago
    expect(again.seen).toEqual(ALL);
  });
  it("one part alone: only its tasks and its time; the other parts of a used set do not make it seen", () => {
    const one = readyFormats([done(fullSets[0]!, "2026-12-01", ["reading"])], ["writing"], "2026-12-23")[0]!;
    expect([one.blueprintId, one.seen, one.parts.length, one.total]).toEqual([fullSets[0], [], 1, one.parts[0]!.minutes]);
  });
});
