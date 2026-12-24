import { describe, expect, it } from "vitest";
import { blankState, clinicTaskKind, completeLetter, createLetter, advanceLetter, plusLocalDays, recallOrder, phraseAt, phraseSide, sortOrder, type LetterEvent, type LetterPhraseSet } from "@hospodar/domain";
import { examBank, examBlueprints } from "./exam.ts";
import { writingTasks } from "./examTasks.ts";
import { letterAll, letterNext, letterSets } from "./letterPhrases.ts";
import { showsDraft } from "./release.ts";
import { clinicItems } from "./writingClinic.ts";

const run = (s: LetterPhraseSet) => ([{ type: "OWN", texts: ["a", "b"] }, { type: "SORT", sides: sortOrder(s).map(phraseSide) }, { type: "CONTINUE" },
  ...recallOrder(s, "discover").map(n => ({ type: "RECALL", answer: phraseAt(s, n).fi })), { type: "LETTER", text: s.letter.model_fi }, { type: "CONTINUE" }] as LetterEvent[]).reduce((x, e) => advanceLetter(x, s, e), createLetter(s, "discover"));
const tasks = letterSets.flatMap(s => [s.letter, s.delayed_check.letter]);

describe("«Фрази для листа» in the app (chunk-learning, yki-constructive-alignment, digital-task-literacy)", () => {
  it("every set is proofread and reaches learners", () => {
    expect(letterSets.length).toBe(letterAll.length);
    for (const s of letterSets) expect(showsDraft(s.id), s.id).toBe(false);
  });
  it("no letter asks what a rehearsal asks (EXAM-02, holdout-item-bank-and-calibration)", () => {
    const exam = JSON.stringify([examBlueprints, examBank]);
    for (const t of tasks) {
      expect(exam).not.toContain(t.task_fi);
      // the subjects of the exam forms' writing and speaking tasks
      expect(t.task_fi, t.task_fi).not.toMatch(/matkalaukku|muovikass|nelipäiväi|neljän päivän työviik|bussipysäk|hotelli|kamera|päiväkoti|löytökis|teatteri|sosiaali|kesätyö|äänikirj|kahvitau|pesukone/i);
    }
  });
  it("no letter repeats a task of the writing workshop or of «Від завдання до тексту»", () => {
    const words = (t: string) => new Set(t.toLowerCase().match(/[\p{L}]{6,}/gu) ?? []);
    const others = [...writingTasks.flatMap(s => [s.task, s.delayed_check.task].map(t => t.parts.map(p => p.fi).join(" ")))];
    for (const t of tasks) for (const o of others) {
      const a = words(t.task_fi), b = words(o), shared = [...a].filter(w => b.has(w)).length;
      expect(shared / Math.min(a.size, b.size), `${t.task_fi} / ${o}`).toBeLessThan(0.5);
    }
  });
  it("the sets speak to every kind of reader of the writing part: a friend, an office, everyone", () => {
    expect(new Set(clinicItems.map(clinicTaskKind)).size).toBe(3);
    expect(new Set(letterSets.map(s => s.sides_uk[1])).size).toBeGreaterThanOrEqual(3);
  });
  it("the writing list offers one set: a check due today first, else the next new one, else nothing", () => {
    const day = new Date("2026-12-07T09:00:00");
    let state = blankState();
    expect(letterNext(state, "2026-12-07")).toEqual({ set: letterSets[0], due: false });
    state = completeLetter(state, run(letterSets[0]!), letterSets[0]!, day);
    expect(letterNext(state, "2026-12-08")).toEqual({ set: letterSets[1], due: false });
    expect(letterNext(state, plusLocalDays(day, 7))).toEqual({ set: letterSets[0], due: true });
    for (const s of letterSets.slice(1)) state = completeLetter(state, run(s), s, day);
    expect(letterNext(state, "2026-12-08")).toBeNull();
  });
});
