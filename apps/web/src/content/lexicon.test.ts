import { describe, expect, it } from "vitest";
import { CORE_GROUPS, CORE_ROUND, markAt, newOwnWord, PLACE_IDS, validOwnWord, wordKey, writeTarget } from "@hospodar/domain";
import { examBlueprints, itemsFor } from "./exam.ts";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import newsWords from "../../../../knowledge/dictionaries/b1/frequency/yle-news-top10000-v1.1.1.tsv?raw";
// @ts-expect-error Node only: the word lists are files of their own, not part of the bundle
import { readFileSync } from "node:fs";
import { FinnishLexicon } from "@hospodar/domain/finnish";
import theme from "../../../../knowledge/dictionaries/b1/theme-words-v1.json";
import { coreEntry, coreItems, entryInput, examDayWords, instructionWords, lexicon, linkWords, lookUp, lookUpMet, MARKS, suggest, THEME_WORDS, themeVocabulary, themeWords, THINGS, wordGrammar } from "./lexicon.ts";
import { isThingPhoto, photoOf, pictures, wordPhotos } from "./media.ts";

const NOW = new Date("2026-12-23T10:00:00");
const words = lexicon.map((e, i) => newOwnWord(entryInput(e), [], `o-${i}`, NOW));

describe("the app's own words for «Мій словник»", () => {
  it("every entry makes a valid word with a meaning and a sentence it really stands in, so it can be learned in context", () => {
    expect(lexicon.length).toBeGreaterThan(600);
    for (const w of words) {
      expect(validOwnWord(w), w.fi).toBe(true);
      expect(w.uk, w.fi).toMatch(/\p{Script=Cyrillic}/u);
      expect(markAt(w.sentence_fi, w.mark), `${w.fi}: ${w.sentence_fi}`).not.toBeNull();
    }
    expect(new Set(lexicon.map(e => wordKey(e.fi))).size).toBe(lexicon.length);
    expect(new Set(lexicon.map(e => e.ref)).size).toBe(lexicon.length);
  });

  it("a part named by hand is really in its example, and only the listed phrases need one", () => {
    for (const [ref, mark] of Object.entries(MARKS)) expect(lexicon.find(e => e.ref === ref)?.sentence_fi, ref).toContain(mark);
    expect(writeTarget(words[lexicon.findIndex(e => e.ref === "rektio-001")]!)).toBe("Odotan bussia");
  });

  it("a word caught in its inflected form finds the dictionary form; what is typed is completed, never guessed", () => {
    expect(lookUp("polkupyöriä")).toMatchObject({ fi: "polkupyörä", uk: "велосипед", mark: "polkupyöriä" });
    expect(lookUp("Polkupyöriä,")?.fi).toBe("polkupyörä");
    expect(lookUp("epäjärjestelmällisyys")).toBeNull();
    expect(suggest("apt").map(e => e.fi)).toContain("apteekki");
    expect([suggest("a"), suggest("qqqq")]).toEqual([[], []]);
    // typed in Ukrainian: the same words found by their meaning (fluency-432: the word that was missing while speaking)
    expect(suggest("Аптека")[0]?.fi).toBe("apteekki");
    expect(suggest("скаржитися")[0]?.fi).toBe("valittaa");
    expect(suggest("безробіття")[0]?.fi).toBe("työttömyys");
    expect(suggest("довкіл").map(e => e.uk).join()).toContain("довкілля");
    expect([suggest("ап"), suggest("ґґґґ")]).toEqual([[], []]);
  });

  it("each of the nine themes has a ready set of phrases and photo words, without glosses of texts and without exam items", () => {
    const examIds = new Set((exam as unknown as { blueprints: { skill_blocks: { item_id: string }[] }[] }).blueprints.flatMap(b => b.skill_blocks.map(s => s.item_id)));
    for (const p of PLACE_IDS) {
      const set = themeWords(p);
      expect(set.length, p).toBeGreaterThanOrEqual(10);
      expect(set.every(e => [THINGS, THEME_WORDS, "Слова з фото", "Фрази для життя"].includes(e.from)), p).toBe(true);
    }
    expect(lexicon.filter(e => examIds.has(e.ref.split(":")[0]!))).toEqual([]);
    for (const e of lexicon) if (e.photoId) expect(photoOf(e.photoId), e.photoId).not.toBeNull();
  });

  it("every photo of a thing brings its word into a theme, with a translated sentence and its author; a scene cannot ask for one word", () => {
    const things = lexicon.filter(e => e.from === THINGS);
    expect(things.length).toBe(wordPhotos.length);
    expect(things.length).toBeGreaterThanOrEqual(100);
    for (const e of things) {
      expect(e.place, e.ref).not.toBeNull();
      expect(e.sentence_uk, e.ref).toMatch(/\p{Script=Cyrillic}/u);
      expect(isThingPhoto(e.photoId), e.ref).toBe(true);
      expect(photoOf(e.photoId)!.credit.credit, e.ref).not.toBe("");
    }
    for (const p of PLACE_IDS) expect(things.filter(e => e.place === p).length, p).toBeGreaterThanOrEqual(5);
    expect(pictures.some(p => isThingPhoto(p.id))).toBe(false);
    expect(lookUp("avaimen")).toMatchObject({ fi: "avain", mark: "avaimen", photoId: "ow-avain" });
  });

  it("each theme has the words it is talked about with (R8-16): verbs, nouns and adjectives with a translated sentence, their forms and the question of the verb; common in the news or named here", () => {
    const common = new Set(newsWords.split("\n").slice(1).map(l => l.split("\t")[0]!.toLowerCase()));
    // Useful in these themes though the news list lacks them: compounds of everyday services, and fixed forms of common words.
    const rare = new Set(["takuuvuokra", "huoltoyhtiö", "tilava", "kalustettu", "lähistöllä", "veloittaa", "asiakaspalvelija", "eräpäivä", "maksutapa", "noutopiste", "loppuunmyyty",
      "asiantunteva", "voimassa", "saatavilla", "osallistumismaksu", "matkatavarat", "myöhässä", "raskaana", "esihenkilö", "työpaikkailmoitus", "töissä", "uusiutuva", "vaalit", "vapaaehtoistyö", "eikä",
      // everyday words of home, shops, travel, health and work, and words that are seldom news
      "juuret", "vanhemmat", "avulias", "kaksoset", "kateellinen", "huumorintaju", "avoliitto", "puhelias", "siviilisääty", "itsepäinen", "eronnut", "roskat", "tiskata",
      "ovikello", "imuroida", "omistusasunto", "saunavuoro", "muuttolaatikko", "putkimies", "tukossa", "meluisa", "pyykkitupa", "kuivausrumpu", "jätehuone",
      "järjestyssäännöt", "pohjakerros", "ovikoodi", "näköala", "kotivakuutus", "sähkömies", "vuokralla", "henkilötiedot", "gluteeniton", "jälkiruoka", "suolainen", "jauhot",
      "hapan", "toimitusaika", "ostoslista", "jauheliha", "tilinumero", "maksukortti", "tallettaa", "tilisiirto", "pankkitunnukset", "sovituskoppi", "reklamaatio",
      "postinumero", "vuoronumero", "kotiinkuljetus", "pakaste", "kasvissyöjä", "laktoositon", "käsityöt", "kansallispuku", "viihdyttävä", "retkeillä", "marjastaa",
      "suoratoisto", "ulkomaat", "vasemmalle", "oikealle", "kertalippu", "edestakaisin", "käytäväpaikka", "kyydissä", "lähtöportti", "käsimatkatavarat", "menolippu",
      "meno-paluulippu", "kausilippu", "lipuntarkastaja", "ikkunapaikka", "kävelymatka", "matkavakuutus", "kaukojuna", "ulkomailla", "pyörtyä", "särkylääke", "nuha",
      "huimata", "lihoa", "oksentaa", "ihottuma", "kutista", "kuntoilla", "vatsakipu", "hammassärky", "kurkkukipu", "röntgenkuva", "laastari", "stressaantunut", "tarttuva",
      "yövuoro", "irtisanominen", "kirjanpitäjä", "ruokatauko", "ansioluettelo", "vuosiloma", "sijaisuus", "palkallinen", "työtodistus", "vuorotyö", "palkkalaskelma",
      "tuntipalkka", "verokortti", "työttömyysraha", "oppisopimus", "perehdytys", "työvaatteet", "toiminimi", "vastuuhenkilö", "kehityskeskustelu", "suosittelija",
      "kokoaikainen", "kasvimaa", "paleltua", "pantti", "loska", "kertakäyttöinen", "ihmisoikeudet", "jäsenmaksu", "kotoutua", "suvaitsevainen", "uskonnonvapaus",
      "kotoutuminen", "vanhempainilta", "mielipidekirjoitus"]);
    const links = (["because", "contrast", "add", "time", "attitude"] as const).map(linkWords), all: typeof lexicon[number][] = links.flat();
    for (const p of PLACE_IDS) {
      const verbs = themeVocabulary(p, ["verb"]), nouns = themeVocabulary(p, ["noun"]), rest = themeVocabulary(p, ["adjective", "adverb"]);
      expect([verbs.length >= 10, nouns.length >= 10, rest.length >= 5, verbs.length + nouns.length + rest.length >= 90], p).toEqual([true, true, true, true]);
      for (const v of verbs) expect(wordGrammar(v.fi)?.forms, v.fi).toMatch(/^(minä \S+ · hän \S+|\S+ · \S+) · on \S+$/u);   // the stem in three forms; «sataa» names no person
      for (const w of [...nouns, ...rest.filter(e => wordGrammar(e.fi)?.forms)]) expect(wordGrammar(w.fi)?.forms, w.fi).toMatch(/\S+ · \S+/u);
      all.push(...verbs, ...nouns, ...rest);
    }
    for (const g of links) expect(g.length).toBeGreaterThanOrEqual(5);
    const tasks = examBlueprints.flatMap(b => itemsFor(b.id)).flatMap(i => [i.prompt, i.passage ?? ""]).join(" ");
    for (const e of all) {
      expect(lexicon.some(x => x.ref === e.ref), e.fi).toBe(true);           // not lost to an entry of the same word
      expect(e.sentence_uk, e.fi).toMatch(/\p{Script=Cyrillic}/u);
      expect(tasks, e.fi).not.toContain(e.sentence_fi);
      if (!e.fi.includes(" ")) expect(common.has(e.fi) !== rare.has(e.fi), e.fi).toBe(true);
    }
    expect(all.length).toBe(lexicon.filter(e => e.ref.startsWith("tw-")).length);   // every word of the bank stands in one of the sets
    expect(lookUp("tarjosi")).toMatchObject({ fi: "tarjota" });                 // caught in a text in one of its forms
    expect([lookUp("vastaan")?.fi, lookUp("tuuli")?.fi]).not.toEqual(expect.arrayContaining(["vastata", "tuulla"]));      // more often another word
    expect([wordGrammar("tarjota")?.forms, wordGrammar("sataa")?.forms]).toEqual(["minä tarjoan · hän tarjosi · on tarjonnut", "sataa · satoi · on satanut"]);
  });

  it("the words tasks are worded with are a set of their own (EXAM-05): translated, found by their form, in no theme, and quoting no simulator task", () => {
    const groups = (["answer", "task", "conditions", "day"] as const).map(instructionWords), set = groups.flat();
    for (const g of groups) expect(g.length).toBeGreaterThanOrEqual(8);
    expect(set.map(e => e.fi)).toEqual(expect.arrayContaining(["perustella", "vaihtoehto", "väittämä", "tehtävänanto", "enintään", "vähintään"]));
    const tasks = [...examBlueprints.flatMap(b => itemsFor(b.id)).flatMap(i => [i.prompt, i.passage ?? ""])].join(" ");
    for (const e of set) {
      expect(lexicon.some(x => x.ref === e.ref), e.fi).toBe(true);           // not lost to an entry of the same word
      expect(e.place, e.fi).toBeNull();
      expect(e.sentence_uk, e.fi).toMatch(/\p{Script=Cyrillic}/u);
      expect(tasks, e.fi).not.toContain(e.sentence_fi);
    }
    expect(lookUp("perustele")).toMatchObject({ fi: "perustella", from: "Слова завдань" });
    const day = examDayWords();                                                // the exam day: six words other sets teach already, and its own
    expect(day.before.map(e => e.fi)).toEqual(["henkilöllisyystodistus", "voimassa", "ajoissa", "myöhästyä", "ilmoittautua", "perua"]);
    expect(day.there.map(e => e.fi)).toEqual(expect.arrayContaining(["valvoja", "testipaikka", "kielletty", "todistus"]));
  });

  it("the core words (R8-16) are common words no other set has: a sentence with a translation, the forms a verb needs, twelve groups by frequency, no simulator text", () => {
    const rank = new Map(newsWords.split("\n").slice(1).map((l, i) => [l.split("\t")[0]!.toLowerCase(), i] as const));
    const others = new Set(lexicon.filter(e => !e.ref.startsWith("cw-") && [THINGS, THEME_WORDS, "Слова завдань"].includes(e.from)).map(e => wordKey(e.fi)));
    const tasks = examBlueprints.flatMap(b => itemsFor(b.id)).flatMap(i => [i.prompt, i.passage ?? ""]).join(" ");
    const all = new Set(lexicon.map(e => wordKey(e.fi)));
    expect(coreItems.length).toBeGreaterThanOrEqual(1300);
    expect(new Set(coreItems.map(i => wordKey(i.word_fi))).size).toBe(coreItems.length);
    expect(new Set(coreItems.map(i => i.sentence_fi)).size).toBe(coreItems.length);
    for (const i of coreItems) {
      const e = coreEntry(i);
      expect(others.has(wordKey(i.word_fi)), i.word_fi).toBe(false);
      expect(all.has(wordKey(i.word_fi)), i.word_fi).toBe(true);          // found by typing it, whichever list has it
      expect([markAt(e.sentence_fi, e.mark ?? e.fi) !== null, e.place], i.word_fi).toEqual([true, null]);
      expect([i.meaning_uk, i.sentence_uk].every(t => /\p{Script=Cyrillic}/u.test(t) && !/[ыэъё]/iu.test(t)), i.word_fi).toBe(true);
      if (i.sentence_fi.split(/\s+/).length > 2) expect(tasks, i.word_fi).not.toContain(i.sentence_fi);   // «Kiitos avusta!» belongs to everyone
      if (i.pos === "verb") expect(wordGrammar(i.word_fi)?.forms, i.word_fi).toMatch(/^(minä \S+ · hän \S+|\S+ · \S+) · on \S+$/u);
      else if (["noun", "adjective"].includes(i.pos) && !["viime", "eri", "kyse", "ensi", "kunnon"].includes(i.word_fi)) expect(wordGrammar(i.word_fi)?.forms, i.word_fi).toMatch(/\S/u);
    }
    // the groups are ordered: the first is made of clearly more frequent words than the last, and each lasts several rounds
    const middle = (g: number) => { const r = coreItems.filter(i => i.group === g).map(i => rank.get(i.word_fi) ?? 10_000).sort((a, b) => a - b); return r[Math.floor(r.length / 2)]!; };
    for (const g of CORE_GROUPS) expect(coreItems.filter(i => i.group === g).length, String(g)).toBeGreaterThanOrEqual(CORE_ROUND * 5);
    expect(middle(1)).toBeLessThan(middle(6));
    expect(middle(6)).toBeLessThan(middle(12));
    expect(lookUp("kertoi")).toMatchObject({ fi: "kertoa", from: "Базові слова" });      // caught in a text in one of its forms
  });

  it("every form shown with a word is the one Kotus inflection gives (R8-16): a wrong stem or plural never reaches the learner", { timeout: 30_000 }, () => {
    const read = (f: string) => JSON.parse(readFileSync(new URL(`../../../../knowledge/dictionaries/fi/${f}`, import.meta.url), "utf8"));
    const lex = new FinnishLexicon({ ...read("word-classes-v1.json"), words: read("inflection-types-v1.json").words });
    // not in the word list, or listed there without a type: read by hand
    const byHand = new Set(["hapan", "suoratoisto", "toiminimi", "kotoutua", "poliittinen", "isovanhemmat"]);
    const items = [...coreItems, ...(theme as unknown as { items: { word_fi: string; pos: string; forms_fi?: string }[] }).items], wrong: string[] = [], unknown = new Set<string>();
    for (const i of items) {
      const forms = (i.forms_fi ?? "").split(", ").filter(Boolean);
      forms.forEach((f, k) => {
        // a word that is itself a participle or a plural is read under its verb or its singular
        const own = lex.read(i.word_fi).map(r => r.lemma), hits = lex.read(f).filter(r => r.lemma === i.word_fi || own.includes(r.lemma));
        const ok = i.pos === "verb" ? hits.some(r => k === 0 ? /^pres\.sg[13]$/.test(r.tag) : k === 1 ? r.tag === "past.sg3" : r.part === "nut")
          : hits.some(r => (forms.length === 2 && k === 1 ? /^(sg|pl)\.par$/ : [/^(sg|pl)\.gen$/, /^sg\.par$/, /^pl\.par$/][k]!).test(r.tag));
        if (!ok) (byHand.has(i.word_fi) ? unknown.add(i.word_fi) : wrong.push(`${i.word_fi}: ${f}`));
      });
    }
    expect(wrong).toEqual([]);
    expect([...unknown].sort()).toEqual([...byHand].sort());
  });

  it("a word in its dictionary form is always itself, whatever order the banks stand in («tukea» is not the noun tuki)", () => {
    for (const e of lexicon) expect(lookUp(e.fi)?.fi, e.ref).toBe(e.fi);
    expect([lookUp("tukea"), lookUp("tuki")].map(e => e?.fi)).toEqual(["tukea", "tuki"]);
  });

  it("a word tapped in a text is read as what it most often is there, a word typed on purpose stays itself", () => {
    expect([lookUpMet("voi"), lookUpMet("Jää"), lookUpMet("halua"), lookUpMet("lihasta")].map(e => e?.fi)).toEqual(["voida", "jäädä", "haluta", "liha"]);
    expect([lookUp("jää"), lookUp("muisti")].map(e => e?.fi)).toEqual(["jää", "muisti"]);
    expect([lookUp("satoja"), lookUp("valokuvaan")]).toEqual([null, null]);      // hundreds, not harvests; into the photo, not «I photograph»
  });

  it("the sentence decides between two words that look the same: sentences of the app's own tasks", () => {
    const met: readonly (readonly [string, string, string | undefined])[] = [
      ["jää", "Pihallanne on paksu jää.", "jää"], ["jää", "Jää voi pettää, ja ihminen voi pudota kylmään veteen.", "jää"], ["jää", "Lautta ei kulje, koska jää on liian heikkoa.", "jää"],
      ["jää", "Sosiaaliturva auttaa, jos ihminen sairastuu tai jää työttömäksi.", "jäädä"], ["jää", "Jos sinulla on kuumetta, jää kotiin.", "jäädä"], ["jään", "Jään päällä on puutolppa.", "jää"], ["jään", "Jään pois seuraavalla pysäkillä.", "jäädä"],
      ["voi", "Lisää listalle vielä kahvi ja voi.", "voi"], ["voi", "Torstaina asentaja on töissä pitempään ja voi tulla kello viisi.", "voida"], ["voi", "Voi, ikävä kuulla.", undefined],
      ["palaa", "Eteisessä palaa valo, vaikka ketään ei ole kotona.", "palaa"], ["palaa", "Kerromme lipunmyynnissä heti, kun hän palaa.", "palata"],
      ["muisti", "Mummolla on vieläkin erinomainen muisti.", "muisti"], ["muisti", "Hän muisti asiakkaan entuudestaan.", "muistaa"],
      ["usko", "Usko omiin kykyihin auttaa vaikeissa tilanteissa.", "usko"], ["usko", "En silti usko, että hän häpeää teidän kieltänne.", "uskoa"],
      ["soitin", "Hänelle tulee silloin uusi soitin.", "soitin"], ["soitin", "Soitin huoltoon, ja huoltomies lupasi tulla tunnin kuluttua.", "soittaa"],
      ["vaivaa", "Toivottavasti tästä ei ole teille vaivaa.", "vaiva"], ["vaivaa", "Kerro, mikä sinua vaivaa ja milloin se alkoi.", "vaivata"],
      ["seuraa", "Lähde mukaan, niin saan seuraa.", "seura"], ["seuraa", "Mitä siitä seuraa?", "seurata"],
      ["haittaa", "Linnuista ei ole kenellekään haittaa.", "haitta"], ["haittaa", "Ei se haittaa, pärjään ilman sitä.", "haitata"], ["haittaa", "Jatkuva melu haittaa työntekoa.", "haitata"],
      ["palkkaa", "Tarjoilija saa palkkaa, joten hän ei tarvitse juomarahaa.", "palkka"], ["palkkaa", "Yritys palkkaa kesäksi kymmenen nuorta.", "palkata"],
      ["roskaa", "Toiseksi tupakoinnista jää roskaa.", "roska"], ["roskaa", "Älä roskaa luontoa, vie jätteet mukanasi.", "roskata"],
    ];
    for (const [word, sentence, fi] of met) expect(lookUpMet(word, sentence)?.fi, sentence).toBe(fi);
  });
});
