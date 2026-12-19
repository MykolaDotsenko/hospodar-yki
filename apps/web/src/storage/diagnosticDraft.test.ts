import { describe, expect, it } from "vitest";
import { diagnosticReducer, startDiagnostic, type DiagnosticSession } from "@hospodar/domain";
import { baseline as b } from "../content/diagnostic.ts";
import { diagnosticFingerprint, diagnosticPayload, validDiagnosticDraft } from "./diagnosticDraft.ts";

const written = "Hei! Haluan harjoitella suomea. Milloin kurssi alkaa?";
const spoken = "Valitettavasti en pääse tänään. Sopiiko huominen?";
const first = () => startDiagnostic(b);
const feedback = () => b.reading.questions.reduce((s, q) =>
  diagnosticReducer(s, b, { type: "ANSWER_READING", questionId: q.id, optionIndex: 0 }), first());
const writing = () => diagnosticReducer(diagnosticReducer(feedback(), b, { type: "MARK_SAVED", skill: "reading" }), b, { type: "CONTINUE" });
const writingCheck = () => diagnosticReducer(writing(), b, { type: "SUBMIT_WRITING", text: written });
const speaking = () => diagnosticReducer(diagnosticReducer(writingCheck(), b, { type: "MARK_SAVED", skill: "writing" }), b, { type: "CONTINUE" });
const speakingCheck = () => diagnosticReducer(speaking(), b, { type: "SUBMIT_SPEAKING", text: spoken, voiceRecorded: false });

describe("Diagnostic checkpoint replay and privacy", () => {
  it("accepts every legitimate phase and independent typed selections without leaking keys", () => {
    let s = first();
    expect(validDiagnosticDraft(diagnosticPayload(s, "", null, b), b)).toBe(true);
    expect(validDiagnosticDraft(diagnosticPayload(s, "", 0, b), b)).toBe(true);
    s = diagnosticReducer(s, b, { type: "ANSWER_READING", questionId: b.reading.questions[0]!.id, optionIndex: 0 });
    expect(validDiagnosticDraft(diagnosticPayload(s, "", 0, b), b)).toBe(true);
    for (const phase of [
      diagnosticPayload(feedback(), "", null, b),
      diagnosticPayload(writing(), written, null, b),
      diagnosticPayload(writingCheck(), "", null, b),
      diagnosticPayload(speaking(), spoken, null, b),
      diagnosticPayload(speakingCheck(), "", null, b),
    ]) expect(validDiagnosticDraft(phase, b)).toBe(true);
  });
  it("rejects impossible reading feedback, forged saved skills, malformed self-check, extra data and stale baseline", () => {
    const s = first(), p = diagnosticPayload(s, "", null, b);
    for (const fake of [
      { ...p, session: { ...s, step: "reading_feedback" } },
      { ...p, session: { ...s, saved: ["reading"] } },
      { ...p, session: { ...s, readingIndex: 1 } },
      { ...p, session: { ...s, readingAnswers: { other: 1 } } },
      { ...p, session: { ...s, speaking: { text: "", voiceRecorded: true } } },
      { ...p, input: "text on reading" },
      { ...p, pick: 100000 },
      { ...p, contentFingerprint: "stale" },
      { ...p, input: "x".repeat(1601) },
      { ...p, another: "secret" },
      { ...diagnosticPayload(writingCheck(), "", null, b), session: { ...writingCheck(), writingChecked: [10000] } },
    ]) expect(validDiagnosticDraft(fake, b)).toBe(false);
    expect(diagnosticFingerprint({ ...b, reading: { ...b.reading, text_fi: b.reading.text_fi + "!" } })).not.toBe(diagnosticFingerprint(b));
  });
  it("does not persist voice-only recording flags or recreate a completed summary as an unfinished draft", () => {
    const voice = diagnosticReducer(speaking(), b, { type: "SUBMIT_SPEAKING", text: "", voiceRecorded: true });
    expect(validDiagnosticDraft(diagnosticPayload(voice, "", null, b), b)).toBe(false);
    const saved = diagnosticReducer(diagnosticReducer(speakingCheck(), b, { type: "MARK_SAVED", skill: "speaking" }), b, { type: "CONTINUE" });
    expect(validDiagnosticDraft(diagnosticPayload(saved, "", null, b), b)).toBe(false);
  });
});

describe("PER-01 a run with the listening part: every step resumes; an older three-part draft still resumes as it was", () => {
  const probe = b.listeningProbes![0]!;
  const q = (i: number) => probe.questions[i]!;
  const L = () => startDiagnostic(b, probe.lessonId);
  const lFeedback = () => b.reading.questions.reduce((s, x) => diagnosticReducer(s, b, { type: "ANSWER_READING", questionId: x.id, optionIndex: 0 }), L());
  const listening = () => diagnosticReducer(diagnosticReducer(lFeedback(), b, { type: "MARK_SAVED", skill: "reading" }), b, { type: "CONTINUE" });
  const heard = () => diagnosticReducer(listening(), b, { type: "LISTENING_STARTED" });
  const answered = () => probe.questions.reduce((s, x) => diagnosticReducer(s, b, { type: "ANSWER_LISTENING", questionId: x.id, optionIndex: 0 }), heard());
  const lWriting = () => diagnosticReducer(diagnosticReducer(answered(), b, { type: "MARK_SAVED", skill: "listening" }), b, { type: "CONTINUE" });
  const skipped = () => diagnosticReducer(listening(), b, { type: "SKIP_LISTENING" });
  const lSpeakingCheck = (from: DiagnosticSession) => {
    let s = diagnosticReducer(from, b, { type: "SUBMIT_WRITING", text: written });
    s = diagnosticReducer(diagnosticReducer(s, b, { type: "MARK_SAVED", skill: "writing" }), b, { type: "CONTINUE" });
    return diagnosticReducer(s, b, { type: "SUBMIT_SPEAKING", text: spoken, voiceRecorded: false });
  };
  it("PER-01 accepts every legitimate step of a listening run, incl. a skipped recording, and a pick only once the recording played", () => {
    const one = diagnosticReducer(heard(), b, { type: "ANSWER_LISTENING", questionId: q(0).id, optionIndex: 1 });
    for (const [session, input, pick] of [[L(), "", null], [lFeedback(), "", null], [listening(), "", null], [heard(), "", 0], [one, "", 2],
      [answered(), "", null], [lWriting(), written, null], [lSpeakingCheck(lWriting()), "", null], [skipped(), "", null], [lSpeakingCheck(skipped()), "", null]] as const)
      expect(validDiagnosticDraft(diagnosticPayload(session, input, pick, b), b), session.step).toBe(true);
    expect(validDiagnosticDraft(diagnosticPayload(listening(), "", 0, b), b)).toBe(false);          // no pick before the sound played
  });
  it("PER-01 refuses a forged listening part: unknown recording, answers ahead of the index, a skip after an answer, keys without saving, wrong fingerprint", () => {
    const h = heard(), p = diagnosticPayload(h, "", null, b);
    const one = diagnosticReducer(h, b, { type: "ANSWER_LISTENING", questionId: q(0).id, optionIndex: 1 });
    for (const fake of [
      { ...p, session: { ...h, listening: { ...h.listening!, lessonId: "not-a-probe" } } },
      { ...p, session: { ...h, listening: { ...h.listening!, answers: { [q(0).id]: 0 } } } },
      { ...p, session: { ...h, listening: { ...h.listening!, index: 1 } } },
      { ...p, session: { ...h, listening: { ...h.listening!, heard: false, index: 1, answers: { [q(0).id]: 0 } } } },
      { ...diagnosticPayload(one, "", null, b), session: { ...one, listening: { ...one.listening!, skipped: true }, step: "writing" } },
      { ...p, session: { ...h, step: "listening_feedback" } },
      { ...p, session: { ...h, listening: { ...h.listening!, extra: 1 } } },
      { ...p, session: { ...h, listening: null } },
      { ...diagnosticPayload(lWriting(), "", null, b), session: { ...lWriting(), saved: ["reading"] } },
      { ...p, contentFingerprint: diagnosticPayload(first(), "", null, b).contentFingerprint },           // a three-part fingerprint
    ]) expect(validDiagnosticDraft(fake, b)).toBe(false);
  });
  it("PER-01 a draft saved before the listening part existed (no `listening`, fingerprint without the candidates) resumes as the three-part run it was", () => {
    const legacyBaseline = { ...b, listeningProbes: undefined };
    for (const s of [first(), feedback(), writing(), writingCheck(), speaking(), speakingCheck()]) {
      const before = diagnosticPayload(s, "", null, legacyBaseline);                 // exactly as the older app stored it
      expect(validDiagnosticDraft(before, b), s.step).toBe(true);
      expect(before.contentFingerprint).toBe(diagnosticPayload(s, "", null, b).contentFingerprint);
    }
    expect(diagnosticReducer(feedback(), b, { type: "MARK_SAVED", skill: "reading" }).listening).toBeUndefined();
    expect(diagnosticReducer(diagnosticReducer(feedback(), b, { type: "MARK_SAVED", skill: "reading" }), b, { type: "CONTINUE" }).step).toBe("writing");
  });
});
