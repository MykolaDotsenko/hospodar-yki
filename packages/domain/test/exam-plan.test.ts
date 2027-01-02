import { describe, expect, it } from "vitest";
import { blankState, examCountdown, examDaysAhead, examParts, examPlanOf, factsOld, goalRecord, familiarStep, lastDays, newThisWeek, newUntilExam, nextPart, nextPartStep, pairNeeds, pairOf, pairsWithin, parseGoalRecord, partProgress, partTried, planParts, planSession, registrationOf, todayPlan,
  weekOf, type LearnerState, type OfficialExamDay, type PartPair, type SkillTurn } from "../src/index.ts";
const turns = (days: Record<"reading" | "listening" | "writing" | "speaking", number>): SkillTurn[] => (Object.entries(days) as [SkillTurn["skill"], number][]).sort((a, b) => a[1] - b[1])
  .map(([skill, n]) => ({ skill, reason: n ? "least_practised" : "never_practised", days: n, right: 0, of: 0 }));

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

  it("for citizenship: the purpose is the learner's own word, kept alone too; a pair is accepted only as it stands in the list, and a single part says what would complete it", () => {
    const pairs: PartPair[] = [["writing", "speaking"], ["listening", "writing"], ["reading", "speaking"]];
    expect(examPlanOf({ date: null, parts: [...ALL], purpose: "citizenship" })).toEqual({ date: null, parts: [...ALL], purpose: "citizenship" });
    for (const purpose of ["work", 1, null, true]) expect(examPlanOf({ date: "2027-02-13", parts: [...ALL], purpose })).toEqual({ date: "2027-02-13", parts: [...ALL] });
    const r = goalRecord(["yki"], "2027-01-02", null, null, { date: "2027-03-10", parts: ["reading", "speaking"], purpose: "citizenship" });
    expect(parseGoalRecord(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(pairsWithin(pairs, ["reading", "speaking"])).toEqual([["reading", "speaking"]]);
    expect(pairsWithin(pairs, ALL)).toEqual(pairs);
    expect(pairOf(pairs, ["writing", "listening"])).toEqual(["listening", "writing"]);
    for (const no of [["reading", "writing"], ["listening", "speaking"], ["reading", "listening"]] as const) { expect(pairOf(pairs, no)).toBeNull(); expect(pairNeeds(pairs, no)).not.toEqual([]); }
    expect(pairOf(pairs, ALL)).toBeNull();
    expect(pairNeeds(pairs, ALL)).toEqual([]);
    expect(pairNeeds(pairs, ["reading"])).toEqual(["speaking"]);
    expect(pairNeeds(pairs, ["speaking"])).toEqual(["reading", "writing"]);
    expect(pairNeeds(pairs, ["reading", "listening"])).toEqual(["writing", "speaking"]);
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
    const p = (done: number, due: string[] = [], next: string | null = "x") => [{ id: "s", done, total: 9, due, next, known: [] }];
    expect(nextPart([{ skill: "reading", progress: p(2) }, { skill: "writing", progress: p(1) }, { skill: "speaking", progress: p(1) }])).toBe("writing");
    expect(nextPart([{ skill: "reading", progress: p(0) }, { skill: "speaking", progress: p(5, ["s1"]) }])).toBe("speaking");
    expect(nextPart([{ skill: "reading", progress: p(9, [], null) }])).toBeNull();
  });

  it("«Цей тиждень»: Monday to Sunday, only exercises finished for the first time in it are new, and nothing is carried over", () => {
    expect(weekOf("2026-12-24")).toEqual({ from: "2026-12-21", to: "2026-12-27" });      // Thursday
    expect(weekOf("2026-12-21").from).toBe("2026-12-21");
    expect(weekOf("2026-12-27").from).toBe("2026-12-21");                                // Sunday closes the week, it does not open one
    expect(weekOf("2027-03-28")).toEqual({ from: "2027-03-22", to: "2027-03-28" });      // the clocks change that night
    const cards = (id: string) => ({ id, store: "cards" as const, evidence: id }), said = (id: string) => ({ id, store: "diagnostics" as const, evidence: id });
    const steps = [{ id: "a", tasks: [cards("a1"), cards("a2")] }, { id: "series", tasks: ["s1", "s2", "s3", "s4", "s5", "s6"].map(said), size: 5 }];
    const state = blankState() as LearnerState, at = (day: string) => new Date(`${day}T12:00:00`).toISOString();
    const run = (taskId: string, day: string) => { state.attempts.push({ taskId, completedAt: at(day) } as LearnerState["attempts"][number]);
      state.cards[taskId] = { stage: 1, due: "2027-01-30", reviews: (state.cards[taskId]?.reviews ?? 0) + 1, failures: 0, lastCorrect: true, lastReviewed: at(day) }; };
    expect(newThisWeek(steps, state, "2026-12-24")).toBe(0);
    run("a1", "2026-12-20"); run("a1", "2026-12-23");                                     // new last week, repeated in this one
    expect(newThisWeek(steps, state, "2026-12-24")).toBe(0);
    run("a2", "2026-12-21");
    expect(newThisWeek(steps, state, "2026-12-24")).toBe(1);
    state.diagnostics = ["s1", "s2", "s3", "s4", "s5"].map(taskId => ({ taskId, completedAt: at("2026-12-22") })) as unknown as LearnerState["diagnostics"];
    expect(newThisWeek(steps, state, "2026-12-24")).toBe(2);                              // five situations in one sitting are one exercise
    expect(newThisWeek(steps, state, "2026-12-28")).toBe(0);
  });

  it("the pace is the learner's own word: kept alone too, anything else reads as no pace, and it says how many exercises fit before the exam", () => {
    expect(examPlanOf({ date: null, parts: [...ALL], pace: 2 })).toEqual({ date: null, parts: [...ALL], pace: 2 });
    for (const pace of [0, 4, "2", null, 1.5]) expect(examPlanOf({ date: "2027-02-13", parts: [...ALL], pace })).toEqual({ date: "2027-02-13", parts: [...ALL] });
    expect(parseGoalRecord(JSON.parse(JSON.stringify(goalRecord([], "2026-12-24", null, null, { date: null, parts: [...ALL], pace: 3 }))))?.exam?.pace).toBe(3);
    expect(newUntilExam("2027-02-13", 2, "2026-12-24")).toBe(14);                         // seven weeks up to 05.02, the last day a new set still returns
    expect(newUntilExam("2027-01-01", 2, "2026-12-24")).toBe(2);                          // 24.12 is the last such day: this week only
    expect(newUntilExam("2026-12-30", 2, "2026-12-24")).toBeNull();
    expect(newUntilExam(null, 2, "2026-12-24")).toBeNull();
  });

  it("the least practised part of this week comes first; in the last days only known work is offered, another part every day", () => {
    const p = (done: number, week: number, known: string[] = []) => ({ progress: [{ id: "s", done, total: 9, due: [], next: "x", known: known.map(id => ({ id, on: "2027-01-10", again: true })) }], week });
    expect(nextPart([{ skill: "reading", ...p(1, 1) }, { skill: "writing", ...p(5, 0) }])).toBe("writing");
    expect(nextPart([{ skill: "reading", ...p(1, 0) }, { skill: "writing", ...p(5, 0) }])).toBe("reading");
    const plan = { date: "2027-02-13", parts: [...ALL] };
    expect([lastDays(plan, "2027-02-05"), lastDays(plan, "2027-02-06"), lastDays(plan, "2027-02-13"), lastDays(plan, "2027-02-14"), lastDays(null, "2027-02-06")]).toEqual([false, true, true, false, false]);
    const three = [{ skill: "reading" as const, ...p(3, 0, ["r"]) }, { skill: "listening" as const, ...p(0, 0) }, { skill: "writing" as const, ...p(3, 0, ["w"]) }, { skill: "speaking" as const, ...p(3, 0, ["s"]) }];
    expect([6, 5, 4, 3, 2, 1, 0].map(d => nextPart(three, d))).toEqual(["reading", "writing", "speaking", "reading", "writing", "speaking", "reading"]);
    expect(nextPart([{ skill: "reading", ...p(0, 0) }], 5)).toBe("reading");              // nothing is known yet: better a new one than nothing
  });

  it("known work of a part: what came back, then a task to do again by the longest pause, then finished sets to look through, one a day", () => {
    const sets = (id: string) => ({ id, store: "cards" as const, evidence: id }), task = (id: string) => ({ id, store: "diagnostics" as const, evidence: id });
    const steps = [{ id: "a", tasks: [sets("a1"), sets("a2")] }, { id: "b", tasks: [task("b1"), task("b2")] }, { id: "series", tasks: [task("s1")], size: 5 }];
    const state = blankState() as LearnerState, at = (day: string) => new Date(`${day}T12:00:00`).toISOString();
    const said = (taskId: string, day: string) => ({ taskId, completedAt: at(day) }) as unknown as LearnerState["diagnostics"][number];
    const look = (due: string[] = [], today = "2027-02-08") => partProgress(steps, state, new Set(due), today);
    expect(familiarStep(look())).toBeNull();
    for (const id of ["a1", "a2"]) state.cards[id] = { stage: 1, due: "2027-03-01", reviews: 1, failures: 0, lastCorrect: true, lastReviewed: at("2027-01-05") };
    expect([4, 3, 2].map(turn => familiarStep(look(), turn)?.id)).toEqual(["a1", "a2", "a1"]);
    state.diagnostics = [said("b1", "2027-01-20"), said("b2", "2027-01-10"), said("s1", "2027-01-01")];
    expect(familiarStep(look())).toMatchObject({ id: "b2", due: false, step: { id: "b" } });  // a series picks its own situations, so it is never «the same again»
    state.diagnostics.push(said("b2", "2027-02-08"));
    expect(familiarStep(look())?.id).toBe("b1");                                             // b2 was done today
    expect(familiarStep(look(["a2"]))).toMatchObject({ id: "a2", due: true });
  });

  it("«Сьогодні» offers new practice only from the parts the learner takes; what is due from other skills still comes", () => {
    const base = { delayedDue: 1, phrasesDue: 0, grammarDue: 0, hasAnyEvidence: true, turns: turns({ reading: 5, listening: 0, writing: 2, speaking: 9 }) };
    expect(todayPlan({ ...base, parts: ["writing", "speaking"] })).toMatchObject([{ kind: "delayed_check", reason: "due_today", count: 1, skill: null }, { kind: "skill_practice", reason: "least_practised", count: 2, skill: "writing" }]);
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

  it("YKI-FID-10: what was read on the official pages is called old after two months, and at once when the first exam day after the reading has passed", () => {
    const first = "2027-01-16";
    expect(factsOld("2026-12-24", first, "2026-12-24")).toBe(false);
    expect(factsOld("2026-12-24", first, "2027-01-16")).toBe(false);
    expect(factsOld("2026-12-24", first, "2027-01-17")).toBe(true);
    expect(factsOld("2027-01-20", first, "2027-03-21")).toBe(false);
    expect(factsOld("2027-01-20", first, "2027-03-22")).toBe(true);
    expect(factsOld("2026-10-01", first, "2026-12-01")).toBe(true);
  });
  it("level 4 is the learner's own word: kept with the plan, and only then the harder kinds take their turn; without it they come last (yki-constructive-alignment)", () => {
    expect(examPlanOf({ date: null, parts: [...ALL], target: 4 })).toEqual({ date: null, parts: [...ALL], target: 4 });
    for (const target of [3, 5, "4", null]) expect(examPlanOf({ date: "2027-02-13", parts: [...ALL], target })).toEqual({ date: "2027-02-13", parts: [...ALL] });
    const task = (id: string) => ({ id, store: "cards" as const, evidence: id });
    const steps = [{ id: "a", tasks: [task("a1"), task("a2")] }, { id: "hard", level: 4 as const, tasks: [task("h1")] }];
    const with_ = (ids: string[]) => { const state = blankState(); for (const id of ids) state.cards[id] = { stage: 1, due: "2027-01-01", reviews: 1, failures: 0, lastCorrect: true, lastReviewed: "2026-12-20T09:00:00.000Z" }; return state; };
    const look = (done: string[], target?: 4, due: string[] = []) => partProgress(steps, with_(done), new Set(due), "2026-12-24", target);
    expect(nextPartStep(look(["a1"]))).toMatchObject({ id: "a", next: "a2" });                       // not needed: the usual work goes on
    expect(nextPartStep(look(["a1"], 4))).toMatchObject({ id: "hard", next: "h1", extra: false });     // needed: each kind in turn
    expect(nextPartStep(look(["a1", "a2"]))).toMatchObject({ id: "hard", next: "h1", extra: true });    // nothing else is left
    expect(nextPartStep(look(["h1"], undefined, ["h1"]))).toMatchObject({ id: "hard", due: ["h1"] });   // begun by choice: it comes back like the rest
    expect(partTried(look(["a1"]))).toBe(true);
    expect(partTried(look(["a1"], 4))).toBe(false);
  });
});
