import { describe, expect, it } from "vitest";
import { advanceGeneral, blankState, completeGeneral, createGeneral, plusLocalDays, type GeneralEvent, type GeneralSet } from "@hospodar/domain";
import { examBank, examBlueprints } from "./exam.ts";
import { writingTasks } from "./examTasks.ts";
import { letterSets } from "./letterPhrases.ts";
import { generalAll, generalNext, generalSets } from "./ownToGeneral.ts";
import { showsDraft } from "./release.ts";
import { clinicItems } from "./writingClinic.ts";

const run = (s: GeneralSet) => ([{ type: "OWN", text: "a" }, { type: "NOTICE", picked: s.pair.notice.flatMap((n, i) => n.right ? [i] : []) }, { type: "CONTINUE" },
  ...s.items.map(i => ({ type: "ITEM", answer: i.answer_fi })), { type: "TEXT", text: s.own.model_fi }, { type: "CONTINUE" }] as GeneralEvent[]).reduce((x, e) => advanceGeneral(x, s, e), createGeneral(s, "discover"));
const questions = generalSets.flatMap(s => [s.pair.question_fi, s.own.task_fi, s.delayed_check.own.task_fi]);

describe("«Від свого до загального» in the app (yki-constructive-alignment, writing-revision)", () => {
  it("every set is proofread and reaches learners", () => {
    expect(generalSets.length).toBe(generalAll.length);
    for (const s of generalSets) expect(showsDraft(s.id), s.id).toBe(false);
  });
  it("no question asks what a rehearsal asks (EXAM-02, holdout-item-bank-and-calibration)", () => {
    const exam = JSON.stringify([examBlueprints, examBank]);
    for (const q of questions) {
      expect(exam).not.toContain(q);
      // the subjects of the exam forms' writing and speaking tasks
      expect(q, q).not.toMatch(/matkalaukku|muovikass|nelipäiväi|neljän päivän työviik|bussipysäk|hotelli|kamera|päiväkoti|löytökis|teatteri|sosiaali|kesätyö|äänikirj|kahvitau|pesukone|yöllä/i);
    }
  });
  it("no question repeats a task of the other writing practice", () => {
    const words = (t: string) => new Set(t.toLowerCase().match(/[\p{L}]{6,}/gu) ?? []);
    const others = [...writingTasks.flatMap(s => [s.task, s.delayed_check.task].map(t => t.parts.map(p => p.fi).join(" "))), ...letterSets.flatMap(s => [s.letter.task_fi, s.delayed_check.letter.task_fi]), ...clinicItems.map(i => i.prompt_fi)];
    for (const q of questions) for (const o of others) {
      const a = words(q), shared = [...a].filter(w => words(o).has(w)).length;
      expect(shared, `${q} / ${o}`).toBeLessThan(Math.max(2, a.size));
    }
  });
  it("the ways of saying it for everybody come one by one before they are mixed; nothing is locked", () => {
    expect(generalSets.map(s => !!s.mixed).indexOf(true)).toBe(generalSets.length - 1);
    expect(new Set(generalSets.map(s => s.level))).toEqual(new Set(["B1+", "B2.1"]));
  });
  it("the writing list offers one set: a check due today first, else the next new one, else nothing", () => {
    const day = new Date("2026-12-07T09:00:00");
    let state = blankState();
    expect(generalNext(state, "2026-12-07")).toEqual({ set: generalSets[0], due: false });
    state = completeGeneral(state, run(generalSets[0]!), generalSets[0]!, day);
    expect(generalNext(state, "2026-12-08")).toEqual({ set: generalSets[1], due: false });
    expect(generalNext(state, plusLocalDays(day, 7))).toEqual({ set: generalSets[0], due: true });
    for (const s of generalSets.slice(1)) state = completeGeneral(state, run(s), s, day);
    expect(generalNext(state, "2026-12-08")).toBeNull();
  });
});
