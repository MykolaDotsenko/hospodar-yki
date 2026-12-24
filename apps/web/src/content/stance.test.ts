import { describe, expect, it } from "vitest";
import { advanceStance, blankState, completeStance, createStance, plusLocalDays, STANCE_AT, stanceText, type StanceEvent, type StanceSet } from "@hospodar/domain";
import { examBank, examBlueprints } from "./exam.ts";
import { formChecksDue } from "./formChecks.ts";
import { showsDraft } from "./release.ts";
import { STANCE_NOTE_UK, stanceAll, stanceNext, stanceRecording, stanceSets } from "./stance.ts";
import { partSteps, partTarget } from "./ykiParts.ts";

const clips = stanceSets.flatMap(s => [s.main, s.delayed_check.clip]), questions = clips.flatMap(c => c.questions);
const run = (s: StanceSet) => {
  const options = s.main.questions.map(q => q.correct_index);
  return ([{ type: "HEARD" }, { type: "ANSWER", options }, { type: "AGAIN", place: s.main.place.right[0]!, options }, { type: "CONTINUE" }, { type: "WRITE", text: s.main.view_fi }, { type: "CONTINUE" }] as StanceEvent[])
    .reduce((x, e) => advanceStance(x, s, e), createStance(s, "discover"));
};

describe("«Ставлення й натяк» in the app (evidence-guided-listening, yki-constructive-alignment, graduated-task-sequencing)", () => {
  it("every set is proofread, has both recordings with credit and licence, and reaches learners", () => {
    expect(stanceSets.length).toBe(stanceAll.length); expect(stanceAll).toHaveLength(8);
    for (const s of stanceSets) expect(showsDraft(s.id), s.id).toBe(false);
    for (const c of clips) {
      const r = stanceRecording(c);
      expect(r.src, c.id).toBeTruthy(); expect(r.credit.licence).toBe("CC BY-SA 4.0"); expect(r.credit.source).toMatch(/^https:\/\/aoe\.fi\//);
      expect(r.credit.credit, c.id).toMatch(/^Говор(ить|ять) \S/);                                        // whose voice it is
    }
    expect(new Set(clips.map(c => c.audio)).size).toBe(clips.length);                                    // no passage is met twice
    expect(STANCE_NOTE_UK).toContain("на слух текст ніхто не звіряв");                                   // the learner is told where the text comes from
  });
  it("the talk is longer than a passage of fast speech, and what is read before it does not say how the speaker feels", () => {
    for (const c of clips) expect(c.seconds, c.id).toBeGreaterThanOrEqual(25);
    for (const s of stanceSets) for (const c of [s.main, s.delayed_check.clip]) {
      const before = `${s.title_uk} ${c.scene_uk}`;
      expect(before, c.id).not.toMatch(/жарт|натяк|критик|скарг|пиша|хвал(?!итися)|застере|іроні|вдячн|на жаль/i);
      for (const q of c.questions) expect(before, q.fi).not.toContain(q.options_fi[q.correct_index]!);
    }
  });
  it("the wrong answers are not strangers: the key is not the only option that shares words with the talk", () => {
    const words = (t: string) => new Set(t.toLocaleLowerCase("fi").match(/\p{L}{5,}/gu) ?? []);
    const only = clips.flatMap(c => { const said = words(stanceText(c)); return c.questions.filter(q => { const hit = q.options_fi.map(o => [...words(o)].some(w => said.has(w))); return hit[q.correct_index] && hit.filter(Boolean).length === 1; }); });
    expect(only.length / questions.length).toBeLessThanOrEqual(0.25);
  });
  it("the key stands in every place about equally often, also for the attitude itself, and no question repeats a rehearsal (E03-G05, EXAM-02)", () => {
    const exam = JSON.stringify([examBlueprints, examBank]), attitude = clips.map(c => c.questions[STANCE_AT]!);
    for (const k of [0, 1, 2]) {
      expect(questions.filter(q => q.correct_index === k).length / questions.length).toBeLessThanOrEqual(0.45);
      expect(attitude.filter(q => q.correct_index === k).length / attitude.length).toBeLessThanOrEqual(0.5);
    }
    for (const q of questions) expect(exam).not.toContain(q.fi);
  });
  it("the level-4 step of the listening page opens it, and a week later another person is offered (spaced-retrieval)", () => {
    const step = partSteps("listening").find(s => s.id === "stance")!, set = stanceSets[0]!, day = new Date("2026-12-07T09:00:00"), later = plusLocalDays(day, 7);
    expect(step.level).toBe(4); expect(partTarget("stance", set.id)).toEqual({ view: "stance", id: set.id });
    let state = blankState();
    expect(stanceNext(state, "2026-12-07")).toEqual({ set, due: false });
    state = completeStance(state, run(set), set, day);
    expect(stanceNext(state, "2026-12-08")).toEqual({ set: stanceSets[1], due: false });
    expect(stanceNext(state, later)).toEqual({ set, due: true });
    expect(formChecksDue(state, later)).toMatchObject([{ id: set.id, view: "stance" }]);
  });
});
