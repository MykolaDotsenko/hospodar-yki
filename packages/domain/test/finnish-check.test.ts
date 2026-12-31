import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { CHECK_RULES, cutText, formUk, checkRepeats, groupFindings, noteExample, noteFamily, placeStates, validateTextCheckNote, whyUk, type CheckFinding, type CheckRule, type TextCheckNote } from "../src/index.ts";
import { checkFinnish, correctedText, FinnishLexicon } from "../src/finnish.ts";

vi.setConfig({ testTimeout: 60_000 });                                                // hundreds of sentences and 60 whole texts: 2 s on a free machine, over 5 s on a busy CI runner
const read = (p: string) => JSON.parse(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));
const lex = new FinnishLexicon({ ...read("knowledge/dictionaries/fi/word-classes-v1.json"), words: read("knowledge/dictionaries/fi/inflection-types-v1.json").words });
const set: { wrong: { set: number; id: string; text: string; right: string }[]; ok: { id: string; text: string }[]; texts: { wrong: { id: string; text: string; edits: { wrong: string; right: string }[] }[]; ok: { id: string; text: string }[] } } = JSON.parse(readFileSync(new URL("./fixtures/learner-errors-v1.json", import.meta.url), "utf8"));
const more: { sets: Record<string, typeof set.texts> } = JSON.parse(readFileSync(new URL("./fixtures/learner-texts-v2.json", import.meta.url), "utf8"));
const same = (s: string) => s.toLowerCase().replace(/\s+/g, " ").replace(/[.!?]+$/, "");
const notes: TextCheckNote[] = read("learning/exercises/b1/high-yield/text-check-notes-v1.json").items;
const seen = new Map<string, CheckFinding[]>();                                        // the same sentence is read once
const sure = (t: string) => { let f = seen.get(t); if (!f) seen.set(t, f = checkFinnish(t, lex).filter(x => x.sure)); return f; };
const marked = (t: string) => sure(t).map(f => `${f.rule}: ${f.fragment} → ${f.fix}`);

describe("«Розбір тексту»: rules on the device, no network, no grade (LEARN-11, LE-06, feedback-uptake-not-rewriting)", () => {
  it("marks nothing in 260 correct sentences", () => {
    expect(set.ok.flatMap(x => marked(x.text).map(m => `${x.id} ${m}`))).toEqual([]);
  });
  it.each([[1, 0.86], [2, 0.94], [3, 0.97]])("set %i: at least the measured share of the mistakes is corrected exactly", (n, share) => {
    const w = set.wrong.filter(x => x.set === n), exact = w.filter(x => correctedText(x.text, sure(x.text)) === x.right).length;
    expect(w.length).toBeGreaterThan(80);
    expect(exact / w.length).toBeGreaterThanOrEqual(share);
  });
  it("the sentences as they should be are left in peace", () => {
    const extra = set.wrong.flatMap(x => sure(x.right).filter(f => f.layer !== "tone").map(f => `${x.id} ${f.rule}: ${f.fragment} → ${f.fix}`));
    expect(extra).toEqual([]);
  });
  it("whole texts: at least the measured share of the places is found, next to nothing is marked elsewhere or in right texts", () => {
    let n = 0, found = 0, elsewhere = 0;
    for (const x of set.texts.wrong) {
      const f = sure(x.text), at = x.edits.map(e => [x.text.indexOf(e.wrong), x.text.indexOf(e.wrong) + e.wrong.length] as const);
      n += at.length; found += at.filter(([a, b]) => f.some(y => y.start < b && y.end > a)).length;
      elsewhere += f.filter(y => y.layer !== "tone" && !at.some(([a, b]) => y.start < b && y.end > a)).length;
    }
    expect(n).toBe(284); expect(found / n).toBeGreaterThanOrEqual(0.8); expect(elsewhere).toBeLessThanOrEqual(1);
    expect(set.texts.ok.length).toBe(30);
    expect(set.texts.ok.flatMap(x => sure(x.text).filter(f => f.layer !== "tone").map(f => `${x.id} ${f.rule}: ${f.fragment} → ${f.fix}`))).toEqual([]);
  });
  /* shares of sets that were read while the rules were written; on texts nobody had read it was 40–42 % (first_run in the fixture) */
  it.each([["a", 384, 0.7, 0.62], ["b", 335, 0.5, 0.43], ["c", 319, 0.51, 0.44], ["d", 397, 0.61, 0.53]] as const)("whole learner texts, set %s: %i places, at least the measured share is found and corrected", (name, places, share, exact) => {
    const { wrong, ok } = more.sets[name]!; let n = 0, found = 0, fixed = 0, elsewhere = 0;
    for (const x of wrong) {
      const f = sure(x.text), at = x.edits.map(e => { const a = x.text.indexOf(e.wrong); return [a, a + e.wrong.length, e.right] as const; });
      n += at.length;
      for (const [a, b, right] of at) { const here = f.filter(y => y.start < b && y.end > a); if (here.length) found++; if (here.length && same(correctedText(x.text, here)) === same(x.text.slice(0, a) + right + x.text.slice(b))) fixed++; }
      elsewhere += f.filter(y => y.layer !== "tone" && !at.some(([a, b]) => y.start < b && y.end > a)).length;
    }
    expect(n).toBe(places); expect(found / n).toBeGreaterThanOrEqual(share); expect(fixed / n).toBeGreaterThanOrEqual(exact);
    expect(elsewhere).toBeLessThanOrEqual(2);
    expect(ok).toHaveLength(25);
    expect(ok.flatMap(x => sure(x.text).filter(f => f.layer !== "tone")).length).toBeLessThanOrEqual(1);
  });
  const ONE: [CheckRule, string, string][] = [
    ["word-spelling", "Tämä on hyvä ravintlola.", "Tämä on hyvä ravintola."],
    ["age", "Minulla on 35 vuotta.", "Minä olen 35 vuotta vanha."],
    ["adposition-order", "Menen kanssa ystävä.", "Menen ystävän kanssa."],
    ["sentence-start", "Se sopii hyvin. minä tulen huomenna.", "Se sopii hyvin. Minä tulen huomenna."],
    ["repeat", "Asun talossa talossa kolmannessa kerroksessa.", "Asun talossa kolmannessa kerroksessa."],
    ["each", "Käyn uimassa joka viikolla.", "Käyn uimassa joka viikko."],
    ["also", "En myös tiedä sitä.", "En myöskään tiedä sitä."],
    ["on-adjective", "Onko mahdollinen tulla huomenna?", "Onko mahdollista tulla huomenna?"],
    ["travel", "Menen bussi töihin.", "Menen bussilla töihin."],
    ["predicate", "Huone on kylmää.", "Huone on kylmä."],
    ["government", "Olen kiinnostunut suomen kieli.", "Olen kiinnostunut suomen kielestä."],
    ["when", "Tulen maanantai töihin.", "Tulen maanantaina töihin."],
    ["government", "Tutustuin naapurin poika.", "Tutustuin naapurin poikaan."],
    ["government", "Kysyn sinua.", "Kysyn sinulta."],
    ["set-phrase", "Olen eri mieli.", "Olen eri mieltä."],
    ["quantity", "Varastossa on monta vanhoja pyöriä.", "Varastossa on monta vanhaa pyörää."],
    ["agree", "Moni siilejä nukkuu.", "Moni siili nukkuu."],
    ["person", "Perhe syövät ilman minua.", "Perhe syö ilman minua."],
    ["negation", "Älkää myöskään jättää kuppeja pöydälle.", "Älkää myöskään jättäkö kuppeja pöydälle."],
    ["object", "Häkki ei tarvitse siivota.", "Häkkiä ei tarvitse siivota."],
    ["none", "Kotona ei ole kukaan.", "Kotona ei ole ketään."],
    ["word-choice", "Sivu ei avaa.", "Sivu ei avaudu."],
    ["passive", "Koulutus järjestää 4. huhtikuuta.", "Koulutus järjestetään 4. huhtikuuta."],
    ["duration", "Lähdemme viikolle Tallinnaan.", "Lähdemme viikoksi Tallinnaan."],
    ["when", "Kissa herää vasta iltana.", "Kissa herää vasta illalla."],
    ["possessive", "Haen ne mielellään.", "Haen ne mielelläni."],
    ["copula", "Valot olleet rikki.", "Valot ovat olleet rikki."],
    ["where", "Putosin tuolista.", "Putosin tuolilta."],
    ["where-to", "Lapset olivat jo menneet kotona.", "Lapset olivat jo menneet kotiin."],
    ["infinitive", "Kehotan teitä tarkistaa laskun.", "Kehotan teitä tarkistamaan laskun."],
    ["predicate", "Reppu on iso ja painavaa.", "Reppu on iso ja painava."],
    ["more", "Tämä on halvin kuin tuo.", "Tämä on halvempi kuin tuo."],
    ["adposition", "Olen täällä kahdeksan asti.", "Olen täällä kahdeksaan asti."],
  ];
  it.each(ONE)("%s: %s", (rule, wrong, right) => {
    const f = sure(wrong);
    expect(f.map(x => x.rule)).toContain(rule);
    expect(correctedText(wrong, f)).toBe(right);
    expect(marked(right)).toEqual([]);
  });
  it("right sentences that a rule once marked: names, the month it already is, before that, the rest, something in an if-clause, anyone sees", () => {
    for (const ok of ["Marta ei tullut kouluun.", "Hän lupasi maksaa kesäkuussa, mutta nyt on jo syyskuu.", "Maksanko sitä ennen tavallisen summan?", "Voisit käydä iltakoulua, niin että opiskelisit loput hitaammin.",
      "Jos et ymmärrä jotain, pyydä apua.", "Museossa oppii helposti, koska asiat näkee itse.", "Menemme syyslomalla Lahteen avajaisviikoksi.",
      "Hotellin voin varata minä vielä tänään.", "Nyt se hetki sitten tulee.", "Mene sinä rauhassa, äläkä jätä mitään väliin.", "En usko, että teit sen tahallasi.", "Kävelimme vanhassakaupungissa.", "Tammikuu on kylmempi kuin lokakuu."]) expect(checkFinnish(ok, lex).map(f => `${f.rule}: ${f.fragment}`), ok).toEqual([]);
    for (const [wrong, rule] of [["Olen täällä jo syyskuu.", "month"], ["Kävin kaupassa ennen työn.", "before"], ["En ymmärrä jotain.", "any"], ["Lapset tekee itse ruokaa.", "person"], ["Voitko auttaa minä?", "government"], ["Muutan tänne kaksi vuotta sitten.", "tense"], ["Älkää ota sitä, äläkä otat tätä.", "negation"]] as const) expect(sure(wrong).map(f => f.rule), wrong).toContain(rule);
  });
  it("right sentences that look like the mistakes of the wider rules", () => {
    for (const ok of ["Menen työhön joka aamu sopisiko perjantai", "Kuuntelen aamun uutiset.", "Kaikki, minkä näimme matkalla, oli uutta.", "En anna sen pilata iltaa.", "Joku mies kysyy sinua.", "Vuokrasin pöydän numero 57.", "Kola ja kaksi lapiota ovat oven takana.", "Odotan puoli tuntia.", "Säännöt pitää lukea.", "Hän voitti kilpailun, mikä on hienoa.", "Ovi ei avaa itseään.", "Minusta tuli opettaja.", "Lähden viikoksi ja palaan sunnuntai-iltana.", "Ryhmä ja opettaja syövät yhdessä.", "Osallistun kurssille.", "Ilmoittaudun verkossa.", "Portaat on juuri maalattu, ja maali on vielä märkää."])
      expect(sure(ok).filter(f => f.layer !== "tone").map(f => `${ok} ${f.rule}: ${f.fragment} → ${f.fix}`)).toEqual([]);
    expect(() => checkFinnish("Kaupassa on niin, lähellä", lex)).not.toThrow();      // a rule once looked past the last word
  });
  it("a boat moored at a pier and a walk inside a place are right; standing on the platform and going to a place still need another form", () => {
    for (const ok of ["Vene on kiinni laiturissa.", "Laiva odottaa laiturissa.", "Minä kävelen kirjastossa.", "Ajoin keskustassa.", "Bussi pysähtyi Lahdessa.", "Isoäiti kaatui liukkaalla tiellä."]) expect(sure(ok).map(f => `${f.fragment} → ${f.fix}`), ok).toEqual([]);
    for (const [wrong, right] of [["Seisoin laiturissa viisi minuuttia.", "Seisoin laiturilla viisi minuuttia."], ["Menen kirjastossa.", "Menen kirjastoon."]] as const) expect(correctedText(wrong, sure(wrong))).toBe(right);
  });
  it("right sentences of the app's own material that the wider rules once marked", () => {
    for (const ok of ["Sopisiko sinulle ensi lauantai?", "Käyn vanhempieni luona joka toinen viikonloppu.", "Teksti on liian pientä, tarvitsen silmälasit.", "Kevätjää on heikkoa.", "Saunan käyttö on maksutonta.", "Tiedän kyllä, ettei se ole helppoa.", "Meillä käy paljon asiakkaita.", "Osa halusi viedä lapset huvipuistoon.",
      "Yhdistys auttaa uusia tulijoita arjessa.", "Saisinko vielä palan kakkua?", "Pakkaukset pitää tarvittaessa huuhtaista.", "Minulla on ikävä kotimaata.", "Testi on nyt ohi, kiitos kaikille.", "Lapset voi ottaa mukaan.", "Ammateissa on enemmän yhteistä kuin luulisi.", "Ennen ei ostettu uutta, vaan korjattiin vanha.", "Näytöt siirtää muuttofirma."])
      expect(sure(ok).filter(f => f.layer !== "tone").map(f => `${ok} ${f.rule}: ${f.fragment} → ${f.fix}`)).toEqual([]);
  });
  it("a day that is itself the matter, and a stretch of time, are left as they are", () => {
    for (const x of ["Sopisiko perjantai?", "Käykö sinulle maanantai?", "Mä menen töihin joka aamu, sopisiko perjantai", "Odotan hetken, että hän tulee.", "Ilmoittaudu viimeistään viikkoa ennen kurssia.", "Menen perjantai-iltana ravintolaan."])
      expect(sure(x).filter(f => f.layer !== "tone").map(f => `${x} ${f.rule}`)).toEqual([]);
  });
  it("every rule has met a mistake it corrects", () => {
    const met = new Set([...set.wrong.map(x => x.text), ...ONE.map(x => x[1]), "Haluan ostaa pölynimurrin.", "Mä oon kotona.", "Hän opettaja."].flatMap(t => checkFinnish(t, lex).map(f => f.rule)));
    expect(CHECK_RULES.filter(r => !r.startsWith("link-") && r !== "usual-form" && !met.has(r))).toEqual([]);      // the link rules correct nothing: own-text-flow.test.ts; «usual-form» is no rule: finnish-form-guess.test.ts
  });
  it("relaxed forms are not mistakes: apart from the rest, and silent in the learner's own speech", () => {
    const g = groupFindings(checkFinnish("Mä oon kotona ja sä tuut kohta.", lex));
    expect(g.places).toEqual([]);
    expect(g.tone.map(f => f.fragment)).toEqual(["Mä", "oon", "sä", "tuut"]);
    expect(checkFinnish("mä oon kotona ja sä tuut kohta", lex, { spoken: true })).toEqual([]);
  });
  it("a word no list has is only a question, never a correction", () => {
    const g = groupFindings(checkFinnish("Haluan ostaa pölynimurrin.", lex));
    expect(g.places).toEqual([]);
    expect(g.doubts.map(f => f.fragment)).toEqual(["pölynimurrin"]);
  });
});

describe("«Розбір тексту»: the explanation beside each place (balanced-deep-surface-feedback)", () => {
  it("every rule has one valid card, and no card is without a rule", () => {
    expect(notes.filter(n => !validateTextCheckNote(n)).map(n => n.id)).toEqual([]);
    expect(notes.map(n => n.rule).sort()).toEqual([...CHECK_RULES].sort());
  });
  it("the example sentences are correct Finnish for the rules themselves", () => {
    expect(notes.flatMap(n => n.examples.flatMap(e => marked(e.fi).map(m => `${n.id} ${m}`)))).toEqual([]);
  });
  it("the example never gives away the learner's own right form", () => {
    const shown = set.wrong.flatMap(x => sure(x.text).flatMap(f => { const e = noteExample(notes.find(n => n.rule === f.rule)!, f); return e && f.fix && f.fix.length > 4 && e.fi.toLowerCase().split(/[^\p{L}]+/u).includes(f.fix.toLowerCase()) ? [`${x.id} ${f.fix}`] : []; }));
    expect(shown).toEqual([]);
  });
  it("the reason names the word and the form it asks for", () => {
    const [f] = sure("Odotan bussi kotona.");
    const why = whyUk(notes.find(n => n.rule === f!.rule)!, f!);
    expect(why).toContain("odottaa"); expect(why).toContain("партитив"); expect(why).not.toMatch(/[{}]/);
    expect(set.wrong.flatMap(x => sure(x.text).map(g => whyUk(notes.find(n => n.rule === g.rule)!, g))).filter(w => /[{}]|undefined|null/.test(w))).toEqual([]);
  });
  it("two words that Ukrainian does not tell apart: every pair the rules know is explained", () => {
    const card = notes.find(n => n.rule === "word-choice")!, pairs = set.wrong.flatMap(x => sure(x.text).filter(f => f.rule === "word-choice"));
    expect(pairs.length).toBeGreaterThan(8);
    expect(pairs.filter(f => !card.words?.[f.lemma!]).map(f => f.lemma)).toEqual([]);
    expect(whyUk(card, pairs.find(f => f.lemma === "tuntea")!)).toContain("Tietää");
  });
  it("a misbuilt verb form leads to practice of verbs, a noun form to nouns", () => {
    const n = { family: "nominals" };
    expect([noteFamily(n, { form: { lemma: "asua", tag: "pres.sg1" } }), noteFamily(n, { form: { lemma: "koti", tag: "sg.ine" } }), noteFamily({ family: null }, {})]).toEqual(["verbs", "nominals", null]);
  });
  it("what repeats: the same kind of place in two of the latest texts, counted by texts, slips of the finger left out", () => {
    const bad = "Menen kauppa. Menen koulu. Olen kotana.", other = "Menen tori. Olen kotana.", good = "Menen kauppaan.";
    const of = (...t: string[]) => checkRepeats(t.map(sure)).map(r => [r.rule, r.texts, r.latest.fragment, r.latest.fix]);
    expect(of(bad)).toEqual([]);
    expect(of(bad, good)).toEqual([]);
    expect(of(bad, good, other)).toEqual([["where-to", 2, "tori", "torille"]]);
  });
  it("«kaikki» with a plural noun and a passive perfect is right; with an active singular verb it is not", () => {
    expect(marked("Kaikki lahjat on ostettu.")).toEqual([]);
    expect(marked("Kaikki lapset on kotona.")).toEqual(["person: on → ovat"]);
  });
  it("a small word that belongs to the verb, a time of day, a report of the past and «if one did» are right; the same words used wrongly are still marked", () => {
    for (const ok of ["Kello neljä oppilaat lähtevät kotiin.", "Kellon lyödessä kaksitoista kaikki nostivat lasinsa.", "Lapset, pukekaa lämpimät vaatteet päälle!", "Käydään lasku läpi yhdessä!",
      "Löydät halvan lennon vertailemalla hintoja netissä.", "Lehti kertoo matkailijoiden määrän kasvaneen viime vuonna.", "Epäilen jonkun varastaneen pyöräni eilen.", "Keittiöstä saisi valoisamman, jos seinät maalaisi valkoisiksi."]) expect([ok, marked(ok)]).toEqual([ok, []]);
    expect(marked("Kaksi oppilaat tulivat myöhässä.")).toEqual(["quantity: oppilaat → oppilasta"]);
    expect(marked("Pallo on tuoli päälle.")).toEqual(["adposition: tuoli → tuolin"]);
    expect(marked("Löysin puhelimen netissä.")).toEqual(["buy-where: netissä → netistä"]);
    expect(marked("Eilen ostan uuden puhelimen.")).toEqual(["tense: ostan → ostin"]);
    expect(marked("Jos lapset ostaisi jäätelöä, äiti suuttuisi.")).toEqual(["person: ostaisi → ostaisivat"]);
  });
  it("names the form of the right word in the learner's language", () => {
    expect(formUk({ lemma: "kauppa", tag: "sg.ill" })).toBe("«куди? у що?», наприклад -oon, -iin, -seen");
    expect(formUk({ lemma: "asua", tag: "pres.sg1" })).toBe("теперішній час, «я»");
    expect(formUk(undefined)).toBeNull();
  });
});

describe("«Розбір тексту»: after the learner's own repair (prompted-self-repair)", () => {
  const text = "Minä haluan uusi hana. Olen kotona monta päivä.", first = groupFindings(checkFinnish(text, lex)).places;
  const after = (now: string) => placeStates(first, text, now, groupFindings(checkFinnish(now, lex)).places);
  it("a place is fixed only when the right form is there", () => {
    expect(first.map(f => f.fragment)).toEqual(["uusi hana", "päivä"]);
    expect(after(text)).toEqual(["open", "open"]);
    expect(after("Minä haluan uuden hanan. Olen kotona monta päivä.")).toEqual(["fixed", "open"]);
    expect(after("Minä haluan hana. Olen kotona pitkään ja odotan.")).toEqual(["changed", "changed"]);
  });
  it("a rewrite only just begun has not repaired what it has not reached", () => {
    expect(after("")).toEqual(["open", "open"]);
    expect(after("Minä haluan")).toEqual(["open", "open"]);
  });
  it("cuts the text at the places without losing a character", () => {
    const cut = cutText(text, first);
    expect(cut.map(p => p.text).join("")).toBe(text);
    expect(cut.filter(p => p.finding).map(p => p.text)).toEqual(["uusi hana", "päivä"]);
  });
  it("relaxed forms of a friend's message are named as spoken, never as mistakes", () => {
    const rules = (t: string) => checkFinnish(t, lex).map(f => `${f.rule} ${f.fragment} → ${f.fix}`);
    expect(rules("Voin hakee sut kuudelta.")).toEqual(["spoken hakee → hakea", "spoken sut → sinut"]);
    expect(rules("Meidän vanha alkaa olla aika surkeessa kunnossa.")).toEqual(["spoken surkeessa → surkeassa"]);
    expect(rules("Olin eilen kipeenä.")).toEqual(["spoken kipeenä → kipeänä"]);
    expect(rules("Tarviin apua.")).toEqual(["spoken Tarviin → Tarvitsen"]);
  });
  it("right phrases that look like a known mistake are left alone, and the mistake itself is still found", () => {
    for (const t of ["Flunssa vei minulta koko viime viikon.", "Odotamme paikalle noin kahtasataa kävijää.", "Osallistuin syyskuussa järjestämällenne valokuvauskurssille.", "Laita viestiä, niin tiedän varata paikan autosta."]) expect(checkFinnish(t, lex), t).toEqual([]);
    for (const [t, fix] of [["Olin kipeä viime viikon.", "viikolla"], ["Osallistuin kurssissa.", "kurssiin"], ["Minä tiedän uida.", "osaan"]] as const) expect(checkFinnish(t, lex).map(f => f.fix), t).toContain(fix);
  });
});
