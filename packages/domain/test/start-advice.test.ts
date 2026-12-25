import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as d from "../src/index.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../../../learning/exercises/b1/${p}`, import.meta.url), "utf8"));
interface Stored { id: string; pack: d.StartPackId; title_fi: string; text_fi: string; segments_fi: string[]; questions: { id: string; prompt_fi: string; options_fi: string[]; correct_index: number; why_uk: string }[] }
const file: { texts: Stored[]; lessons: Stored[] } = read("diagnostics/start-step-v1.json");
const qs = (s: Stored) => s.questions.map(q => ({ id: q.id, prompt_fi: q.prompt_fi, options: q.options_fi, correct_index: q.correct_index, explanation_uk: q.why_uk }));
const packs: d.StartPack[] = file.texts.map(t => { const l = file.lessons.find(x => x.pack === t.pack)!; return { id: t.pack, text: { ...t, questions: qs(t) }, recording: { id: l.id, title_fi: l.title_fi, questions: qs(l) } }; });
const three = (id: string) => [1, 2, 3].map(n => ({ id: `${id}${n}`, prompt_fi: "Mitä?", options: ["a", "b", "c"], correct_index: 0, explanation_uk: "Так." }));
const baseline = { reading: { id: "r", title_fi: "T", text_fi: "T", questions: three("d-r") }, listeningProbes: [{ id: "p", questions: three("d-l") }, { id: "p2", questions: three("d-m") }] } as unknown as d.DiagnosticBaseline;

const answer = (s: d.LearnerState, id: string, right: boolean) => d.addDiagnostic(s, { skill: "reading", taskId: id, status: "scored", correct: right, response: right ? "0" : "1" });
/** First answers: how many of three were right in each part. */
function learner(parts: Record<string, number>, state = d.blankState()): d.LearnerState {
  for (const [id, right] of Object.entries(parts)) for (const n of [1, 2, 3]) state = answer(state, `${id}${n}`, n <= right);
  return state;
}
const advice = (parts: Record<string, number>) => d.startAdvice(learner(parts), baseline, packs);

describe("RANGE-01 PER-01 where to start the course: advice from first answers", () => {
  it("suggests nothing before the diagnostic, B1 from a middling result, and offers a second step only where it would tell more", () => {
    expect(advice({})).toBeNull();
    expect(d.startAdvice(answer(d.blankState(), "d-r1", true), baseline, packs), "one question is not the part").toBeNull();
    expect(advice({ "d-r": 2, "d-l": 2 })).toEqual({ stage: "b1", first: { right: 4, of: 6, listening: true }, pack: null, second: null });
    expect(advice({ "d-r": 1, "d-l": 1 })).toMatchObject({ stage: "a22", pack: "lower", second: null });
    expect(advice({ "d-r": 3, "d-l": 2 })).toMatchObject({ stage: "b1plus", pack: "upper", second: null });
    expect(advice({ "d-r": 3 }), "three answers are too few to go above B1").toMatchObject({ stage: "b1", first: { listening: false }, pack: "upper" });
    expect(advice({ "d-r": 1, "d-m": 3 }), "the listening the learner had, whichever recording it was").toMatchObject({ stage: "b1", first: { right: 4, of: 6 } });
  });

  it("the second step moves the advice to the shortest or the hardest materials only on its own first answers", () => {
    const low = { "d-r": 1, "d-l": 0 }, high = { "d-r": 3, "d-l": 3 };
    expect(advice({ ...low, "start-lower-r": 0, "start-lower-l": 2 })).toMatchObject({ stage: "a13", second: { right: 2, of: 6, listening: true } });
    expect(advice({ ...low, "start-lower-r": 2, "start-lower-l": 1 })).toMatchObject({ stage: "a22" });
    expect(advice({ ...low, "start-lower-r": 1 }), "the text alone, when no recording could play").toMatchObject({ stage: "a13", second: { of: 3, listening: false } });
    expect(advice({ ...high, "start-upper-r": 3, "start-upper-l": 2 })).toMatchObject({ stage: "b21" });
    expect(advice({ ...high, "start-upper-r": 2, "start-upper-l": 2 })).toMatchObject({ stage: "b1plus" });
    expect(advice({ ...low, "start-upper-r": 3, "start-upper-l": 3 }), "answers of the other pack count for nothing").toMatchObject({ stage: "a22", second: null });
  });

  it("counts first answers only: a later try does not change the advice, and an outcome that is no longer known gives none", () => {
    const first = learner({ "d-r": 1, "d-l": 1 });
    expect(d.startAdvice(learner({ "d-r": 3, "d-l": 3 }, first), baseline, packs)).toMatchObject({ stage: "a22", first: { right: 2 } });
    expect(d.startAdvice({ ...first, archivedDiagnosticIds: ["d-r1"], archivedFirstDiagnostics: [] }, baseline, packs)).toBeNull();
  });

  it("goes on from the first unanswered question, text first, and ends when all six are answered", () => {
    const lower = packs.find(p => p.id === "lower")!;
    expect(d.startQuestion(lower, d.blankState())).toMatchObject({ part: "reading", at: 0, of: 3 });
    const two = answer(answer(d.blankState(), "start-lower-r1", true), "start-lower-r2", false);
    expect(d.startQuestion(lower, two)!.question.id).toBe("start-lower-r3");
    expect(d.startQuestion(lower, learner({ "start-lower-r": 1 }))).toMatchObject({ part: "listening", at: 0 });
    expect(d.startQuestion(lower, learner({ "start-lower-r": 1, "start-lower-l": 1 }))).toBeNull();
  });

  it("the two stored packs are whole, and the easier one is shorter than the harder one", () => {
    expect(d.validateStartPacks(packs)).toBe(true);
    expect(packs.map(p => p.id)).toEqual([...d.START_PACK_IDS]);
    expect(d.validateStartPacks([{ ...packs[0]!, text: { ...packs[0]!.text, questions: packs[0]!.text.questions.slice(1) } }])).toBe(false);
    const n = (s: string) => s.split(/\s+/).length, len = (id: string) => n(file.texts.find(t => t.pack === id)!.text_fi) + n(file.lessons.find(l => l.pack === id)!.segments_fi.join(" "));
    expect(len("lower")).toBeLessThan(len("upper"));
  });
});
