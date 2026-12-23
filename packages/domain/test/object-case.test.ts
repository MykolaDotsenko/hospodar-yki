import { describe, expect, it } from "vitest";
import { advanceStem, blankState, choosesForm, completeStem, createStem, isGovernment, normalizeFinnish, PARTITIVE_REASONS, stemOutcomes, stemResult, stemSlip, stemTwin, validateStemSet,
  type StemEvent, type StemSet, type StemWord } from "../src/index.ts";
import bank from "../../../learning/exercises/b1/grammar/object-case-v1.json";

const sets = bank.sets as unknown as StemSet[];
const all = (s: StemSet) => [...s.words, ...s.delayed_check.words];
const of = (id: string, lemma: string): StemWord => all(sets.find(s => s.id === id)!).find(w => w.lemma_fi === lemma)!;
const next: StemEvent = { type: "CONTINUE" };
const word = (answer: string): StemEvent => ({ type: "SUBMIT_WORD", answer });

describe("«Весь предмет чи частина» (explicit-context-grammar, contrast-uk-fi; R03 M03, M3-05)", () => {
  it("the sentence or its translation decides every form: the deciding words are quoted, and the key has the ending its reason asks for (M3-05)", () => {
    expect(sets.length).toBeGreaterThanOrEqual(7);
    for (const s of sets) {
      expect(validateStemSet(s), s.id).toBe(true);
      expect([choosesForm(s), isGovernment(s)]).toEqual([true, false]);
      for (const w of all(s)) {
        const { fi, uk } = w.decided_by!;
        expect(fi ? w.prompt_fi.includes(fi) : w.translation_uk.includes(uk!), `${s.id} ${w.lemma_fi}`).toBe(true);
        if (w.reason === "negation") expect(fi, w.prompt_fi).toMatch(/^(en|et|ei|emme|ette|eivät|älä|älkää)$/i);
        if (w.reason === "no_n") expect([w.answer_fi, w.ending_fi]).toEqual([w.lemma_fi, ""]);
      }
    }
    const reasons = new Set(sets.flatMap(all).map(w => w.reason));
    expect([...reasons].sort()).toEqual(["negation", "no_n", "ongoing", "quantity", "whole", "whole_plural"]);      // negation, quantity and boundedness each have their own contexts
  });
  it("a sentence that leaves two forms open is refused: no deciding words, words that are not there, or another right form listed as wrong", () => {
    const base = sets.find(s => s.id === "ob-kielto")!, bad = (change: (s: StemSet) => void) => { const c = structuredClone(base); change(c); return validateStemSet(c); };
    expect(bad(() => {})).toBe(true);
    expect(bad(s => { delete s.words[0]!.decided_by; })).toBe(false);
    expect(bad(s => { s.words[0]!.decided_by = { fi: "koko" }; })).toBe(false);
    expect(bad(s => { s.words[0]!.reason = "whole"; })).toBe(false);
    expect(bad(s => { delete s.words[0]!.reason; })).toBe(false);
    expect(bad(s => { s.words[0]!.accepted_alternatives_fi.push(s.words[0]!.other_forms![0]!.form_fi); })).toBe(false);
    expect(bad(s => { delete s.cue_uk; })).toBe(false);
    expect(bad(s => { s.id = "rk-kielto"; })).toBe(false);
  });
  it("every run is a decision: partitive and not, never three alike in a row, and no sentence comes twice", () => {
    for (const s of sets) for (const list of [s.words, s.delayed_check.words]) {
      const partitive = list.map(w => PARTITIVE_REASONS.includes(w.reason!));
      expect(partitive.filter(Boolean).length, s.id).toBeGreaterThanOrEqual(2);
      expect(partitive.filter(x => !x).length, s.id).toBeGreaterThanOrEqual(2);
      partitive.forEach((x, i) => { if (i > 1) expect(x === partitive[i - 1] && x === partitive[i - 2], `${s.id} ${i}`).toBe(false); });
    }
    const sentences = sets.flatMap(s => s.both_forms ? [...new Set(all(s).map(w => w.prompt_fi))] : all(s).map(w => w.prompt_fi));
    expect(new Set(sentences).size).toBe(sentences.length);
  });
  it("where either form is right, the same sentence is asked twice and the meaning alone decides: both forms get written, and neither is called wrong Finnish (M3-05)", () => {
    const set = sets.find(s => s.id === "ob-kaksi-muotoa")!, bad = (change: (s: StemSet) => void) => { const c = structuredClone(set); change(c); return validateStemSet(c); };
    expect([set.both_forms, sets.filter(s => s.both_forms).length]).toEqual([true, 1]);
    for (const list of [set.words, set.delayed_check.words]) for (const w of list) {
      const pair = list.filter(x => x.prompt_fi === w.prompt_fi), other = pair.find(x => x !== w)!;
      expect(pair, w.prompt_fi).toHaveLength(2);
      expect(pair.map(x => PARTITIVE_REASONS.includes(x.reason!)).sort(), w.prompt_fi).toEqual([false, true]);
      expect([w.decided_by!.fi, w.translation_uk === other.translation_uk]).toEqual([undefined, false]);
      expect(stemSlip(w, other.answer_fi, "object"), w.prompt_fi).toBe("case");
      expect(stemTwin(set, w, other.answer_fi), w.prompt_fi).toBe(true);
      for (const a of [w.answer_fi, w.other_forms!.find(o => o.form_fi !== other.answer_fi)!.form_fi]) expect(stemTwin(set, w, a), a).toBe(false);
    }
    expect(stemTwin(sets.find(s => s.id === "ob-kesken")!, set.words[0]!, set.words[3]!.answer_fi)).toBe(false);       // elsewhere the sentence itself decides
    expect(bad(() => {})).toBe(true);
    expect(bad(s => { delete s.both_forms; })).toBe(false);
    expect(bad(s => { s.words[0]!.translation_uk = s.words[3]!.translation_uk; })).toBe(false);
    expect(bad(s => { s.words[0]!.decided_by = { fi: "Luin" }; })).toBe(false);
    expect(bad(s => { [s.words[2], s.words[3]] = [s.words[3]!, s.words[2]!]; [s.words[1], s.words[2]] = [s.words[2]!, s.words[1]!]; })).toBe(false);      // side by side the second answer is a copy of the first
  });
  it("a right word in another form is named by that form; a wrong stem, a wrong ending and an unknown form stay apart (M3-02)", () => {
    const slip = (w: StemWord, a: string) => stemSlip(w, a, "object");
    const asunto = of("ob-kielto", "asunto");                                             // key asunno + n
    expect(["asunnon", "asuntoa", "asuntoon", "asunton", "asunnolla", "asunto", "xyz"].map(a => slip(asunto, a))).toEqual([null, "case", "other", "glued", "ending", "lemma", "other"]);
    const avain = of("ob-kasky", "avain");                                                // the key is the dictionary form itself
    expect(["avain", "avaimen", "avaimeen", "avaint"].map(a => slip(avain, a))).toEqual([null, "case", "other", "other"]);
    for (const s of sets) for (const w of all(s)) {
      for (const a of [w.answer_fi, ...w.accepted_alternatives_fi]) expect(slip(w, a), a).toBeNull();
      for (const o of w.other_forms!) expect(slip(w, o.form_fi), `${w.answer_fi}: ${o.form_fi}`).toBe("case");
    }
  });
  it("neither the title, the rule, the question after a wrong answer, an example nor the meaning of the word gives a key of the set away", () => {
    for (const s of sets) {
      const shown = [s.title_uk, s.focus_uk, s.rule_uk, s.cue_uk, s.transfer_prompt_uk, s.delayed_check.transfer_prompt_uk, ...s.examples.map(e => e.text_fi)].join(" ").toLocaleLowerCase("fi-FI").split(/[^\p{L}]+/u);
      for (const w of all(s)) for (const k of [w.answer_fi, ...w.accepted_alternatives_fi]) expect(shown, `${s.id}: ${k}`).not.toContain(normalizeFinnish(k));
      expect(s.cue_uk, s.id).toMatch(/\?/);
      for (const w of all(s)) for (const k of [w.answer_fi, ...w.accepted_alternatives_fi]) if (k !== w.lemma_fi) expect(w.meaning_uk.toLowerCase(), `${s.id}: ${k}`).not.toContain(k.toLowerCase());   // the meaning stands beside the field
    }
  });
  it("one record with first answers only; the check of four new sentences opens after seven days", () => {
    const set = sets.find(s => s.id === "ob-kesken")!, [a, ...rest] = set.words, play = (mode: "discover" | "check", events: StemEvent[]) => events.reduce((x, e) => advanceStem(x, set, e), createStem(set, mode));
    const text: StemEvent = { type: "SUBMIT_TRANSFER", answer: "Luin eilen kirjaa." };
    const done = play("discover", [word(a!.other_forms![0]!.form_fi), { type: "SUBMIT_REPAIR", answer: a!.answer_fi }, next, ...rest.flatMap(w => [word(w.answer_fi), next]), text]);
    expect(stemResult(done, set)).toEqual({ right: 5, of: 6, stem: 0, case: 1 });
    const state = completeStem(blankState(), done, set, new Date("2026-12-23T10:00:00"));
    expect(state.attempts[0]).toMatchObject({ taskId: "ob-kesken", grammarTag: "st run w:5/6 s:0 c:1", firstCorrect: false, transferScoring: "ungraded" });
    const check = play("check", [...set.delayed_check.words.map(w => word(w.answer_fi)), next, text]);
    expect(stemOutcomes(set.id, completeStem(state, check, set, new Date("2026-12-30T10:00:00")).attempts).check).toEqual({ right: 4, of: 4, stem: 0, case: 0 });
  });
});
