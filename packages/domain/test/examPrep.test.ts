import { describe, expect, it } from "vitest";
import { exposure, homeExamStatus, learnFocus, preferredBlueprint, repeatedSkills, retestPlan, setStatuses, usesUpRetest, type PrepAttempt } from "../src/index.ts";

const sets = ["yki-mini-a", "yki-mini-b"];
const zero = { correct: 0, objective: 0, ungraded: 0, unanswered: 0 };
const attempt = (sessionId: string, blueprintId: string, skills: PrepAttempt["skills"], finishedAt: string, bySkill: Partial<PrepAttempt["bySkill"]> = {}): PrepAttempt =>
  ({ sessionId, blueprintId, skills, finishedAt, bySkill: { reading: zero, listening: zero, writing: zero, speaking: zero, ...bySkill } });

describe("YKI preparation cycle: unseen sets, labelled repeats, day-14 re-check, LEARN focus (TZ-EXAM-14/19, EXV-03, AC-20)", () => {
  it("exposure is per set AND skill: a speaking-only subtest exposes only speaking of that set", () => {
    const h = [attempt("s1", "yki-mini-a", ["speaking"], "2026-11-01T10:00:00Z")];
    expect([...exposure(h).get("yki-mini-a")!]).toEqual(["speaking"]);
    expect(setStatuses(h, sets, ["reading"])[0]).toMatchObject({ seen: ["speaking"], unseenForChoice: true });
    expect(setStatuses(h, sets, ["speaking"])[0]).toMatchObject({ unseenForChoice: false });
  });
  it("the default set is the first one still unseen for the chosen skills; none left → null (never recycled silently)", () => {
    const afterA = [attempt("s1", "yki-mini-a", null, "2026-11-01T10:00:00Z")];
    expect(preferredBlueprint([], sets, ["reading"])).toBe("yki-mini-a");
    expect(preferredBlueprint(afterA, sets, ["reading", "writing"])).toBe("yki-mini-b");
    const afterAB = [...afterA, attempt("s2", "yki-mini-b", null, "2026-11-16T10:00:00Z")];
    expect(preferredBlueprint(afterAB, sets, ["reading"])).toBeNull();
  });
  it("after a large set the next unseen set offered is a large one, after a mini set a mini one; only when none of that size is left is another size offered (EXAM-11, YKI-FID-06)", () => {
    const all = ["mini-a", "mini-b", "large-1", "large-2"];
    const sizeOf = (id: string) => id.split("-")[0]!;
    const afterLarge = [attempt("s1", "large-1", null, "2026-11-01T10:00:00Z")];
    expect(preferredBlueprint([], all, ["reading"], sizeOf)).toBe("mini-a");                                  // no rehearsal yet: the first set
    expect(preferredBlueprint(afterLarge, all, ["reading"], sizeOf)).toBe("large-2");
    expect(retestPlan(afterLarge, all, "2026-11-15", sizeOf)).toMatchObject({ due: true, unseenBlueprint: "large-2" });
    const bothLarge = [...afterLarge, attempt("s2", "large-2", null, "2026-11-16T10:00:00Z")];
    expect(retestPlan(bothLarge, all, "2026-11-30", sizeOf)).toMatchObject({ due: true, unseenBlueprint: "mini-a", noneLeft: false });
    const afterMini = [attempt("s1", "mini-a", ["speaking"], "2026-11-01T10:00:00Z")];
    expect(retestPlan(afterMini, all, "2026-11-15", sizeOf).unseenBlueprint).toBe("mini-b");
    expect(retestPlan(afterLarge, all, "2026-11-15").unseenBlueprint).toBe("mini-a");                          // without a size: the first unseen, as before
  });
  it("a repeat on a familiar set is labelled with exactly the skills it repeated (EXV-03)", () => {
    const h = [attempt("s1", "yki-mini-a", ["reading"], "2026-11-01T10:00:00Z"), attempt("s2", "yki-mini-a", null, "2026-11-03T10:00:00Z")];
    expect(repeatedSkills(h).get("s1")).toEqual([]);
    expect(repeatedSkills(h).get("s2")).toEqual(["reading"]);
  });
  it("14 calendar days after the latest rehearsal an unseen set is the delayed re-check; when none is left the plan says so", () => {
    const h = [attempt("s1", "yki-mini-a", null, "2026-11-01T10:00:00Z")];
    expect(retestPlan(h, sets, "2026-11-14")).toMatchObject({ lastOn: "2026-11-01", retestOn: "2026-11-15", due: false, unseenBlueprint: "yki-mini-b" });
    expect(retestPlan(h, sets, "2026-11-15").due).toBe(true);
    const done = [...h, attempt("s2", "yki-mini-b", null, "2026-11-15T10:00:00Z")];
    expect(retestPlan(done, sets, "2026-12-01")).toMatchObject({ due: false, noneLeft: true, unseenBlueprint: null });
    expect(retestPlan([], sets, "2026-11-15")).toMatchObject({ due: false, lastOn: null });
  });
  it("starting the last unseen set before the planned re-check date is flagged (it would leave the re-check no new tasks); a repeat, a due re-check or a spare unseen set is not", () => {
    const h = [attempt("s1", "yki-mini-a", null, "2026-11-01T10:00:00Z")];
    expect(usesUpRetest(h, sets, "yki-mini-b", ["reading", "listening", "writing", "speaking"], "2026-11-01")).toBe(true);
    expect(usesUpRetest(h, sets, "yki-mini-b", ["reading"], "2026-11-14")).toBe(true);
    expect(usesUpRetest(h, sets, "yki-mini-a", ["reading"], "2026-11-01")).toBe(false);             // a repeat uses nothing up
    expect(usesUpRetest(h, sets, "yki-mini-b", ["reading"], "2026-11-15")).toBe(false);             // the re-check is due: that is what B is for
    expect(usesUpRetest(h, [...sets, "yki-mini-c"], "yki-mini-b", ["reading"], "2026-11-02")).toBe(false);   // C stays unseen for the re-check
    expect(usesUpRetest([], sets, "yki-mini-a", ["reading"], "2026-11-01")).toBe(false);           // nothing planned before the first rehearsal
    expect(usesUpRetest(h, sets, "yki-mini-b", [], "2026-11-01")).toBe(false);
    const speakingOnly = [attempt("s1", "yki-mini-a", ["speaking"], "2026-11-01T10:00:00Z")];        // A's reading is still unseen
    expect(usesUpRetest(speakingOnly, sets, "yki-mini-b", ["reading"], "2026-11-02")).toBe(false);
    expect(usesUpRetest(speakingOnly, sets, "yki-mini-b", ["speaking"], "2026-11-02")).toBe(true);
  });
  it("LEARN focus lists only skills with wrong or unanswered keyed tasks or ungraded productions — counts, no grade", () => {
    const f = learnFocus({ reading: { correct: 2, objective: 3, ungraded: 0, unanswered: 1 }, listening: { correct: 4, objective: 4, ungraded: 0, unanswered: 0 },
      writing: { correct: 0, objective: 0, ungraded: 1, unanswered: 0 }, speaking: zero });
    expect(f).toEqual([{ skill: "reading", wrong: 1, unanswered: 1, ungraded: 0, unheard: 0 }, { skill: "writing", wrong: 0, unanswered: 0, ungraded: 1, unheard: 0 }]);
    expect(Object.keys(f[0]!)).not.toContain("level");
  });
  it("Home names the rehearsal cycle: an unfinished rehearsal first, then the last rehearsal with its re-check date, the re-check today, or no unseen set left; with no rehearsal only the YKI goal gets a start line — never a grade", () => {
    const h = [attempt("s1", "yki-mini-a", null, "2026-11-01T10:00:00Z", { reading: { correct: 3, objective: 4, ungraded: 0, unanswered: 0 } })];
    const at = (history: PrepAttempt[], today: string, ykiGoal = false, unfinished = false) => homeExamStatus({ history, blueprintIds: sets, today, ykiGoal, unfinished });
    expect(at([], "2026-11-01")).toBeNull();                                            // no goal, no rehearsal: no line
    expect(at([], "2026-11-01", true)).toEqual({ kind: "start" });
    expect(at([], "2026-11-01", true, true)).toEqual({ kind: "unfinished" });             // the exam screen continues it
    expect(at(h, "2026-11-02", false, true)).toEqual({ kind: "unfinished" });
    expect(at(h, "2026-11-14")).toEqual({ kind: "planned", lastOn: "2026-11-01", retestOn: "2026-11-15" });
    expect(at(h, "2026-11-15")).toEqual({ kind: "due", lastOn: "2026-11-01" });
    expect(at(h, "2026-11-30", true)).toEqual({ kind: "due", lastOn: "2026-11-01" });     // still due until it is taken
    const done = [...h, attempt("s2", "yki-mini-b", null, "2026-11-15T10:00:00Z")];
    expect(at(done, "2026-12-01", true)).toEqual({ kind: "none_left", lastOn: "2026-11-15" });
    for (const s of [at(h, "2026-11-14"), at(h, "2026-11-15"), at(done, "2026-12-01")])
      expect(JSON.stringify(s)).not.toMatch(/level|grade|score|ready|correct|taso|pass/i);
  });
});
