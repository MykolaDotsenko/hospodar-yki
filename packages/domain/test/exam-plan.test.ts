import { describe, expect, it } from "vitest";
import { blankState, examCountdown, examDaysAhead, examParts, examPlanOf, goalRecord, nextPart, nextPartStep, parseGoalRecord, partProgress, partTried, planParts, planSession, registrationOf, todayPlan,
  type LearnerState, type OfficialExamDay } from "../src/index.ts";

const ALL = ["reading", "listening", "writing", "speaking"] as const;
const day = (date: string, open: string, close: string, parts = [...ALL] as OfficialExamDay["parts"]): OfficialExamDay => ({ date, parts, registration_open: open, registration_close: close });

describe("«Підготовка до YKI»: the learner's exam plan (yki-constructive-alignment, LEARN-02, LEARN-03, MOT-02)", () => {
  it("a day and parts are kept as the learner said them; a damaged plan reads as none and never invents a day", () => {
    expect(examPlanOf({ date: "2027-02-13", parts: ["speaking", "reading", "grammar"] })).toEqual({ date: "2027-02-13", parts: ["reading", "speaking"] });
    expect(examPlanOf({ date: "2027-02-13", parts: [] })).toEqual({ date: "2027-02-13", parts: [...ALL] });
    expect(examPlanOf({ date: null, parts: ["writing"] })).toEqual({ date: null, parts: ["writing"] });         // the day is not known yet
    for (const bad of [null, 7, [], {}, { date: "2027-02-30" }, { date: "13.02.2027", parts: [...ALL] }]) expect(examPlanOf(bad)).toBeNull();
    expect(examParts(null)).toEqual([...ALL]);
  });

  it("the plan lives with the goals: saved, read back, and an older record without one stays valid", () => {
    const r = goalRecord(["yki"], "2026-12-23", "writing", null, { date: "2027-02-13", parts: ["writing"] });
    expect(r).toEqual({ version: 1, goals: ["yki"], seen: "2026-12-23", focus: "writing", exam: { date: "2027-02-13", parts: ["writing"] } });
    expect(parseGoalRecord(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(goalRecord(["yki"], "2026-12-23")).not.toHaveProperty("exam");
    expect(parseGoalRecord({ ...r, exam: { date: "soon" } })).not.toHaveProperty("exam");
  });

  it("the countdown gives the last day on which a new set and a rehearsal still come back before the exam", () => {
    const plan = { date: "2027-02-13", parts: [...ALL] };
    expect(examCountdown(plan, "2026-12-23")).toEqual({ daysLeft: 52, lastNewSet: "2027-02-05", lastRehearsal: "2027-01-29" });
    expect(examCountdown(plan, "2027-01-29")).toMatchObject({ daysLeft: 15, lastRehearsal: "2027-01-29" });        // its re-check falls on 12.2, the day before
    expect(examCountdown(plan, "2027-01-30")).toMatchObject({ daysLeft: 14, lastRehearsal: null, lastNewSet: "2027-02-05" });
    expect(examCountdown(plan, "2027-02-13")).toEqual({ daysLeft: 0, lastNewSet: null, lastRehearsal: null });
    expect(examCountdown(plan, "2027-02-14")!.daysLeft).toBe(-1);
    expect(examCountdown({ date: null, parts: [...ALL] }, "2026-12-23")).toBeNull();
  });

  it("official days that have passed are not offered, and registration says only what its dates say", () => {
    const days = [day("2027-02-13", "2027-01-18", "2027-01-28"), day("2027-01-16", "2027-01-04", "2027-01-07")];
    expect(examDaysAhead(days, "2026-12-23").map(d => d.date)).toEqual(["2027-01-16", "2027-02-13"]);
    expect(examDaysAhead(days, "2027-01-17").map(d => d.date)).toEqual(["2027-02-13"]);
    expect(["2027-01-17", "2027-01-18", "2027-01-28", "2027-01-29"].map(t => registrationOf(days[0]!, t))).toEqual(["before", "open", "open", "closed"]);
  });

  it("the next step of a part: what returns today, then the step tried least, so every kind of work is met before one repeats", () => {
    const task = (id: string) => ({ id, store: "cards" as const, evidence: id });
    const steps = [{ id: "a", tasks: [task("a1"), task("a2")] }, { id: "b", tasks: [task("b1"), task("b2")] }];
    const state = blankState() as LearnerState, card = { stage: 1, due: "2026-12-30", reviews: 1, failures: 0, lastCorrect: true, lastReviewed: "2026-12-23T09:00:00.000Z" };
    const look = (due: string[] = []) => partProgress(steps, state, new Set(due));
    expect(nextPartStep(look())).toMatchObject({ id: "a", next: "a1", done: 0, total: 2 });
    expect(partTried(look())).toBe(false);
    state.cards.a1 = card;
    expect(nextPartStep(look())).toMatchObject({ id: "b", next: "b1" });
    expect(nextPartStep(look(["a1"]))).toMatchObject({ id: "a", next: "a1", due: ["a1"] });
    state.cards.b1 = card;
    expect(partTried(look())).toBe(true);
    expect(nextPartStep(look())).toMatchObject({ id: "a", next: "a2" });
    state.cards.a2 = card; state.cards.b2 = card;
    expect(nextPartStep(look())).toBeNull();
  });

  it("among the parts: first the one where something came back, then the one with the fewest finished tasks, in exam order", () => {
    const p = (done: number, due: string[] = [], next: string | null = "x") => [{ id: "s", done, total: 9, due, next }];
    expect(nextPart([{ skill: "reading", progress: p(2) }, { skill: "writing", progress: p(1) }, { skill: "speaking", progress: p(1) }])).toBe("writing");
    expect(nextPart([{ skill: "reading", progress: p(0) }, { skill: "speaking", progress: p(5, ["s1"]) }])).toBe("speaking");
    expect(nextPart([{ skill: "reading", progress: p(9, [], null) }])).toBeNull();
  });

  it("«Сьогодні» offers new practice only from the parts the learner takes; what is due from other skills still comes", () => {
    const base = { delayedDue: 1, phrasesDue: 0, grammarDue: 0, hasAnyEvidence: true, practice: { reading: 5, listening: 0, writing: 2, speaking: 9 } };
    expect(todayPlan({ ...base, parts: ["writing", "speaking"] })).toEqual([{ kind: "delayed_check", reason: "due_today", count: 1, skill: null }, { kind: "skill_practice", reason: "least_practised", count: 2, skill: "writing" }]);
    expect(todayPlan({ ...base, parts: [] }).at(-1)).toMatchObject({ skill: "listening", reason: "never_practised" });
  });

  it("the plan of a lesson takes its new task from the same parts; a skill chosen for that lesson wins, and a day behind narrows nothing", () => {
    const tasks = ALL.map(skill => ({ id: `t-${skill}`, skill, prefix: `t-${skill}`, minutes: 5, place: null, releasable: true }));
    const candidates = { review: { delayed: [], phrases: [], grammar: [] }, weakSpot: null, tasks } as unknown as Parameters<typeof planSession>[1];
    const skills = (choice: object) => planSession(blankState(), candidates, { minutes: 20, ...choice }, { now: new Date("2026-12-23T10:00:00Z"), allowDrafts: false }).blocks.map(b => b.skill);
    expect(skills({ parts: ["writing", "speaking"] })).toEqual(["writing", "speaking"]);
    expect(skills({ parts: ["writing"], skill: "listening" })).toEqual(["listening"]);
    expect(skills({ parts: null })[0]).toBe("reading");
    expect(planParts({ date: "2027-03-10", parts: ["reading", "speaking"] }, "2027-03-10")).toEqual(["reading", "speaking"]);
    expect(planParts({ date: "2027-03-10", parts: ["reading", "speaking"] }, "2027-03-11")).toBeNull();
    expect(planParts({ date: null, parts: [...ALL] }, "2026-12-23")).toBeNull();
  });
});
