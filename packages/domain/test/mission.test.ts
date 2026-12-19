import { describe, expect, it } from "vitest";
import { MissionError, missionReducer, missionResult, missionView, startMission, completeMission, blankState, completedSentence, checkCloze, onlyDotsDiffer, missionsFinished, HISTORY_LIMIT } from "../src/index.ts";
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

describe("ä/ö slips are named, never forgiven (E07-G04, FEED)", () => {
  const kavin = { id: "t-kavin", answer_fi: "kävin", accepted_alternatives_fi: ["Kävin"] };
  it("an answer that differs from the key only in a/ä or o/ö is still wrong, and onlyDotsDiffer names that slip", () => {
    expect(checkCloze(kavin, "kavin")).toEqual({ valid: true, correct: false });              // the key stays exact
    expect(onlyDotsDiffer(kavin, "kavin")).toBe(true);
    expect(onlyDotsDiffer(kavin, "Kavin.")).toBe(true);                                       // same normalisation as the check
    expect(onlyDotsDiffer({ id: "t", answer_fi: "talossa" }, "talossä")).toBe(true);           // dots added where none belong
    expect(onlyDotsDiffer({ id: "t", answer_fi: "kylässä" }, "kylassa")).toBe(true);
    expect(onlyDotsDiffer({ id: "t", answer_fi: "töissä" }, "toissa")).toBe(true);
    expect(onlyDotsDiffer({ id: "t", answer_fi: "ka\u0308vin" }, "kavin")).toBe(true); // decomposed key
  });
  it("a right answer, an empty one or one with any other difference is not a dots-only slip", () => {
    expect(onlyDotsDiffer(kavin, "kävin")).toBe(false);
    expect(onlyDotsDiffer(kavin, "  ")).toBe(false);
    expect(onlyDotsDiffer(kavin, "kavi")).toBe(false);                                        // a letter missing as well
    expect(onlyDotsDiffer(kavin, "kävi")).toBe(false);
    expect(onlyDotsDiffer({ id: "t", answer_fi: "tuli" }, "tuuli")).toBe(false);               // length is not dots
    expect(onlyDotsDiffer({ id: "t", answer_fi: "" }, "kavin")).toBe(false);
  });
  it("the slip is read against every accepted form, and an accepted one is never called a slip", () => {
    const two = { id: "t", answer_fi: "menen kauppaan", accepted_alternatives_fi: ["käyn kaupassa"] };
    expect(onlyDotsDiffer(two, "kayn kaupassa")).toBe(true);
    expect(onlyDotsDiffer(two, "käyn kaupassa")).toBe(false);
  });
});

describe("finished grammar missions on Home (honest counter, MOT-08)", () => {
  const ids = ["b1-g-001", "b1-g-002", "b1-g-003"];
  const finish = (s: ReturnType<typeof blankState>, taskId: string, at: string) =>
    completeMission(s, { taskId, firstAnswer: "x", firstCorrect: false, secondAnswer: "y", repairCorrect: true, transferText: "Oma lause." }, new Date(at));
  it("a mission done again on its review day counts once; tasks the build no longer offers do not count", () => {
    let s = finish(blankState(), "b1-g-001", "2026-12-01T09:00:00Z");
    s = finish(s, "b1-g-001", "2026-12-02T09:00:00Z");
    s = finish(s, "b1-g-099", "2026-12-02T10:00:00Z");
    expect(s.attempts).toHaveLength(3);
    expect(missionsFinished(s, ids)).toBe(1);
    expect(missionsFinished(s, [...ids, "b1-g-001"])).toBe(1);
    expect(missionsFinished(s, [])).toBe(0);
    expect(missionsFinished(blankState(), ids)).toBe(0);
  });
  it("keeps counting after the bounded attempt history drops old records: the review card stays", () => {
    let s = finish(blankState(), "b1-g-002", "2026-12-01T09:00:00Z");
    for (let i = 0; i < HISTORY_LIMIT; i++) s = finish(s, "b1-g-003", `2026-12-02T09:${String(i % 60).padStart(2, "0")}:00Z`);
    expect(s.attempts.some(a => a.taskId === "b1-g-002")).toBe(false);
    expect(missionsFinished(s, ids)).toBe(2);
  });
});
