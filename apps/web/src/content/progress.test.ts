import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, finishCheck, LEVEL_BANDS, NO_PROGRESS_LOG, openCheck, PROGRESS_STRANDS } from "@hospodar/domain";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import { BASE_STEPS, baseLook, checkAhead, checkChoices, checkMinutes, checkNow, checkPiece,  checkPool, doneBySkill, looksOf, noted } from "./progress.ts";
import { labelledTexts, nextOfLevel } from "./kindTexts.ts";
import { listeningCheckIds, skillRetentionBank } from "./skillRetention.ts";
import { baseStagesAll } from "./wholeSentences.ts";

const answerAll = (ids: readonly string[], right = true) => ids.flatMap(id => checkPiece(id)!.questions.map(q => ({ q, skill: checkPiece(id)!.skill })))
  .reduce((s, { q, skill }) => addDiagnostic(s, { skill, taskId: q.id, status: "scored", correct: right }), blankState());

describe("«Мій прогрес»: the material (DEC-09, unseen-diagnostics)", () => {
  it("every text of a check has its label, its key and choices in Finnish, and none of the simulation or of the 7/14/30-day checks is among them", () => {
    const labelled = new Set(labelledTexts.map(t => t.id)), kept = new Set([...listeningCheckIds, ...skillRetentionBank.reading].map(i => i.id));
    const examIds = new Set(JSON.stringify(exam).match(/"item_id":"[^"]+"/g)!.map(m => m.split('"')[3]!));
    for (const t of checkPool) {
      expect([t.id, labelled.has(t.id), kept.has(t.id), examIds.has(t.id)]).toEqual([t.id, true, false, false]);
      for (const q of checkPiece(t.id)!.questions) { expect(q.options[q.key], q.id).toBeTruthy(); expect(checkChoices(q).map(c => c.index).sort(), q.id).toEqual(q.options.map((_, i) => i)); }
    }
    for (const skill of ["reading", "listening"] as const) for (const band of LEVEL_BANDS) expect(checkPool.filter(t => t.skill === skill && t.band === band).length, `${skill} ${band}`).toBeGreaterThanOrEqual(6);
  });
  it("the first check has two parts of at most twenty minutes, each long enough for a level; the next one takes only what was not met", () => {
    const one = checkAhead(NO_PROGRESS_LOG, blankState()), log = openCheck(NO_PROGRESS_LOG, one.ids), read = answerAll(one.ids);
    expect([one.status.state, new Set(one.ids.map(id => checkPiece(id)!.skill))]).toEqual(["new", new Set(["reading"])]);
    expect(checkNow(one.ids, blankState())).toMatchObject({ at: 0, n: 1, of: one.ids.length });
    expect(checkNow(one.ids, answerAll(one.ids.slice(0, 1)))).toMatchObject({ at: 0, n: 2 });
    expect(checkNow(one.ids, read)).toBeNull();
    const after = finishCheck(noted(log, read), { reading: [12, 12], listening: [0, 0] }), two = checkAhead(after, read);
    expect(two.status).toMatchObject({ state: "second", skill: "listening" });
    expect(new Set(two.ids.map(id => checkPiece(id)!.skill))).toEqual(new Set(["listening"]));
    for (const ids of [one.ids, two.ids]) { expect(checkMinutes(ids)).toBeGreaterThanOrEqual(5); expect(checkMinutes(ids)).toBeLessThanOrEqual(20); }
    const ids = [...one.ids, ...two.ids], all = answerAll(ids), looks = looksOf(noted(after, all));
    expect([looks.reading.level, looks.listening.level]).toEqual(["B1", "B1"]);
    const last = finishCheck(openCheck(noted(after, all), two.ids), { reading: [0, 0], listening: [12, 12] }), again = checkAhead(last, all);
    expect(again.status.state).toBe("waiting");
    expect(again.ids.length).toBeLessThan(ids.length);
    expect(again.ids.filter(id => ids.includes(id))).toEqual([]);
    expect([...new Set(again.ids.map(id => checkPool.find(t => t.id === id)!.band))]).toEqual(["B1+"]);
    expect(looksOf(noted(log, answerAll(ids, false))).reading).toMatchObject({ level: null, known: true, next: "A" });
  });
  it("counts finished tasks by skill, each once; an untouched app leaves no log; every difficulty has a next task to open", () => {
    const by = doneBySkill(blankState());
    for (const s of PROGRESS_STRANDS) { expect(by[s].done).toBe(0); expect(by[s].total, s).toBeGreaterThan(50); }
    expect(noted(NO_PROGRESS_LOG, blankState())).toBe(NO_PROGRESS_LOG);
    for (const skill of ["reading", "listening"] as const) for (const band of LEVEL_BANDS) expect(nextOfLevel(blankState(), skill, band), `${skill} ${band}`).toHaveLength(1);
  });
  it("grammar and words stand on the stages of the base check", () => {
    expect(BASE_STEPS.map(s => s.id)).toEqual(baseStagesAll.map(s => s.id));
    const card = (lastCorrect: boolean) => ({ stage: 1, due: "2027-01-01", reviews: 1, failures: 0, lastCorrect, lastReviewed: "2026-12-01" });
    expect(baseLook({ cards: {} })).toEqual({ level: null, day: null, tried: false });
    expect(baseLook({ cards: { "gb-a": card(true), "gb-b": card(false) } })).toEqual({ level: "A", day: "2026-12-01", tried: true });
    expect(baseLook({ cards: { "gb-a": card(true), "gb-c": card(true) } }).level).toBe("B2");
  });
});
