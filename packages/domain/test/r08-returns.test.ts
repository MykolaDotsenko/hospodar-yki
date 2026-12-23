import { describe, expect, it } from "vitest";
import { advanceR08, blankState, completeMission, createR08Trial, R08_CHOICES, r08Draft, r08MeaningOf, r08MissionResult, r08SameMeaning, r08SeenSentence, r08SentenceNow, r08SentenceOf, r08WithSentence, restoreR08Draft,
  validateR08Sentence, validateR08Task, type LearnerState, type R08NewSentence, type R08Task } from "../src/index.ts";
import base from "../../../learning/exercises/b1/grammar/r08-meaning-stems-original-drafts.json";
import later from "../../../learning/exercises/b1/grammar/r08-new-sentences-v1.json";

const tasks = base.exercises as unknown as R08Task[], sentences = later.items as unknown as R08NewSentence[];
const task = tasks[0]!, own = sentences.filter(s => s.for_id === task.id);
const at = (day: string) => new Date(`${day}T10:00:00`);
/** One finished run on the given day with the sentence the return asks for; `right` is the first form. */
function run(state: LearnerState, day: string, right = true): { state: LearnerState; n: number } {
  const t = r08WithSentence(task, r08SentenceNow(task, sentences, state.attempts, state.cards[task.id], at(day)));
  let s = createR08Trial(t, { reviewerPreview: true });
  s = advanceR08(s, t, { type: "CHOOSE_MEANING", choice: t.semantic_relation });
  s = advanceR08(s, t, { type: "SUBMIT_FORM", answer: right ? t.answer_fi : "väärä" });
  if (!right) s = advanceR08(s, t, { type: "SKIP_REPAIR" });
  s = advanceR08(advanceR08(s, t, { type: "CONTINUE" }), t, { type: "SUBMIT_TRANSFER", answer: "Oma lause." });
  return { state: completeMission(state, r08MissionResult({ ...s, preview: false }, { ...t, review_status: "approved_S2", answerKeyReviewed: true } as R08Task), at(day)), n: t.sentence_n ?? 0 };
}

describe("«Значення → форма» on a new sentence (explicit-context-grammar, spaced-retrieval; M3-04, M3-09)", () => {
  it("every task has three valid new sentences with a word its own sentence does not use, and no sentence stands twice", () => {
    for (const t of tasks) {
      const mine = sentences.filter(s => s.for_id === t.id);
      expect(mine.map(s => s.n), t.id).toEqual([1, 2, 3]);
      for (const s of mine) { expect(validateR08Sentence(s, t), s.id).toBe(true); expect(R08_CHOICES).toContain(r08WithSentence(t, s).semantic_relation); }
      expect(new Set([t, ...mine].map(s => s.lemma_fi)).size, t.id).toBe(4);
    }
    const prompts = [...tasks, ...sentences].map(s => s.prompt_fi);
    expect(new Set(prompts).size).toBe(prompts.length);
  });
  it("neither the question nor the own-text prompt gives the form away, and no listed wrong form is a key", () => {
    for (const s of sentences) {
      const keys = [s.answer_fi, ...s.accepted_alternatives_fi].map(k => k.toLowerCase());
      for (const k of keys) expect(`${s.semantic_question_uk} ${s.transfer_prompt_uk} ${s.prompt_fi}`.toLowerCase(), s.id).not.toContain(k);
      for (const w of s.known_wrong_forms ?? []) expect(keys, `${s.id} ${w.form}`).not.toContain(w.form.toLowerCase());
    }
  });
  it("the same sentence the next day and three days later; seven, fourteen and thirty days later a word not met before", () => {
    let state = blankState();
    const seen: number[] = [];
    for (const day of ["2026-12-01", "2026-12-02", "2026-12-05", "2026-12-12", "2026-12-26", "2027-01-25"]) {
      expect(day === "2026-12-01" ? "2026-12-01" : state.cards[task.id]!.due).toBe(day);          // the unbroken 1/3/7/14/30 schedule
      const r = run(state, day); state = r.state; seen.push(r.n);
    }
    expect(seen).toEqual([0, 0, 0, 1, 2, 3]);
    expect(state.attempts.map(a => r08SentenceOf(a.grammarTag))).toEqual(seen);
    expect(run(state, "2027-02-24").n).toBe(1);                                                   // all met: the one not seen for longest
  });
  it("a new sentence whose form was wrong comes back until its first form is right; a task opened before its day keeps its sentence", () => {
    let state = blankState();
    for (const day of ["2026-12-01", "2026-12-02", "2026-12-05"]) state = run(state, day).state;
    expect(r08SentenceNow(task, sentences, state.attempts, state.cards[task.id], at("2026-12-11"))).toBeNull();
    const wrong = run(state, "2026-12-12", false); expect(wrong.n).toBe(1);
    const next = run(wrong.state, "2026-12-13"); expect(next.n).toBe(1);
    expect(r08SeenSentence(task, 1, state.attempts)).toBe(false);
    expect(r08SeenSentence(task, 1, wrong.state.attempts)).toBe(true);
    expect(run(wrong.state, "2027-01-20").n).toBe(1);                                             // however long the pause
  });
  it("a run whose record left the stored history was long ago: a new sentence when due; a task never done starts with its own", () => {
    expect(r08SentenceNow(task, sentences, [], undefined, at("2026-12-12"))).toBeNull();
    expect(r08SentenceNow(task, sentences, [], { reviews: 4, due: "2026-12-12" }, at("2026-12-12"))?.n).toBe(1);
    expect(r08SentenceNow(task, [], run(blankState(), "2026-12-01").state.attempts, undefined, at("2027-02-01"))).toBeNull();
  });
  it("the record keeps the task's id and names the sentence; the meaning is still read from it", () => {
    let state = blankState();
    for (const day of ["2026-12-01", "2026-12-02", "2026-12-05", "2026-12-12"]) state = run(state, day).state;
    expect(state.attempts.at(-1)).toMatchObject({ taskId: task.id, grammarTag: "r08 location m:ok n:1", firstAnswer: own[0]!.answer_fi, firstCorrect: true });
    expect(r08MeaningOf("r08 location m:ok n:1")).toEqual({ relation: "location", meaning: "ok" });
    expect([r08SentenceOf("r08 location m:ok"), r08SentenceOf("r08 location m:ok n:3"), r08SentenceOf("st run w:4/6 s:1"), r08MeaningOf("r08 location m:ok n:x")]).toEqual([0, 3, 0, null]);
    expect(r08SameMeaning(task, sentences, state.attempts, 2).map(x => x.formFi)).toEqual([task.answer_fi, own[0]!.answer_fi]);
    expect(r08SameMeaning(task, sentences, state.attempts, 1).map(x => x.n)).toEqual([0]);          // never a sentence not answered yet
  });
  it("the task's own proofreading never covers its new sentence", () => {
    const { editor_check: _gone, ...plain } = own[0] as R08NewSentence & { editor_check?: unknown };
    expect(validateR08Task(task, { requireApproved: true })).toBe(true);
    expect(validateR08Task(r08WithSentence(task, plain as R08NewSentence), { requireApproved: true })).toBe(false);
    expect(() => r08WithSentence(tasks[1]!, own[0]!)).toThrow(/another/);
  });
  it("an unfinished run is restored only into the sentence it was written for", () => {
    const approved = { ...r08WithSentence(task, own[0]!), review_status: "approved_S2", answerKeyReviewed: true } as R08Task, plain = { ...task, review_status: "approved_S2", answerKeyReviewed: true } as R08Task;
    const d = r08Draft(approved, [{ type: "CHOOSE_MEANING", choice: "location" }], "jää", at("2026-12-12"))!;
    expect(d.n).toBe(1);
    expect(restoreR08Draft(d, approved)?.draft).toMatchObject({ n: 1, value: "jää" });
    expect(restoreR08Draft(d, plain)).toBeNull();
    expect(restoreR08Draft({ ...d, n: undefined }, approved)).toBeNull();
  });
});
