import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { formUk, groupFindings, type CheckFinding } from "../src/index.ts";
import { checkFinnish, FinnishLexicon, FormModel, usualForms, wordCoder, type FormVocabulary } from "../src/finnish.ts";
import { FORM_LABELS, formLabel, formWith, guessForms, SMALL_WORDS, USUAL } from "../src/finnishFormGuess.ts";

vi.setConfig({ testTimeout: 60_000 });                                                // whole texts through every weight: seconds on a busy machine
const at = (p: string) => new URL(`../../../knowledge/dictionaries/fi/${p}`, import.meta.url), read = (p: string) => JSON.parse(readFileSync(at(p), "utf8"));
const lex = new FinnishLexicon({ ...read("word-classes-v1.json"), words: read("inflection-types-v1.json").words });
const file = readFileSync(at("form-weights-v1.bin")), bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer;
const model = new FormModel(bytes), code = wordCoder(read("form-words-v1.json") as FormVocabulary, lex);
const ask = (t: string) => { const found = checkFinnish(t, lex); return usualForms(t, lex, model, code, found); };
type Text = { id: string; text: string; edits: { wrong: string; right: string }[] };
const sets: Record<string, { wrong: Text[]; ok: { id: string; text: string }[] }> = JSON.parse(readFileSync(new URL("./fixtures/learner-texts-v3.json", import.meta.url), "utf8")).sets;

describe("«Що ще варто перевірити»: which form usually stands here (LEARN-11, prompted-self-repair)", () => {
  it("names forms the word list can build, and knows a word's own form again", () => {
    expect(new Set(FORM_LABELS).size).toBe(64);
    expect(SMALL_WORDS.length).toBeLessThanOrEqual(160);
    const back = (word: string, label: string) => lex.readCommon(word).map(r => formWith(lex, r, label)).filter(Boolean);
    expect(back("talo", "sg.ine")).toContain("talossa"); expect(back("lukea", "NUT.sg")).toContain("lukenut"); expect(back("ostaa", "past.pass")).toContain("ostettiin");
    expect(lex.readCommon("luettu").map(formLabel)).toContain("TTU.sg");
  });
  it("the same text always gets the same answer, and the odds of a word's forms add up to one", () => {
    const text = "Kun tulin kotiin, isä oli keittiössä ja keitti kahvia.";
    expect(guessForms(text, lex, model, code)).toEqual(guessForms(text, lex, model, code));
    const odds = model.read([code("minä", { first: true, cap: true, after: " " }, false), code("asun", { first: false, cap: false, after: "." }, false)]);
    expect(FORM_LABELS.reduce((s, _, i) => s + odds.form(1, i), 0)).toBeCloseTo(1, 4);
  });
  it("only a question: never sure, never a place of the rules, with a form of the same word", () => {
    const found = Object.values(sets).flatMap(s => s.wrong.slice(0, 12)).flatMap(x => { const rules = checkFinnish(x.text, lex); return usualForms(x.text, lex, model, code, rules).map(f => ({ f, rules, text: x.text })); });
    expect(found.length).toBeGreaterThan(3);
    for (const { f, rules, text } of found) {
      expect([f.rule, f.sure]).toEqual(["usual-form", false]);
      expect(text.slice(f.start, f.end)).toBe(f.fragment);
      expect(rules.some(r => r.start < f.end && r.end > f.start)).toBe(false);
      if (f.form) { const lemma = f.form.lemma, of = (w: string) => lex.readCommon(w.toLocaleLowerCase("fi-FI")).map(r => r.lemma); expect(of(f.fragment), f.fragment).toContain(lemma); expect(of(f.fix!), f.fix!).toContain(lemma); }
    }
    const g = groupFindings(found.map(x => x.f));
    expect([g.places, g.tone, g.links, g.doubts].flat()).toEqual([]);
    expect(g.usual).toHaveLength(found.length);
  });
  it("no more questions than a learner can look at", () => {
    for (const s of Object.values(sets)) for (const x of s.wrong) expect(ask(x.text).length).toBeLessThanOrEqual(USUAL.most);
  });
  it("a file that is not whole is refused: the rules then speak alone", () => {
    expect(() => new FormModel(bytes.slice(0, 5000)).read([code("minä", { first: true, cap: true, after: " " }, false)])).toThrow();
  });
  it("the form of a guess can be said in words", () => {
    const said = Object.values(sets).flatMap(s => s.wrong).flatMap(x => ask(x.text)).filter((f: CheckFinding) => f.form && /^(sg|pl)\.(nom|gen|par|ine|ela|ill|ade|abl|all|ess|tra)$/.test(f.form.tag));
    expect(said.length).toBeGreaterThan(5);
    expect(said.filter(f => !formUk(f.form))).toEqual([]);
  });
});
