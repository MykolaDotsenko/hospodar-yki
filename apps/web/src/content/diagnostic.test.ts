import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, HISTORY_LIMIT, knownTaskIds, skillRetentionQueue, validateBaseline } from "@hospodar/domain";
import raw from "../../../../learning/exercises/b1/diagnostics/baseline-v1.json";
import { baseline, DIAGNOSTIC_LISTENING_IDS, DIAGNOSTIC_PRODUCTION_IDS, diagnosticFinished, probeMedia } from "./diagnostic.ts";
import { listeningLessons } from "./listening.ts";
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

describe("PER-01 the diagnostic's listening part plays a recorded LEARN lesson", () => {
  it("every candidate is a LEARN lesson with its recording and transcript, never an EXAM item, asked with the lesson's own questions and keys", () => {
    const probes = baseline.listeningProbes ?? [];
    expect(probes.map(p => p.lessonId)).toEqual([...DIAGNOSTIC_LISTENING_IDS]);          // a beta build has all three
    for (const p of probes) {
      expect(EXAM_ITEM_IDS.has(p.lessonId), p.lessonId).toBe(false);
      const lesson = listeningLessons.find(l => l.id === p.lessonId)!;
      expect(p.questions.map(q => [q.id, q.options, q.correct_index])).toEqual(lesson.questions.map(q => [q.id, q.options_fi, q.correct_index]));
      for (const q of p.questions) expect(EXAM_ITEM_IDS.has(q.id), q.id).toBe(false);
      expect(p.questions.length).toBeGreaterThanOrEqual(3);
      const m = probeMedia(p.lessonId);
      expect(m.audio, p.lessonId).toBeTruthy();
      expect(m.transcript, p.lessonId).toBeTruthy();
    }
  });
  it("its answers start the listening clock, and the day-7 listening check then plays another recording — one the learner has not met", () => {
    const probe = baseline.listeningProbes![0]!;
    const day0 = new Date(2026, 11, 1, 10);
    let st = blankState();
    for (const q of probe.questions) st = addDiagnostic(st, { skill: "listening", taskId: q.id, status: "scored", correct: true }, day0);
    const listening = skillRetentionQueue(st, skillRetentionBank, new Date(2026, 11, 8, 10)).find(x => x.skill === "listening")!;
    expect(listening.anchorDate).toBe("2026-12-01");
    expect(listening.due?.day).toBe(7);
    expect(listening.due!.check.item.id).not.toBe(probe.lessonId);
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
