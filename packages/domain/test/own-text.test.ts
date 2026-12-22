import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clinicTaskKind, cueStillThere, exampleFor, findOwnTextCues, OWN_TEXT_MAX_CUES, OWN_TEXT_RECENT, OWN_TEXT_RULE_IDS, ownTextCues, ownTextRepeats, ownTextWords, validateOwnTextCard,
  type ClinicItem, type OwnTextCard, type OwnTextRuleId } from "../src/index.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));
const clinic: ClinicItem[] = read("learning/exercises/b1/high-yield/writing-repair-clinic.json").items;
const cards: OwnTextCard[] = read("learning/exercises/b1/high-yield/own-text-cues-v1.json").items;
const words = ownTextWords(read("knowledge/dictionaries/b1/word-forms-v1.json"));
const rules = (text: string, kind: Parameters<typeof findOwnTextCues>[1]["kind"] = null) => findOwnTextCues(text, { kind, words }).map(c => c.rule);
const quoted = (text: string, rule: OwnTextRuleId) => findOwnTextCues(text, { kind: null, words }).find(c => c.rule === rule)?.spans.map(s => s.fragment) ?? [];

/** One learner sentence that must be noticed and its repair, which must not be: [rule, wrong, quoted words, right]. */
const PAIRS: [OwnTextRuleId, string, string, string][] = [
  ["koska-alone", "En tule töihin. Koska olen kipeä.", "Koska olen kipeä", "En tule töihin, koska olen kipeä."],
  ["minulla-on", "Minä olen kiire tänään.", "olen kiire", "Minulla on kiire tänään."],
  ["must-whom", "Minä täytyy lähteä.", "Minä täytyy", "Minun täytyy lähteä."],
  ["negation", "En menen kotiin.", "En menen", "En mene kotiin."],
  ["negation", "Minulla ei on autoa.", "ei on", "Minulla ei ole autoa."],
  ["person", "Lapset puhuu suomea.", "Lapset puhuu", "Lapset puhuvat suomea."],
  ["person", "Ihmiset ei tiedä sitä.", "Ihmiset ei", "Ihmiset eivät tiedä sitä."],
  ["where-to", "Huomenna menen kauppa.", "menen kauppa", "Huomenna menen kauppaan."],
  ["where-to", "Tuletko asema?", "Tuletko asema", "Tuletko asemalle?"],
  ["where", "Asun Tampere.", "Asun Tampere", "Asun Tampereella."],
  ["by-what", "Menen aina bussi.", "Menen aina bussi", "Menen aina bussilla."],
  ["buy-where", "Ostan vaatteet, ja ostan kirpputori.", "ostan kirpputori", "Ostan vaatteet kirpputorilta."],
  ["weekday", "Voin tulla ja tulen perjantai.", "tulen perjantai", "Tulen perjantaina."],
  ["month", "Lähden Kiovaan 5. toukokuu.", "5. toukokuu", "Lähden Kiovaan 5. toukokuuta."],
  ["year", "Muutin Suomeen 2022 vuonna.", "2022 vuonna", "Muutin Suomeen vuonna 2022."],
  ["quantity", "Odotin kaksi viikko.", "kaksi viikko", "Odotin kaksi viikkoa."],
  ["quantity", "Kurssi maksaa 50 euro.", "50 euro", "Kurssi maksaa 50 euroa."],
  ["have-not", "Minulla ei ole aika tänään.", "ei ole aika", "Minulla ei ole aikaa tänään."],
  ["object", "Haluan varata ajan ja tarvitsen todistus.", "tarvitsen todistus", "Tarvitsen todistuksen."],
  ["like", "Tykkään kahvia.", "Tykkään kahvia", "Tykkään kahvista."],
  ["help-whom", "Voitko auttaa minut?", "auttaa minut", "Voitko auttaa minua?"],
  ["whose", "Asun perhe kanssa.", "perhe kanssa", "Asun perheen kanssa."],
  ["language", "Puhun vähän suomi.", "Puhun vähän suomi", "Puhun vähän suomea."],
  ["since", "Asun Suomessa kaksi vuotta.", "Asun Suomessa kaksi vuotta", "Olen asunut Suomessa kaksi vuotta."],
  ["thanks-for", "Kiitos kutsu!", "Kiitos kutsu", "Kiitos kutsusta!"],
  ["good-day", "Hyvä viikonloppu!", "Hyvä viikonloppu", "Hyvää viikonloppua!"],
  ["written-suffix", "Minun mielestä se on hyvä.", "Minun mielestä", "Minun mielestäni se on hyvä."],
  ["dots", "Hyvaa paivaa!", "Hyvaa", "Hyvää päivää!"],
  ["verb-chain", "Menen ostaa leipää.", "Menen ostaa", "Menen ostamaan leipää."],
  ["verb-chain", "En pysty tulla tänään.", "pysty tulla", "En pysty tulemaan tänään."],
  ["verb-chain", "Haluan varaamaan ajan.", "Haluan varaamaan", "Haluan varata ajan."],
  ["verb-chain", "Pyydän teitä korjata oven.", "Pyydän teitä korjata", "Pyydän teitä korjaamaan oven."],
  ["stem", "Olin eilen kauppassa.", "kauppassa", "Olin eilen kaupassa."],
  ["stem", "Hana on rikki kylpyhuonessa.", "kylpyhuonessa", "Hana on rikki kylpyhuoneessa."],
  ["agree", "Meillä on pieni lapset.", "pieni lapset", "Meillä on pieniä lapsia."],
  ["agree", "Lapset ovat iloinen.", "ovat iloinen", "Lapset ovat iloisia."],
  ["must-whom", "Hän ei tarvitse tulla.", "Hän ei tarvitse", "Hänen ei tarvitse tulla."],
  ["must-whom", "Lapsi pitää olla kotona.", "Lapsi pitää", "Lapsen pitää olla kotona."],
  ["person", "Kurssit on kalliita.", "Kurssit on", "Kurssit ovat kalliita."],
  ["quantity", "Tulin ennen kesäloma.", "ennen kesäloma", "Tulin ennen kesälomaa."],
  ["have-not", "Hänellä ei ole tietokone.", "ei ole tietokone", "Hänellä ei ole tietokonetta."],
  ["have-not", "En syö kala.", "En syö kala", "En syö kalaa."],
  ["have-not", "Älkää lähettäkö lasku.", "Älkää lähettäkö lasku", "Älkää lähettäkö laskua."],
  ["object", "Haluan juoda kahvi.", "juoda kahvi", "Haluan juoda kahvia."],
  ["help-whom", "Naapurit auttoivat minulle.", "auttoivat minulle", "Naapurit auttoivat minua."],
  ["like", "Minä pidän se.", "pidän se", "Minä pidän siitä."],
  ["since", "Hana vuotaa jo kaksi viikkoa.", "vuotaa jo kaksi viikkoa", "Hana on vuotanut jo kaksi viikkoa."],
  ["written-suffix", "Minun naapuri on mukava.", "Minun naapuri", "Naapurini on mukava."],
  ["comma", "Luulen että se on totta.", "Luulen että", "Luulen, että se on totta."],
];

/** Mistakes whose repair the old examples gave away (second editor round). */
const LEAKS: typeof PAIRS = [
  ["agree", "Muutimme vanha asunnossa asuvat naapurit.", "vanha asunnossa", "Vanhassa asunnossa."],
  ["verb-chain", "Menen uida.", "Menen uida", "Menen uimaan."],
  ["stem", "Istun rantalla.", "rantalla", "Istun rannalla."],
  ["stem", "Tulen iltalla.", "iltalla", "Tulen illalla."],
  ["object", "Ostan takki.", "Ostan takki", "Ostan takin."],
  ["person", "Lapset on koulussa.", "Lapset on", "Lapset ovat koulussa."],
  ["whose", "Olin kotona sisko takia.", "sisko takia", "Olin kotona siskon takia."],
];
/** Words that belong to the pattern itself, not to the learner's word. */
const GENERAL = new Set(["vuonna", "minulla", "täytyy", "pitää", "tarvitse", "kanssa"]);

describe("cues on the learner's own text (prompted-self-repair, feedback-uptake-not-rewriting, LEARN-11)", () => {
  it("own text cues: every form rule quotes the learner's own words where the form is wrong and is silent once it is repaired", () => {
    for (const [rule, wrong, words, right] of PAIRS) {
      expect(quoted(wrong, rule), wrong).toContain(words);
      expect(rules(right), right).toEqual([]);
    }
    const covered = new Set<string>([...PAIRS.map(p => p[0]), "no-reason", "no-greeting", "no-closing", "demand", "mina-start"]);
    expect(OWN_TEXT_RULE_IDS.filter(r => !covered.has(r))).toEqual([]);                      // a new rule needs its pair here
  });

  it("own text cues: a letter without greeting or closing, an opinion without a reason and a demand to an office are named only in that kind of text", () => {
    expect(rules("Kylpyhuoneessa on kosteutta. Voisitteko tulla katsomaan?", "formal")).toEqual(["no-greeting", "no-closing"]);
    expect(rules("Hei! Kylpyhuoneessa on kosteutta. Voisitteko tulla katsomaan? Terveisin Oleh", "formal")).toEqual([]);
    expect(rules("Kylpyhuoneessa on kosteutta. Voisitteko tulla katsomaan?", "opinion")).toEqual(["no-reason"]);
    expect(rules("Etätyö on hyvä, koska aikaa säästyy. Kannatan sitä.", "opinion")).toEqual([]);
    expect(rules("Hei! Korjatkaa ovi heti. Kiitos.", "formal")).toEqual(["demand"]);
    expect(rules("Moi! Auta minua muutossa! Nähdään.", "message")).toEqual([]);              // a friend may be asked plainly
    expect(rules("Hei!\nLähetän lomakkeen huomenna.\nYstävällisin terveisin\nAnna Koval\nKoivukatu 5\n00100 Helsinki", "formal")).toEqual([]);
    expect(rules("Hei! Soita minulle, jos tarvitset lisätietoja. Haluan aloittaa työt heti. Kiitos avusta!", "formal")).toEqual([]);
    expect(rules("Minä asun täällä. Minä olen kokki. Minä puhun suomea.")).toEqual(["mina-start"]);
  });

  it("own text cues: silent on every model text of the writing bank and on correct look-alikes; every deliberately weak draft gets at least one", () => {
    for (const i of clinic) {
      expect(rules(i.model_fi, clinicTaskKind(i)), i.id).toEqual([]);
      expect(rules(i.first_draft_fi, clinicTaskKind(i)).length, i.id).toBeGreaterThan(0);
    }
    for (const fine of ["Tänään on maanantai.", "Joka perjantai menen saunaan.", "Kuinka paljon ihmiset maksavat?", "En minä voi sille mitään.", "Olen aika väsynyt.",
      "Sinä ja minä olemme ystäviä.", "Koska kurssi alkaa?", "Miksi jäit kotiin? Koska satoi.", "Kello 12 lapsi tuli kotiin.", "Odotan vastauksen tulevan pian.",
      "Asun täällä vielä kaksi vuotta.", "Tule koska tahansa.", "Pidän huolta lapsista.", "Soitan pianoa.", "Lapset on viety kouluun.", "Hän pitää sinusta.",
      // right Finnish the language editor found flagged (round 2026-12-22-owntext)
      "Menen työ- ja elinkeinotoimistoon.", "Käyn usein kahvila Ursulassa.", "Haluan oppia suomea nopeasti.", "Työskentelen viisi päivää viikossa.",
      "Keväällä 2022 sisko muutti Puolaan.", "Klo 17.30 kurssi alkaa.", "Viikolla 8 kurssi on tauolla.", "Minua ovat auttaneet paljon ystävät ja naapurit.", "Enkö minä saa tulla mukaan?",
      "Lapset tulee hakea päiväkodista ennen kello viittä.", "Työskentelen lääkäri sairaalassa.", "Tähän pitäisi tulla uimahalli.", "Säästän vuodessa 2000 euroa.",
      "Odotan, että tulee perjantai.", "Mikä päivä tapaamme, maanantai vai tiistai?", "Minulla ei ole auto kunnossa.", "Autoin lapset autoon.", "Odotan vastauksen saapumista.",
      "Kiitos viestin lähettämisestä.", "En lähtenyt ulos, varsinkin koska satoi.", "Koska tahansa sopii minulle.", "Opiskelen suomi toisena kielenä -kurssilla.",
      "Vaatteet on hyvä pestä usein.", "Liput on ostettu.", "Kirjat on palautettava maanantaina.", "Ne voi pestä koneessa.", "Meidän perhe asuu Espoossa.", "Opettaja kirjoittaa taululle.",
      // the second editor round aimed at the widened rules: ennen «formerly», ilman «of the air», states, names, haluta + where, loanwords
      "Ennen ruoka oli halvempaa.", "Ennen perhe söi yhdessä joka ilta.", "Ilman laatu on parempi maalla.", "Minulla ei ole kiire.", "Minulla ei ole nälkä.",
      "Täällä ei ole vielä talvi.", "Meillä ei ole vielä loma.", "Minulla ei ole tänään syntymäpäivä.", "Puhelimessa ei ole vika, vaan laturissa.",
      "Meillä ei ole kurssi vielä alkanut.", "Tyttäreni on jo viisi vuotta vanha.", "Muutosta on jo kaksi vuotta.", "Kurssi alkaa jo kolme viikkoa ennen joulua.",
      "Annan isä on lääkäri.", "Onko hän Annan sisko?", "Onko hän alan ammattilainen?", "Onko minun mahdollista saada aika?", "Minun aamulla pitää herätä kuudelta.",
      "Minun parhaat suomalaiset ystäväni asuvat Turussa.", "Minulla on kysymys teille.", "Kysymyksiä minulle voi lähettää sähköpostilla.",
      "Hän lainasi autonsa minulle.", "Haluatko tanssimaan?", "Haluaisitko syömään perjantaina?", "Haluan lämpimään maahan lomalle.", "Haluan Roomaan.",
      "Asunto olisi pieni perheelle.", "Onko takki iso lapselle?", "Puhelin hajosi, ja minun pitää tilata uusi netistä.", "Naapurimme ovat iloinen, ystävällinen perhe.",
      "Voitko ne lähettää minulle?", "Voimmeko lapset ottaa mukaan?", "Minun täytyy käydä autokoulu.", "Kaikille voi käydä vahinko.", "Pidätkö sinä?",
      "Siitä tykkää myös opettaja.", "Minua kiinnostaa enemmän historia kuin matematiikka.", "Eilen puoli kolme kokous alkoi.",
      "Kodin lähellä kauppa ja koulu ovat tärkeitä.", "Osoite on Koulukatu 5 asunto 12.", "Kävimme karaokessa.", "Elämän tempossa on eroja.",
      "Menen reppu selässä kouluun.", "Huomenna ei tule bussi ollenkaan.", "Sitä ei voi korvata raha.", "Viikko jälkeen joulun lähdin kotiin.",
      "Passi pitää olla mukana.", "Noin kahdeksan opettaja tuli.", "Sitä ei saa tehdä lapsi yksin.", "Annalle soitti isä."])
      expect(rules(fine), fine).toEqual([]);
  });

  it("own text cues: the question fits the mistake — a word before kanssa, a time word, an occupation, a person called and a verb with its own case never get «where to?» or «what?»", () => {
    const only = (text: string, rule: OwnTextRuleId | null) => expect(rules(text), text).toEqual(rule ? [rule] : []);
    only("Menen ystävä kanssa kauppaan.", "whose");
    only("Asun perhe kanssa Vantaalla.", "whose");
    only("Soitan lääkäri huomenna.", "help-whom");
    for (const t of ["Menen aamu töihin.", "Käyn viikonloppu saunassa.", "Luen ilta kirjaa.", "Haluan tulla opettaja.", "Haluan osallistua kurssi.", "Haluan vastata viesti.", "Haluan kysyä opettaja.",
      "Haluan jäädä koti.", "Maksan kortti.", "Annoin opettaja kirjan.", "Pidän tauko."]) only(t, null);      // seen by no rule yet: silence, not a wrong question
  });

  it("own text cues: at most three at a time, the message before the forms, and never two of one kind while another kind is waiting", () => {
    const weak = "Minä asun Suomessa kaksi vuotta. Minä menen työ joka aamu. Minun mielestä koti on märkä jo monta päivä. Minä haluan uusi hana. Tulkaa heti. Hyva paiva.";
    const got = ownTextCues(weak, { kind: "formal" });
    expect(got.shown).toHaveLength(OWN_TEXT_MAX_CUES);
    expect(got.shown.map(c => c.layer)).toEqual(["content", "form", "tone"]);
    expect(got.more).toBe(findOwnTextCues(weak, { kind: "formal" }).length - OWN_TEXT_MAX_CUES);
    for (const c of got.shown) for (const s of c.spans) expect(got.text.slice(s.start, s.end)).toBe(s.fragment);
    expect(ownTextCues(weak, { kind: "formal" }, r => r !== got.shown[0]!.rule).shown.map(c => c.rule)).not.toContain(got.shown[0]!.rule);
    expect(ownTextCues("", { kind: "formal" }).shown).toEqual([]);
  });

  it("own text cues: a cue is «changed» only when its pattern has left the text being rewritten", () => {
    const [cue] = findOwnTextCues("Menen kauppa.", { kind: null });
    expect(cueStillThere(cue!, "Menen kauppa huomenna.", { kind: null, words })).toBe(true);
    expect(cueStillThere(cue!, "Menen huomenna kauppaan.", { kind: null })).toBe(false);
  });

  it("own text cue cards: one question per rule, no corrected form for the learner's word, two or more examples that no rule would mark", () => {
    expect(cards.map(c => c.rule).sort()).toEqual([...OWN_TEXT_RULE_IDS].sort());
    for (const c of cards) {
      expect(validateOwnTextCard(c), c.id).toBe(true);
      for (const e of c.examples) expect(rules(e.fi), e.fi).toEqual([]);
    }
    const card = cards.find(c => c.rule === "where-to")!;                                       // the example never repeats the learner's word
    expect(exampleFor(card, { spans: [{ start: 0, end: 0, fragment: "menen kirjasto" }] })!.fi).not.toMatch(/kirjasto/i);
    expect(exampleFor(card, { spans: [{ start: 0, end: 0, fragment: "menen kauppa" }] })).toEqual(card.examples[0]);
    for (const [rule, wrong, , right] of [...PAIRS, ...LEAKS]) {                                    // nor the form the learner is looking for
      const cue = findOwnTextCues(wrong, { kind: null, words }).find(c => c.rule === rule)!;
      const example = exampleFor(cards.find(c => c.rule === rule)!, cue)?.fi.toLowerCase() ?? "";
      const had: string[] = wrong.toLowerCase().match(/\p{L}{5,}/gu) ?? [];
      for (const w of right.toLowerCase().match(/\p{L}{5,}/gu) ?? []) if (!had.includes(w) && !GENERAL.has(w)) expect(example.split(/[^\p{L}]+/u), `${wrong} → ${example}`).not.toContain(w);
    }
  });

  it("own text cues work without the word list too: the closed lists alone still see the commonest places", () => {
    expect(findOwnTextCues("Menen kauppa.", { kind: null }).map(c => c.rule)).toEqual(["where-to"]);
    expect(findOwnTextCues("Haluan juoda kahvi.", { kind: null })).toEqual([]);
  });

  it("own text repeats: a pattern counts when two of the latest texts have it and leaves the list after texts without it", () => {
    const bad = { text: "Hei! Menen kauppa. Terveisin Oleh", kind: "message" as const }, good = { text: "Hei! Menen kauppaan. Terveisin Oleh", kind: "message" as const };
    expect(ownTextRepeats([bad])).toEqual([]);
    expect(ownTextRepeats([bad, good, bad])).toEqual([{ rule: "where-to", texts: 2, latest: "Menen kauppa" }]);
    expect(ownTextRepeats([bad, bad, ...Array.from({ length: OWN_TEXT_RECENT }, () => good)])).toEqual([]);
  });
});
