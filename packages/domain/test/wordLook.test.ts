import { describe, expect, it } from "vitest";
import { lineWords, LOOK_WORDS, type LookedWord } from "../src/index.ts";
import { FinnishLexicon, lookWord } from "../src/finnish.ts";
// @ts-expect-error vitest runs in Node; the package deliberately has no Node types
import { readFileSync } from "node:fs";

const at = (f: string) => JSON.parse(readFileSync(new URL(`../../../knowledge/dictionaries/fi/${f}`, import.meta.url), "utf8"));
const lex = new FinnishLexicon({ ...at("word-classes-v1.json"), words: at("inflection-types-v1.json").words });
const look = (w: string) => lookWord(w, lex);
/** «talo·i·ssa·ni» with what each piece says; a piece that cannot be cut out is left open. */
const cut = (l: LookedWord, item = 0, reading = 0) => { const r = l.items[item]!.readings[reading]!; return [r.stem, ...r.marks.map(m => `${m.text ?? "_"}=${m.id}`)].filter(x => x !== null).join(" "); };

describe("«Знайти слово» (finnish-morph-contrast, glosses)", () => {
  it.each([
    ["taloissani", "talo", "talo i=pl ssa=case.ine ni=poss.sg1"], ["vedessä", "vesi", "vede ssä=case.ine"], ["huoneeseen", "huone", "huonee seen=case.ill"], ["maahan", "maa", "maa han=case.ill"],
    ["kirjoja", "kirja", "kirjo j=pl a=case.par"], ["autot", "auto", "auto t=pl.nom"], ["kaupungissako", "kaupunki", "kaupungi ssa=case.ine ko=clitic.ko"], ["autoaan", "auto", "auto a=case.par an=poss.3"],
    ["talojeni", "talo", "talo j=pl e=case.gen ni=poss.sg1"], ["talooni", "talo", "talo o=case.ill ni=poss.sg1"], ["luen", "lukea", "lue n=person.sg1"], ["menin", "mennä", "men i=past n=person.sg1"],
    ["puhuisimme", "puhua", "puhu isi=cond mme=person.pl1"], ["tehdään", "tehdä", "teh dään=pass"], ["puhuttiin", "puhua", "puhu ttiin=pass.past"], ["syömään", "syödä", "syö mään=inf3.ill"],
    ["tullessani", "tulla", "tull essa=inf2.ine ni=poss.sg1"], ["tultuamme", "tulla", "tultu a=after mme=poss.pl1"], ["oppiakseni", "oppia", "oppia kse=inf1.tra ni=poss.sg1"], ["isompi", "iso", "iso mpi=comp"], ["halvin", "halpa", "halv in=sup"],
    ["en", "ei", "e n=person.sg1"], ["minulla", "minä", "minu lla=case.ade"], ["viidessä", "viisi", "viide ssä=case.ine"],
  ])("a form is taken apart into the dictionary word and its endings: %s", (form, lemma, pieces) => {
    const l = look(form);
    expect(l.items[0]!.lemma).toBe(lemma);
    expect(cut(l)).toBe(pieces);
  });
  it("the pieces always join back to the form that was asked", () => {
    const words = "ystävilleni huoneiden lapsilla kadulla hakemuksen suuntaan työntekijöille lähdettyään uimisesta asuneet luettavaa paremmassa kylmimmällä koululaisten isäänsä olisitteko menköön puhutaanko juoksemalla näkemättä keväisin kotonaan".split(" ");
    for (const w of words) for (const i of look(w).items) for (const r of i.readings) if (r.stem !== null) expect(r.stem + r.marks.map(m => m.text ?? "").join(""), w).toBe(w);
  });
  it("one form of several words: every common word is offered, and a word under its own form too", () => {
    expect(look("kuusi").items.map(i => i.lemma)).toEqual(["kuusi"]);                       // «your moon» is no reading worth a learner's time
    expect(look("alusta").items.map(i => i.lemma)).toEqual(["alku", "alus", "alusta"]);
    expect(look("voi").items.map(i => i.lemma)).toEqual(["voida", "voi"]);                  // can — and butter
    expect(look("ajan").items.map(i => i.lemma).sort()).toEqual(["aika", "ajaa"]);
    expect(look("voi").items[0]!.readings.map(r => r.marks.at(-1)!.id)).toEqual(["person.sg3", "person.sg3", "imp.sg2", "pres.neg"]);
    expect(look("taloni").items[0]!.readings).toEqual([expect.objectContaining({ also: true })]);
  });
  it("comparing adverbs are adverbs, and every word that is given has something said about its form", () => {
    expect(cut(look("nopeammin"))).toBe("nopea mm=comp in=adv");
    expect(cut(look("nopeimmin"))).toBe("nope imm=sup in=adv");
    expect(cut(look("kauniimmin"))).toBe("kaunii mm=comp in=adv");
    expect(look("lähemmin")).toMatchObject({ items: [{ lemma: "lähemmin" }], near: [] });
    expect(look("nopeammin").items[0]!.readings).toHaveLength(1);
    expect(look("paremmin").items.map(i => i.lemma)).toEqual(["paremmin"]);                 // and not «parempi» with nothing to say
    for (const w of ["paremmin", "aiemmin", "lähemmin", "myöhemmin", "harvemmin", "parempi", "aiempi", "vanhemmat", "parhaiten", "eniten", "enemmän"]) { expect(look(w).items.length, w).toBeGreaterThan(0); for (const i of look(w).items) expect(i.readings.length, `${w}: ${i.lemma}`).toBeGreaterThan(0); }
  });
  it("spoken forms lead to the written one; a written word is never taken for a spoken one", () => {
    expect(look("oon")).toMatchObject({ written: "olen", items: [{ lemma: "olla" }] });
    expect(look("semmosen")).toMatchObject({ written: "semmoisen", items: [{ lemma: "semmoinen" }] });
    for (const w of ["tosin", "toi", "et", "voin"]) expect(look(w).written, w).toBeNull();
  });
  it("what is not known is said to be not known, with existing words beside it; a name is a name", () => {
    expect(look("kaupungisa")).toMatchObject({ items: [], name: false });
    expect(look("kaupungisa").near[0]).toBe("kaupungissa");
    expect(look("tanaan").near).toContain("tänään");
    expect(look("liisalle")).toMatchObject({ items: [], name: true, near: [] });
    expect(look("qwrtzx")).toMatchObject({ items: [], name: false });
  });
  it("compounds show their parts, words their most useful forms", () => {
    expect(look("kielikurssille").items[0]!.parts).toEqual(["kieli", "kurssi"]);
    expect(look("asiakaspalvelusta").items[0]!.parts).toEqual(["asiakas", "palvelu"]);
    expect(look("talossa").items[0]!.parts).toEqual([]);
    expect(look("tekee").items[0]!.forms.map(f => f[1])).toEqual(["tehdä", "teen", "tekee", "teki", "tehnyt"]);
    expect(look("kuutta").items[0]!.forms.map(f => f[1])).toEqual(["kuusi", "kuuden", "kuutta", "kuuteen", "kuudet", "kuusia"]);
  });
  it("a pasted line gives its words once, in order, and never too many", () => {
    expect(lineWords("  Lapset leikkivät pihalla, kun lapset… tulivat! 25 ")).toEqual(["lapset", "leikkivät", "pihalla", "kun", "tulivat"]);
    expect(lineWords(Array.from({ length: 60 }, (_, i) => "sana" + "abcdefghij"[i % 10] + "klmnop"[Math.floor(i / 10)]).join(" "))).toHaveLength(LOOK_WORDS);
  });
});
