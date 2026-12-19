import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, HISTORY_LIMIT, knownTaskIds, validateBaseline } from "@hospodar/domain";
import raw from "../../../../learning/exercises/b1/diagnostics/baseline-v1.json";
import { baseline, DIAGNOSTIC_PRODUCTION_IDS, diagnosticFinished } from "./diagnostic.ts";
import { EXAM_ITEM_IDS } from "./reviewBanks.ts";
import { skillRetentionBank } from "./skillRetention.ts";

describe("starting diagnostic never shows an EXAM task (EXAM-11)", () => {
  it("no task the LEARN diagnostic shows is used by an EXAM blueprint — not even the baseline file's own production tasks", () => {
    const shown = [...baseline.reading.questions.map(q => q.id), ...baseline.writing.map(t => t.id), ...baseline.speaking.map(t => t.id)];
    for (const id of shown) expect(EXAM_ITEM_IDS.has(id), id).toBe(false);
    const fileTasks = [...(raw as { writing: { id: string }[] }).writing, ...(raw as { speaking: { id: string }[] }).speaking].map(t => t.id);
    expect(fileTasks.some(id => EXAM_ITEM_IDS.has(id))).toBe(true);                      // the overlap this guards against is real
  });
  it("its writing and speaking tasks are not withheld delayed checks either, and the diagnostic stays valid", () => {
    const withheld = new Set([...skillRetentionBank.writing, ...skillRetentionBank.speaking].map(i => i.id));
    expect(withheld.has(DIAGNOSTIC_PRODUCTION_IDS.writing)).toBe(false);
    expect(withheld.has(DIAGNOSTIC_PRODUCTION_IDS.speaking)).toBe(false);
    expect([baseline.writing[0]!.id, baseline.speaking[0]!.id]).toEqual([DIAGNOSTIC_PRODUCTION_IDS.writing, DIAGNOSTIC_PRODUCTION_IDS.speaking]);
    expect(validateBaseline(baseline)).toBe(true);
  });
});

describe("«Стартова діагностика (ще раз)» only after a finished diagnostic", () => {
  const ev = (skill: "reading" | "writing" | "speaking", taskId: string) =>
    skill === "reading" ? { skill, taskId, status: "scored" as const, correct: true, response: "0" } : { skill, taskId, status: "ungraded" as const, response: "t" };
  it("other writing or speaking, or a half-done run, is not a finished diagnostic; its last step (also from the archive or an earlier version) is", () => {
    let st = blankState();
    st = addDiagnostic(st, ev("writing", "clinic-01-transfer"));                         // a writing clinic task
    st = addDiagnostic(st, ev("speaking", "dialogue-01-roleplay"));                     // a dialogue
    expect(diagnosticFinished(st)).toBe(false);
    st = addDiagnostic(st, ev("reading", baseline.reading.questions[0]!.id));            // a run stopped after reading…
    st = addDiagnostic(st, ev("writing", DIAGNOSTIC_PRODUCTION_IDS.writing));           // …and after writing
    expect(diagnosticFinished(st)).toBe(false);
    expect(diagnosticFinished(addDiagnostic(st, ev("speaking", DIAGNOSTIC_PRODUCTION_IDS.speaking)))).toBe(true);
    expect(diagnosticFinished({ ...blankState(), archivedDiagnosticIds: [DIAGNOSTIC_PRODUCTION_IDS.speaking] })).toBe(true);
    expect(diagnosticFinished(addDiagnostic(blankState(), ev("speaking", "d-s1")))).toBe(true);   // before EXAM-11
  });
  it("lists know every task done, also after its answers left the bounded history (knownTaskIds)", () => {
    let st = addDiagnostic(blankState(), ev("writing", "first-transfer"));
    for (let i = 0; i < HISTORY_LIMIT; i++) st = addDiagnostic(st, ev("reading", `filler-${i}`));
    expect(st.diagnostics.some(d => d.taskId === "first-transfer")).toBe(false);        // evicted from the recent history
    expect(knownTaskIds(st).has("first-transfer")).toBe(true);
    expect(knownTaskIds(st).has(`filler-${HISTORY_LIMIT - 1}`)).toBe(true);
    expect(knownTaskIds(st).has("never-done")).toBe(false);
  });
});
