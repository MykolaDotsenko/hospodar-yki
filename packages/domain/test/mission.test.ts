import { describe, expect, it } from "vitest";
import { MissionError, missionReducer, missionResult, missionView, startMission, completeMission, blankState, completedSentence } from "../src/index.ts";
// @ts-expect-error vitest runs in Node
import { readFileSync } from "node:fs";

const task = { id: "b1-cloze-x", answer_fi: "Helsingissä", accepted_alternatives_fi: ["helsingissä"] };

describe("mission phases (MVP-02…05, COLOR-02/03)", () => {
  it("correct first answer → feedback → transfer → done; key shown only in feedback", () => {
    let s = startMission(task.id);
    expect(missionView(s).showKey).toBe(false);
    s = missionReducer(s, task, { type: "SUBMIT_FIRST", answer: "Helsingissä" });
    expect([s.phase, s.firstCorrect, missionView(s).showKey]).toEqual(["feedback", true, true]);
    s = missionReducer(s, task, { type: "CONTINUE" });
    expect(missionView(s).showKey).toBe(false);
    s = missionReducer(s, task, { type: "SUBMIT_TRANSFER", text: "Asun Turussa." });
    expect(s.phase).toBe("done");
    expect(missionResult(s).firstCorrect).toBe(true);
  });
  it("wrong first answer → repair WITHOUT key → feedback; repair never rewrites the first attempt", () => {
    let s = missionReducer(startMission(task.id), task, { type: "SUBMIT_FIRST", answer: "Helsinki" });
    expect(s.phase).toBe("repair");
    expect(missionView(s)).toMatchObject({ showKey: false, showExplanation: false, showRepairHint: true, firstAnswerLocked: true });
    s = missionReducer(s, task, { type: "SUBMIT_REPAIR", answer: "Helsingissä" });
    expect([s.phase, s.firstAnswer, s.firstCorrect, s.repairCorrect]).toEqual(["feedback", "Helsinki", false, true]);
    s = missionReducer(missionReducer(s, task, { type: "CONTINUE" }), task, { type: "SUBMIT_TRANSFER", text: "Oma lause." });
    const state = completeMission(blankState(), missionResult(s), new Date("2026-11-03T10:00:00Z"));
    expect(state.cards[task.id]!.stage).toBe(0); // guided success does not count as independent recall
    expect(state.errors[0]!.resolution).toBe("guided_repair");
  });
  it("a draft can be thrown away only before the first answer: after it, a restart would let a retry stand as the first attempt", () => {
    let s = startMission(task.id);
    expect(missionView(s).discardable).toBe(true);
    s = missionReducer(s, task, { type: "SUBMIT_FIRST", answer: "Helsinki" });
    const seen: boolean[] = [missionView(s).discardable];
    s = missionReducer(s, task, { type: "SUBMIT_REPAIR", answer: "Helsingissä" }); seen.push(missionView(s).discardable);   // key shown
    s = missionReducer(s, task, { type: "CONTINUE" }); seen.push(missionView(s).discardable);
    expect(seen).toEqual([false, false, false]);
  });
  it("refuses empty answers and out-of-order events", () => {
    const s = startMission(task.id);
    expect(() => missionReducer(s, task, { type: "SUBMIT_FIRST", answer: "  " })).toThrow(MissionError);
    expect(() => missionReducer(s, task, { type: "CONTINUE" })).toThrow(/not allowed/);
    expect(() => missionReducer(s, task, { type: "SUBMIT_TRANSFER", text: "x" })).toThrow(/not allowed/);
    const fb = missionReducer(s, task, { type: "SUBMIT_FIRST", answer: "Helsingissä" });
    expect(() => missionReducer(fb, task, { type: "SUBMIT_FIRST", answer: "Helsinki" })).toThrow(/not allowed/);
    expect(() => missionResult(fb)).toThrow(MissionError);
  });
  it("feedback shows the key in its own sentence: the gap filled, the base-form hint gone — for every task of the bank", () => {
    expect(completedSentence("Huomenna menen ___ (kirjasto).", "kirjastoon")).toEqual({ before: "Huomenna menen ", answer: "kirjastoon", after: "." });
    expect(completedSentence("___ (voida, te, konditionaali) auttaa minua?", "Voisitteko")).toEqual({ before: "", answer: "Voisitteko", after: " auttaa minua?" });
    expect(completedSentence("Ei aukkoa.", "x")).toBeNull();
    const bank = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/contextual-cloze.json", import.meta.url), "utf8")) as { exercises: { prompt_fi: string; answer_fi: string }[] };
    for (const t of bank.exercises) {
      const c = completedSentence(t.prompt_fi, t.answer_fi)!;
      const sentence = c.before + c.answer + c.after;
      expect(sentence, t.prompt_fi).not.toMatch(/___|\(/);                                  // no gap and no hint left
      expect(sentence, t.prompt_fi).toContain(t.answer_fi);
    }
  });
});
