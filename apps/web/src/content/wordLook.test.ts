import { describe, expect, it } from "vitest";
import { FinnishLexicon, lookWord } from "@hospodar/domain/finnish";
// @ts-expect-error vitest runs in Node; the browser tsconfig deliberately has no Node types
import { readFileSync } from "node:fs";
import { rulesAll } from "./grammarPath.ts";
import { formMeaningsAll, itemsOf, lookedInput, markMeaning, meaningOf, onlyWord, phrasesWith, shortUnitsAll, wordsFor } from "./wordLook.ts";

const text = (p: string): string => readFileSync(new URL(`../../../../${p}`, import.meta.url), "utf8");
const at = (f: string) => JSON.parse(text(`knowledge/dictionaries/fi/${f}`));
const lex = new FinnishLexicon({ ...at("word-classes-v1.json"), words: at("inflection-types-v1.json").words });

describe("«Знайти слово»: meanings and endings (glosses, finnish-morph-contrast)", () => {
  it("every mark the form reader can give has an explanation", () => {
    const code = text("packages/domain/src/wordLook.ts"), ids = new Set([...code.matchAll(/"((?:case|poss|clitic|part|inf\d)\.[a-z0-9]+)"/gi)].map(m => m[1]!));
    for (const x of ["base", "pl", "pl.nom", "pl.acc", "past", "cond", "pot", "pass", "pass.past", "pass.cond", "pass.pot", "comp", "sup", "adv", "after", "pres.neg", "cond.neg", "pot.neg", "pass.neg", "person.sg3",
      ...["gen", "par", "ine", "ela", "ill", "ade", "abl", "all", "ess", "tra", "abe", "ins", "com", "acc"].map(c => `case.${c}`), ...["sg1", "sg2", "pl1", "pl2", "pl3"].map(p => `person.${p}`),
      ...["sg2", "sg3", "pl1", "pl2", "pl3", "neg", "pass"].map(p => `imp.${p}`)]) ids.add(x);
    expect(ids.size).toBeGreaterThan(55);
    for (const id of ids) expect(markMeaning(id), id).not.toBeNull();
  });
  it("an example really holds the form it explains, and a rule really exists", () => {
    for (const f of formMeaningsAll) {
      if (f.rule) expect(rulesAll.some(r => r.id === f.rule), f.id).toBe(true);
      expect(/[A-Za-z]/.test(f.label_uk + f.more_uk + (f.example_uk ?? "")), f.id).toBe(false);
      if (!f.example_fi) continue;
      const marks = f.example_fi.match(/\p{L}+/gu)!.flatMap(w => lookWord(w, lex).items.flatMap(i => i.readings.flatMap(r => r.marks.map(m => m.id))));
      expect(marks, `${f.id}: ${f.example_fi}`).toContain(f.mark);
    }
  });
  it("short meanings: dictionary forms the reader knows, plain Ukrainian, none twice and none the app already has", () => {
    const all = shortUnitsAll.flatMap(u => Object.entries(u.words)), seen = new Set<string>();
    expect(all.length).toBeGreaterThan(1300);
    for (const [fi, uk] of all) {
      expect(seen.has(fi), fi).toBe(false); seen.add(fi);
      expect(uk.length > 0 && uk.length <= 60 && !/[A-Za-z"’]/.test(uk), `${fi}: ${uk}`).toBe(true);
      expect(itemsOf(lookWord(fi, lex)).some(i => i.lemma === fi), fi).toBe(true);
    }
  }, 30_000); // reads every word: about 2 s, more on a busy machine
  it("the words of an ordinary text have a meaning: at least nine in ten", () => {
    const plain = "Hei! Kirjoitan sinulle, koska olen muuttanut uuteen asuntoon. Talo on vanha, mutta huoneet ovat valoisia ja keittiössä on tilaa. Naapurit ovat ystävällisiä, ja heidän lapsensa leikkivät usein pihalla. Kaupasta kotiin kävelee kymmenessä minuutissa. Viime viikolla pesukone meni rikki, joten soitin huoltoon. Korjaaja tuli seuraavana päivänä ja vaihtoi yhden osan. Voisitko tulla käymään ensi lauantaina? Keitän kahvia ja leivon kakun.";
    const looked = [...new Set(plain.toLowerCase().match(/\p{L}+/gu)!)].map(w => lookWord(w, lex)), known = looked.filter(l => l.items.some(i => meaningOf(i.lemma)));
    expect(known.length / looked.length, looked.filter(l => !known.includes(l)).map(l => l.word).join(" ")).toBeGreaterThan(0.9);
  });
  it("the app's own word comes with its sentence; a meaning that is only of a phrase is not given to the word", () => {
    expect(meaningOf("talo")!.uk).toMatch(/будинок/);
    expect(meaningOf("qwrtzx")).toBeNull();
    for (const e of phrasesWith("pitää")) expect(e.fi).toMatch(/^pitää /);
    expect(wordsFor("будинок").map(w => w.fi)).toContain("talo");
    const met = { sentence: "Asumme vanhoissa taloissa.", form: "taloissa" };
    expect(lookedInput({ lemma: "talo" }, met)).toMatchObject({ fi: "talo", sentence_fi: met.sentence, mark: "taloissa" });
    expect(lookedInput({ lemma: "talo" }, { ...met, sentence: "a".repeat(400) }).mark).not.toBe("taloissa");
  });
  it("a form with a life of its own is shown as itself before the word it comes from", () => {
    expect(itemsOf(lookWord("aikana", lex)).map(i => i.lemma)).toEqual(["aikana", "aika"]);
    expect(itemsOf(lookWord("avulla", lex))[0]!.lemma).toBe("avulla");
    expect(itemsOf(lookWord("taloissa", lex)).map(i => i.lemma)).toEqual(["talo"]);
    expect(onlyWord(lookWord("aikana", lex))).toBeNull();
  });
  it("a form is saved under its dictionary word only when it can be one word", () => {
    expect(onlyWord(lookWord("taloissa", lex))?.lemma).toBe("talo");
    expect(onlyWord(lookWord("alusta", lex))).toBeNull();
    expect(onlyWord(lookWord("liisalle", lex))).toBeNull();
  });
});
