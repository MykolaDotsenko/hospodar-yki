import { describe, expect, it } from "vitest";
import { advanceStem, blankState, checkStemWord, completeStem, createStem, discoveryStatus, GOVERNMENT_CHECK_WORDS, isGovernment, normalizeFinnish, plusLocalDays, restoreStemDraft, stemDraft, stemOtherForm, stemOutcomes,
  stemResult, stemSlip, validateStemSet, type StemEvent, type StemMode, type StemSession, type StemSet, type StemWord } from "../src/index.ts";
import bank from "../../../learning/exercises/b1/grammar/verb-government-v1.json";

const sets = bank.sets as unknown as StemSet[];
const set = sets.find(s => s.id === "rk-pitaa")!;
const next: StemEvent = { type: "CONTINUE" };
const word = (answer: string): StemEvent => ({ type: "SUBMIT_WORD", answer });
const text: StemEvent = { type: "SUBMIT_TRANSFER", answer: "Pidän keväästä." };
const play = (s: StemSet, mode: StemMode, events: StemEvent[]): StemSession => events.reduce((x, e) => advanceStem(x, s, e), createStem(s, mode));
const all = (s: StemSet) => [...s.words, ...s.delayed_check.words];
const of = (id: string, lemma: string): StemWord => all(sets.find(s => s.id === id)!).find(w => w.lemma_fi === lemma)!;

describe("«Дієслово вирішує відмінок» (chunk-learning, explicit-context-grammar, contrast-uk-fi; R03 M04, M3-06)", () => {
  it("every item is a whole chunk – verb, its question and the complement in a sentence – and the check asks the same six verbs with new words", () => {
    expect(sets.length).toBeGreaterThanOrEqual(11);
    for (const s of sets) {
      expect(validateStemSet(s), s.id).toBe(true);
      expect(isGovernment(s)).toBe(true);
      expect(s.delayed_check.words).toHaveLength(GOVERNMENT_CHECK_WORDS);
      expect(new Set(s.words.map(w => w.verb_fi)), s.id).toEqual(new Set(s.delayed_check.words.map(w => w.verb_fi)));
      const lemmas = [...s.examples, ...all(s)].map(w => w.lemma_fi);
      expect(new Set(lemmas).size, s.id).toBe(15);
      for (const e of s.examples) expect(all(s).some(w => w.verb_fi === e.verb_fi), `${s.id} ${e.verb_fi}`).toBe(false);   // an example never answers a word
    }
    const sentences = sets.flatMap(all).map(w => w.prompt_fi);
    expect(new Set(sentences).size).toBe(sentences.length);
  });
  it("the order of the words is no hint: never three equal questions in a row, and the check has another order", () => {
    const kind = (w: StemWord) => (/^(mistä|kenestä)/.test(w.governs_fi!) ? "mistä?" : /^(mihin|kehen)/.test(w.governs_fi!) ? "mihin?" : /^(mitä|ketä)/.test(w.governs_fi!) ? "mitä?" : w.governs_fi!);
    for (const s of sets) {
      for (const list of [s.words, s.delayed_check.words]) list.forEach((w, i) => { if (i > 1) expect(new Set([w, list[i - 1]!, list[i - 2]!].map(kind)).size, `${s.id} ${w.verb_fi}`).toBeGreaterThan(1); });
      expect(s.words.map(w => w.verb_fi).join()).not.toBe(s.delayed_check.words.map(w => w.verb_fi).join());
    }
  });
  it("a set whose check brings a new verb, whose example shows a practised one, or whose other form is a right answer is refused", () => {
    const bad = (change: (s: StemSet) => void) => { const c = structuredClone(set); change(c); return validateStemSet(c); };
    expect(bad(() => {})).toBe(true);
    expect(bad(s => { s.delayed_check.words[0]!.verb_fi = "pelätä"; })).toBe(false);
    expect(bad(s => { s.examples[0]!.verb_fi = "pitää"; })).toBe(false);
    expect(bad(s => { s.words[0]!.other_forms![0]!.form_fi = s.words[0]!.answer_fi; })).toBe(false);
    expect(bad(s => { delete s.words[0]!.governs_fi; })).toBe(false);
    expect(bad(s => { s.words[0]!.spoken_forms_fi = [s.words[0]!.answer_fi]; })).toBe(false);
    expect(bad(s => { s.delayed_check.words.pop(); })).toBe(false);
    expect(bad(s => { s.id = "st-pitaa"; })).toBe(false);
  });
  it("a right word in another case is told apart from a wrong stem, from a wrong ending and from an unknown form (M3-02)", () => {
    const kahvi = of("rk-pitaa", "kahvi"), slip = (w: StemWord, a: string) => stemSlip(w, a, "government");
    expect(["kahvista", "kahvia", "kahvissa", "kahvi", "xyz"].map(a => slip(kahvi, a))).toEqual([null, "case", "case", "lemma", "other"]);
    expect(stemOtherForm(kahvi, " Kahvissa ")?.case_uk).toBe("missä?");
    const poyta = of("rk-loytaa", "pöytä");
    expect(["pöydälle", "pöytälle", "pöydalle"].map(a => slip(poyta, a))).toEqual([null, "glued", "dots"]);
    expect(["lehtistä", "lehtestä"].map(a => slip(of("rk-loytaa", "lehti"), a))).toEqual(["glued", "stem"]);
    for (const s of sets) for (const w of all(s)) {
      expect(slip(w, w.answer_fi), w.answer_fi).toBeNull();
      for (const a of w.accepted_alternatives_fi) expect(slip(w, a), a).toBeNull();
      for (const o of w.other_forms!) expect(slip(w, o.form_fi), `${w.answer_fi}: ${o.form_fi}`).toBe("case");
    }
  });
  it("a short ending is not claimed for a form that only happens to end the same way", () => {
    const talvi = of("rk-pitaa", "talvi");                                   // key talve + a
    expect(["talvessa", "talvesta", "talvella", "talvelta"].map(a => stemSlip({ ...talvi, other_forms: [] }, a, "government"))).toEqual(["ending", "ending", "ending", "ending"]);
    const kahvila = of("rk-loytaa", "kahvila");                              // key kahvila + an
    expect(stemSlip({ ...kahvila, other_forms: [] }, "kahvilan", "government")).toBe("ending");
  });
  it("a colloquial form is named as spoken, never as simply wrong – and it is still not the written answer (M3-06, M3-08)", () => {
    const nukkua = of("rk-oppia", "nukkua"), kylma = of("rk-tuntua", "kylmä");
    expect([stemSlip(nukkua, "nukkua", "government"), stemSlip(kylma, "kylmälle", "government")]).toEqual(["spoken", "spoken"]);
    expect([checkStemWord(nukkua, "nukkua"), checkStemWord(nukkua, "nukkumaan")]).toEqual([false, true]);
    const spoken = sets.flatMap(all).filter(w => w.spoken_forms_fi);
    expect(spoken.length).toBeGreaterThanOrEqual(8);
    for (const w of spoken) for (const f of w.spoken_forms_fi!) { expect(w.other_forms!.some(o => o.form_fi === f), f).toBe(false); expect(w.accepted_alternatives_fi).not.toContain(f); }
  });
  it("where the norm has two forms both are right: ostaa kioskista and kioskilta, tuoksua kahvilta and kahville", () => {
    expect(["kioskista", "kioskilta"].map(a => checkStemWord(of("rk-loytaa", "kioski"), a))).toEqual([true, true]);
    expect(["kahvilta", "kahville"].map(a => checkStemWord(of("rk-tuntua", "kahvi"), a))).toEqual([true, true]);
  });
  it("one record with first answers only: right, wrong stem, wrong case – and the check opens after seven days", () => {
    const now = new Date("2026-12-23T10:00:00"), [a, b, ...rest] = set.words;
    const events = [word(a!.other_forms![0]!.form_fi), { type: "SUBMIT_REPAIR", answer: a!.answer_fi } as StemEvent, next, word("talvia x"), { type: "SKIP_REPAIR" } as StemEvent, next,
      ...rest.flatMap(w => [word(w.answer_fi), next]), { type: "SUBMIT_AGAIN", answer: b!.answer_fi } as StemEvent, next, text];
    const done = play(set, "discover", events), state = completeStem(blankState(), done, set, now);
    expect(stemResult(done, set)).toEqual({ right: 4, of: 6, stem: 0, case: 1 });
    expect(state.attempts[0]).toMatchObject({ taskId: "rk-pitaa", grammarTag: "st run w:4/6 s:0 c:1", firstCorrect: false, transferScoring: "ungraded" });
    expect(stemOutcomes(set.id, state.attempts).run).toEqual({ right: 4, of: 6, stem: 0, case: 1 });
    const due = plusLocalDays(now, 7);
    expect([discoveryStatus(set, state, "2026-12-29").state, discoveryStatus(set, state, due).state]).toEqual(["waiting", "due"]);
    const check = play(set, "check", [...set.delayed_check.words.map(w => word(w.answer_fi)), next, text]);
    const after = completeStem(state, check, set, new Date("2026-12-30T10:00:00"));
    expect(stemOutcomes(set.id, after.attempts).check).toEqual({ right: 6, of: 6, stem: 0, case: 0 });
  });
  it("the check shows no verdict before the sixth verb is written, and an unfinished run comes back at its step", () => {
    const words = set.delayed_check.words;
    let s = play(set, "check", words.slice(0, 5).map(w => word(w.other_forms![0]!.form_fi)));
    expect(s.phase).toBe("word");
    s = advanceStem(s, set, word(words[5]!.answer_fi));
    expect(s.phase).toBe("keys");
    const d = stemDraft(set, "discover", 0, [word("kahvia")], "kahv", new Date("2026-12-23T10:00:00"))!;
    expect(restoreStemDraft(d, set, blankState(), "2026-12-23")).toMatchObject({ session: { phase: "repair" }, draft: { value: "kahv" } });
  });
  it("no key of a set stands in its title, rule, examples or prompts for the own text", () => {
    for (const s of sets) {
      const shown = [s.title_uk, s.focus_uk, s.rule_uk, s.transfer_prompt_uk, s.delayed_check.transfer_prompt_uk, ...s.examples.map(e => e.text_fi)].join(" ").toLocaleLowerCase("fi-FI").split(/[^\p{L}]+/u);
      for (const w of all(s)) for (const k of [w.answer_fi, ...w.accepted_alternatives_fi]) expect(shown, `${s.id}: ${k}`).not.toContain(normalizeFinnish(k));
    }
  });
});
