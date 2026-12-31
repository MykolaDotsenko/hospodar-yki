// @ts-expect-error Node only: the word lists are files of their own, not part of the bundle
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type RuleItem, ruleItemRight, validateRule } from "@hospodar/domain";
import { checkFinnish, FinnishLexicon } from "@hospodar/domain/finnish";
import { taskById } from "./course.ts";
import { moreAll, nearAll, rulesAll } from "./grammarPath.ts";
import { ruleNames } from "./grammarRules.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../../../../knowledge/dictionaries/fi/${p}`, import.meta.url), "utf8"));
const lex = new FinnishLexicon({ ...read("word-classes-v1.json"), words: read("inflection-types-v1.json").words });
type Of = { id: string; items: RuleItem[] };
const parts: Of[] = [...rulesAll.map(r => ({ id: r.id, items: [...r.lesson, ...r.mix, ...r.check, ...r.check_later, ...(r.again ?? [])] })), ...nearAll];
const full = (i: RuleItem, form = i.answer_fi) => i.prompt_fi.replace("___", form);
const all = parts.flatMap(r => r.items.map(i => ({ r, i })));
/** People, places and one adverb the word list does not hold, in any case. */
const NAME = /: (Emilia|Esa|Juho|Kati|Mervi(llä)?|Mikolla|Saimaa|Silja|Tara(ksella|ksen)|Vilma|Aho|Ahvenanmaa|Ann[aei]|Anneli|Ant(ti|in)|Anu|Arttu|Eero|Eetu|Elina|Ella?|Elli|Emma|Hanna|Heikki|Ida|Iida|Ilkka|Iryna|Jaana|Jari|Joel|Johanna|Jouni|Juha|Kaisa|Katja|Kimmo|Laura|Lauri|Leena|Leo|Liisa|Mari[ao]|Marko|Matias|Mikael|Mikko|Mikon|Minna|Misu|Musti|Nea|Nina|Noora|Oksana|Olena|Olga|Olli|Oskar|Outi|Paavo|Pasi|Pentti|Petra|Petri|Reetta|Toissapäivä|Ulla|Reijo|Riik?ka|Riitta|Riita|Saara|Sami|Samuli|Sanna|Seija|Sirpa|Sofia|Taras|Teemu|Tero|Timo|Tuula|Veera|Veeti|Ville|Väinö)[a-zäö]* ·/;
/** Correct sentences the cautious checker still marks: read by hand, each by its rule and the words it marks. */
const FALSE_ALARM = new Set(["adposition takki", "word-dots Väinö", "word-length Veeti", "compound posti laatikosta", "object meitä", "person on", "tense Luuletko", "tense Epäilen",
  "quantity oppilaat", "adposition lämpimät vaatteet", "quantity kaikki", "buy-where netissä", "tense kertoo", "adposition lasku", "person maalaisi"]);
const words = (s: string) => s.match(/[A-Za-zÅÄÖåäö-]+/g) ?? [];

describe("«Граматика крок за кроком»: the bank of rules (explicit-context-grammar, contrast-uk-fi)", () => {
  it("46 rules from A1.3 to B2.1 are complete, and the light index of names is the bank itself", () => {
    expect(rulesAll.length).toBe(46);
    expect(rulesAll.filter(r => !validateRule(r)).map(r => r.id)).toEqual([]);
    expect(new Set(rulesAll.map(r => r.id)).size).toBe(46);
    expect(ruleNames.map(r => [r.id, r.level, r.title_uk])).toEqual(rulesAll.map(r => [r.id, r.level, r.title_uk]));
    expect([...new Set(rulesAll.map(r => r.level))]).toEqual(["A1.3", "A2.1", "A2.2", "B1", "B1+", "B2.1"]);
  });
  it("a rule that did not hold has ten further sentences: every rule of the bank, once", () => {
    expect(moreAll.map(m => m.rule_id)).toEqual(rulesAll.map(r => r.id));
    expect(moreAll.map(m => m.id)).toEqual(rulesAll.map(r => `${r.id}-again`));
    expect(rulesAll.filter(r => r.again?.length !== 10).map(r => r.id)).toEqual([]);
  });
  it("every word of every sentence, model and example is a form the inflection rules know, and the checker finds nothing wrong", { timeout: 30_000 }, () => {
    const texts = [...rulesAll.flatMap(r => [...r.examples.map(e => e.fi), r.model_fi, r.model_later_fi].map(t => ({ id: r.id, t }))),
      ...all.flatMap(({ r, i }) => [i.answer_fi, ...(i.accept_fi ?? [])].map(f => ({ id: r.id, t: full(i, f) })))];
    const unknown = texts.flatMap(({ id, t }) => words(t).filter(w => !lex.read(w).length && !lex.read(w.toLowerCase()).length).map(w => `${id}: ${w} · ${t}`));
    expect(unknown.filter(u => !NAME.test(u))).toEqual([]);
    const found = texts.flatMap(({ id, t }) => checkFinnish(t, lex).filter(f => f.sure && f.layer !== "tone" && !FALSE_ALARM.has(`${f.rule} ${f.fragment}`)).map(f => `${id}: ${t} · ${JSON.stringify(f).slice(0, 160)}`));
    expect(found).toEqual([]);
  });
  it("a written key is a form of the given word, and an answer named as a slip is never accepted", () => {
    const other = all.filter(({ i }) => i.kind === "write" && i.word_fi && /^[a-zåäö-]+$/i.test(i.word_fi) && /^[a-zåäö-]+$/i.test(i.answer_fi))
      .filter(({ i }) => ![i.answer_fi, i.answer_fi.toLowerCase()].some(f => lex.read(f).some(x => x.lemma.toLowerCase() === i.word_fi!.toLowerCase())))
      .filter(({ r, i }) => r.id !== "gs-comparison" && !NAME.test(`: ${i.word_fi} ·`) && !["vanhemmat", "seistä", "vaunut"].includes(i.word_fi!) && !["gn-tekija", "gn-lauantaisin"].includes(r.id))      // hyvä → parempi, laulaa → laulaja, maanantai → maanantaisin: another entry
      .map(({ r, i }) => `${r.id}: ${i.word_fi} → ${i.answer_fi}`);
    expect(other).toEqual([]);
    expect(all.flatMap(({ r, i }) => i.slips.filter(s => ruleItemRight(i, s.fi)).map(s => `${r.id}: ${s.fi}`))).toEqual([]);
  });
  it("no sentence stands twice in the bank, so a check is never seen before its day; every link leads to a set that exists", () => {
    const seen = new Map<string, string>(), twice: string[] = [];
    for (const { r, i } of all) { const k = full(i).toLowerCase(); if (seen.has(k)) twice.push(`${seen.get(k)} + ${r.id}: ${k}`); seen.set(k, r.id); }
    expect(twice).toEqual([]);
    expect(rulesAll.flatMap(r => (r.more ?? []).filter(id => !taskById(id)).map(id => `${r.id} → ${id}`))).toEqual([]);
  });
});
