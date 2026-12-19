import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildItems, clockCard, diagnosticReducer, diagnosticView, listeningReducer, listeningView, masterclassReducer, masterclassView, practiceReducer, practiceView,
  readingReducer, readingView, shownChoices, shuffleOptions, skillCheckView, startDiagnostic, startListening, startMasterclass, startPractice, startReading,
  startSkillCheck, tenseCard, toMasterclass, type DiagnosticBaseline, type ListeningLesson, type MasterclassLesson, type ReadingItem, type SkillCheckItem,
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

  it("reading, masterclasses and the diagnostic show choices in the per-question order too: the reading pack never puts its key last in the file — as shown it does; the answer stays the file index", () => {
    // Reading: in the file the key is never the last of three options, so «not the last one» passed as understanding.
    const reading: ReadingItem[] = json("learning/exercises/b1/contextual/reading-pack-v1.json").items;
    const keyed = reading.flatMap(it => it.questions.filter(q => q.type === "single_choice").map(q => ({ item: it, q })));
    expect(keyed.length).toBeGreaterThanOrEqual(9);
    expect(keyed.filter(({ q }) => q.correct_index === q.options_fi!.length - 1)).toHaveLength(0);          // the file bias guarded against
    const shownAt = keyed.map(({ item, q }) => {
      let s = startReading(item);
      while (item.questions[s.index]!.id !== q.id) {                                                    // earlier questions: any answer
        const e = item.questions[s.index]!;
        s = readingReducer(s, item, { type: "ANSWER", questionId: e.id, value: e.type === "single_choice" ? "0" : e.type === "true_false" ? "true" : "vastaus" });
      }
      const v = readingView(s, item);
      expect(v.question!.choices!.map(c => c.text_fi)).toEqual(shownChoices(q.id, q.options_fi!).map(c => c.text_fi));
      const key = v.question!.choices!.find(c => c.text_fi === q.options_fi![q.correct_index!])!;
      const after = readingReducer(s, item, { type: "ANSWER", questionId: q.id, value: String(key.index) });
      expect(after.answers[q.id]).toBe(String(q.correct_index));                                        // the file index is stored
      return v.question!.choices!.indexOf(key);
    });
    expect(shownAt.filter(p => p === 2).length).toBeGreaterThanOrEqual(1);                             // as shown, the key is sometimes last
    expect(new Set(shownAt).size).toBe(3);

    // Masterclasses: question ids repeat across lessons («check-1»), so the order is seeded with the lesson id as well.
    const lessons = (json("learning/exercises/b1/masterclasses/lessons.json").lessons as MasterclassLesson[]).map(toMasterclass).filter(m => m !== null);
    const firstOrders = new Set(lessons.map(m => JSON.stringify(masterclassView(startMasterclass(m), m).question!.choices.map(c => c.index))));
    expect(firstOrders.size).toBeGreaterThanOrEqual(2);                                                // not one fixed permutation for every «check-1»
    for (const m of lessons) {
      const q = m.questions[0]!, v = masterclassView(startMasterclass(m), m);
      expect(v.question!.choices.map(c => c.text_fi).sort()).toEqual([...q.options_fi].sort());
      const key = v.question!.choices.find(c => c.text_fi === q.options_fi[q.correct_index])!;
      expect(masterclassReducer(startMasterclass(m), m, { type: "ANSWER", index: key.index }).answers[0]).toBe(q.correct_index);
    }

    // Diagnostic: the same rule; the stored answer is the option's place in the file.
    const b: DiagnosticBaseline = json("learning/exercises/b1/diagnostics/baseline-v1.json");
    const s0 = startDiagnostic(b), q0 = b.reading.questions[0]!, v0 = diagnosticView(s0, b);
    expect(v0.question!.choices).toEqual(shownChoices(q0.id, q0.options));
    const k0 = v0.question!.choices.find(c => c.text_fi === q0.options[q0.correct_index])!;
    expect(diagnosticReducer(s0, b, { type: "ANSWER_READING", questionId: q0.id, optionIndex: k0.index }).readingAnswers[q0.id]).toBe(q0.correct_index);
  });
});
