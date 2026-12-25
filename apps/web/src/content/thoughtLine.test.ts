import { describe, expect, it } from "vitest";
import { advanceThought, blankState, completeThought, createThought, plusLocalDays, THOUGHT_KINDS, thoughtPart, thoughtText, longText, type ThoughtEvent, type ThoughtSet } from "@hospodar/domain";
import { examBank, examBlueprints } from "./exam.ts";
import { formChecksDue } from "./formChecks.ts";
import { longTexts } from "./longTexts.ts";
import { showsDraft } from "./release.ts";
import { viewSets } from "./twoViews.ts";
import { THOUGHT_KIND, thoughtAbout, thoughtAll, thoughtNext, thoughtSets } from "./thoughtLine.ts";
import { partSteps, partTarget } from "./ykiParts.ts";

const run = (s: ThoughtSet) => ([{ type: "READ", answers: thoughtPart(s, "discover").questions.map(q => q.correct_index) }, { type: "MAP", places: s.first.moves.map((_, i) => i) },
  { type: "CONTINUE" }, { type: "OWN", text: s.first.own.model_fi }, { type: "CONTINUE" }] as ThoughtEvent[]).reduce((x, e) => advanceThought(x, s, e), createThought(s, "discover"));
const parts = thoughtSets.flatMap(s => [s.first, s.delayed_check]);

describe("«Хід думки» in the app (yki-constructive-alignment, graduated-task-sequencing)", () => {
  it("every set is proofread and reaches learners", () => {
    expect(thoughtSets.length).toBe(thoughtAll.length); expect(thoughtAll).toHaveLength(8);
    for (const s of thoughtSets) { expect(showsDraft(s.id), s.id).toBe(false); expect(s.level).toBe("B2.1"); }
  });
  it("no text or question belongs to a rehearsal or to other reading practice (EXAM-02, holdout-item-bank-and-calibration)", () => {
    const other = JSON.stringify([examBlueprints, examBank, longTexts, viewSets]);
    for (const p of parts) for (const line of [p.title_fi, ...p.questions.map(q => q.fi), ...p.paragraphs_fi.flat()]) {
      if (line.split(/\s+/).length > 3) expect(other, line).not.toContain(line);
    }
  });
  it("the first texts are long enough to have a line of thought, the later ones shorter", () => {
    for (const s of thoughtSets) {
      expect(thoughtAbout(s.first), s.id).toBeGreaterThanOrEqual(220); expect(thoughtAbout(s.delayed_check), s.id).toBeGreaterThanOrEqual(150);
      expect(thoughtAbout(s.first)).toBeGreaterThan(thoughtAbout(s.delayed_check));
    }
  });
  it("the advice names Finnish words that the texts really use, and every kind of question has its own", () => {
    const all = parts.map(p => longText(thoughtText(p))).join(" ").toLowerCase();
    for (const k of THOUGHT_KINDS) for (const [, word] of THOUGHT_KIND[k].advice.matchAll(/«([a-zäö]+)»/g)) expect(all, word).toMatch(new RegExp(`(^|[^\\p{L}])${word}(?=$|[^\\p{L}])`, "u"));
    expect(new Set(THOUGHT_KINDS.map(k => THOUGHT_KIND[k].advice)).size).toBe(THOUGHT_KINDS.length);
  });
  it("the level-4 step of the reading page opens it, and a week later a new text is offered (spaced-retrieval)", () => {
    const step = partSteps("reading").find(s => s.id === "thought")!, set = thoughtSets[0]!, day = new Date("2026-12-07T09:00:00"), later = plusLocalDays(day, 7);
    expect(step.level).toBe(4); expect(partTarget("thought", set.id)).toEqual({ view: "thought", id: set.id });
    let state = blankState();
    expect(thoughtNext(state, "2026-12-07")).toEqual({ set, due: false });
    state = completeThought(state, run(set), set, day);
    expect(thoughtNext(state, "2026-12-08")).toEqual({ set: thoughtSets[1], due: false });
    expect(thoughtNext(state, later)).toEqual({ set, due: true });
    expect(formChecksDue(state, later)).toMatchObject([{ id: set.id, view: "thought" }]);
  });
});
