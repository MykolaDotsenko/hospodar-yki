import { describe, expect, it } from "vitest";
import { blankState, courseMoves, PLACE_IDS } from "@hospodar/domain";
import { courseCandidates, courseGoal, courseMissing, courseStages, courseStepMinutes, courseTask, courseUnits, moveTasks } from "./course.ts";
import { discoverySets } from "./corpusDiscovery.ts";
import { examBank, examBlueprints } from "./exam.ts";
import { showsDraft } from "./release.ts";
import { voiceSets } from "./voiceSentences.ts";
import { linkSets } from "./linkIdeas.ts";
import { wordSets } from "./stemForms.ts";
import plan from "../../../../learning/plans/course-v1.json";

const ids = courseUnits.flatMap(u => [...u.steps.flatMap(s => s.tasks), ...(u.back ? [u.back] : [])].map(t => t.id));

describe("LEARN-02 the course plan joined to the LEARN banks (learning/plans/course-v1.json)", () => {
  it("every step of the 45 units opens a real LEARN task of this build: none missing, none used twice, none from the exam", () => {
    expect(courseMissing).toEqual([]);
    expect(courseUnits).toHaveLength(45);
    expect(courseStages.map(s => courseUnits.filter(u => u.stage === s.id).map(u => u.place))).toEqual(courseStages.map(() => [...PLACE_IDS]));
    expect(courseStages.map(s => s.id)).toEqual(["a13", "a22", "b1", "b1plus", "b21"]);            // RANGE-01: A1.3 to B2.1
    expect(new Set(ids).size).toBe(ids.length);
    const exam = JSON.stringify([examBlueprints, examBank]);
    for (const id of ids) expect(exam, id).not.toContain(`"${id}"`);
    for (const id of ids) expect(courseTask(id).title.trim().length, id).toBeGreaterThan(0);
  });

  it("AC-03 each unit trains all four skills and names its own goal; its new situation a week later is a task the unit did not use", () => {
    for (const u of courseUnits) {
      const skills = u.steps.flatMap(s => s.tasks.map(t => courseTask(t.id).skill));
      for (const k of ["reading", "listening", "speaking", "writing"] as const) expect(skills, `${u.id}: ${k}`).toContain(k);
      expect(courseGoal(u.id).length, u.id).toBeGreaterThan(20);
      expect(u.back, u.id).not.toBeNull();
      expect(u.steps.flatMap(s => s.tasks.map(t => t.id)), u.id).not.toContain(u.back!.id);
    }
    for (const u of courseUnits) {                                                    // the list promises «від години до двох»
      const minutes = u.steps.reduce((n, s) => n + courseStepMinutes(s), 0);
      expect(minutes, u.id).toBeGreaterThanOrEqual(55);
      expect(minutes, u.id).toBeLessThanOrEqual(120);
    }
    for (const u of plan.items) expect(showsDraft(u.id), u.id).toBe(false);          // every goal is proofread
  });

  it("a step opens on the screen of its kind, and what a plan block waits for is the evidence the step itself counts", () => {
    const view = { reading: ["reading", "thought", "views"], listening: ["listening", "voices", "briefs", "fast", "stance"], phrases: ["practice"], form: ["meaning", "discovery", "general", "letter"], speaking: ["dialogue", "practice", "told", "calls", "deals", "pictures", "taskspeak"], writing: ["writing", "tasktext"] } as const;
    for (const u of courseUnits) {
      for (const s of u.steps) for (const t of s.tasks) expect(view[s.kind] as readonly string[], `${u.id} ${s.kind} ${t.id}`).toContain(courseTask(t.id).view);
      expect(["pictures", "practice", "reading", "listening", "writing", "dialogue", "views", "listeners", "tasktext", "taskspeak"], u.back!.id).toContain(courseTask(u.back!.id).view);
    }
    const state = blankState(), position = { at: "course-b1-work" };
    const first = courseMoves(courseUnits, state, position)[0]!, block = courseCandidates(state, position)[0]!;
    expect(block).toMatchObject({ unit: "course-b1-work", step: "reading", skill: "reading", place: "work" });
    expect(block.items.map(i => i.id)).toEqual(moveTasks(first, state).map(t => t.id));
    expect(block.items[0]).toMatchObject({ kind: "course", store: "diagnostics", done: courseTask(block.items[0]!.id).evidence });
  });

  it("every grammar discovery set, every stem set of one type, every «Зв'язати думки» set of one kind and every two-voice set stands in the course; a step with two of them opens the one still to do, and a plan takes one at a time", () => {
    const used = new Set(courseUnits.flatMap(u => u.steps.flatMap(s => s.tasks.map(t => t.id))));
    for (const s of [...discoverySets.filter(s => s.kind !== "register"), ...wordSets.filter(s => !s.mixed), ...linkSets.filter(s => !s.mixed), ...voiceSets]) expect(used.has(s.id), s.id).toBe(true);
    const work = courseUnits.find(u => u.id === "course-b1-work")!, at = work.steps.findIndex(s => s.kind === "form"), step = { kind: "step" as const, unit: work, step: at };
    const [first, ...rest] = work.steps[at]!.tasks.map(t => t.id) as [string, ...string[]], state = blankState();
    expect(rest.length).toBeGreaterThan(0);
    expect(moveTasks(step, state).map(t => t.id)).toEqual([first, ...rest]);
    const block = courseCandidates(state, { at: work.id }).find(c => c.unit === work.id && c.step === "form")!;
    expect(block.items.map(i => i.id)).toEqual([first]);
    expect(block.minutes).toBeLessThanOrEqual(10);
    state.cards[first] = { stage: 1, due: "2026-12-30", reviews: 1, failures: 0, lastCorrect: true, lastReviewed: "2026-12-23T09:00:00.000Z" };
    expect(moveTasks(step, state).map(t => t.id)).toEqual(rest);
    expect(courseCandidates(state, { at: work.id }).find(c => c.unit === work.id && c.step === "form")!.items.map(i => i.id)).toEqual([rest[0]]);
  });
});
