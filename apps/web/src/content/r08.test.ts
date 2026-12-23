import { describe, expect, it } from "vitest";
import { blankState, createR08Trial, type LearnerState } from "@hospodar/domain";
import { learnerR08Sentences, learnerR08Tasks, r08SentencesAll, r08TaskNow, r08UnitTask } from "./r08.ts";
import { showsDraft } from "./release.ts";

const task = learnerR08Tasks[0]!;
const state = (over: Partial<LearnerState>): LearnerState => ({ ...blankState(), ...over });
const attempt = (day: string, tag: string, firstCorrect = true) => ({ taskId: task.id, grammarTag: tag, firstAnswer: "x", firstCorrect, secondAnswer: "", repairCorrect: null, transferText: "y", transferScoring: "ungraded", skill: "grammar", completedAt: `${day}T10:00:00.000Z` }) as LearnerState["attempts"][number];
const card = (due: string) => ({ [task.id]: { stage: 3, due, reviews: 3, failures: 0, lastCorrect: true, lastReviewed: null } }) as unknown as LearnerState["cards"];

describe("new sentences of «Значення → форма» in the app (explicit-context-grammar, M3-09)", () => {
  it("every new sentence reaches learners proofread by itself, three for each task, and opens as a learner run", () => {
    expect(learnerR08Sentences.map(s => s.id)).toEqual(r08SentencesAll.map(s => s.id));
    for (const t of learnerR08Tasks) expect(learnerR08Sentences.filter(s => s.for_id === t.id), t.id).toHaveLength(3);
    for (const s of learnerR08Sentences) {
      expect(showsDraft(s.id), s.id).toBe(false);
      expect(createR08Trial(r08UnitTask(s.id)!).phase).toBe("meaning");
    }
  });
  it("the task opens with its own sentence first, the same one while it is being learnt, a new one a week later; a draft keeps the sentence it began with", () => {
    const now = new Date("2026-12-23T12:00:00");
    expect(r08TaskNow(task, state({}), null, now)).toBe(task);
    expect(r08TaskNow(task, state({ attempts: [attempt("2026-12-20", "r08 location m:ok")], cards: card("2026-12-23") }), null, now)).toBe(task);
    const week = state({ attempts: [attempt("2026-12-16", "r08 location m:ok")], cards: card("2026-12-23") });
    expect(r08TaskNow(task, week, null, now)).toMatchObject({ id: task.id, sentence_n: 1, semantic_relation: task.semantic_relation });
    expect(r08TaskNow(task, week, {}, now)).toBe(task);                                 // a draft from before this change: its own sentence
    expect(r08TaskNow(task, week, { n: 2 }, now).sentence_n).toBe(2);
    expect(r08UnitTask("r08-g-999")).toBeNull();
  });
});
