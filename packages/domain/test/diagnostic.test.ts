import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, diagnosticEvidence, diagnosticListeningRepeat, diagnosticReadingRepeat, diagnosticReducer, keepFirstAttempts, diagnosticSummary, diagnosticView, skillSummary,
  diagnosticProbesUsed, listeningProbeFor, startDiagnostic, validateBaseline, DiagnosticError, type DiagnosticBaseline, type DiagnosticEvent, type DiagnosticListeningProbe,
  type DiagnosticSession } from "../src/index.ts";

const B: DiagnosticBaseline = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/diagnostics/baseline-v1.json", import.meta.url), "utf8"));
const step = (s: DiagnosticSession, e: DiagnosticEvent) => diagnosticReducer(s, B, e);
const run = (events: DiagnosticEvent[], s = startDiagnostic(B)) => events.reduce(step, s);
const readAll = (pick: (i: number) => number): DiagnosticEvent[] =>
  B.reading.questions.map((q, i) => ({ type: "ANSWER_READING", questionId: q.id, optionIndex: pick(i) }));
const W = "Hei! Haluaisin tietää lisää kurssista. Puhun suomea vähän.";

describe("starting diagnostic (UX-06, R04: productive skills ungraded)", () => {
  it("real baseline is valid and not official exam content", () => {
    expect(validateBaseline(B)).toBe(true);
    expect(validateBaseline({ ...B, is_official_exam_content: true })).toBe(false);
  });
  it("reading: no key or explanation before every answer is frozen; first answer cannot change", () => {
    const s = startDiagnostic(B);
    const v = diagnosticView(s, B);
    expect(v.reading).toBeNull();
    expect(JSON.stringify(v)).not.toContain("explanation_uk");
    expect(JSON.stringify(v.question)).not.toContain("correct_index");
    const s1 = step(s, { type: "ANSWER_READING", questionId: B.reading.questions[0]!.id, optionIndex: 0 });
    expect(() => step(s1, { type: "ANSWER_READING", questionId: B.reading.questions[0]!.id, optionIndex: 1 })).toThrow(DiagnosticError);
    const fb = run(readAll(i => B.reading.questions[i]!.correct_index), s);
    expect(diagnosticView(fb, B).reading!.every(r => r.isCorrect && r.explanation_uk)).toBe(true);
  });
  it("cannot move on before the step's evidence is persisted (fail closed)", () => {
    const fb = run(readAll(() => 0));
    expect(diagnosticView(fb, B).mustSave).toBe("reading");
    expect(() => step(fb, { type: "CONTINUE" })).toThrow(/Persist/);
    expect(step(step(fb, { type: "MARK_SAVED", skill: "reading" }), { type: "CONTINUE" }).step).toBe("writing");
  });
  it("writing needs ≥20 chars; is stored ungraded with self-check as self-report, never `correct`", () => {
    const w = run([...readAll(() => 0), { type: "MARK_SAVED", skill: "reading" }, { type: "CONTINUE" }]);
    expect(() => step(w, { type: "SUBMIT_WRITING", text: "Hei" })).toThrow(/20/);
    const c = run([{ type: "SUBMIT_WRITING", text: W }, { type: "SELF_CHECK", points: [0, 0, 2, 9] }], w);
    expect(c.writingChecked).toEqual([0, 2]);
    const [ev] = diagnosticEvidence(c, B, "writing");
    expect(ev).toEqual({ skill: "writing", taskId: "d-w1", status: "ungraded", response: `[self-check 2/3] ${W}` });
    expect("correct" in ev!).toBe(false);
    expect(() => addDiagnostic(blankState(), { ...ev!, status: "scored", correct: true } as never)).toThrow();
  });
  it("speaking accepts a text plan or a session-only voice flag; empty is refused; audio is never in evidence", () => {
    const sp = run([...readAll(() => 0), { type: "MARK_SAVED", skill: "reading" }, { type: "CONTINUE" },
      { type: "SUBMIT_WRITING", text: W }, { type: "MARK_SAVED", skill: "writing" }, { type: "CONTINUE" }]);
    expect(sp.step).toBe("speaking");
    expect(() => step(sp, { type: "SUBMIT_SPEAKING", text: "  ", voiceRecorded: false })).toThrow(DiagnosticError);
    const voiced = step(sp, { type: "SUBMIT_SPEAKING", text: "", voiceRecorded: true });
    expect(diagnosticEvidence(voiced, B, "speaking")[0]).toMatchObject({ status: "ungraded", response: "[self-check 0/4] Voice recorded this session (not retained)." });
  });
  it("summary: counts and next steps, no percentage or level; skillSummary keeps productive skills ungraded", () => {
    const s = run([...readAll(i => i === 0 ? B.reading.questions[0]!.correct_index : (B.reading.questions[i]!.correct_index + 1) % 3),
      { type: "MARK_SAVED", skill: "reading" }, { type: "CONTINUE" },
      { type: "SUBMIT_WRITING", text: W }, { type: "SELF_CHECK", points: [0, 1, 2] }, { type: "MARK_SAVED", skill: "writing" }, { type: "CONTINUE" },
      { type: "SUBMIT_SPEAKING", text: "Valitettavasti en pääse torstaina.", voiceRecorded: false }, { type: "SELF_CHECK", points: [0] },
      { type: "MARK_SAVED", skill: "speaking" }, { type: "CONTINUE" }]);
    const sum = diagnosticSummary(s, B);
    expect(sum.reading).toEqual({ correct: 1, total: 2, tooFewForConclusion: true });
    expect(sum.writingMissing_fi).toEqual([]);
    expect(sum.speakingMissing_fi).toHaveLength(3);
    expect(sum.next).toEqual(["reading_detail", "speaking_points", "listening_missions", "grammar_in_context"]);
    expect(JSON.stringify(sum)).not.toMatch(/%|B1|YKI|level|cefr/i);
    let st = blankState();
    for (const k of ["reading", "writing", "speaking"] as const) for (const ev of diagnosticEvidence(s, B, k)) st = addDiagnostic(st, ev);
    expect(skillSummary(st)).toMatchObject({ reading: { scored: 2, correct: 1 }, writing: { scored: 0, ungraded: 1 }, speaking: { scored: 0, ungraded: 1 } });
  });
});

describe("diagnostic «ще раз» (LE-01): reading questions answered in an earlier run are practice, not new first answers", () => {
  const save = (st: ReturnType<typeof blankState>, s: DiagnosticSession) => {
    for (const e of keepFirstAttempts(st, diagnosticEvidence(s, B, "reading"))) st = addDiagnostic(st, e);
    return st;
  };
  const readingDone = () => run(readAll(i => B.reading.questions[i]!.correct_index));
  it("the first run is no repeat at any step; after its reading is saved its own answers do not make it one", () => {
    const fb = readingDone();
    expect(diagnosticReadingRepeat(blankState(), startDiagnostic(B), B)).toBe(false);
    expect(diagnosticReadingRepeat(blankState(), fb, B)).toBe(false);
    const saved = save(blankState(), fb);
    expect(saved.diagnostics.filter(d => d.status === "scored")).toHaveLength(B.reading.questions.length);
    expect(diagnosticReadingRepeat(saved, { step: "writing" }, B)).toBe(false);                     // this run's own first answers
    expect(diagnosticReadingRepeat(saved, { step: "summary" }, B)).toBe(false);
  });
  it("a second run is a repeat from its first question to its summary, and its answers are stored as ungraded repeats", () => {
    const once = save(blankState(), readingDone());
    expect(diagnosticReadingRepeat(once, startDiagnostic(B), B)).toBe(true);
    const twice = save(once, readingDone());
    expect(twice.diagnostics.filter(d => d.status === "scored")).toHaveLength(B.reading.questions.length);
    expect(twice.diagnostics.slice(-B.reading.questions.length).every(d => d.status === "ungraded" && d.response.startsWith("[repeat:"))).toBe(true);
    expect(diagnosticReadingRepeat(twice, { step: "writing" }, B)).toBe(true);
    expect(diagnosticReadingRepeat(twice, { step: "summary" }, B)).toBe(true);
    expect(skillSummary(twice).reading).toMatchObject({ scored: B.reading.questions.length, correct: B.reading.questions.length });
  });
  it("an earlier run known only from the archive still makes the next run a repeat", () => {
    const archived = { ...blankState(), archivedDiagnosticIds: [B.reading.questions[0]!.id] };
    expect(diagnosticReadingRepeat(archived, startDiagnostic(B), B)).toBe(true);
  });
});

describe("PER-01 listening in the starting diagnostic: a recorded lesson the learner has not met", () => {
  // Test data only (two made-up lessons); the app takes real LEARN lessons by id (apps/web/src/content/diagnostic.ts).
  const probe = (lessonId: string): DiagnosticListeningProbe => ({ lessonId, title_fi: `Äänite ${lessonId}`, questions: [
    { id: `${lessonId}-q1`, prompt_fi: "Mitä tapahtui?", options: ["A", "B", "C"], correct_index: 1, explanation_uk: "Пояснення 1" },
    { id: `${lessonId}-q2`, prompt_fi: "Miksi?", options: ["X", "Y"], correct_index: 0 },
  ] });
  const BL: DiagnosticBaseline = { ...B, listeningProbes: [probe("lesson-a"), probe("lesson-b")] };
  const stepL = (s: DiagnosticSession, e: DiagnosticEvent) => diagnosticReducer(s, BL, e);
  const runL = (events: DiagnosticEvent[], s = startDiagnostic(BL, "lesson-a")) => events.reduce(stepL, s);
  const readingSaved: DiagnosticEvent[] = [...readAll(() => 0), { type: "MARK_SAVED", skill: "reading" }, { type: "CONTINUE" }];

  it("PER-01 reading → listening → writing; the questions open only once the recording really plays; a first answer is frozen; keys only after every answer; scored under the lesson's own question ids", () => {
    const l = runL(readingSaved);
    expect(l.step).toBe("listening");
    const v = diagnosticView(l, BL);
    expect(v).toMatchObject({ stepNumber: 2, stepCount: 5, withListening: true });
    expect(v.listening).toMatchObject({ lessonId: "lesson-a", heard: false, canSkip: true, feedback: null });
    expect(JSON.stringify(v.listening)).not.toMatch(/correct_index|explanation_uk|Пояснення/);
    expect(() => stepL(l, { type: "ANSWER_LISTENING", questionId: "lesson-a-q1", optionIndex: 1 })).toThrow(/Start the recording/);
    const heard = stepL(l, { type: "LISTENING_STARTED" });
    const one = stepL(heard, { type: "ANSWER_LISTENING", questionId: "lesson-a-q1", optionIndex: 2 });              // wrong on purpose
    expect(() => stepL(one, { type: "ANSWER_LISTENING", questionId: "lesson-a-q1", optionIndex: 1 })).toThrow(DiagnosticError);
    expect(diagnosticView(one, BL).listening).toMatchObject({ canSkip: false, feedback: null });
    expect(() => stepL(one, { type: "SKIP_LISTENING" })).toThrow(DiagnosticError);                                    // never throws away a first answer
    const fb = stepL(one, { type: "ANSWER_LISTENING", questionId: "lesson-a-q2", optionIndex: 0 });
    expect(fb.step).toBe("listening_feedback");
    expect(diagnosticView(fb, BL).listening!.feedback).toEqual([
      { id: "lesson-a-q1", prompt_fi: "Mitä tapahtui?", key_fi: "B", chosen_fi: "C", isCorrect: false, explanation_uk: "Пояснення 1" },
      { id: "lesson-a-q2", prompt_fi: "Miksi?", key_fi: "X", chosen_fi: "X", isCorrect: true, explanation_uk: null }]);
    expect(diagnosticView(fb, BL).mustSave).toBe("listening");
    expect(() => stepL(fb, { type: "CONTINUE" })).toThrow(/Persist/);
    expect(diagnosticEvidence(fb, BL, "listening")).toEqual([
      { skill: "listening", taskId: "lesson-a-q1", status: "scored", correct: false, response: "diagnostic:2" },
      { skill: "listening", taskId: "lesson-a-q2", status: "scored", correct: true, response: "diagnostic:0" }]);
    const w = runL([{ type: "MARK_SAVED", skill: "listening" }, { type: "CONTINUE" }], fb);
    expect(w.step).toBe("writing");
    expect(diagnosticView(w, BL)).toMatchObject({ stepNumber: 3, stepCount: 5 });
  });

  it("a recording that cannot play may be skipped before the first answer only: nothing is stored and the summary says listening was not probed", () => {
    const skipped = runL([...readingSaved, { type: "SKIP_LISTENING" }]);
    expect(skipped.step).toBe("writing");
    expect(() => diagnosticEvidence(skipped, BL, "listening")).toThrow(DiagnosticError);
    const done = runL([{ type: "SUBMIT_WRITING", text: W }, { type: "MARK_SAVED", skill: "writing" }, { type: "CONTINUE" },
      { type: "SUBMIT_SPEAKING", text: "Sopisiko perjantai?", voiceRecorded: false }, { type: "MARK_SAVED", skill: "speaking" }, { type: "CONTINUE" }], skipped);
    const sum = diagnosticSummary(done, BL);
    expect(sum.listening).toEqual({ skipped: true, title_fi: "Äänite lesson-a" });
    expect(sum.next).toContain("listening_missions");
    expect(diagnosticListeningRepeat(blankState(), done, BL)).toBe(false);
  });

  it("the summary counts the listening first answers beside reading — no percentage or level — and names a next step", () => {
    const answers = (a: number, b: number): DiagnosticEvent[] => [...readingSaved, { type: "LISTENING_STARTED" },
      { type: "ANSWER_LISTENING", questionId: "lesson-a-q1", optionIndex: a }, { type: "ANSWER_LISTENING", questionId: "lesson-a-q2", optionIndex: b },
      { type: "MARK_SAVED", skill: "listening" }, { type: "CONTINUE" }, { type: "SUBMIT_WRITING", text: W }, { type: "SELF_CHECK", points: [0, 1, 2] },
      { type: "MARK_SAVED", skill: "writing" }, { type: "CONTINUE" }, { type: "SUBMIT_SPEAKING", text: "Sopisiko perjantai?", voiceRecorded: false },
      { type: "SELF_CHECK", points: [0, 1, 2, 3] }, { type: "MARK_SAVED", skill: "speaking" }, { type: "CONTINUE" }];
    const missed = diagnosticSummary(runL(answers(0, 0)), BL);
    expect(missed.listening).toEqual({ skipped: false, title_fi: "Äänite lesson-a", correct: 1, total: 2, tooFewForConclusion: true });
    expect(missed.next).toEqual(["reading_detail", "listening_detail", "grammar_in_context"]);
    const right = diagnosticSummary(runL(answers(1, 0)), BL);
    expect(right.listening).toMatchObject({ correct: 2, total: 2 });
    expect(right.next).toEqual(["reading_detail", "listening_next", "grammar_in_context"]);
    expect(JSON.stringify(right)).not.toMatch(/%|B1|YKI|level|cefr/i);
  });

  it("each run plays the first recording the learner has not met (recent, archive or a delayed check); when all are known the run has no listening part — a replay measures nothing", () => {
    expect(listeningProbeFor(blankState(), BL)).toBe("lesson-a");
    expect(listeningProbeFor(blankState(), B)).toBeNull();                                                          // no recorded probe: no listening part
    expect(diagnosticProbesUsed(blankState(), B)).toBe(false);
    const metA = addDiagnostic(blankState(), { skill: "listening", taskId: "lesson-a-q2", status: "scored", correct: true });
    expect(listeningProbeFor(metA, BL)).toBe("lesson-b");
    expect(listeningProbeFor({ ...blankState(), archivedDiagnosticIds: ["lesson-a-q1"] }, BL)).toBe("lesson-b");
    expect(listeningProbeFor(addDiagnostic(blankState(), { skill: "listening", taskId: "d7-lesson-a-q1", status: "scored", correct: false }), BL)).toBe("lesson-b");
    const both = { ...blankState(), archivedDiagnosticIds: ["lesson-a-q1", "lesson-b-q1"] };
    expect(listeningProbeFor(both, BL)).toBeNull();
    expect(diagnosticProbesUsed(both, BL)).toBe(true);
    expect(startDiagnostic(BL, listeningProbeFor(both, BL)).listening).toBeUndefined();
  });
  it("a recording answered elsewhere while the run was open (another tab) is stored as a repeat, said so — never a second first answer", () => {
    const fb = runL([...readingSaved, { type: "LISTENING_STARTED" }, { type: "ANSWER_LISTENING", questionId: "lesson-a-q1", optionIndex: 1 },
      { type: "ANSWER_LISTENING", questionId: "lesson-a-q2", optionIndex: 0 }]);
    const meanwhile = addDiagnostic(blankState(), { skill: "listening", taskId: "lesson-a-q1", status: "scored", correct: false });
    expect(diagnosticListeningRepeat(meanwhile, fb, BL)).toBe(true);
    let st = meanwhile;
    for (const e of keepFirstAttempts(st, diagnosticEvidence(fb, BL, "listening"))) st = addDiagnostic(st, e);
    expect(st.diagnostics.filter(d => d.taskId === "lesson-a-q1").map(d => d.status)).toEqual(["scored", "ungraded"]);
    expect(st.diagnostics.find(d => d.taskId === "lesson-a-q2")).toMatchObject({ status: "scored", correct: true, response: "diagnostic:0" });
    expect(diagnosticListeningRepeat(blankState(), fb, BL)).toBe(false);
  });

  it("a run started without the probe (an older draft) stays a four-step run without listening to the end", () => {
    const old = startDiagnostic(BL);                                                                                  // no probe id: no listening part
    expect(old.listening).toBeUndefined();
    const w = runL(readingSaved, old);
    expect(w.step).toBe("writing");
    expect(diagnosticView(w, BL)).toMatchObject({ stepNumber: 2, stepCount: 4, withListening: false, listening: null });
    expect(() => stepL(w, { type: "LISTENING_STARTED" })).toThrow(DiagnosticError);
    expect(startDiagnostic(BL, "unknown-lesson").listening).toBeUndefined();
  });

  it("a baseline with a broken or duplicate probe is invalid", () => {
    expect(validateBaseline(BL)).toBe(true);
    expect(validateBaseline({ ...BL, listeningProbes: [probe("x"), probe("x")] })).toBe(false);
    expect(validateBaseline({ ...BL, listeningProbes: [{ ...probe("x"), questions: [] }] })).toBe(false);
    expect(validateBaseline({ ...BL, listeningProbes: [{ ...probe("x"), questions: [{ id: "q", prompt_fi: "?", options: ["A"], correct_index: 0 }] }] })).toBe(false);
  });
});
