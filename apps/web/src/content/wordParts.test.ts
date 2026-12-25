import { describe, expect, it } from "vitest";
import { advanceParts, blankState, completeParts, createParts, plusLocalDays, type PartsEvent, type PartsSet } from "@hospodar/domain";
import { courseUnits } from "./course.ts";
import { examBank, examBlueprints } from "./exam.ts";
import { showsDraft } from "./release.ts";
import { partsAll, partsNext, partsSets } from "./wordParts.ts";

const run = (s: PartsSet) => [...s.words.flatMap((w): PartsEvent[] => [{ type: "CHOOSE", index: w.correct_index }, { type: "CONTINUE" }]), ...s.build.flatMap((b): PartsEvent[] => [{ type: "SUBMIT_BUILD", answer: b.answer_fi }, { type: "CONTINUE" }]),
  { type: "SUBMIT_OWN", answer: "Meillä on kirjahylly." } as PartsEvent].reduce((x, e) => advanceParts(x, s, e), createParts(s, "discover"));

describe("«З чого складене слово» in the app (chunk-learning, productive-paraphrasing)", () => {
  it("every set is proofread and reaches learners; none of its sentences stands in an exam form", () => {
    expect(partsSets.length).toBe(partsAll.length);
    const exam = JSON.stringify([examBlueprints, examBank]);
    for (const s of partsSets) {
      expect(showsDraft(s.id), s.id).toBe(false);
      for (const w of [...s.words, ...s.delayed_check.words]) expect(exam, w.text_fi).not.toContain(w.text_fi);
    }
  });
  it("beside the long texts stands one set: a check due today first, else the next new one, else nothing; the course holds some of them on its second and its two last stages", () => {
    const day = new Date("2026-12-07T09:00:00");
    let state = blankState();
    expect(partsNext(state, "2026-12-07")).toEqual({ set: partsSets[0], due: false });
    state = completeParts(state, run(partsSets[0]!), partsSets[0]!, day);
    expect(partsNext(state, "2026-12-08")).toEqual({ set: partsSets[1], due: false });
    expect(partsNext(state, plusLocalDays(day, 7))).toEqual({ set: partsSets[0], due: true });
    for (const s of partsSets.slice(1)) state = completeParts(state, run(s), s, day);
    expect(partsNext(state, "2026-12-08")).toBeNull();
    const ids = new Set(partsSets.map(s => s.id)), stages = new Set(courseUnits.filter(u => u.steps.some(s => s.tasks.some(t => ids.has(t.id)))).map(u => u.stage));
    expect([...stages].sort()).toEqual(["a22", "b1plus", "b21"]);
  });
});
