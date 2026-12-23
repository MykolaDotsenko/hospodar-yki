import { describe, expect, it } from "vitest";
import { advanceStem, blankState, choosesForm, completeStem, createStem, isPlace, normalizeFinnish, PLACE_CARDS, placeCards, restoreStemDraft, samePlace, stemDraft, stemMissionResult, stemOtherForm, stemOutcomes, stemResult, stemSlip, validateStemSet,
  type PlaceChoice, type StemEvent, type StemSet, type StemWord } from "../src/index.ts";
import bank from "../../../learning/exercises/b1/grammar/place-cases-v1.json";

const sets = bank.sets as unknown as StemSet[];
const all = (s: StemSet) => [...s.words, ...s.delayed_check.words];
const place = (w: StemWord): PlaceChoice => ({ relation: w.relation!, series: w.series! });
const next: StemEvent = { type: "CONTINUE" };
const word = (w: StemWord, answer = w.answer_fi, cards: PlaceChoice = place(w)): StemEvent => ({ type: "SUBMIT_WORD", answer, place: cards });
const set = sets.find(s => s.id === "pa-unohtaa")!;
const play = (s: StemSet, mode: "discover" | "check", events: StemEvent[]) => events.reduce((x, e) => advanceStem(x, s, e), createStem(s, mode));

describe("«Де, звідки, куди» (contrast-uk-fi, explicit-context-grammar; R03 M01, IV2-04)", () => {
  it("every form stands on two recorded decisions, the verb's question and the type of place, and so does every other form of the word", () => {
    expect(sets.length).toBeGreaterThanOrEqual(6);
    for (const s of sets) {
      expect(validateStemSet(s), s.id).toBe(true);
      expect([isPlace(s), choosesForm(s)]).toEqual([true, true]);
      for (const w of all(s)) for (const o of w.other_forms!) {
        expect(samePlace(o, w), `${w.answer_fi} ${o.form_fi}`).toBe(false);
        expect(o.case_uk, o.form_fi).toBe({ in: "missä?", from: "mistä?", into: "mihin?" }[o.relation!]);
      }
    }
    const bad = (change: (s: StemSet) => void) => { const c = structuredClone(set); change(c); return validateStemSet(c); };
    expect(bad(() => {})).toBe(true);
    expect(bad(s => { delete s.words[0]!.relation; })).toBe(false);
    expect(bad(s => { s.words[0]!.relation = "in"; })).toBe(false);                                   // the ending says otherwise
    expect(bad(s => { s.words[0]!.other_forms![0]!.series = "outer"; })).toBe(false);
    expect(bad(s => { delete s.words[0]!.other_forms![0]!.relation; })).toBe(false);
    expect(bad(s => { delete s.explain; })).toBe(false);
    expect(bad(s => { delete s.cue_uk; })).toBe(false);
  });
  it("both decisions stay open in every run: two directions, two types of place, never the same pair three times in a row, and no sentence comes twice", () => {
    for (const s of sets) for (const list of [s.words, s.delayed_check.words]) {
      expect(new Set(list.map(w => w.relation)).size, s.id).toBeGreaterThan(1);
      expect(new Set(list.map(w => w.series)).size, s.id).toBe(2);
      list.forEach((w, i) => { if (i > 1) expect(samePlace(w, list[i - 1]) && samePlace(w, list[i - 2]), `${s.id} ${i}`).toBe(false); });
    }
    const sentences = sets.flatMap(all).map(w => w.prompt_fi.replace("___", w.lemma_fi));
    expect(new Set(sentences).size).toBe(sentences.length);
  });
  it("the cards come with the first four words only: without both choices no answer is taken, the choices freeze with the form, and the check has no cards (IV2-04, V05)", () => {
    expect([0, 3, 4, 5].map(i => placeCards(set, "discover", i))).toEqual([true, true, false, false]);
    expect(placeCards(set, "check", 0)).toBe(false);
    expect(placeCards({ part: "object" }, "discover", 0)).toBe(false);
    const s = createStem(set, "discover"), one = set.words[0]!;
    expect(() => advanceStem(s, set, { type: "SUBMIT_WORD", answer: one.answer_fi })).toThrow();
    expect(() => advanceStem(s, set, { type: "SUBMIT_WORD", answer: one.answer_fi, place: { relation: "into" } as PlaceChoice })).toThrow();
    const wrong: PlaceChoice = { relation: "in", series: one.series! };
    expect(advanceStem(s, set, word(one, one.answer_fi, wrong)).answers[0]).toMatchObject({ correct: true, place: wrong });       // a right form with another card: both are kept
    const five = play(set, "discover", set.words.slice(0, PLACE_CARDS + 1).flatMap(w => [word(w), next]));
    expect(five.answers.map(a => !!a.place)).toEqual([true, true, true, true, false]);
    expect(play(set, "check", [{ type: "SUBMIT_WORD", answer: "x" }]).answers[0]!.place).toBeUndefined();
  });
  it("a wrong place form is known by what it says; a wrong stem and an unknown form stay apart (M3-02)", () => {
    for (const s of sets) for (const w of all(s)) {
      for (const a of [w.answer_fi, ...w.accepted_alternatives_fi]) expect(stemSlip(w, a, "place"), a).toBeNull();
      for (const o of w.other_forms!) { expect(stemSlip(w, o.form_fi, "place"), o.form_fi).toBe("case"); expect(stemOtherForm(w, o.form_fi)).toEqual(o); }
      expect(stemSlip(w, w.lemma_fi, "place"), w.lemma_fi).toBe("lemma");
      expect(stemSlip(w, "xyz", "place")).toBe("other");
    }
  });
  it("neither the title, the examples, the hint, the explanation asked for nor a card gives away a word still to come", () => {
    for (const s of sets) {
      const shown = [s.title_uk, s.focus_uk, s.cue_uk, ...s.examples.map(e => e.text_fi), s.delayed_check.transfer_prompt_uk].join(" ").toLocaleLowerCase("fi-FI").split(/[^\p{L}]+/u);
      for (const w of all(s)) for (const k of [w.answer_fi, ...w.accepted_alternatives_fi]) expect(shown, `${s.id}: ${k}`).not.toContain(normalizeFinnish(k));
      const later = [s.explain!.prompt_uk, s.explain!.model_uk, s.rule_uk, s.transfer_prompt_uk].join(" ").toLocaleLowerCase("fi-FI").split(/[^\p{L}]+/u);   // shown after the six words, a week before the check
      for (const w of s.delayed_check.words) for (const k of [w.answer_fi, ...w.accepted_alternatives_fi]) expect(later, `${s.id}: ${k}`).not.toContain(normalizeFinnish(k));
    }
  });
  it("after the words the learner explains a form in own words before the own text; the record keeps first forms and cards apart, never the explanation", () => {
    const [a, b, ...rest] = set.words as [StemWord, StemWord, ...StemWord[]];
    const words: StemEvent[] = [word(a, a.other_forms![0]!.form_fi, { relation: "in", series: a.series! }), { type: "SUBMIT_REPAIR", answer: a.answer_fi }, next, word(b), next, ...rest.flatMap(w => [word(w), next])];
    const s = play(set, "discover", words);
    expect(s.phase).toBe("explain");
    expect(() => advanceStem(s, set, { type: "SUBMIT_TRANSFER", answer: "Unohdin avaimet kotiin." })).toThrow();
    expect(() => advanceStem(s, set, { type: "SUBMIT_EXPLAIN", answer: " " })).toThrow();
    const done = play(set, "discover", [...words, { type: "SUBMIT_EXPLAIN", answer: "бо unohtaa питає куди" }, { type: "SUBMIT_TRANSFER", answer: "Unohdin avaimet kotiin." }]);
    expect(done).toMatchObject({ phase: "done", explain: "бо unohtaa питає куди" });
    expect(stemResult(done, set)).toEqual({ right: 5, of: 6, stem: 0, case: 1, cards: 3, cardsOf: 4 });
    const record = stemMissionResult(done, set);
    expect(record.grammarTag).toBe("st run w:5/6 s:0 c:1 b:3/4");
    expect(JSON.stringify(record)).not.toContain("питає куди");
    const now = new Date("2026-12-23T10:00:00"), state = completeStem(blankState(), done, set, now);
    expect(state.cards[set.id]!.due).toBe("2026-12-30");
    expect(stemOutcomes(set.id, state.attempts).run).toEqual({ right: 5, of: 6, stem: 0, case: 1, cards: 3, cardsOf: 4 });
    const check = play(set, "check", [...set.delayed_check.words.map((w): StemEvent => ({ type: "SUBMIT_WORD", answer: w.answer_fi })), next, { type: "SUBMIT_TRANSFER", answer: "Reppuni jäi rannalle." }]);
    expect(stemMissionResult(check, set).grammarTag).toBe("st d7 w:4/4 s:0 c:0");
  });
  it("an unfinished run comes back with its cards and at the explanation; a draft with a broken card is refused", () => {
    const events: StemEvent[] = [...set.words.flatMap(w => [word(w), next]), { type: "SUBMIT_EXPLAIN", answer: "бо туди" }];
    const draft = stemDraft(set, "discover", 0, events, "Unohdin")!;
    expect(restoreStemDraft(JSON.parse(JSON.stringify(draft)), set, blankState())!.session).toMatchObject({ phase: "transfer", explain: "бо туди" });
    const broken = JSON.parse(JSON.stringify(draft)); broken.events[0].place.series = "roof";
    expect(restoreStemDraft(broken, set, blankState())).toBeNull();
  });
});
