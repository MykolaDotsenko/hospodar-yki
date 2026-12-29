import { describe, expect, it } from "vitest";
import { advanceReal, blankState, completeReal, createReal, PLACE_IDS, plusLocalDays, realGapText, realPieces, type RealEvent, type RealTheme } from "@hospodar/domain";
import { examBank, examBlueprints } from "./exam.ts";
import { formChecksDue } from "./formChecks.ts";
import { labelledTexts } from "./kindTexts.ts";
import { realAll, realAudio, realCredit, realNext, realThemes } from "./realFinnish.ts";
import { showsDraft } from "./release.ts";
import { partSteps, partTarget } from "./ykiParts.ts";

const run = (t: RealTheme) => {
  let s = createReal(t, "discover");
  for (const p of t.pieces) for (const e of [{ type: "ANSWER", picks: p.questions.map(q => q.correct_index) }, { type: "CONTINUE" }] as RealEvent[]) s = advanceReal(s, t, e);
  return advanceReal(advanceReal(s, t, { type: "WRITE", words: t.gaps.map(g => g.answer_fi) }), t, { type: "CONTINUE" });
};
const pieces = realAll.flatMap(t => [...realPieces(t, "discover"), ...realPieces(t, "check")]);

describe("«Справжня фінська» in the app (evidence-guided-listening, extensive-reading, yki-constructive-alignment, CURATED-09)", () => {
  it("nine life themes, one for each place, all proofread: 36 real texts and 27 real recordings", () => {
    expect(realThemes.length).toBe(realAll.length);
    expect(realAll.map(t => t.place).sort()).toEqual([...PLACE_IDS].sort());
    for (const t of realAll) expect(showsDraft(t.id), t.id).toBe(false);
    expect([pieces.filter(p => p.kind === "read").length, pieces.filter(p => p.kind === "hear").length]).toEqual([36, 27]);
  });
  it("every piece carries its author, licence and source; a recording has its own file and its questions lie inside it", () => {
    for (const p of pieces) {
      const c = realCredit(p);
      expect(c.credit.length, p.id).toBeGreaterThan(10); expect(c.licence, p.id).toMatch(/^CC BY(-SA)? 4\.0$/); expect(c.licenceUrl).toMatch(/^https:\/\/creativecommons\.org\//); expect(c.source).toMatch(/^https:\/\//);
      if (p.kind === "read") continue;
      const a = realAudio(p);
      expect(a.src, p.id).toMatch(/\.mp3/); expect(a.seconds).toBeGreaterThanOrEqual(15); expect(a.seconds).toBeLessThanOrEqual(65);
      for (const q of p.questions) expect(q.span![1], `${p.id}: ${q.prompt_fi}`).toBeLessThanOrEqual(a.seconds + 0.05);
    }
  });
  it("no key can be read off a question, and nothing of the simulation is met here (EXAM-02, holdout-item-bank-and-calibration)", () => {
    const exam = JSON.stringify([examBlueprints, examBank]);
    for (const p of pieces) {
      const lines = p.questions.flatMap(q => [q.prompt_fi, ...q.options_fi]);
      for (const g of p.glosses) if (g.term.length > 3) for (const q of p.questions) expect(q.evidence_fi === g.term, `${p.id}: ${g.term}`).toBe(false);
      for (const line of [...lines, ...p.text_fi.split(/(?<=[.!?])\s+/)]) if (line.split(/\s+/).length > 3) expect(exam, line).not.toContain(line);
      for (const q of p.questions) expect(p.text_fi, `${p.id}: the key repeats the text`).not.toContain(q.options_fi[q.correct_index]!);
    }
  });
  it("a gap is a word of a text the learner has just read, and its sentence does not show the form", () => {
    for (const t of realAll) for (const g of t.gaps) {
      expect(g.answer_fi.toLowerCase() === g.base_fi.toLowerCase(), realGapText(g)).toBe(false);
      expect(` ${g.before_fi}${g.after_fi} `.toLowerCase(), realGapText(g)).not.toContain(` ${g.answer_fi.toLowerCase()} `);
    }
  });
  it("every piece says its genre, so «Які тексти даються важче» counts it", () => {
    const known = new Map(labelledTexts.map(x => [x.id, x.label]));
    for (const t of realAll) for (const p of [...realPieces(t, "discover"), ...realPieces(t, "check")])
      expect(known.get(p.id), p.id).toMatchObject({ skill: p.kind === "read" ? "reading" : "listening", level: t.level });
  });
  it("steps of the reading and the listening page open it, and a week later a new text and a new recording are offered (spaced-retrieval)", () => {
    const t = realThemes[0]!, day = new Date("2026-12-07T09:00:00"), later = plusLocalDays(day, 7);
    for (const skill of ["reading", "listening"] as const) expect(partSteps(skill).some(s => s.id === "real"), skill).toBe(true);
    expect(partTarget("real", t.id)).toEqual({ view: "real", id: t.id });
    expect(realNext(blankState(), "2026-12-07")).toEqual({ set: t, due: false });
    const state = completeReal(blankState(), run(t), t, day);
    expect(realNext(state, "2026-12-08")).toEqual({ set: realThemes[1], due: false });
    expect(realNext(state, later)).toEqual({ set: t, due: true });
    expect(formChecksDue(state, later)).toMatchObject([{ id: t.id, view: "real" }]);
  });
});
