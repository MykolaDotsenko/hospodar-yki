import { describe, expect, it } from "vitest";
import { blankState, courseMoves, PLACE_IDS } from "@hospodar/domain";
import { courseCandidates, courseGoal, courseMissing, courseStages, courseStepMinutes, courseTask, courseUnits, moveTasks } from "./course.ts";
import { examBlueprints } from "./exam.ts";
import { showsDraft } from "./release.ts";
import plan from "../../../../learning/plans/course-v1.json";

const ids = courseUnits.flatMap(u => [...u.steps.flatMap(s => s.tasks), ...(u.back ? [u.back] : [])].map(t => t.id));

describe("LEARN-02 the course plan joined to the LEARN banks (learning/plans/course-v1.json)", () => {
  it("every step of the 27 units opens a real LEARN task of this build: none missing, none used twice, none from the exam", () => {
    expect(courseMissing).toEqual([]);
    expect(courseUnits).toHaveLength(27);
    expect(courseStages.map(s => courseUnits.filter(u => u.stage === s.id).map(u => u.place))).toEqual([[...PLACE_IDS], [...PLACE_IDS], [...PLACE_IDS]]);
    expect(new Set(ids).size).toBe(ids.length);
    const exam = JSON.stringify(examBlueprints);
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
    for (const u of courseUnits) {                                                    // the list promises «близько години»
      const minutes = u.steps.reduce((n, s) => n + courseStepMinutes(s), 0);
      expect(minutes, u.id).toBeGreaterThanOrEqual(45);
      expect(minutes, u.id).toBeLessThanOrEqual(75);
    }
    for (const u of plan.items) expect(showsDraft(u.id), u.id).toBe(false);          // every goal is proofread
  });

  it("a step opens on the screen of its kind, and what a plan block waits for is the evidence the step itself counts", () => {
    const view = { reading: ["reading"], listening: ["listening"], phrases: ["practice"], form: ["meaning", "discovery"], speaking: ["dialogue", "practice"], writing: ["writing"] } as const;
    for (const u of courseUnits) {
      for (const s of u.steps) for (const t of s.tasks) expect(view[s.kind] as readonly string[], `${u.id} ${s.kind} ${t.id}`).toContain(courseTask(t.id).view);
      expect(["pictures", "practice", "reading", "listening", "writing", "dialogue"], u.back!.id).toContain(courseTask(u.back!.id).view);
    }
    const state = blankState(), position = { at: "course-b1-work" };
    const first = courseMoves(courseUnits, state, position)[0]!, block = courseCandidates(state, position)[0]!;
    expect(block).toMatchObject({ unit: "course-b1-work", step: "reading", skill: "reading", place: "work" });
    expect(block.items.map(i => i.id)).toEqual(moveTasks(first, state).map(t => t.id));
    expect(block.items[0]).toMatchObject({ kind: "course", store: "diagnostics", done: courseTask(block.items[0]!.id).evidence });
  });
});
