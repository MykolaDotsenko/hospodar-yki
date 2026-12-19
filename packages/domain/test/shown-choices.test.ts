import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildItems, clockCard, listeningReducer, listeningView, practiceReducer, practiceView, shownChoices, shuffleOptions, skillCheckView, startListening,
  startPractice, startSkillCheck, tenseCard, type ListeningLesson, type SkillCheckItem,
} from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const json = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const longListening: ListeningLesson[] = json("learning/exercises/b1/audio-long/lessons.json").lessons;
const tenses = json("learning/exercises/grammar/tenses/lessons.json");
const clock = json("learning/exercises/grammar/time-and-clock/lessons.json");

type Keyed = { id: string; options: string[]; key: number };
const listeningKeyed: Keyed[] = longListening.flatMap(l => l.questions.map(q => ({ id: q.id, options: q.options_fi, key: q.correct_index })));
const choiceKeyed = (items: { id: string; choices?: string[]; answer: string | null }[]): Keyed[] =>
  items.flatMap(i => i.choices && i.answer ? [{ id: i.id, options: i.choices, key: i.choices.indexOf(i.answer) }] : []);
const banks: [string, Keyed[]][] = [
  ["long listening", listeningKeyed],
  ["tenses", choiceKeyed(tenses.exercises)],
  ["clock", choiceKeyed(clock.exercises)],
];
const shownFirst = (b: Keyed[]) => b.filter(q => shownChoices(q.id, q.options)[0]!.index === q.key).length;

describe("keyed choices are shown in a per-question order, not the file order (first-try evidence validity, UIO-04)", () => {
  it("the authored banks put the key first; as shown, «always the first one» is right in at most half of the questions", () => {
    for (const [name, bank] of banks) {
      const fileFirst = bank.filter(q => q.key === 0).length;
      expect(fileFirst / bank.length, `${name}: the file bias this guards against`).toBeGreaterThanOrEqual(0.75);
      expect(shownFirst(bank) / bank.length, `${name}: key shown first`).toBeLessThanOrEqual(0.5);
    }
    // Across all three banks, the key is not shown in one fixed place.
    const all = banks.flatMap(([, b]) => b);
    expect(new Set(all.map(q => shownChoices(q.id, q.options).findIndex(c => c.index === q.key))).size).toBeGreaterThanOrEqual(2);
  });

  it("every option is shown exactly once with its own text; the order is fixed per id; Oikein / Väärin keep their place", () => {
    for (const q of banks.flatMap(([, b]) => b)) {
      const shown = shownChoices(q.id, q.options);
      expect(shown.map(c => c.index).sort()).toEqual(q.options.map((_, i) => i));
      shown.forEach(c => expect(c.text_fi).toBe(q.options[c.index]));
      expect(shownChoices(q.id, q.options)).toEqual(shown);
    }
    expect(shownChoices("any", ["Oikein", "Väärin"]).map(c => c.text_fi)).toEqual(["Oikein", "Väärin"]);
    // The content-space shuffle of the human stories is unchanged (their drafts' fingerprints depend on it).
    expect(shuffleOptions("x", ["a", "b", "c"], 2)).toEqual(shuffleOptions("x", ["a", "b", "c"], 2));
  });

  it("listening: the answer keeps the option's place in the file — choosing the key's text is right wherever it is shown", () => {
    const lesson = longListening[0]!;
    let s = listeningReducer(listeningReducer(listeningReducer(startListening(lesson), lesson, { type: "SKIP_PREDICTION" }), lesson, { type: "AUDIO_STARTED" }), lesson, { type: "BEGIN_QUESTIONS" });
    const firstShown: number[] = [];
    for (const q of lesson.questions) {
      const v = listeningView(s, lesson);
      expect(v.question!.choices.map(c => c.text_fi).sort()).toEqual([...q.options_fi].sort());
      firstShown.push(v.question!.choices[0]!.index);
      const key = v.question!.choices.find(c => c.text_fi === q.options_fi[q.correct_index])!;
      s = listeningReducer(s, lesson, { type: "ANSWER", questionId: q.id, optionIndex: key.index });
    }
    expect(s.answers).toEqual(Object.fromEntries(lesson.questions.map(q => [q.id, q.correct_index])));  // file indexes
    expect(listeningView(s, lesson).results!.every(r => r.isCorrect)).toBe(true);
    expect(firstShown.some(i => i !== 0)).toBe(true);
  });

  it("practice and delayed checks show the same per-id order; the stored answer is the file index", () => {
    const item = clock.exercises[0];
    const card = clockCard(item, clock.examples?.[0] ?? null, null)!;
    const v = practiceView(startPractice(card), card);
    expect(v.choices).toEqual(shownChoices(card.id, card.choice!.options_fi));
    const keyIndex = card.choice!.correct_index;
    const after = practiceReducer(startPractice(card), card, { type: "ANSWER", value: String(keyIndex) });
    expect(practiceView(after, card).first).toBe(item.answer);
    const ex = tenses.exercises[0];
    const tc = tenseCard(ex, tenses.lessons.find((l: { tense: string }) => l.tense === ex.tense), null);
    if (tc) expect(practiceView(startPractice(tc), tc).choices!.map(c => c.text_fi).sort()).toEqual([...tc.choice!.options_fi].sort());

    const check: SkillCheckItem = { kind: "objective", item: { id: "c1", title_fi: "T", text_fi: "x", questions: [
      { id: "c1-q1", type: "single_choice", prompt_fi: "P", options_fi: ["a", "b", "c"], correct_index: 0 },
      { id: "c1-q2", type: "true_false", prompt_fi: "P2", answer: true },
    ] } };
    const sv = skillCheckView(startSkillCheck("reading", 7, check), check);
    expect(sv.question!.choices).toEqual(shownChoices("c1-q1", ["a", "b", "c"]));
  });

  it("the practice exam: «always the first option» is right in fewer than half of the choice items; Oikein / Väärin keep their place", () => {
    const content = { reading: json("learning/exercises/b1/contextual/reading-pack-v1.json"), listening: json("learning/exercises/b1/audio-long/lessons.json"),
      baseline: json("learning/exercises/b1/diagnostics/baseline-v1.json") };
    const items = json("learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json").blueprints.flatMap((b: never) => buildItems(b, content));
    const choice = items.filter(i => i.kind === "choice");
    expect(choice.length).toBeGreaterThanOrEqual(8);
    const fileFirst = choice.filter(i => Number(i.correct) === 0).length;
    const shownFirst = choice.filter(i => shownChoices(i.id, i.options!)[0]!.index === Number(i.correct)).length;
    expect(fileFirst / choice.length).toBeGreaterThan(0.5);                       // the authored bias
    expect(shownFirst / choice.length).toBeLessThan(0.5);
    for (const i of items.filter(x => x.kind === "boolean")) expect(shownChoices(i.id, i.options!).map(c => c.text_fi)).toEqual(["Oikein", "Väärin"]);
  });
});
