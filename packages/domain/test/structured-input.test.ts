import { describe, expect, it } from "vitest";
import { advanceInput, checkInputForm, completeInput, contrastWords, createInput, discoveryStatus, blankState, inputAt, inputDraft, inputMeaning, inputMissionResult, inputOutcomes,
  INPUT_RULE_AFTER, normalizeFinnish, plusLocalDays, replayInput, restoreInputDraft, validateInputSet, type InputEvent, type InputMode, type InputSession, type InputSet } from "../src/index.ts";
import bank from "../../../learning/exercises/b1/grammar/structured-input-v1.json";

const sets = bank.sets as unknown as InputSet[];
const set = sets[0]!;
const parts = (s: InputSet) => [s, s.delayed_check];
const play = (s: InputSet, mode: InputMode, events: InputEvent[], preview = false): InputSession =>
  events.reduce((x, e) => advanceInput(x, s, e), createInput(s, mode, { reviewerPreview: preview }));
const right = (s: InputSet, n: number, mode: InputMode = "discover", by: "text" | "ear" = "text"): InputEvent =>
  ({ type: "CHOOSE", index: (mode === "check" ? s.delayed_check : s).items[n]!.correct_index, by });
const whole = (s: InputSet): InputEvent[] => [...s.items.flatMap((_, n) => [right(s, n), { type: "CONTINUE" } as InputEvent]),
  { type: "SUBMIT_FORM", answer: s.form.answer_fi }, { type: "CONTINUE" }, { type: "SUBMIT_TRANSFER", answer: "Menen huomenna kotiin." }];
const wholeCheck = (s: InputSet, by: "text" | "ear" = "text"): InputEvent[] => [right(s, 0, "check", by), right(s, 1, "check", by),
  { type: "SUBMIT_FORM", answer: s.delayed_check.form.answer_fi }, { type: "CONTINUE" }, { type: "SUBMIT_TRANSFER", answer: "Tulin eilen." }];

describe("structured input: what an ending decides (structured-input-grammar)", () => {
  it("every set is valid: five sentences and a check with two new ones, one unhinted form each", () => {
    expect(sets.length).toBeGreaterThanOrEqual(10);
    for (const s of sets) expect(validateInputSet(s), s.id).toBe(true);
    expect(new Set(sets.map(s => s.id)).size).toBe(sets.length);
    const texts = sets.flatMap(s => parts(s).flatMap(p => p.items.map(i => i.text_fi)));
    expect(new Set(texts).size).toBe(texts.length);
  });
  it("no written form is given away before it is asked: not in a sentence, the contrast, the rule or the situation", () => {
    for (const s of sets) {
      const seen = [s.title_uk, s.focus_uk, s.rule_uk, ...s.contrast.flatMap(c => [c.fi, c.uk]), ...parts(s).flatMap(p => p.items.flatMap(i => [i.text_fi, i.why_uk, i.question_uk])),
        ...parts(s).flatMap(p => [p.form.situation_uk, p.form.prompt_fi])].map(t => ` ${normalizeFinnish(t).replace(/[^\p{L}-]+/gu, " ")} `);
      for (const p of parts(s)) for (const key of [p.form.answer_fi, ...p.form.accepted_alternatives_fi])
        for (const t of seen) expect(t.includes(` ${normalizeFinnish(key)} `), `${s.id}: «${key}» in «${t}»`).toBe(false);
    }
  });
  it("the position of the right answer is no clue: no position holds more than 60 % of the two-option keys", () => {
    const two = sets.flatMap(s => parts(s).flatMap(p => p.items)).filter(i => i.options_uk.length === 2);
    const firsts = two.filter(i => i.correct_index === 0).length / two.length;
    expect(firsts).toBeGreaterThan(.4); expect(firsts).toBeLessThan(.6);
    for (const s of sets) expect(new Set(s.items.map(i => i.options_uk[i.correct_index])).size, `${s.id}: one meaning is right every time`).toBeGreaterThan(1);
  });
  it("each first answer is frozen; its key follows, and the rule comes only after two answers without it", () => {
    let s = createInput(set, "discover");
    s = advanceInput(s, set, { type: "CHOOSE", index: set.items[0]!.correct_index === 0 ? 1 : 0, by: "text" });
    expect(s).toMatchObject({ phase: "key", answers: [{ correct: false, by: "text" }] });
    expect(inputAt(s)).toBe(0);
    expect(() => advanceInput(s, set, right(set, 0))).toThrow(/does not belong/);
    s = advanceInput(s, set, { type: "CONTINUE" });
    expect([s.phase, inputAt(s), INPUT_RULE_AFTER]).toEqual(["meaning", 1, 1]);
    expect(() => advanceInput(s, set, { type: "CHOOSE", index: 9, by: "text" })).toThrow(RangeError);
  });
  it("the day-7 check gives no key and no rule before the form is written", () => {
    const s = play(set, "check", [right(set, 0, "check"), right(set, 1, "check")]);
    expect(s.phase).toBe("form");                                                          // straight on: no «key» phase in between
    expect(play(set, "check", wholeCheck(set)).phase).toBe("done");
  });
  it("a wrong form gets one repair, which never replaces the first answer", () => {
    const upTo = whole(set).slice(0, 10);
    const s = play(set, "discover", [...upTo, { type: "SUBMIT_FORM", answer: "väärä" }, { type: "SUBMIT_REPAIR", answer: set.form.answer_fi }]);
    expect(s).toMatchObject({ phase: "feedback", first: { answer: "väärä", correct: false }, repair: { correct: true } });
    expect(() => play(set, "discover", [...upTo, { type: "SUBMIT_FORM", answer: "   " }])).toThrow("Empty answer");
    expect(checkInputForm(set.form, ` ${set.form.answer_fi.toUpperCase()} `)).toBe(true);
    expect(checkInputForm(set.form, "")).toBe(false);
  });
  it("a finished run keeps understanding and form as two results and brings the set back after 7 days", () => {
    const now = new Date(2026, 11, 22, 12);
    const events = whole(set);
    events[0] = { type: "CHOOSE", index: set.items[0]!.correct_index === 0 ? 1 : 0, by: "ear" };
    const run = play(set, "discover", events);
    expect(inputMeaning(run)).toEqual({ right: 4, of: 5, byEar: 1 });
    expect(inputMissionResult(run, set)).toMatchObject({ taskId: set.id, grammarTag: "si run c:4/5 ear:1", firstCorrect: true });
    const state = completeInput(blankState(), run, set, now);
    expect(state.cards[set.id]!.due).toBe(plusLocalDays(now, 7));
    expect(discoveryStatus(set, state, plusLocalDays(now, 6)).state).toBe("waiting");
    expect(discoveryStatus(set, state, plusLocalDays(now, 7)).state).toBe("due");
    const later = completeInput(state, play(set, "check", wholeCheck(set, "ear")), set, new Date(2026, 11, 30, 12));
    expect(discoveryStatus(set, later).state).toBe("done");
    expect(inputOutcomes(set.id, later.attempts)).toEqual({ run: { meaning: { right: 4, of: 5, byEar: 1 }, form: true }, check: { meaning: { right: 2, of: 2, byEar: 2 }, form: true } });
  });
  it("a contrast marks the deciding words only, never the words its lines share", () => {
    const marked = (c: InputSet["contrast"]) => c.map((_, i) => contrastWords(c, i).filter(w => w.cue).map(w => w.text).join(" "));
    expect(marked([{ fi: "juna Turkuun", uk: "a" }, { fi: "juna Turusta", uk: "b" }])).toEqual(["Turkuun", "Turusta"]);
    expect(marked([{ fi: "Mattia odottaa Liisa.", uk: "a" }, { fi: "Liisalle soitti Matti.", uk: "b" }])).toEqual(["Mattia Liisa", "Liisalle Matti"]);
    expect(marked([{ fi: "Lapseni on kotona.", uk: "a" }, { fi: "Lapseni ovat kotona.", uk: "b" }])).toEqual(["on", "ovat"]);
    for (const s of sets) {
      expect(s.contrast.map((c, i) => contrastWords(s.contrast, i).map(w => w.text).join("") === c.fi), s.id).not.toContain(false);
      expect(marked(s.contrast), `${s.id}: a line without a deciding word`).not.toContain("");
    }
  });
  it("a reviewer preview and an unfinished run are never learner evidence", () => {
    expect(() => inputMissionResult(play(set, "discover", whole(set), true), set)).toThrow(/preview/);
    expect(() => inputMissionResult(play(set, "discover", whole(set).slice(0, 4)), set)).toThrow(/not finished/);
  });
  it("a draft is replayed from the learner's own events and refused when it was changed or already saved", () => {
    const events = whole(set).slice(0, 5), state = blankState();
    const d = inputDraft(set, "discover", 0, events, "luonnos")!;
    expect(restoreInputDraft(JSON.parse(JSON.stringify(d)), set, state)!.session).toEqual(play(set, "discover", events));
    expect(inputDraft(set, "discover", 0, [], "")).toBeNull();
    expect(inputDraft(set, "discover", 0, whole(set), "")).toBeNull();
    expect(replayInput(set, "discover", [{ type: "SUBMIT_FORM", answer: "x" }])).toBeNull();
    expect(replayInput(set, "discover", [{ type: "GRANT" }])).toBeNull();
    const saved = completeInput(state, play(set, "discover", whole(set)), set);
    expect(restoreInputDraft(d, set, saved)).toBeNull();
    expect(restoreInputDraft({ ...d, mode: "check" }, set, state)).toBeNull();
  });
});
