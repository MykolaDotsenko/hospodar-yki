import { describe, expect, it } from "vitest";
import plan from "../../../learning/plans/course-v1.json";
import { courseMoves, courseNext, courseNextReturn, courseStart, courseStepSkill, courseTaskDone, courseUnitProgress, COURSE_RETURN_DAYS, COURSE_STAGES, COURSE_STEP_KINDS,
  blankState, followedCourse, focusSkill, goalRecord, parseGoalRecord, PLACE_IDS, planSession, todayPlan, YKI_SKILLS,
  type CourseCandidate, type CourseStageId, type CourseTask, type CourseUnit, type Diagnostic, type LearnerState, type PlaceId, type SkillTurn } from "../src/index.ts";
const turns = (days: Record<"reading" | "listening" | "writing" | "speaking", number>): SkillTurn[] => (Object.entries(days) as [SkillTurn["skill"], number][]).sort((a, b) => a[1] - b[1])
  .map(([skill, n]) => ({ skill, reason: n ? "least_practised" : "never_practised", days: n, right: 0, of: 0 }));

const at = (day: string) => new Date(`${day}T10:00:00`).toISOString();
const task = (id: string, evidence = `${id}-transfer`): CourseTask => ({ id, store: "diagnostics", evidence });
const unit = (stage: CourseStageId, place: PlaceId): CourseUnit => {
  const k = `${stage}-${place}`;
  return { id: `course-${k}`, stage, place, back: task(`back-${k}`), steps: [
    { kind: "reading", tasks: [task(`r-${k}`)] }, { kind: "phrases", tasks: [task(`p1-${k}`), task(`p2-${k}`)] },
    { kind: "form", tasks: [{ id: `f-${k}`, store: "cards", evidence: `f-${k}` }] }] };
};
const beginners = unit("a13", "work"), hardest = unit("b21", "identity");
const units = [unit("a22", "identity"), unit("a22", "work"), unit("b1", "identity"), unit("b1", "work"), unit("b1plus", "identity")];
const saved = (taskId: string, day: string): Diagnostic => ({ schemaVersion: 1, taskId, skill: "writing", status: "ungraded", completedAt: at(day) }) as unknown as Diagnostic;
/** A learner who finished the given tasks: diagnostics ids with their day, and form sets by day. */
function learner(diagnostics: [string, string][], forms: [string, string][] = [], archived: string[] = []): LearnerState {
  const s = structuredClone(blankState()) as LearnerState;
  return { ...s, diagnostics: diagnostics.map(([id, d]) => saved(id, d)), archivedDiagnosticIds: archived,
    attempts: forms.map(([taskId, d]) => ({ taskId, completedAt: at(d) })) as unknown as LearnerState["attempts"],
    cards: Object.fromEntries(forms.map(([id, d]) => [id, { stage: 1, due: d, reviews: 1, failures: 0, lastCorrect: true, lastReviewed: d }])) as unknown as LearnerState["cards"] };
}
const finish = (k: string, day: string) => ({ d: [[`r-${k}-transfer`, day], [`p1-${k}-transfer`, day], [`p2-${k}-transfer`, day]] as [string, string][], f: [[`f-${k}`, day]] as [string, string][] });

describe("LEARN-02 RANGE-01 course by topics A1.3 → A2.2 → B1 → B1+ → B2.1", () => {
  it("walks the nine places five times in one order and trains all four skills in every unit", () => {
    expect(plan.stages.map(s => s.id)).toEqual([...COURSE_STAGES]);
    expect(plan.items.map(u => `${u.stage}/${u.place}`)).toEqual(COURSE_STAGES.flatMap(s => PLACE_IDS.map(p => `${s}/${p}`)));
    for (const u of plan.items) {
      expect(u.id).toBe(`course-${u.stage}-${u.place}`);
      expect(u.steps.map(s => s.kind)).toEqual([...COURSE_STEP_KINDS]);
      expect(new Set(u.steps.map(s => courseStepSkill(s.kind as typeof COURSE_STEP_KINDS[number])).filter(Boolean))).toEqual(new Set(YKI_SKILLS));
    }
    const ids = plan.items.flatMap(u => [...u.steps.flatMap(s => s.ids), u.return_id]);
    expect(new Set(ids).size, "no task is used twice: a return is a new situation").toBe(ids.length);
  });

  it("counts a step only from the evidence of a finished task, wherever the learner did it", () => {
    const u = units[0]!, today = "2027-01-10";
    expect(courseUnitProgress(u, learner([]), today)).toMatchObject({ complete: 0, next: 0, started: false, back: { state: "none" } });
    expect(courseTaskDone(task("r-a22-identity"), learner([["r-a22-identity-q1", "2027-01-02"]]))).toEqual({ done: false });   // answered questions are not a finished text
    const half = courseUnitProgress(u, learner([["r-a22-identity-transfer", "2027-01-02"], ["p2-a22-identity-transfer", "2027-01-02"]]), today);
    expect(half).toMatchObject({ complete: 1, next: 1, started: true, back: { state: "none" } });
    expect(half.steps[1]).toEqual({ kind: "phrases", done: 1, of: 2, complete: false });
    expect(courseTaskDone({ id: "x", store: "diagnostics", evidence: "rec-1" }, learner([["rec-10-q1", "2027-01-02"]])).done).toBe(false);   // «rec-1» is not «rec-10»
  });

  it("brings a finished unit back with a new situation seven local days after its last step, once", () => {
    const u = units[0]!, f = finish("a22-identity", "2027-01-02");
    f.d[2] = ["p2-a22-identity-transfer", "2027-01-05"];                                   // the last step was three days later
    const state = learner(f.d, f.f);
    expect(COURSE_RETURN_DAYS).toBe(7);
    expect(courseUnitProgress(u, state, "2027-01-11").back).toEqual({ state: "waiting", opens: "2027-01-12" });
    expect(courseNextReturn(units, state, "2027-01-11")).toBe("2027-01-12");
    expect(courseUnitProgress(u, state, "2027-01-12").back).toEqual({ state: "due", opens: "2027-01-12" });
    expect(courseUnitProgress(u, learner([...f.d, ["back-a22-identity-transfer", "2027-01-12"]], f.f), "2027-01-20").back).toEqual({ state: "done" });
    // Evidence that left the recent history: the step stays done; a day nobody knows is long past, never a wrong date.
    const old = learner([], f.f, f.d.map(([id]) => id));
    old.cards["f-a22-identity"]!.reviews = 3;
    expect(courseUnitProgress(u, old, "2027-01-03")).toMatchObject({ next: null, back: { state: "due", opens: null } });
  });

  it("offers the open return first, then the chosen unit, the stage with the learner's goals first, and never an earlier stage", () => {
    const today = "2027-01-20", label = (m: ReturnType<typeof courseNext>) => m && (m.kind === "return" ? `return ${m.unit.id}` : `${m.unit.id} ${m.unit.steps[m.step]!.kind}`);
    expect(label(courseNext(units, learner([]), { at: null }, today))).toBe("course-a22-identity reading");
    expect(label(courseNext(units, learner([]), { at: null, goals: ["work"] }, today))).toBe("course-a22-work reading");
    expect(label(courseNext(units, learner([]), { at: "course-a22-identity", goals: ["work"] }, today))).toBe("course-a22-identity reading");
    expect(courseStart(units, "b1", ["work"])!.id).toBe("course-b1-work");
    // Started at B1: after its unit the rest of B1, then B1+ — A2.2 is not pushed.
    const b1 = finish("b1-work", "2027-01-18");
    const s = learner(b1.d, b1.f);
    expect(courseMoves(units, s, { at: "course-b1-work" }, today).map(m => m.unit.id)).toEqual(["b1-identity", "b1-identity", "b1-identity", "b1plus-identity", "b1plus-identity", "b1plus-identity"].map(x => `course-${x}`));
    const due = finish("a22-work", "2027-01-05");
    expect(label(courseNext(units, learner([...b1.d, ...due.d], [...b1.f, ...due.f]), { at: "course-b1-work" }, today))).toBe("return course-a22-work");
    const all = units.map(u => finish(u.id.replace("course-", ""), "2027-01-19"));
    expect(courseNext(units, learner(all.flatMap(x => x.d), all.flatMap(x => x.f)), { at: null }, today)).toBeNull();
    expect(label(courseNext(units, learner([]), { at: "course-b1-moon" }, today))).toBe("course-a22-identity reading");   // a unit this build does not know
  });

  it("RANGE-01 the beginners' stage and the hardest one are only ever the learner's own choice: nobody is moved to a13 by itself, and b21 comes after B1+", () => {
    const today = "2027-01-20", five = [beginners, ...units, hardest], stages = (at: string | null) => [...new Set(courseMoves(five, learner([]), { at }, today).map(m => m.unit.stage))];
    expect(stages(null)).toEqual(["a22", "b1", "b1plus", "b21"]);
    expect(stages("course-a13-work")).toEqual(["a13", "a22", "b1", "b1plus", "b21"]);
    expect(stages("course-b21-identity")).toEqual(["b21"]);
    const a13 = finish("a13-work", "2027-01-10");                                         // a beginner's finished unit still comes back a week later
    expect(courseMoves(five, learner(a13.d, a13.f), { at: null }, today)[0]).toMatchObject({ kind: "return", unit: { id: "course-a13-work" } });
  });
});

describe("MODE-05 the course as a learner's choice of focus", () => {
  it("leads the new tasks only while it is on, and keeps the place in the course when the learner changes the focus", () => {
    const on = goalRecord(["work"], "2027-01-02", null, { on: true, at: "course-b1-work" });
    expect(followedCourse(on)).toEqual({ at: "course-b1-work" });
    expect(focusSkill(goalRecord([], "2027-01-02", "writing", { on: true, at: null })), "one thing leads").toBeNull();
    const writing = goalRecord(["work"], "2027-01-02", "writing", { on: false, at: "course-b1-work" });
    expect([followedCourse(writing), focusSkill(writing), writing.course]).toEqual([null, "writing", { on: false, at: "course-b1-work" }]);
    expect(parseGoalRecord(JSON.parse(JSON.stringify(on)))).toEqual(on);
    expect(parseGoalRecord({ version: 1, goals: [], seen: "2027-01-02", course: { on: "yes", at: "<b>" } })).toEqual({ version: 1, goals: [], seen: "2027-01-02" });
    expect(parseGoalRecord({ version: 1, goals: [], seen: "2027-01-02", focus: "reading" }), "an older record has no course").toEqual({ version: 1, goals: [], seen: "2027-01-02", focus: "reading" });
  });

  it("puts the course after everything due and before the least practised skill", () => {
    const base = { delayedDue: 0, phrasesDue: 0, grammarDue: 0, recallsDue: 0, hasAnyEvidence: true, turns: turns({ reading: 1, listening: 1, writing: 0, speaking: 1 }) };
    const kinds = (x: Partial<Parameters<typeof todayPlan>[0]>) => todayPlan({ ...base, ...x }).map(a => a.kind);
    expect(kinds({ course: { returnsDue: 0, hasStep: true } })).toEqual(["course_step"]);
    expect(kinds({ course: { returnsDue: 2, hasStep: true }, phrasesDue: 1 })).toEqual(["phrase_review", "course_return", "course_step"]);
    expect(kinds({ course: { returnsDue: 0, hasStep: true }, hasAnyEvidence: false })).toEqual(["course_step", "diagnostic"]);
    expect(kinds({ course: { returnsDue: 0, hasStep: false } }), "a finished course gives the choice back").toEqual(["skill_practice"]);
    expect(kinds({ course: null })).toEqual(["skill_practice"]);
  });
});

describe("DEC-01 a session plan that follows the course", () => {
  const item = (id: string) => ({ kind: "course" as const, id, store: "diagnostics" as const, prefix: id, done: `${id}-transfer` });
  const c = (step: CourseCandidate["step"], minutes: number, id: string): CourseCandidate => ({ unit: "course-b1-work", step, skill: null, place: "work", minutes, items: [item(id)] });
  const tasks = [{ id: "free", skill: "reading" as const, place: "travel" as const, minutes: 8, prefix: "free", releasable: true }];
  const run = (course: CourseCandidate[], choice: Parameters<typeof planSession>[2]) =>
    planSession(learner([]), { review: { delayed: [], phrases: [], grammar: [] }, weakSpot: null, tasks, course }, choice, { now: new Date("2027-01-20T10:00:00"), allowDrafts: true }).blocks.map(b => b.course ? b.course.step : b.items[0]!.id);
  it("takes the course steps in order that fit the time, one return at most, and gives way to an own skill or place", () => {
    const moves = [c("return", 8, "a"), c("return", 8, "b"), c("speaking", 10, "s"), c("writing", 15, "w"), c("reading", 8, "r")];
    expect(run(moves, { minutes: 30 })).toEqual(["return", "speaking", "reading"]);
    expect(run([c("writing", 15, "w"), c("reading", 8, "r")], { minutes: 10 })).toEqual(["reading"]);
    expect(run([c("writing", 15, "w")], { minutes: 20 })).toEqual(["writing"]);
    expect(run(moves, { minutes: 20, skill: "reading" })).toEqual(["free"]);
    expect(run([], { minutes: 20 }), "a finished course: the usual new tasks").toEqual(["free"]);
  });
});
