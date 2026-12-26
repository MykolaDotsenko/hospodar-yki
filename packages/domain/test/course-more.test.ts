import { describe, expect, it } from "vitest";
import { blankState, courseMore, courseMoves, courseNext, COURSE_ENOUGH, planSession, type CourseKit, type CourseScore, type CourseSpare, type CourseTask, type CourseUnit, type LearnerState } from "../src/index.ts";

const read = (id: string): CourseTask => ({ id, store: "diagnostics", evidence: `${id}-transfer` });
const form = (id: string): CourseTask => ({ id, store: "cards", evidence: id });
const unit: CourseUnit = { id: "course-b1-health", stage: "b1", place: "health", back: read("back"), steps: [
  { kind: "reading", tasks: [read("text")] }, { kind: "phrases", tasks: [read("p1")] }, { kind: "form", tasks: [form("set")] }] };
const other: CourseUnit = { ...unit, id: "course-b1-work", place: "work", back: read("back2"), steps: [{ kind: "reading", tasks: [read("text2")] }] };
/** Finished tasks in the order given, an hour apart; `f:` marks a form set. */
function learner(...done: string[]): LearnerState {
  const s = structuredClone(blankState()) as LearnerState, at = (i: number) => new Date(Date.UTC(2026, 11, 26, 6 + i)).toISOString();
  const all = done.map((id, i) => ({ id, at: at(i) }));
  return { ...s,
    diagnostics: all.filter(x => !x.id.startsWith("f:")).map(x => ({ schemaVersion: 1, taskId: `${x.id}-transfer`, skill: "reading", status: "ungraded", completedAt: x.at })) as unknown as LearnerState["diagnostics"],
    attempts: all.filter(x => x.id.startsWith("f:")).map(x => ({ taskId: x.id.slice(2), completedAt: x.at })) as unknown as LearnerState["attempts"],
    cards: Object.fromEntries(all.filter(x => x.id.startsWith("f:")).map(x => [x.id.slice(2), { stage: 1, due: "2027-01-02", reviews: 1, failures: 0, lastCorrect: true, lastReviewed: x.at }])) as unknown as LearnerState["cards"] };
}
const kit = (score: CourseScore | null, ...spare: [string, number, number?][]): CourseKit =>
  ({ score: () => score, spare: () => spare.map(([id, harder, unlike = 0]): CourseSpare => ({ task: read(id), harder, unlike })) });

describe("RANGE-02 graduated-task-sequencing: a unit of the course that adapts", () => {
  it("a good first try goes straight on; a poor one offers one more task of the same kind before the next step", () => {
    const state = learner("text");
    expect(COURSE_ENOUGH).toBe(0.8);
    for (const right of [4, 5]) expect(courseMore(unit, state, kit({ right, of: 5 }, ["near", 0]))).toBeNull();
    for (const right of [0, 3]) expect(courseMore(unit, state, kit({ right, of: 5 }, ["near", 0]))).toMatchObject({ after: { id: "text" }, step: 0, score: { right, of: 5 }, task: { id: "near" } });
    expect(courseMore(unit, state, kit(null, ["near", 0])), "a task without a key says nothing").toBeNull();
    expect(courseMore(unit, learner(), kit({ right: 0, of: 5 }, ["near", 0])), "nothing done yet").toBeNull();
  });

  it("never offers a harder task: the same difficulty after a middling try, an easier one after a weak one, then the nearest in kind", () => {
    const state = learner("text"), spare: [string, number, number?][] = [["harder", 1], ["same-far", 0, 1], ["same-near", 0, 0], ["easier", -1], ["easiest", -3]];
    expect(courseMore(unit, state, kit({ right: 3, of: 5 }, ...spare))).toMatchObject({ task: { id: "same-near" }, easier: false });
    expect(courseMore(unit, state, kit({ right: 2, of: 5 }, ...spare))).toMatchObject({ task: { id: "easier" }, easier: true });
    expect(courseMore(unit, state, kit({ right: 2, of: 5 }, ["harder", 1]))).toBeNull();
  });

  it("is one offer, never a lock: it ends when the extra is done, when the learner has gone on, when the task was a repeat and when the unit is finished", () => {
    const poor = kit({ right: 1, of: 5 }, ["near", 0], ["near2", 0]);
    expect(courseMore(unit, learner("near", "text"), poor)?.task.id, "a task known already is not offered").toBe("near2");
    expect(courseMore(unit, learner("text", "near"), poor), "one extra, not a second").toBeNull();
    expect(courseMore(unit, learner("text", "p1"), { ...poor, score: id => id === "text" ? { right: 1, of: 5 } : null }), "went on").toBeNull();
    expect(courseMore(unit, learner("text", "text"), poor), "its own second go").toBeNull();
    expect(courseMore(unit, learner("text", "p1", "f:set"), poor), "finished").toBeNull();
    // the next step stays in the list right behind the offer, and progress does not count the extra
    expect(courseMoves([unit, other], learner("text"), { at: unit.id }, "2026-12-26", poor).map(m => m.kind === "step" ? [m.unit.id, m.step, m.more?.task.id ?? null] : [m.kind]))
      .toEqual([["course-b1-health", 0, "near"], ["course-b1-health", 1, null], ["course-b1-health", 2, null], ["course-b1-work", 0, null]]);
  });

  it("a recording saves one answer after another: the questions of one run are not a second go, the same question answered again is", () => {
    const hear: CourseTask = { id: "rec", store: "diagnostics", evidence: "rec" }, u: CourseUnit = { ...unit, steps: [{ kind: "listening", tasks: [hear] }, ...unit.steps] };
    const poor = kit({ right: 0, of: 3 }, ["near", 0]);
    const heard = (...rows: [string, number][]): LearnerState => ({ ...learner(), diagnostics: rows.map(([taskId, ms]) =>
      ({ schemaVersion: 1, taskId, skill: "listening", status: "scored", correct: false, completedAt: new Date(Date.UTC(2026, 11, 26, 6) + ms).toISOString() })) as unknown as LearnerState["diagnostics"] });
    expect(courseMore(u, heard(["rec-q1", 0], ["rec-q2", 3], ["rec-q3", 7]), poor)).toMatchObject({ after: { id: "rec" }, task: { id: "near" } });
    expect(courseMore(u, heard(["rec-q1", 0], ["rec-q2", 3], ["rec-q3", 7], ["rec-q1", 9e6], ["rec-q2", 9e6 + 3], ["rec-q3", 9e6 + 7]), poor)).toBeNull();
  });

  it("only the unit that leads adapts, and without the content's kit the course is as before", () => {
    const poor = kit({ right: 1, of: 5 }, ["near", 0]);
    expect(courseNext([unit, other], learner("text"), { at: other.id }, "2026-12-26", poor)).toEqual({ kind: "step", unit: other, step: 0 });
    expect(courseNext([unit, other], learner("text"), { at: unit.id }, "2026-12-26")).toEqual({ kind: "step", unit, step: 1 });
  });

  it("a session plan gives the extra its own reason", () => {
    const now = new Date("2026-12-26T10:00:00"), items = [{ kind: "course" as const, id: "near", store: "diagnostics" as const, prefix: "near", done: "near-transfer" }];
    const plan = (more?: true) => planSession(learner("text"), { review: { delayed: [], phrases: [], grammar: [] }, weakSpot: null, tasks: [], course: [{ unit: unit.id, step: "reading", skill: "reading", place: "health", minutes: 10, items, ...(more ? { more } : {}) }] } as unknown as Parameters<typeof planSession>[1], { minutes: 20 }, { now, allowDrafts: true });
    const reasons = (p: ReturnType<typeof plan>) => p.blocks.find(b => b.course)?.reasons;
    expect(reasons(plan(true))).toEqual(["COURSE_MORE"]);
    expect(reasons(plan())).toEqual(["COURSE_STEP"]);
  });
});
