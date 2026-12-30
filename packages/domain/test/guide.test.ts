import { describe, expect, it } from "vitest";
import { followedCourse, followedGuide, focusSkill, goalRecord, guideMove, guideNow, guideStage, parseGoalRecord, STAGE_LEVELS, todayPlan, RULE_LEVELS, type CourseUnit, type GuideBank, type LearnerState } from "../src/index.ts";

const unit = (stage: CourseUnit["stage"], place: CourseUnit["place"]): CourseUnit => ({ id: `course-${stage}-${place}`, stage, place, back: null,
  steps: (["reading", "speaking"] as const).map(kind => ({ kind, tasks: [{ id: `${stage}-${place}-${kind}`, store: "diagnostics" as const, evidence: `${stage}-${place}-${kind}` }] })) });
const bank: GuideBank = {
  rules: [{ id: "gs-one", level: "A2.2" }, { id: "gs-two", level: "A2.2" }, { id: "gs-three", level: "B1" }],
  sentences: [{ id: "gw-one", level: "A2.2", rules: ["gs-one", "gs-two"] }],
  units: [unit("a22", "housing"), unit("a22", "work"), unit("b1", "housing")],
};
const state = (cards: string[] = [], done: string[] = []): LearnerState => ({
  cards: Object.fromEntries(cards.map(id => [id, { stage: 1, due: "2027-01-01", reviews: 1, failures: 0, lastCorrect: true, lastReviewed: "2026-12-29" }])),
  attempts: [], retention: [], archivedDiagnosticIds: [], diagnostics: done.map(taskId => ({ taskId, completedAt: "2026-12-29T10:00:00.000Z" })),
}) as unknown as LearnerState;
const say = (s: LearnerState, from: CourseUnit["stage"] = "a22", goals: CourseUnit["place"][] = []) => {
  const m = guideNow(from, bank, s, goals, "2026-12-30").move;
  return !m ? null : m.strand === "themes" ? `${m.move.unit.id}:${m.move.step}` : m.id;
};

describe("the guide: what to learn after what (LEARN-02, graduated-task-sequencing)", () => {
  it("rule → a whole theme → the next rule → sentences of both rules → the next theme; then the next stage", () => {
    const walk: string[] = [], cards: string[] = [], done: string[] = [];
    for (let i = 0; i < 20; i++) {
      const next = say(state(cards, done)); if (!next) break;
      walk.push(next);
      if (next.startsWith("course-")) { const [id, step] = next.split(":"); done.push(`${id!.replace("course-", "")}-${step === "0" ? "reading" : "speaking"}`); } else cards.push(next);
    }
    expect(walk).toEqual(["gs-one", "course-a22-housing:0", "course-a22-housing:1", "gs-two", "gw-one", "course-a22-work:0", "course-a22-work:1", "gs-three", "course-b1-housing:0", "course-b1-housing:1"]);
  });
  it("sentences wait until each of their rules was met, and a rule already right in the short check is not taught again", () => {
    expect(guideStage("a22", bank, state(["gs-one"]), [], "2026-12-30").next.sentences).toBeNull();
    expect(guideStage("a22", bank, state(["gs-one", "gx-two"]), [], "2026-12-30").next).toMatchObject({ rules: null, sentences: { id: "gw-one" } });
  });
  it("the learner's own goal comes first among the themes, a theme already begun is finished before anything else", () => {
    expect(say(state(["gs-one"]), "a22", ["work"])).toBe("course-a22-work:0");
    expect(say(state(["gs-one", "gs-two"], ["a22-housing-reading"]), "a22", ["work"])).toBe("course-a22-housing:1");
  });
  it("starts where the learner chose and never sends them back; with nothing left it says so", () => {
    expect(say(state(), "b1")).toBe("gs-three");
    expect(guideNow("b1", bank, state(["gs-three"], ["b1-housing-reading", "b1-housing-speaking"]), [], "2026-12-30").move).toBeNull();
    expect(guideMove(guideStage("b21", bank, state()))).toBeNull();
  });
  it("every rule level belongs to exactly one stage", () => {
    expect(Object.values(STAGE_LEVELS).flat()).toEqual([...RULE_LEVELS]);
  });
});

describe("one thing leads the new tasks (MODE-05)", () => {
  it("the guide steps in front of the course and the focus, keeps the place in the course, and lets go when another is chosen", () => {
    const g = goalRecord(["work"], "2026-12-30", "reading", { on: true, at: "course-b1-work" }, null, { on: true, from: "b1" });
    expect([followedGuide(g), followedCourse(g), focusSkill(g), g.course]).toEqual(["b1", null, null, { on: false, at: "course-b1-work" }]);
    expect(parseGoalRecord(JSON.parse(JSON.stringify(g)))).toEqual(g);
    const c = goalRecord([], "2026-12-30", null, { on: true, at: null }, null, { on: false, from: "b1" });
    expect([followedGuide(c), followedCourse(c), c.guide]).toEqual([null, { at: null }, { on: false, from: "b1" }]);
    expect(parseGoalRecord({ version: 1, goals: [], seen: "2026-12-30", guide: { on: true, from: "c2" } })).toEqual({ version: 1, goals: [], seen: "2026-12-30" });
  });
  it("the day: what came back, then the new words of the day, then one new step of the guide in place of the course and of a skill", () => {
    const input = { delayedDue: 0, wordsDue: 3, phrasesDue: 0, grammarDue: 0, hasAnyEvidence: true, turns: [], course: { returnsDue: 0, hasStep: true } };
    expect(todayPlan({ ...input, guide: { newWords: 8, hasStep: true } }).map(a => a.kind)).toEqual(["word_review", "guide_words", "guide_step"]);
    expect(todayPlan({ ...input, wordsDue: 0, guide: { newWords: 0, hasStep: true } }).map(a => a.kind)).toEqual(["guide_step"]);
    expect(todayPlan({ ...input, wordsDue: 0, guide: null }).map(a => a.kind)).toEqual(["course_step"]);
  });
});
