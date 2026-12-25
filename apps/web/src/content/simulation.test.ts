import { describe, expect, it } from "vitest";
import type { ExamSkill, PrepAttempt } from "@hospodar/domain";
import { listeningSeconds, type ExamSkill as Skill } from "@hospodar/domain";
import { audioSecondsFor, examBlueprints, itemsFor, setSizeOf } from "./exam.ts";
import { hearingPartsFor } from "./examHearing.ts";
import { readyFormats } from "./simulation.ts";

const ALL: ExamSkill[] = ["reading", "listening", "writing", "speaking"];
const fullSets = examBlueprints.filter(b => setSizeOf(b.id) === "full").map(b => b.id);
const done = (blueprintId: string, day: string, skills: ExamSkill[] | null = null): PrepAttempt => ({ sessionId: `s-${blueprintId}-${day}`, blueprintId, contentVersion: "v", skills, startedAt: `${day}T08:00:00Z`, finishedAt: `${day}T10:00:00Z`,
  bySkill: Object.fromEntries(ALL.map(k => [k, { correct: 0, objective: 0, ungraded: 0, unanswered: 0 }])) } as unknown as PrepAttempt);

describe("the ready formats of «Симуляція YKI» (EXAM-PILLAR-01, TZ-EXAM-07/13/14)", () => {
  it("a full one of 56 questions and a middle one run like the test day: an hour to read, an hour to write and 45 minutes to listen, as the official practice tests say of the real test, then speaking by itself; a short one without a clock; all sound twice, close a finished part and go only forward in speaking", () => {
    const [full, middle, short] = readyFormats([], ALL, "2026-12-23");
    expect([full, middle, short].map(f => [f!.size, f!.timed])).toEqual([["full", true], ["large", true], ["mini", false]]);
    expect(full!.parts.map(p => [p.skill, p.tasks])).toEqual([["reading", 28], ["writing", 3], ["listening", 28], ["speaking", 12]]);
    for (const f of [full!, middle!]) {
      expect(f.tasks).toBe(f.parts.reduce((n, p) => n + p.tasks, 0));
      expect(f.total).toBe(f.parts.reduce((n, p) => n + p.minutes, 0));
      expect(f.choices).toMatchObject({ likeExam: true, reviewScreen: true });
      const minutes = (k: ExamSkill) => f.parts.find(p => p.skill === k)!.minutes;
      expect(f.choices.partMinutes).toEqual({ reading: minutes("reading"), writing: 60, listening: minutes("listening") });   // speaking has no clock: its steps make the time
      expect(minutes("speaking")).toBeGreaterThan(4);
    }
    expect(full!.parts.map(p => p.minutes).slice(0, 3)).toEqual([60, 60, 45]);
    expect(full!.total).toBeGreaterThan(middle!.total);
    expect(short!.choices).toMatchObject({ reviewScreen: false });
    expect([short!.choices.partMinutes, short!.choices.likeExam]).toEqual([undefined, undefined]);
    for (const f of [full!, middle!, short!]) expect(f.choices).toMatchObject({ plays: 2, sectionLock: true, speakingForward: true });
  });
  it("the listening part of every full set fits into its 45 minutes with room to move between the recordings, and most recordings can be heard in parts the second time", () => {
    let cut = 0, all = 0;
    for (const id of fullSets) {
      const items = itemsFor(id, ["listening" as Skill]);
      const seconds = listeningSeconds(items, audioSecondsFor, hearingPartsFor);
      expect(seconds).toBeGreaterThan(15 * 60);
      expect(seconds * 1.1).toBeLessThanOrEqual(45 * 60);
      for (const source of new Set(items.map(i => i.sourceId))) {
        const parts = hearingPartsFor(source, items.filter(i => i.sourceId === source).map(i => i.id));
        all++; if (parts) cut++;
        for (const p of parts ?? []) expect(p.items.length).toBeLessThanOrEqual(3);
        if (parts) expect(parts.flatMap(p => p.items)).toEqual(items.filter(i => i.sourceId === source).map(i => i.id));   // every question in exactly one part, in order
      }
    }
    expect(all).toBe(60);
    expect(cut).toBeGreaterThanOrEqual(50);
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
