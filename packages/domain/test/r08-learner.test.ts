import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as d from "../src/index.ts";

const tasks: d.R08Task[] = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/r08-meaning-stems-original-drafts.json", import.meta.url), "utf8")).exercises;
const t = tasks.find(x => x.id === "r08-g-001")!;
const run = (meaning: d.R08Choice, form: string, repair?: string) => {
  let s = d.createR08Trial(t);
  s = d.advanceR08(s, t, { type: "CHOOSE_MEANING", choice: meaning });
  s = d.advanceR08(s, t, { type: "SUBMIT_FORM", answer: form });
  if (s.phase === "repair") s = d.advanceR08(s, t, repair ? { type: "SUBMIT_REPAIR", answer: repair } : { type: "SKIP_REPAIR" });
  s = d.advanceR08(s, t, { type: "CONTINUE" });
  return d.advanceR08(s, t, { type: "SUBMIT_TRANSFER", answer: "Odotan kahvilassa." });
};

describe("R08 learner route (explicit-context-grammar, structured-input-grammar)", () => {
  it("R08 learner route: every proofread R08 task is open to learners; meaning and form are kept as separate first evidence; repair guided, transfer ungraded", () => {
    expect(tasks.filter(x => d.validateR08Task(x, { requireApproved: true }))).toHaveLength(tasks.length);
    const right = d.r08MissionResult(run("location", "kaupassa"), t);
    expect(right).toEqual({ taskId: "r08-g-001", grammarTag: "r08 location m:ok", firstAnswer: "kaupassa", firstCorrect: true,
      secondAnswer: "", repairCorrect: null, transferText: "Odotan kahvilassa." });
    // right meaning, wrong form, repaired: the form is a wrong first answer, the repair only guided
    const repaired = d.r08MissionResult(run("location", "kaupasta", "kaupassa"), t);
    expect(repaired).toMatchObject({ grammarTag: "r08 location m:ok", firstCorrect: false, secondAnswer: "kaupassa", repairCorrect: true });
    // wrong meaning with a right form: two different pieces of evidence, never merged
    const mixed = d.r08MissionResult(run("toward", "kaupassa"), t);
    expect(mixed).toMatchObject({ grammarTag: "r08 location m:other", firstCorrect: true });
    expect(d.r08MeaningOf(mixed.grammarTag)).toEqual({ relation: "location", meaning: "other" });
    // the record goes through the ordinary mission store and its 1/3/7/14/30 schedule
    const state = d.completeMission(d.blankState(), repaired, new Date("2026-12-20T10:00:00Z"));
    expect(state.attempts[0]!.grammarTag).toBe("r08 location m:ok");
    expect(state.errors).toHaveLength(1);
    expect(state.cards["r08-g-001"]!.failures).toBe(1);
  });

  it("R08 learner route: a reviewer preview or an unfinished run never becomes learner evidence", () => {
    let p = d.createR08Trial(t, { reviewerPreview: true });
    p = d.advanceR08(p, t, { type: "CHOOSE_MEANING", choice: "location" });
    p = d.advanceR08(p, t, { type: "SUBMIT_FORM", answer: "kaupassa" });
    p = d.advanceR08(p, t, { type: "CONTINUE" });
    p = d.advanceR08(p, t, { type: "SUBMIT_TRANSFER", answer: "Odotan." });
    expect(() => d.r08MissionResult(p, t)).toThrow(/preview/);
    let s = d.createR08Trial(t);
    s = d.advanceR08(s, t, { type: "CHOOSE_MEANING", choice: "location" });
    expect(() => d.r08MissionResult(s, t)).toThrow(/not finished/);
    expect(d.r08MeaningOf("case:inessive")).toBeNull();
    expect(d.r08MeaningOf("r08 nonsense m:ok")).toBeNull();
  });
});

describe("R08 learner route: pause and resume", () => {
  it("R08 learner route: an unfinished run resumes at the same step with the first answers unchanged; a forged or finished draft is refused", () => {
    const events: d.R08Event[] = [{ type: "CHOOSE_MEANING", choice: "toward" }, { type: "SUBMIT_FORM", answer: "kauppaan" }];
    const draft = d.r08Draft(t, events, "kaup", new Date("2026-12-20T10:00:00Z"))!;
    expect(draft).toMatchObject({ taskId: "r08-g-001", value: "kaup" });
    const back = d.restoreR08Draft(JSON.parse(JSON.stringify(draft)), t)!;
    expect(back.session.phase).toBe("repair");
    expect(back.session.firstMeaning).toEqual({ choice: "toward", independent: true, correct: false });
    expect(back.session.firstForm).toEqual({ answer: "kauppaan", independent: true, correct: false });
    // nothing to keep before the first answer, and nothing after the end
    expect(d.r08Draft(t, [], "")).toBeNull();
    expect(d.r08Draft(t, [{ type: "CHOOSE_MEANING", choice: "location" }], "x")).not.toBeNull();
    // a draft cannot skip the form, replace a frozen answer, carry a help request or belong to another task
    expect(d.restoreR08Draft({ ...draft, events: [{ type: "CHOOSE_MEANING", choice: "location" }, { type: "CONTINUE" }] }, t)).toBeNull();
    expect(d.restoreR08Draft({ ...draft, events: [...events, { type: "SUBMIT_FORM", answer: "kaupassa" }] }, t)).toBeNull();
    expect(d.restoreR08Draft({ ...draft, events: [{ type: "REQUEST_HELP", kind: "form" }, ...events] }, t)).toBeNull();
    expect(d.restoreR08Draft({ ...draft, taskId: "r08-g-002" }, t)).toBeNull();
    expect(d.restoreR08Draft({ ...draft, savedAt: "nope" }, t)).toBeNull();
  });
});

describe("R08 learner route: contrast", () => {
  it("R08 contrast: after the key the same word appears in its other meanings only from tasks already finished; untried ones are only counted", () => {
    const kauppa = tasks.find(x => x.id === "r08-g-001")!;
    expect(d.r08ContrastSet(kauppa, tasks, new Set())).toEqual({ shown: [], waiting: 2 });
    const one = d.r08ContrastSet(kauppa, tasks, new Set(["r08-g-003", "r08-g-001", "r08-g-005"]));
    expect(one).toEqual({ shown: [{ taskId: "r08-g-003", relation: "from", promptFi: "Tulen ___ (kauppa).", formFi: "kaupasta" }], waiting: 1 });
    expect(JSON.stringify(one)).not.toContain("kauppaan");                                   // the untried key stays hidden
    expect(d.r08ContrastSet(tasks.find(x => x.id === "r08-g-004")!, tasks, new Set(tasks.map(x => x.id)))).toEqual({ shown: [], waiting: 0 });
  });
});

describe("R08 learner route: a saved run is never restored", () => {
  it("R08 learner route: a draft left behind by a run that was already saved is refused, so the same answers are never recorded twice", () => {
    const events: d.R08Event[] = [{ type: "CHOOSE_MEANING", choice: "location" }, { type: "SUBMIT_FORM", answer: "kaupassa" }, { type: "CONTINUE" }];
    const draft = d.r08Draft(t, events, "Odotan kahvilassa.", new Date("2026-12-20T10:00:00Z"))!;
    expect(d.restoreR08Draft(draft, t, [])!.session.phase).toBe("transfer");
    // the run was saved a moment later, but clearing the draft failed
    const s1 = d.completeMission(d.blankState(), d.r08MissionResult(run("location", "kaupassa"), t), new Date("2026-12-20T10:00:05Z"));
    expect(d.restoreR08Draft(draft, t, s1.attempts)).toBeNull();
    // a record of another task, or an older record of this one (a new run since), does not block it
    expect(d.restoreR08Draft(draft, t, [{ taskId: "r08-g-002", completedAt: "2026-12-20T11:00:00Z" }])).not.toBeNull();
    expect(d.restoreR08Draft(draft, t, [{ taskId: "r08-g-001", completedAt: "2026-12-19T10:00:00Z" }])).not.toBeNull();
  });
});
