import { describe, expect, it } from "vitest";
import { advanceTimed, blankState, completeTimed, createTimed, plusLocalDays, taskPoints, timedRound, TIMED_MIN_WORDS, type TimedEvent, type TimedMode, type TimedSet } from "@hospodar/domain";
import manifest from "../../../../assets/audio/timed-answers/manifest.json";
import { courseTask } from "./course.ts";
import { examBank, examBlueprints } from "./exam.ts";
import { formChecksDue } from "./formChecks.ts";
import { places } from "./places.ts";
import { showsDraft } from "./release.ts";
import { labelOf } from "./taskLabels.ts";
import { timedAll, timedAnswerAudio, timedNext, timedPlanMinutes, timedSets, timedTalks, timedTexts } from "./timedTraining.ts";
import { partSteps, partTarget, STEP_KINDS, stepText } from "./ykiParts.ts";

const tasksOf = (s: TimedSet) => (["discover", "check"] as TimedMode[]).flatMap(m => timedRound(s, m).tasks);
const words = (t: string) => t.split(/\s+/).filter(w => /\p{L}/u.test(w)).length;
const run = (s: TimedSet) => {
  const { tasks } = timedRound(s, "discover"), all = tasks.map(t => taskPoints(t).map(() => 0));
  const said: TimedEvent[] = s.skill === "writing" ? [{ type: "TEXT", text: "Hei! Tämä on viesti.", seconds: 300, clock: "off" }] : tasks.map(() => ({ type: "TURN", said: true, seconds: 20, clock: "off" }));
  return ([{ type: "START", time: null }, ...said, { type: "LOOK", at: all }, { type: "SKIP" }] as TimedEvent[]).reduce((x, e) => advanceTimed(x, s, e), createTimed(s, "discover"));
};

describe("«На час» in the app (yki-constructive-alignment, digital-task-literacy)", () => {
  it("eight texts and six talks, B1 to B2.1, proofread, reach learners; every task says its genre", () => {
    expect(timedSets).toHaveLength(timedAll.length); expect([timedTexts.length, timedTalks.length]).toEqual([8, 6]);
    for (const s of timedSets) { expect(showsDraft(s.id), s.id).toBe(false); expect(places.map(p => p.id)).toContain(s.place); }
    for (const of of [timedTexts, timedTalks]) expect([...new Set(of.map(s => s.level))].sort()).toEqual(["B1", "B1+", "B2.1"]);
    for (const s of timedTexts) expect(labelOf(s.id)?.skill, s.id).toBe("writing");
    for (const t of timedTalks.flatMap(tasksOf)) expect(labelOf(t.id)?.skill, t.id).toBe("speaking");
  });

  it("a possible text has the words that are asked for, and every possible spoken answer has its own recording that fits the time given", () => {
    for (const s of timedTexts) for (const t of tasksOf(s)) expect(words(t.model_fi), t.id).toBeGreaterThanOrEqual(TIMED_MIN_WORDS[s.kind as "friend"]);
    const spoken = timedTalks.flatMap(tasksOf);
    expect(manifest.items.map(r => r.id).sort()).toEqual(spoken.map(t => t.id).sort());
    for (const t of spoken) { const { src, seconds } = timedAnswerAudio(t); expect(src, t.id).toBeTruthy(); expect(seconds, t.id).toBeLessThanOrEqual(t.kind === "tell" ? 90 : t.kind === "situation" ? 30 : 120); }
    expect(JSON.stringify(manifest)).toMatch(/One synthetic voice speaks for every learner's answer/);
  });

  it("no task is met in a simulation (EXAM-02)", () => {
    const exam = JSON.stringify([examBlueprints, examBank]);
    for (const t of timedSets.flatMap(tasksOf)) for (const fi of [t.model_fi, ...t.parts.map(p => p.fi).filter(x => words(x) > 7)]) expect(exam, t.id).not.toContain(fi);
  });

  it("each part of the preparation offers one training with a clock; the calm exercises of writing and speaking come first in its order", () => {
    for (const [skill, step] of [["reading", "packs"], ["listening", "twice"], ["writing", "timedtext"], ["speaking", "timedtalk"]] as const) {
      const steps = partSteps(skill).map(s => s.id);
      expect(steps.filter(id => stepText(skill, id).timed), skill).toEqual([step]);
      if (skill === "writing" || skill === "speaking") expect(steps.indexOf(step), skill).toBeGreaterThan(1);
    }
    for (const step of ["timedtext", "timedtalk"]) { expect(STEP_KINDS).toContain(step); expect(partTarget(step, "ct-w-ennen-ja-nyt").view).toBe("timed"); }
  });

  it("the other round comes back after seven days, and the set is offered in the plan with the time it really takes", () => {
    const now = new Date("2026-12-07T09:00:00");
    for (const s of [timedTexts[0]!, timedTalks[0]!]) {
      const state = completeTimed(blankState(), run(s), s, now), due = plusLocalDays(now, 7);
      expect(formChecksDue(state, due).some(f => f.id === s.id && f.view === "timed"), s.id).toBe(true);
      expect(timedNext(s.skill, state, due)?.set.id).toBe(s.id); expect(timedNext(s.skill, state, plusLocalDays(now, 1))?.set.id).not.toBe(s.id);
      expect(courseTask(s.id)).toMatchObject({ view: "timed", skill: s.skill, minutes: timedPlanMinutes(s) });
    }
    for (const s of timedSets) { expect(timedPlanMinutes(s), s.id).toBeGreaterThanOrEqual(12); expect(timedPlanMinutes(s), s.id).toBeLessThanOrEqual(20); }
  });
});
