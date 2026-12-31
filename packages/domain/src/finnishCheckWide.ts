/**
 * Rules of «Розбір тексту» written as tables, so that one rule covers a whole kind of word: what verbs, nouns and adjectives
 * ask for, places, times, the words around a noun, adverbs, the second verb, set phrases. They run last and only add marks.
 * Added on 29.12.2026 together with finnishCheckObjects.ts, for the kinds of mistakes missed in two new sets of learner texts
 * (first_run in packages/domain/test/fixtures/learner-errors-v1.json). None of them looks at a level or gives one.
 */
import type { Reading } from "./finnishLexicon.ts";
import { ends, every, finite, lemmaIs, like, near, nominal, set, some, ASKING, CONJ, HAS_OBJECT, COPULA, INSTRUMENT, MONTH, PERSON, POST, TIME, WEEKDAY, type Kit, type Need, type Phrase, type Tok } from "./finnishCheckBase.ts";
import { MUST, PARTLY, STUFF, stuff } from "./finnishCheckObjects.ts";

/** A whole group of people, but one: perhe kokoontuu. */
const GROUP = set("perhe ryhmä luokka tiimi joukkue suku porukka väki poliisi yritys hallitus kunta");
const each = (words: string, need: Need): Record<string, Need> => Object.fromEntries(words.split(" ").map(w => [w, need]));
/** Verbs with a case of their own: the cases that are marked and the case to write. */
const VERBS: Readonly<Record<string, Need>> = {
  ...each("ihastua pettyä kyllästyä sopeutua suhtautua vaikuttaa liittyä uskoa pyrkiä erikoistua valmistautua varautua kuolla sairastua kiintyä tarttua viitata osua syventyä perehtyä puuttua perustua hukkua turvautua kompastua törmätä", ["nom gen par ela all", "ill"]),
  ...each("luopua kieltäytyä erota selvitä kärsiä koostua huolestua yllättyä ilahtua poiketa vapautua kiistellä riidellä väitellä neuvotella sopia_ päättää_ piitata erottua vastata_ kieltäytyä närkästyä", ["nom gen par all ill", "ela"]),
  ...each("sopia kuulua_ maistua kelvata riittää nauraa_ valehdella suuttua huutaa hymyillä vilkuttaa soveltua suoda tarjota_ esitellä_ näyttää_ myydä_ lainata_ kuiskata", ["par", "all"]),
};
const STUFFED = set("ihastua pettyä kyllästyä");
/** Nouns that ask for a case: oikeus palautukseen, kiitos avusta. */
const NOUNS: Readonly<Record<string, Need>> = {
  oikeus: ["ela par all", "ill"], syy: ["ela all", "ill"], ratkaisu: ["ela all", "ill"], mahdollisuus: ["ela all", "ill"], lupa: ["ela all", "ill"], halu: ["ela all", "ill"], vaikutus: ["ela", "ill"], tyytyväisyys: ["ela", "ill"], luottamus: ["ela", "ill"],
  kiitos: ["all nom ill par", "ela"], kokemus: ["ill all", "ela"], esimerkki: ["ill all", "ela"], tieto: ["ill", "ela"], vastuu: ["ill all", "ela"], kiinnostus: ["ela", "ill"], unelma: ["ill all", "ela"], huoli: ["ill all", "ela"],
};
export const ASKS_WIDE: Readonly<Record<string, string>> = { ajaa: "par", mieltä: "ela", osallistua: "ill", ilmoittautua: "ill", tutustua: "ill", ...Object.fromEntries(Object.entries(VERBS).filter(([v]) => !v.endsWith("_")).map(([v, g]) => [v, g[1]])), ...Object.fromEntries(Object.entries(NOUNS).map(([v, g]) => [v, g[1]])), yhteys: "ill", samaa: "par" };

/** Verbs that take one somewhere or leave a thing there. */
const TO = set("tuoda viedä saapua tulla kokoontua laittaa panna jättää siirtyä jäädä unohtaa päästä palata muuttaa istuutua ripustaa asettaa kiirehtiä ajaa pudota kaatua kadota");
/** On a thing, not in it: pöydällä, verkkosivuilla. */
const TOP = set("pöytä lattia tie katu tuoli hylly penkki parkkipaikka piha tori katto parveke terassi");
/** Of these the whole is meant: ruoka tarjoillaan, jäte viedään. */
const HAS_ALL = /^(viedä|tuoda|tarjoilla|panna|laittaa|kaataa|lisätä|lajitella|kerätä|siirtää|poistaa|kutsua|nimittää|järjestää|tarjota|etsiä|sulkea|katkaista|jättää|lämmittää|keittää|paistaa|leikata|huuhtoa|sekoittaa|vaahdottaa|maksaa|säilyttää)$/;
const ON_IT = set("verkkosivu kotisivu nettisivu www-sivu terveysasema työmaa terassi kirpputori lentokenttä iltakurssi kielikurssi suomen_kurssi tietokonekurssi peruskurssi jatkokurssi maaseutu leirintäalue parveke uimaranta huoltoasema");
/** Units of time after «kerran», «euroa»: how often, how much a month. */
const PER: Readonly<Record<string, string>> = { kuukaudella: "kuukaudessa", viikolla: "viikossa", vuodella: "vuodessa", päivällä: "päivässä", tunnilla: "tunnissa", kuukautena: "kuukaudessa", vuotena: "vuodessa", kuukausi: "kuukaudessa", viikko: "viikossa", vuosi: "vuodessa", päivä: "päivässä", tunti: "tunnissa", kuukautta: "kuukaudessa", vuotta: "vuodessa", kuukauden: "kuukaudessa", viikon: "viikossa", vuoden: "vuodessa" };
const WHEN: Readonly<Record<string, string>> = { viikonloppu: "viikonloppuna", maanantai: "maanantaina", tiistai: "tiistaina", keskiviikko: "keskiviikkona", torstai: "torstaina", perjantai: "perjantaina", lauantai: "lauantaina", sunnuntai: "sunnuntaina" };
const HOW_LONG: Readonly<Record<string, string>> = { vartti: "vartin", tunti: "tunnin", viikko: "viikon", kuukausi: "kuukauden", vuosi: "vuoden", minuutti: "minuutin", hetki: "hetken", päivä: "päivän", yö: "yön", ilta: "illan", aamu: "aamun", kesä: "kesän", talvi: "talven", viikonloppu: "viikonlopun", syksy: "syksyn", kevät: "kevään", loma: "loman", matka: "matkan" };
const OWN_STATE = /^(huoli|viha|into|tosi|yksi|pahoilla|iloi|innoi|raivoi|väsyksi|humala)/;
const WITH: Readonly<Record<string, string>> = { "pres.sg1": "ni", "past.sg1": "ni", "cond.sg1": "ni", "pres.sg2": "si", "past.sg2": "si", "cond.sg2": "si", "pres.pl1": "mme", "past.pl1": "mme", "cond.pl1": "mme", "pres.pl2": "nne", "past.pl2": "nne", "cond.pl2": "nne" };
/** A second verb in the basic form after these, whoever acts. */
const THEN_BASIC = set("voida osata haluta aikoa yrittää ehtiä muistaa jaksaa viitsiä uskaltaa saattaa taitaa tahtoa alkaa päättää luvata unohtaa saada mahtaa kannattaa täytyä haluta");
const FELT = set("hiljainen vaarallinen rauhallinen meluisa valoisa turvallinen liukas likainen siisti vilkas viihtyisä");
const IS_LIKE = set([...COPULA].join(" ") + " maistua tuoksua kuulostaa haista syntyä kuolla muuttua palata lähteä istua seisoa olla maata nousta loppua alkaa merkitä maksaa painaa kestää tarkoittaa odottaa haluta tarvita ostaa saada nähdä ottaa valita hakea etsiä tuntea nimittää kutsua sanoa lukea ajatella uskoa luulla toivoa voida pitää ilmestyä kasvaa esittää kuvata pukeutua levätä valmistua valita antaa tuoda lähettää tehdä tarjota soittaa löytää");
/** Set phrases: what is written, what Finnish says, and the card that explains it. */
const SAID: readonly [string, string, "set-phrase" | "agree" | "when" | "well" | "kuin"][] = [
  ["toiselta puolelta", "toisaalta", "set-phrase"], ["yhdeltä puolelta", "toisaalta", "set-phrase"], ["pitkästä ajasta", "pitkästä aikaa", "set-phrase"], ["pitkän ajan jälkeen", "pitkästä aikaa", "set-phrase"], ["sama mieltä", "samaa mieltä", "agree"], ["eri mielessä", "eri mieltä", "set-phrase"], ["tekee järkeä", "siinä on järkeä", "set-phrase"], ["tyhjillä käsillä", "tyhjin käsin", "set-phrase"],
  ["ennen että", "ennen kuin", "kuin"], ["ennen kun", "ennen kuin", "kuin"], ["ensi kerralla kun", "kun ensi kerran", "set-phrase"], ["viime aikana", "viime aikoina", "when"], ["samaan aikana", "samaan aikaan", "when"], ["ensimmäinen kerta kun", "ensimmäisen kerran kun", "when"], ["ensimmäistä kerran", "ensimmäistä kertaa", "agree"], ["ensimmäisen kertaa", "ensimmäistä kertaa", "agree"], ["ensimmäinen kertaa", "ensimmäistä kertaa", "agree"], ["toisen kertaa", "toista kertaa", "agree"], ["toista kerran", "toista kertaa", "agree"],
  ["hyvää viikonloppu", "hyvää viikonloppua", "agree"], ["hyvä viikonloppua", "hyvää viikonloppua", "agree"], ["hyvä päivää", "hyvää päivää", "agree"], ["hyvää päivä", "hyvää päivää", "agree"], ["hyvää ilta", "hyvää iltaa", "agree"], ["hyvä iltaa", "hyvää iltaa", "agree"], ["minkäs teen", "minkäs teet", "set-phrase"], ["yhteys sinuun", "yhteyttä sinuun", "set-phrase"], ["otan yhteys", "otan yhteyttä", "set-phrase"], ["ottaa yhteys", "ottaa yhteyttä", "set-phrase"], ["ottakaa yhteys", "ottakaa yhteyttä", "set-phrase"], ["ota yhteys", "ota yhteyttä", "set-phrase"],
  ["pari kerran", "pari kertaa", "agree"], ["monta kerran", "monta kertaa", "agree"], ["muutama kertaa", "muutaman kerran", "agree"], ["joka paikka", "joka paikassa", "set-phrase"], ["viikon lopulla", "viikonloppuna", "when"], ["toisella päivällä", "toisena päivänä", "when"], ["seuraava päivä", "seuraavana päivänä", "when"], ["seuraavassa päivässä", "seuraavana päivänä", "when"], ["ensimmäisessä päivässä", "ensimmäisenä päivänä", "when"], ["joku päivä", "jonain päivänä", "when"], ["yksi päivä", "yhtenä päivänä", "when"], ["yksi kerta", "yhden kerran", "when"], ["viime kerta", "viime kerralla", "when"], ["ensi kerta", "ensi kerralla", "when"],
];
/** Phrases that are also right as a subject: marked only when nothing else in the sentence can be what they are. */
const ONLY_AT_END = set("seuraava päivä|joku päivä|yksi päivä|yksi kerta|viime kerta|ensi kerta|joka paikka|sama mieltä".replace(/\|/g, "§").replace(/ /g, "_").replace(/§/g, " "));

const verbish = (r: Reading) => r.cls === "verb" || r.cls === "neg";
const noun = (r: Reading) => nominal(r) && r.cls === "noun";
const PERSONAL = /(sg1|sg2|pl1|pl2)$/;
/** nopea → nopeasti, hidas → hitaasti: from the weak stem of the genitive. */
const adverbOf = (gen: string | undefined, low: string): string | undefined => low === "hyvä" || low === "hyvää" ? "hyvin" : gen && /n$/.test(gen) ? `${gen.slice(0, -1)}sti` : undefined;

export function wide(kit: Kit, i: number): void {
  const { t, lex, put, recast, phrase, turn, inCase, alone, seg, adverb, headIs, conj, onto, place, acts } = kit;
  const k = t[i]!, n = t[i + 1], m = t[i + 2], p = t[i - 1], [from, to] = seg(i), before = t.slice(from, i), later = t.slice(i + 1, to + 1);
  const stop = (j: number) => ends(t[j]) || CONJ.test(t[j + 1]?.low ?? "");
  const verb = every(k, r => verbish(r) || r.part === "nut") || acts(i) ? k.r.find(r => r.cls === "verb" && (finite(r) || /neg$/.test(r.tag) || r.tag === "inf1")) ?? k.r.find(r => r.part === "nut" && r.tag.endsWith("nom")) : undefined;
  const whoActs = [...before, k].some(x => some(x, r => finite(r) && PERSONAL.test(r.tag)) && every(x, verbish));
  const bare = (q: Phrase | null): q is Phrase => !!q && q.head.every(r => r.cls === "noun" && !r.poss) && !t[q.a]!.cap;

  /* --- what a verb asks for, also after an adverb or the subject --- */
  if (some(k, r => r.lemma === "soittaa" && r.cls === "verb") && near(k, n)) { const q = phrase(adverb(n) ? i + 2 : i + 1); if (q && inCase(q, "par") && q.head.every(r => r.cls === "noun" && !r.poss && (PERSON.has(r.lemma) || /(mies|taja|täjä|palvelu|lääkäri|poliisi|firma)$/.test(r.lemma)))) put("tell", "form", t[q.a]!, t[q.b]!, turn(q, "all"), "soittaa"); }
  if (some(k, r => r.lemma === "vastata" && r.cls === "verb" && /(sg3|pl3|neg)$/.test(r.tag)) && near(k, n) && every(n, r => /^(laatu|odotus|tarve|todellisuus|kuvaus|vaatimus|kuva)$/.test(r.lemma) && /nom$|gen$/.test(r.tag))) put("government", "form", n!, n!, recast(n!, `${n!.r[0]!.tag.slice(0, 2)}.par`), "vastata");
  if (some(k, r => r.lemma === "viedä" && r.cls === "verb") && near(k, n) && n!.low === "aika") put("object", "form", n!, n!, "aikaa", "aika");
  const g = verb && VERBS[verb.lemma];
  if (g && near(k, n)) {
    let j = i + 1; while (t[j] && adverb(t[j]) && near(t[j], t[j + 1]) && j < i + 4) j++;
    const q = phrase(j), nom = !!q && q.tags.some(x => x.endsWith("nom")), want = g[1];
    if (q && near(t[j - 1], t[j]) && q.head.every(r => r.cls === "noun" && !r.poss || r.cls === "pron" && !nom) && inCase(q, g[0]) && alone(q) && !headIs(q, TIME) && !(nom && !whoActs) && !(near(t[q.b], t[q.b + 1]) && some(t[q.b + 1], r => finite(r) || !!r.part || r.tag === "inf1")) && !t.slice(from, to + 1).some((x, z) => z + from !== q.b && some(x, r => nominal(r) && r.tag.endsWith(want)))
      && !(inCase(q, "par") && !/^(ihastua|pettyä|kyllästyä|sopeutua|rakastua|luopua|kieltäytyä|sopia|soveltua|liittyä|osua)$/.test(verb.lemma)) && !(inCase(q, "ela") && !/^(ihastua|kyllästyä|sopeutua|suhtautua|pyrkiä|perehtyä|uskoa)$/.test(verb.lemma)) && !(verb.lemma === "sopia" && !headIs(q, PERSON) && !/^(kaikki|moni|lapsi|aikuinen|ihminen)$/.test(q.head[0]!.lemma))) put("government", "form", t[q.a]!, t[q.b]!, turn(q, want), verb.lemma);
  }
  /* lapset tykkäävät uusi piha: the subject is there, so the bare noun is what is liked */
  if (verb && /^(tykätä|nauttia|huolehtia|haaveilla|riippua|sopia|luopua|pitää)$/.test(verb.lemma) && /pl3$/.test(verb.tag) && near(k, n)) { const q = phrase(i + 1); if (bare(q) && inCase(q, "nom") && stop(q.b)) put("government", "form", t[q.a]!, t[q.b]!, turn(q, "ela"), verb.lemma); }
  if (verb?.lemma === "vastata" && near(k, n) && /^(minua|sinua|häntä|meitä|teitä|heitä)$/.test(n!.low)) put("government", "form", n!, n!, lex.inflect(n!.r[0]!.lemma, `${n!.r[0]!.tag.slice(0, 2)}.all`)[0], "vastata");
  const felt = k.r.some(r => r.cls === "verb" && /(sg3|neg)$/.test(r.tag) && /^(haitata|häiritä|ärsyttää|kiinnostaa|huolestuttaa|pelottaa|väsyttää|harmittaa|auttaa)$/.test(r.lemma)) ? k.r.find(r => r.cls === "verb")!.lemma : "";
  if (felt) for (const x of [n, p]) if (x && (x === n ? near(k, n) : near(p, k)) && /^(minulle|sinulle|hänelle|meille|teille|heille)$/.test(x.low)) { put("experiencer", "form", x, x, like(x.text, lex.inflect(x.r[0]!.lemma, `${x.r[0]!.tag.slice(0, 2)}.par`)[0] ?? ""), felt); break; }
  if (/^(kiinnostaa|kiinnostaisi|kiinnosti)$/.test(k.low) && p && /^(minua|sinua|häntä|meitä|teitä|heitä)$/.test(p.low)) { const q = near(k, n) ? phrase(i + 1) : null; if (q && inCase(q, "ela") && stop(q.b)) put("government", "form", t[q.a]!, t[q.b]!, turn(q, "nom"), "kiinnostaa"); }

  /* --- what a noun asks for: oikeus palautuksesta, kiitos kirjalle, ottaa yhteyttä kuluttajaneuvonnalle --- */
  const nn = k.low === "yhteyttä" ? (["all ine ade", "ill"] as Need) : every(k, r => r.cls === "noun" && /\.(nom|par)$/.test(r.tag) || r.cls === "word") ? NOUNS[k.r[0]!.lemma] : undefined;
  if (nn && near(k, n)) {
    const thanks = k.r[0]!.lemma === "kiitos", q = phrase(thanks && n!.low === "paljon" ? i + 2 : i + 1);
    if (q && inCase(q, nn[0]) && q.head.every(r => (r.cls === "noun" || k.low === "yhteyttä" && r.cls === "pron") && !r.poss) && !headIs(q, TIME) && alone(q) && (!thanks || i === from && !headIs(q, PERSON) && !headIs(q, set("kaikki")) && stop(q.b)) && !(q.tags.some(x => /nom$|par$/.test(x)) && !stop(q.b)) && !(headIs(q, PERSON) && k.low !== "yhteyttä")
      && (k.low === "yhteyttä" || thanks || /^(on|ei|ole|oli|saada|saanut|antaa|minulla|teillä|meillä|hyvä|paljon|ottaa|kantaa)$/.test(p?.low ?? "") || k.r[0]!.lemma === "oikeus") && !(k.r[0]!.lemma === "oikeus" && inCase(q, "ela") && later.some(x => some(x, r => finite(r))))) put("government", "form", t[q.a]!, t[q.b]!, turn(q, k.low === "yhteyttä" && headIs(q, PERSON) ? "ill" : nn[1]), k.low === "yhteyttä" ? "yhteys" : k.r[0]!.lemma);
  }
  if (/^terveisiä$/.test(k.low) && near(k, n)) { const q = phrase(i + 1); if (q && inCase(q, "par") && headIs(q, set("sulhanen vaimo mies äiti isä perhe ystävä kaveri"))) put("tell", "form", t[q.a]!, t[q.b]!, turn(q, "all"), q.head[0]!.lemma); else if (q && q.head.every(r => r.cls === "noun" && !r.poss) && stop(q.b) && (inCase(q, "ela nom gen") && headIs(q, set("sulhanen vaimo mies äiti isä perhe ystävä kaveri morsian mummo ukki veli sisko poika tytär")) || inCase(q, "ine") && q.head.every(place))) put(inCase(q, "ine") ? "where" : "tell", "form", t[q.a]!, t[q.b]!, turn(q, inCase(q, "ine") ? (onto(q.head[0]!.lemma) ? "abl" : "ela") : "all"), q.head[0]!.lemma); }

  /* en ole samaa mieltä maksun kanssa: with a thing it is «about» */
  if (k.low === "kanssa" && p && near(p, k) && before.at(-2)?.low === "mieltä" && !p.cap && every(p, r => r.cls === "noun" && /gen$/.test(r.tag) && !r.poss && !PERSON.has(r.lemma) && !/(ja|jä|lainen|läinen|mies|nainen)$/.test(r.lemma))) put("government", "form", p, k, recast(p, `${p.r[0]!.tag.slice(0, 2)}.ela`), "mieltä");

  /* --- where to: tuli Suomessa, vein hänet terveysasemassa, postin voit jättää pöydällä --- */
  if (verb && TO.has(verb.lemma) && !/^(cond|pres)\.neg$/.test(verb.tag) && !(verb.lemma === "tulla" && later.some(x => some(x, r => /^inf3|tra$/.test(r.tag))))) for (let z = i + 1, c = 0; z <= to && c < 4 && near(t[z - 1], t[z]) && !CONJ.test(t[z]!.low) && !every(t[z], verbish); z++, c++) {
    const x = t[z]!, at = every(x, r => noun(r) && !r.poss && /^sg\.(ine|ade)$/.test(r.tag)); if (!at) continue;
    const r = x.r[0]!, put_ = /^(laittaa|panna|jättää|unohtaa|pudota|kaatua|ripustaa|asettaa)$/.test(verb.lemma);
    if (TIME.has(r.lemma) || MONTH.has(r.lemma) || t.slice(from, to + 1).some(y => y !== x && some(y, w => /\.(ill|all)$/.test(w.tag) && !PERSON.has(w.lemma) && nominal(w) || w.tag === "inf3.ill") || /^(ulos|sisään|kotiin|tänne|sinne|pois|takaisin|vastaan|esiin|ylös|alas|toimeen|perille|perillä)$/.test(y.low))) break;
    const outer = /ade$/.test(r.tag); if (outer && verb.lemma === "kaatua" && r.lemma !== "lattia" || verb.lemma === "jättää" && z === i + 1 && near(x, t[z + 1]) && !CONJ.test(t[z + 1]!.low)) break;      // kaatui jäisellä tiellä, jätin ravintolassa kymmenen prosenttia
    if (!(outer ? put_ && TOP.has(r.lemma) || !put_ && TOP.has(r.lemma) && /^(jäädä)$/.test(verb.lemma) : place(r) || TOP.has(r.lemma)) || verb.lemma === "ajaa" || verb.lemma === "tulla" && !whoActs && !before.some(y => every(y, w => /nom$/.test(w.tag) || !!w.poss))) break;
    let a = z; while (a > i + 1 && near(t[a - 1], t[a]) && some(t[a - 1], w => w.tag === r.tag)) a--;
    const q = phrase(a); if (q && q.b === z) put("where-to", "form", t[a]!, x, turn(q, outer || onto(r.lemma) || TOP.has(r.lemma) ? "all" : "ill"), r.lemma); break;
  }
  if (every(k, r => noun(r) && (ON_IT.has(r.lemma)) && (/\.ine$/.test(r.tag) || /\.ill$/.test(r.tag) && [...before, ...later].some(x => some(x, w => (finite(w) || w.tag === "inf1") && (TO.has(w.lemma) || /^(mennä|lähteä|matkustaa|kävellä)$/.test(w.lemma))))))) { const r = k.r[0]!, c = /ine$/.test(r.tag) ? "ade" : "all"; let a = i; while (a > from && near(t[a - 1], t[a]) && every(t[a - 1], w => w.tag === r.tag && w.cls !== "noun")) a--; const q = phrase(a); if (q && q.b === i) put(c === "ade" ? "where" : "where-to", "form", t[a]!, k, turn(q, c), r.lemma); }
  if (/^vuokra(ssa|n|a)?$/.test(k.low) && p && near(p, k) && some(p, r => r.lemma === "asua") && ends(k)) put("where", "form", k, k, "vuokralla", "vuokra");
  if (verb?.lemma === "maksaa" && !/sg3$/.test(verb.tag)) for (const x of later) if (every(x, r => /^(kortti|pankkikortti|luottokortti|käteinen|puhelin)$/.test(r.lemma) && /^sg\.(nom|par|ine|gen)$/.test(r.tag)) && ends(x)) { put("word-choice", "form", x, x, recast(x, "sg.ade"), "maksaa"); break; }

  /* --- when, how long, how often --- */
  if (k.low === "koko" && near(k, n) && every(n, r => MONTH.has(r.lemma) && r.tag === "sg.nom") && stop(i + 1) && before.some(x => some(x, r => finite(r) || r.part === "nut"))) put("duration", "form", k, n!, `koko ${recast(n!, "sg.gen")}`, n!.low);
  if (k.low === "koko" && !before.some(x => MUST.test(x.low)) && near(k, n) && every(n, r => TIME.has(r.lemma) && r.tag === "sg.nom") && HOW_LONG[n!.low] && stop(i + 1) && before.some(x => some(x, r => finite(r) || r.part === "nut")) && !(some(p, r => /^(olla|mennä|kulua|vierähtää|kestää|viedä|jäädä)$/.test(r.lemma))) && !before.some(x => some(x, r => r.part === "ttu" || /pass/.test(r.tag)))) put("duration", "form", k, n!, `koko ${HOW_LONG[n!.low]}`, n!.low);
  if (/^(viime|ensi)$/.test(k.low) && near(k, n) && WHEN[n!.low] && !(near(n, m) && some(m, r => finite(r))) && before.length && !/^(on|oli|ja|tai|kuin)$/.test(p?.low ?? "") && [...before].some(x => some(x, r => finite(r) || /^imp/.test(r.tag))) && !some(p, r => finite(r) && /^(olla|sopia|käydä|valita|ehdottaa)$/.test(r.lemma)) && !before.some(x => some(x, r => /^(sopia|ehdottaa|valita)$/.test(r.lemma)))) put("last-week", "form", n!, n!, WHEN[n!.low], n!.low);
  if (WEEKDAY.has(k.low) && p && near(p, k) && ends(k) && !lemmaIs(p, set("olla sopia valita ehdottaa käydä odottaa haluta passata")) && before.some(x => some(x, r => finite(r) && PERSONAL.test(r.tag)) && !lemmaIs(x, set("olla sopia valita ehdottaa käydä odottaa haluta"))) && !/^(on|oli|joka|ja|tai|vai|ensi|viime|asti|kello|kuin)$/.test(p.low) && every(p, r => !/nom$/.test(r.tag) || r.cls !== "adj" && r.cls !== "pron") && !before.some(x => /^(joko|kuten)$/.test(x.low))) put("when", "form", k, k, WHEN[k.low], k.low);
  if (WEEKDAY.has(k.low) && near(k, n) && !before.some(x => some(x, r => /^(sopia|käydä|passata|olla|ehdottaa|valita)$/.test(r.lemma))) && /^(aamulla|illalla|iltapäivällä|aamupäivällä|yöllä|iltana|aamuna)$/.test(n!.low)) /(iltana|aamuna)$/.test(n!.low) ? put("compound", "spelling", k, n!, `${k.text}${n!.low}`, k.low) : put("when", "form", k, k, like(k.text, WHEN[k.low]!), k.low);
  if (PER[k.low] && p && near(p, k) && (/^(kerran|kertaa|euroa|tuntia|prosenttia)$/.test(p.low)) && !(near(k, n) && every(n, r => /^sg\.gen$|^num/.test(r.tag))) && (/[aä]$/.test(k.low) && !/tta$/.test(k.low) ? !/^(viikolla|päivällä|tunnilla)$/.test(k.low) || ends(k) && /^(kerran|kertaa)$/.test(p.low) : ends(k) && /^(kerran|kertaa)$/.test(p.low)) && !/^(viime|ensi|sen|tämän|koko)$/.test(t[i - 2]?.low ?? "")) put("when", "form", k, k, PER[k.low], p.low);
  if (k.low === "joka" && near(k, n) && !k.gap.startsWith(",") && every(n, r => /^(kerta|viikko|päivä|ilta|aamu|vuosi|kesä|kuukausi|talvi|yö|tunti|viikonloppu|(maanan|tiis|tors|perjan|lauan|sunnun)tai|keskiviikko)$/.test(r.lemma) && /^sg\.(gen|par|ess|ade)$/.test(r.tag)) && stop(i + 1)) put("each", "form", n!, n!, n!.r[0]!.lemma, n!.r[0]!.lemma);
  if (some(k, r => finite(r) && /^(kestää|viipyä|odottaa|jatkua)$/.test(r.lemma)) && near(k, n)) { let j = i + 1; while (adverb(t[j]) && near(t[j], t[j + 1])) j++; const one = t[j]?.low === "yksi" ? 1 : 0, x = t[j + one]; if (x && near(t[j], t[j + 1]) === true || x && !one) if (HOW_LONG[x!.low] && !/^(puolitoista|puoli)$/.test(t[t.indexOf(x) - 1]?.low ?? "") && some(x, r => TIME.has(r.lemma) || x!.low === "vartti") && ends(x)) put("duration", "form", t[j]!, x!, `${one ? "yhden " : ""}${HOW_LONG[x!.low]}`, x!.low); }
  if (every(k, r => r.cls === "num" && r.tag === "sg.abl") && near(k, n) && every(n, r => r.cls === "num" && r.tag === "sg.ill")) put("clock", "form", k, k, `${k.low.slice(0, -3)}${k.low.slice(-3).replace("lt", "st")}`, k.r[0]!.lemma);
  if (/^(kello|klo)$/.test(k.low) && near(k, n) && every(n, r => r.cls === "num" && r.tag === "sg.ela") && ends(n)) put("clock", "form", n!, n!, n!.low.slice(0, -3) + n!.low.slice(-3).replace("st", "lt"), n!.r[0]!.lemma);
  if (/^(yksi|kaksi|puoli)$/.test(k.low) && near(k, n) && /^(tunti|viikko|päivä|vuosi|kuukausi)$/.test(n!.low) && near(n, m) && /^(myöhemmin|aikaisemmin|aiemmin|sitten)$/.test(m!.low) && k.low === "yksi" && m!.low !== "sitten") put("duration", "form", k, n!, HOW_LONG[n!.low], n!.low);

  if (/^(vuosi|kuukausi|viikko|tunti|päivä|kerta)$/.test(k.low) && p && near(p, k) && /^(kaksi|kolme|neljä|viisi|kuusi|seitsemän|kahdeksan|yhdeksän|kymmenen|monta|pari|\d+)$/.test(p.low) && p.low !== "1") put("quantity", "form", k, k, recast(k, "sg.par", noun), p.low);
  if (/^(asti|saakka)$/.test(k.low) && p && near(p, k) && every(p, r => r.cls === "num" && r.tag === "sg.nom") && before.some(x => every(x, r => r.cls === "num" && r.tag === "sg.ela"))) put("clock", "form", p, p, recast(p, "sg.ill"), p.low);
  if (/^(illassa|aamussa|yössä|päivässä|iltapäivässä)$/.test(k.low) && p && near(p, k) && (/^\d/.test(p.text) || every(p, r => r.cls === "num" && r.tag === "sg.nom")) && /^(kello|klo)$/.test(t[i - 2]?.low ?? "")) put("when", "form", k, k, recast(k, "sg.ade"), k.r[0]!.lemma);
  if (k.low === "viikonloppu" && ends(k) && p && near(p, k) && !/^(hyvää|hyvä|joka|toinen|kolmas|neljäs|ensi|viime|koko|tämä|ja|tai|on|oli|kuin|kiva|ihana|seuraava)$/.test(p.low) && before.some(x => some(x, r => /^imp\.(sg2|pl2)$/.test(r.tag) || finite(r) && PERSONAL.test(r.tag)) && every(x, verbish) && !lemmaIs(x, set("olla viettää sopia odottaa toivottaa")))) put("when", "form", k, k, "viikonloppuna", "viikonloppu");
  /* kun olen lapsi, asuin maalla */
  if (k.low === "kun" && /^(olen|olemme|on)$/.test(n?.low ?? "") && /^(lapsi|nuori|pieni|lapsia|nuoria|pieniä)$/.test(m?.low ?? "") && t.slice(i + 3, i + 8).some(x => some(x, r => /^past\.(sg|pl)\d$/.test(r.tag)) && !some(x, r => /^pres/.test(r.tag)))) put("tense", "form", n!, n!, { olen: "olin", olemme: "olimme", on: "oli" }[n!.low], "olla");
  /* jos minulla olisi aikaa, tulen */
  if (k.low === "jos" && later.some(x => every(x, verbish) && some(x, r => /^cond\.(sg|pl)\d/.test(r.tag))) && !later.some(x => some(x, r => /^pres\.(sg|pl)\d/.test(r.tag) && !/^cond/.test(r.tag)) && every(x, verbish) && !some(x, r => /^cond/.test(r.tag))) && t[to + 1] && !t[to + 1]!.first && /^,\s*$/.test(t[to + 1]!.gap)) {
    const v = t.slice(to + 1, to + 5).find(x => every(x, verbish)), w = v?.r.find(r => /^pres\.(sg1|sg2|pl1)$/.test(r.tag)); if (v && w && w.cls === "verb" && !/^(luulla|uskoa|tietää|toivoa|ehdottaa|pyytää)$/.test(w.lemma)) put("condition", "form", v, v, conj(w.lemma, w.tag.replace("pres", "cond")), w.lemma);
  }

  /* --- words before and after a noun --- */
  if (k.low === "ilman" && !some(p, r => /par$/.test(r.tag)) && near(k, n) && every(n, r => noun(r) && r.tag === "sg.nom" && !r.poss) && near(n, m) && some(m, r => finite(r))) put("before", "form", n!, n!, recast(n!, "sg.par"), "ilman");
  if (/^(asti|saakka|mennessä)$/.test(k.low) && p && near(p, k) && every(p, r => noun(r) && !r.poss && (/^sg\.(gen|nom)$/.test(r.tag) || /^sg\.(ess|ade)$/.test(r.tag) && TIME.has(r.lemma)))) { let a = i - 1; while (a > from && near(t[a - 1], t[a]) && (every(t[a - 1], w => w.tag === p.r[0]!.tag && w.cls !== "noun"))) a--; const q = phrase(a); if (q && q.b === i - 1) put("adposition", "form", t[a]!, p, turn(q, "ill"), k.low); }
  if (k.low === "vastaan" && p && near(p, k) && every(p, r => /\.gen$/.test(r.tag) && nominal(r)) && before.some(x => some(x, r => /^(olla|äänestää|taistella|puhua|pelata|protestoida)$/.test(r.lemma)))) put("adposition", "form", p, p, recast(p, `${p.r[0]!.tag.slice(0, 2)}.par`), "vastaan");
  if (/^(ennen|ilman|kohti|keskellä|lähellä|läheltä|lähelle|vastapäätä)$/.test(k.low) && near(k, n) && n!.low !== "kello") {
    let j = i + 1; while (every(t[j], r => r.tag === "sg.gen" || r.tag === "pl.gen") && near(t[j], t[j + 1]) && some(t[j + 1], r => noun(r) || r.part === "minen") && j < i + 4) j++;
    const q = phrase(j), x = q && t[q.b + 1]; if (q && near(t[j - 1], t[j]) && inCase(q, j > i + 1 || /^(keskellä|lähellä|läheltä|lähelle|vastapäätä)$/.test(k.low) ? "nom" : "nom gen") && q.head.every(r => !r.poss && (r.cls === "noun" || r.part === "minen") && r.tag.startsWith("sg")) && !t[q.a]!.cap && alone(q) && !(near(t[q.b], x!) && some(x!, r => finite(r) || /pass/.test(r.tag) || noun(r) && /nom$/.test(r.tag)))) put("before", "form", t[q.a]!, t[q.b]!, turn(q, "par"), k.low);
  }
  if (/^(jälkeen|aikaan)$/.test(k.low) && p && near(p, k) && every(p, r => r.cls === "num" && r.tag === "sg.nom") && !/^ilta/.test(p.low) && k.low === "jälkeen") put("adposition", "form", p, p, recast(p, "sg.gen"), "jälkeen");
  if (/^(alla|päällä|vieressä|takana|edessä)$/.test(k.low) && p && near(p, k) && every(p, r => /gen$/.test(r.tag)) && ends(k)) { const v = before.find(x => some(x, r => finite(r) && /^(laittaa|panna|pudota|asettaa|työntää|jättää)$/.test(r.lemma)) && every(x, verbish)); if (v) put("where-to", "form", k, k, { alla: "alle", päällä: "päälle", vieressä: "viereen", takana: "taakse", edessä: "eteen" }[k.low], k.low); }
  if (/^(alle|päälle|viereen|taakse|eteen)$/.test(k.low) && p && near(p, k) && every(p, r => /gen$/.test(r.tag)) && ends(k)) { const v = before.find(x => some(x, r => finite(r) && /^(nukkua|maata|istua|seisoa|asua|odottaa|levätä)$/.test(r.lemma)) && every(x, verbish)); if (v && !before.some(x => some(x, r => r.part === "nut" || r.part === "ttu"))) put("where", "form", k, k, { alle: "alla", päälle: "päällä", viereen: "vieressä", taakse: "takana", eteen: "edessä" }[k.low], k.low); }

  /* --- Merjalta ja Outi: the second of two has lost its ending --- */
  if (/^(ja|tai|sekä)$/.test(k.low) && p && n && near(p, k) && near(k, n) && ends(n) && !n.first) {
    if (!p.r.length && p.cap && n.cap && !n.r.length && lex.isPerson(n.text) && !/(st|lt|ll|ss)[aä]$/.test(n.low) && /(lle|lt[aä]|ll[aä]|st[aä])$/.test(p.low) && /[^aeiouyäö][aouiyäö]$/.test(n.low) && !/(kk|pp|tt|nt|lt|rt|mp|nk|[^saeiouyäö]t|[^s]k|p)[aouiyäö]$/.test(n.low) && !later.some(x => some(x, finite))) { const e = /(lle|lt|ll|st)[aäe]$/.exec(p.low)![0]; put("agree", "form", n, n, n.text + (e === "lle" ? e : e.slice(0, 2) + (/[aou]/.test(n.low) ? "a" : "ä")), n.text); }
    const c = [...new Set(p.r.filter(nominal).map(r => r.tag.slice(3)))], here = c.length === 1 ? c[0]! : "";
    if (/^(all|abl|ade|ela|ill|ine)$/.test(here) && every(p, r => (r.cls === "noun" || r.cls === "pron") && nominal(r) && !TIME.has(r.lemma)) && every(n, r => noun(r) && r.tag === "sg.nom" && !r.poss && !TIME.has(r.lemma)) && !later.some(x => some(x, finite)) && before.some(x => some(x, finite)) && !(before.at(-2) && /^(on|oli)$/.test(before.at(-2)!.low))) put("agree", "form", n, n, recast(n, `sg.${here}`), n.r[0]!.lemma);
  }
  /* --- a number and many: kaksi keinut, 39,90 euro, puolitoista tunti, vähän käteinen --- */
  if (/^(kaksi|kolme|neljä|viisi|kuusi|seitsemän|kahdeksan|yhdeksän|kymmenen|monta)$/.test(k.low) && !/^(kello|klo|numero|noin)$/.test(p?.low ?? "") && near(k, n) && some(n, r => noun(r) && r.tag === "pl.nom" && !r.poss) && every(n, r => r.tag === "pl.nom" || r.cls === "verb") && !lemmaIs(n, set("housut sakset silmälasit lasit kasvot häät juhlat hautajaiset"))) put("quantity", "form", n!, n!, recast(n!, "sg.par", r => r.tag === "pl.nom"), k.low);
  if ((/^\d+[.,]\d\d$/.test(k.text) || k.low === "puolitoista" || /^\d+$/.test(k.text) && Number(k.text) > 1) && near(k, n) && /^(euro|sentti|tunti|prosentti|kilo|litra|metri|kilometri|minuutti)$/.test(n!.low) && !(near(n, m) && some(m, noun))) put("quantity", "form", n!, n!, recast(n!, "sg.par", noun), k.low);
  if (/^(paljon|vähän|enemmän|vähemmän|tarpeeksi|liikaa)$/.test(k.low) && near(k, n) && every(n, r => noun(r) && r.tag === "sg.nom" && (STUFF.has(r.lemma) || /inen$/.test(r.lemma))) && stop(i + 1)) put("much", "form", n!, n!, recast(n!, "sg.par"), k.low);

  /* --- how: akku tyhjenee nopea, näkyy selvä --- */
  if (k.r.length && every(k, r => (r.cls === "adj" || lex.isAdjective(r.lemma) || /^epä.*(ias|iäs|ainen|äinen)$/.test(r.lemma)) && /^sg\.(nom|par)$/.test(r.tag)) && p && near(p, k) && stop(i) && !(n && !n.first && some(/^(ja|tai|sekä)$/.test(n.low) ? m : n, r => r.cls === "adj" && r.tag === k.r[0]!.tag)) && !/sin$/.test(k.low) && !/^(kuin|ei|on|ja|niin|yhtä|kovin|liian|jotain|mitään|mitä|jotakin|paljon)$/.test(p.low)) {
    let j = i - 1; while (j > from && (adverb(t[j]) || every(t[j], r => /\.(ine|ade|ill|all|ela|abl|tra|ess)$/.test(r.tag)))) j--;
    const v = t[j]!, inf = v.r.find(x => x.tag === "inf1"), r = inf && every(t[j - 1], verbish) ? inf : every(v, verbish) || acts(j) || /^vasta(si|sin|an)$/.test(v.low) ? v.r.find(x => x.cls === "verb" && (finite(x) || x.tag === "inf1" || /pass$/.test(x.tag))) : undefined, deg = /mpi$|mpää$/.test(k.low);
    if (r && !(/pass/.test(r.tag) && HAS_OBJECT.has(r.lemma)) && !IS_LIKE.has(r.lemma) && !(every(k, x => x.tag === "sg.par") && !/^(nukkua|voida|mennä|sujua|toimia)$/.test(r.lemma)) && !t.slice(from, i).some(x => lemmaIs(x, "olla")) && !PARTLY.has(r.lemma) && k.r[0]!.type !== 27) put("well", "form", k, k, deg ? k.low.replace(/mpi$/, "mmin") : adverbOf(recast(k, "sg.gen")?.toLowerCase(), k.low), k.low);
  }
  if (/^(myöhempi|aikaisempi|aiempi)$/.test(k.low) && stop(i) && !before.some(x => lemmaIs(x, "olla"))) put("well", "form", k, k, k.low.replace(/mpi$/, "mmin"), k.low);

  /* --- the second verb: voinko tulen, ehditkö vastaamaan, voin tuo --- */
  if (every(k, r => r.cls === "verb") && some(k, r => THEN_BASIC.has(r.lemma) && (finite(r) || /^imp/.test(r.tag) || r.tag === "pres.pass" || r.tag === "cond.pass")) || /^(voitaisko|voitaisiinko|voidaanko|voiko|voinko|voitko)$/.test(k.low)) {
    const asks = /(ko|kö|sko|skö)$/.test(k.low); let j = i + 1; if (asks && near(k, n) && (/^(minä|sinä|hän|me|te|he|mä|sä)$/.test(n!.low) || n!.cap && every(m, verbish) || every(n, r => r.cls === "noun" && /nom$/.test(r.tag)) && every(m, verbish))) j++; while (t[j] && adverb(t[j]) && near(t[j], t[j + 1]) && j < i + 4) j++;
    const x = t[j], lemma = k.r.find(r => THEN_BASIC.has(r.lemma))?.lemma ?? "voida";
    if (x && near(t[j - 1], x)) {
      const f = x.r.find(r => finite(r) || r.tag === "inf3.ill" || /^(pres|past|cond)\.pass$/.test(r.tag) || r.tag === "pres.neg" || r.tag === "imp.sg2");
      if (f && (every(x, r => r.cls === "verb" || r.part === "ma") || asks && /^(sg1|pres\.neg)$/.test(f.tag.replace(/^(pres|past)\.(sg1)$/, "$2")) && !later.some(y => some(y, r => r.tag === "inf1"))) && !some(x, r => r.tag === "inf1") && x!.low !== "palan" && !(f.tag === "inf3.ill" && /^(saada|alkaa|päättää|kannattaa)$/.test(lemma)) && !(k.r.some(r => /^(muistaa|alkaa|päättää|luvata|unohtaa|haluta)$/.test(r.lemma)) && f.tag !== "inf3.ill" && !asks) && f.lemma !== "voida") put("infinitive", "form", x, x, conj(f.lemma, "inf1"), lemma);
      else if (x.low === "tuo" && /^(voin|voit|voimme|voitte|voinko|voitko|haluan)$/.test(k.low) && near(x, t[j + 1]) && some(t[j + 1], r => /par$|gen$/.test(r.tag)) && !some(t[j + 1], r => /nom$/.test(r.tag))) put("infinitive", "form", x, x, "tuoda", lemma);
    }
  }
  if (/^(pitää|täytyy|pitäisi|täytyisi|pitäisikö|pitääkö)$/.test(k.low) && near(k, n)) { let j = i + 1; while (adverb(t[j]) && near(t[j], t[j + 1])) j++; const x = t[j]; if (x && x.low !== "tarvittaessa" && near(t[j - 1], x) && every(x, r => r.cls === "verb") && !some(x, r => r.tag === "inf1" || /neg$|^imp/.test(r.tag)) && some(x, r => finite(r) || /pass$/.test(r.tag))) put("infinitive", "form", x, x, conj(x.r.find(r => finite(r) || /pass$/.test(r.tag))!.lemma, "inf1"), k.r[0]!.lemma); }
  if (some(k, r => finite(r) && r.lemma === "auttaa") && near(k, n) && some(n, r => r.tag === "inf1") && every(n, r => r.cls === "verb")) put("ask", "form", n!, n!, conj(n!.r.find(r => r.tag === "inf1")!.lemma, "inf3.ill"), "auttaa");
  if (every(k, r => /^(pitää|täytyä)$/.test(r.lemma) && /pl3$/.test(r.tag)) && p && near(p, k) && some(p, r => /gen$/.test(r.tag)) && later.some(x => some(x, r => r.tag === "inf1"))) put("necessity", "form", k, k, conj(k.r[0]!.lemma, k.r[0]!.tag.replace("pl3", "sg3")), k.r[0]!.lemma);
  if (/^(on|oli)$/.test(k.low) && p && near(p, k) && every(p, r => nominal(r) && (r.tag === "pl.nom" || !!r.poss && /nom$/.test(r.tag)))) { const x = adverb(n) && near(n, m) ? m : n; if (x && near(k, n) && every(x, r => r.part === "nut" && r.tag === "pl.nom")) put("person", "form", k, k, k.low === "on" ? "ovat" : "olivat", "olla"); }

  /* istuivat monta naista, kaksi miestä istuvat */
  const PLURAL = (x: Tok | undefined) => some(x, r => finite(r) && /pl3$/.test(r.tag)) && every(x, r => verbish(r) || r.part === "va") ? x!.r.find(r => finite(r) && /pl3$/.test(r.tag)) : undefined;
  const COUNT = /^(kaksi|kolme|neljä|viisi|kuusi|seitsemän|kahdeksan|yhdeksän|kymmenen|monta|puolet)$/;
  if (PLURAL(k) && lemmaIs(k, set("asua istua seistä tulla mennä lähteä käydä odottaa työskennellä opiskella leikkiä")) && near(k, n) && COUNT.test(n!.low) && every(m, r => r.tag === "sg.par") && !before.some(x => some(x, r => /^(pl|sg)\.nom$/.test(r.tag)))) { const r = PLURAL(k)!; put("number-verb", "form", k, k, conj(r.lemma, r.tag.replace("pl3", "sg3")), r.lemma); }
  if (COUNT.test(k.low) && i === from && near(k, n) && every(n, r => r.tag === "sg.par" && noun(r)) && near(n, m) && PLURAL(m)) { const r = PLURAL(m)!; put("number-verb", "form", m!, m!, conj(r.lemma, r.tag.replace("pl3", "sg3")), r.lemma); }
  if (every(k, r => (GROUP.has(r.lemma)) && r.tag === "sg.nom") && near(k, n) && some(n, r => finite(r) && /^(pres|past|cond)\.pl3$/.test(r.tag)) && !before.some((x, z) => z > 0 && /^(ja|sekä)$/.test(x.low)) && every(n, r => verbish(r) || r.part === "va")) { const r = n!.r.find(x => /pl3$/.test(x.tag))!; put("person", "form", n!, n!, conj(r.lemma, r.tag.replace("pl3", "sg3")), r.lemma); }
  if (/^(on|oli)$/.test(k.low) && p && near(p, k) && every(p, r => noun(r) && !!r.poss && /nom$|gen$/.test(r.tag)) && near(k, n) && every(n, r => r.part === "nut" && r.tag === "pl.nom")) put("person", "form", k, k, k.low === "on" ? "ovat" : "olivat", "olla");
  /* --- what it is like: siellä on pimeä, olo oli ihanaa, olen kiitollista --- */
  if (/^(on|oli|olisi|ole|ollut)$/.test(k.low) && near(k, n) && p && near(p, k)) {
    let j = i + 1; while (adverb(t[j]) && near(t[j], t[j + 1])) j++; const x = t[j];
    if (x && near(t[j - 1], x) && every(x, r => r.cls === "adj" && FELT.has(r.lemma) && r.tag === "sg.nom") && stop(j) && /^(siellä|täällä|ulkona|kotona|sisällä|tuolla|missä)$/.test(before.find(y => !CONJ.test(y.low))?.low ?? "") && before.every(y => !some(y, r => /nom$/.test(r.tag) && r.cls !== "word"))) put("on-adjective", "form", x, x, recast(x, "sg.par"), x.low);
    const s = every(p, r => r.cls === "noun" && r.tag === "sg.nom" && !r.part && !stuff(r.lemma) && !/(minen|us|ys|nta|ntä|sää|ilma|lu|ly|nti|kuu|tyy)$/.test(r.lemma)) ? p : undefined;
    if (s && x && near(t[j - 1], x) && ends(x) && some(x, r => r.cls === "adj") && every(x, r => (r.cls === "adj" || r.part === "va") && r.tag === "sg.par") && !/(^(joku|kaikki|elämä|muu|teksti|lepo|lohi|kala|kana|musiikki|taide|olut|juoma|jälkiruoka|tavara|tekstiili|keli|aine|pyykki|maali|puute|kieli|ruoka|leipä|vesi|kahvi|ilma|puhe|työ|sää|liikenne|vaate|kangas|hius)|minen|us|ys|nta|ntä|jää|käyttö)$/.test(s.low) && !(before.length > 1 && some(before.at(-2), r => /ade$|gen$/.test(r.tag) && r.cls === "pron"))) put("predicate", "form", x, x, recast(x, "sg.nom", r => r.cls === "adj"), x.r[0]!.lemma);
  }
  if (/^(olen|olet|olin|olit|olisin)$/.test(k.low) && near(k, n)) { let j = i + 1; while ((adverb(t[j]) || every(t[j], r => r.cls === "pron" && /\.(all|ela)$/.test(r.tag))) && near(t[j], t[j + 1])) j++; const x = t[j]; if (x && near(t[j - 1], x) && stop(j) && every(x, r => r.cls === "adj" && r.tag === "sg.par") && !/^(mieltä|samaa|eri|paljon)$/.test(x.low)) put("predicate", "form", x, x, recast(x, "sg.nom"), x.r[0]!.lemma); }
  /* vanhempani ovat eläkeläinen, haluan tulla sairaanhoitaja, opiskelen lähihoitajana */
  const JOB = /(ja|jä|lainen|läinen|kko|kkö|mies|kokki|insinööri|lääkäri|yrittäjä)$/;
  if (/^(ovat|olivat|olemme|olimme)$/.test(k.low) && near(k, n)) { let j = i + 1; while (adverb(t[j]) && near(t[j], t[j + 1])) j++; if (every(t[j], r => r.cls === "noun" && r.tag === "sg.nom" && JOB.test(r.lemma)) && stop(j)) put("plural-predicate", "form", t[j]!, t[j]!, recast(t[j]!, "pl.par"), t[j]!.low); }
  if (k.low === "tulla" && p && some(p, r => finite(r) && /^(haluta|aikoa|toivoa|tahtoa)$/.test(r.lemma)) && near(k, n) && every(n, r => r.cls === "noun" && r.tag === "sg.nom" && JOB.test(r.lemma)) && stop(i + 1)) put("become", "form", n!, n!, recast(n!, "sg.tra"), n!.low);
  if (some(k, r => r.cls === "verb" && r.lemma === "opiskella") && near(k, n) && every(n, r => r.cls === "noun" && /^sg\.(ess|nom)$/.test(r.tag) && JOB.test(r.lemma) && r.lemma !== "opiskelija")) put("become", "form", n!, n!, recast(n!, "sg.tra"), n!.r[0]!.lemma);
  if (/^(on|oli|olisi)$/.test(k.low) && near(k, n) && /^(mahdollinen|välttämätön|tarpeellinen)$/.test(n!.low) && near(n, m) && some(m, r => r.tag === "inf1") && !before.some(x => some(x, r => /nom$/.test(r.tag)))) put("on-adjective", "form", n!, n!, recast(n!, "sg.par"), n!.low);
  if (k.low === "kuin" && n && near(k, n) && /^(minua|minut|sinua|sinut|häntä|hänet|meitä|meidät|teitä|teidät|heitä|heidät)$/.test(n.low) && ends(n) && /mpi$/.test(p?.low ?? "") && before.some(x => /^(on|oli|olen|olin|ovat)$/.test(x.low))) put("more", "form", n, n, lex.inflect(n.r[0]!.lemma, `${n.r[0]!.tag.slice(0, 2)}.nom`)[0], n.low);
  /* olen huolissaan → huolissani */
  if (/(ssaan|ssään|llaan|llään)$/.test(k.low) && OWN_STATE.test(k.low) && !before.some(x => /^(hän|he)$/.test(x.low))) { const v = [...before].reverse().find(x => some(x, r => r.lemma === "olla" && finite(r)) || some(x, r => r.cls === "neg")), o = v?.r.find(finite), own = o && WITH[o.tag]; if (own) put("possessive", "form", k, k, k.low.replace(/(ss|ll)([aä])[aä]n$/, `$1$2${own}`), k.low); }

  /* he on vaikea maksaa → heidän on */
  if (/^(minä|sinä|hän|me|te|he)$/.test(k.low) && near(k, n) && /^(on|oli|olisi)$/.test(n!.low) && near(n, m) && /^(vaikea|vaikeaa|helppo|helppoa|pakko|mahdotonta|tärkeää|hyvä|parasta)$/.test(m!.low) && some(t[i + 3], r => r.tag === "inf1")) put("necessity", "form", k, k, like(k.text, { minä: "minun", sinä: "sinun", hän: "hänen", me: "meidän", te: "teidän", he: "heidän" }[k.low]!), "olla");
  /* säännöissä on kirjoittanut, että */
  if (/^(on|oli)$/.test(k.low) && p && every(p, r => /\.(ine|ade)$/.test(r.tag)) && near(k, n) && /^(kirjoittanut|sanonut|maininnut|kertonut)$/.test(n!.low) && m?.low === "että") put("passive", "form", n!, n!, { kirjoittanut: "kirjoitettu", sanonut: "sanottu", maininnut: "mainittu", kertonut: "kerrottu" }[n!.low], n!.low);
  /* se ei haittaa, verhot puuttuvat: meillä ei ole vielä verhot */
  if (/^(ole|ollut|olisi)$/.test(k.low) && before.some(x => /^(ei|eikä|ettei)$/.test(x.low)) && before.some(x => every(x, r => /\.(ade|ine)$/.test(r.tag) && nominal(r)) || /^(siellä|täällä)$/.test(x.low)) && !before.some(x => some(x, r => /nom$/.test(r.tag) && noun(r))) && near(k, n)) { let j = i + 1; while ((adverb(t[j]) || every(t[j], r => noun(r) && /\.(ine|ade)$/.test(r.tag))) && near(t[j], t[j + 1])) j++; const q = phrase(j); if (bare(q) && (q.tags.every(x => x === "pl.nom") || j > i + 1 && q.tags.every(x => x === "sg.nom") && !headIs(q, TIME)) && !/^(ikävä|kiire|nälkä|jano|kylmä|kuuma|olo|pakko|lupa|tarkoitus)$/.test(q.head[0]!.lemma) && stop(q.b)) put("none", "form", t[q.a]!, t[q.b]!, turn(q, "par"), q.head[0]!.lemma); }
  /* enemmän halpaa kuin → halvempaa */
  if (k.low === "enemmän" && near(k, n) && every(n, r => r.cls === "adj" && r.tag === "sg.par" && r.lemma !== "yhteinen") && m?.low === "kuin") { const c = lex.comparative(n!.r[0]!.lemma); if (c) put("more", "form", k, n!, c.replace(/mpi$/, /[aou]/.test(c) ? "mpaa" : "mpää"), n!.r[0]!.lemma); }
  /* luulen hän on */
  if (/^(luulen|uskon|toivon|tiedän|huomasin|luulin|kuulin)$/.test(k.low) && near(k, n) && /^(hän|se|minä|sinä|me|te|he)$/.test(n!.low) && near(n, m) && acts(i + 2)) put("comma", "spelling", k, n!, `${k.text}, että ${n!.low}`, "että");

  /* --- commas: niin hermostunut että, kysyä oppilailta mitä he haluavat --- */
  const active = (x: Tok) => some(x, r => finite(r) || /^(pres|past|cond)\.pass$/.test(r.tag)) && !every(x, nominal);
  if (k.low === "että" && p && near(p, k) && !/^(niin|ja|tai|vai|sekä|siten|vain|mutta|ettei|sen|siis|vaan|eli|ilman|paitsi|sillä|kuin|ennen|jopa)$/.test(p.low) && !before.some(x => x.low === "sekä") && before.some(active) && later.some(active)) put("comma", "spelling", p, k, `${p.text}, ${k.text}`, "että");
  if (/^(mitä|miksi|milloin|missä|mihin|miten|kuinka|kuka|mikä|mistä|minne)$/.test(k.low) && p && near(p, k) && every(p, r => nominal(r) && r.cls !== "adj") && before.some(x => some(x, r => /^(kysyä|tietää|kertoa|selittää|selvittää|muistaa)$/.test(r.lemma))) && !before.some(x => ASKING.has(x.low)) && later.slice(0, 3).some(active)) put("comma", "spelling", p, k, `${p.text}, ${k.text}`, k.low);
  if (/^(mikä)$/.test(k.low) && p && /^,\s+$/.test(k.gap) && every(p, r => noun(r) && /^sg\./.test(r.tag) && !r.poss && !/(minen|us|ys)$/.test(r.lemma)) && near(k, n) && some(n, r => finite(r) && /^(alkaa|päättyä|sijaita|loppua)$/.test(r.lemma) || /^(past|pres)\.pass$/.test(r.tag) && /^(lähettää|ostaa|rakentaa|järjestää|avata|perustaa)$/.test(r.lemma))) put("relative", "form", k, k, "joka", "mikä");
  /* ei tiedä, voin minä vielä perua */
  if (k.first === false && /,/.test(k.gap) && every(k, r => r.cls === "verb") && some(k, r => finite(r) && !r.clitic && /^(voida|saada|pitää|täytyä|olla)$/.test(r.lemma)) && near(k, n) && /^(minä|sinä|hän|me|te|he)$/.test(n!.low) && t.slice(seg(i - 1)[0], i).some(x => some(x, r => /^(tietää|kysyä|selvittää|ihmetellä)$/.test(r.lemma)))) put("indirect", "form", k, k, `${k.low}${/[aou]/.test(k.low) ? "ko" : "kö"}`, "jos");

  /* puhdasempi → puhtaampi */
  if (!k.r.some(r => r.cls !== "word") && /^.{2,}[aeä]mpi$/.test(k.low)) { const base = [k.low.slice(0, -4), k.low.slice(0, -4) + k.low.at(-4)].find(b => lex.isAdjective(b)); const c = base && lex.comparative(base); if (c && c !== k.low) put("more", "form", k, k, like(k.text, c), base); }

  /* ei tiedä, jos kauppa on auki → onko kauppa auki */
  if (k.low === "jos" && /,/.test(k.gap) && near(k, n)) {
    const b = t.slice(seg(i - 1)[0], i); if (b.some(x => some(x, r => r.lemma === "tietää" && r.cls === "verb")) && b.some(x => some(x, r => r.cls === "neg") || /^(halua(n|isin|mme|isimme|tko|isitko))$/.test(x.low))) {
      const z = later.slice(1, 4).findIndex(x => every(x, verbish) && some(x, r => finite(r) && r.cls === "verb")), v = later[z + 1]; if (z >= 0 && v && t.slice(i + 1, i + 2 + z).every(x => every(x, r => /(nom|gen)$/.test(r.tag) || !!r.poss) || x.cap)) put("indirect", "form", k, v, `${v.low}${/[aou]/.test(v.low) ? "ko" : "kö"} ${kit.text.slice(n!.start, later[z]!.end)}`, "jos");
    }
  }
  if (k.low === "joten" && p && near(p, k) && before.some(active) && later.some(active)) put("comma", "spelling", p, k, `${p.text}, ${k.text}`, "joten");
  if (k.first && /^(mielestäni|minusta|siksi|sitten|usein|joskus|yleensä|nykyään)$/.test(k.low) && n && /^,\s+$/.test(n.gap) && t.slice(i + 1, seg(i + 1)[1] + 1).some(active) && !/^(että|kun|jos|koska|joka|jotka|niin)$/.test(n.low)) put("extra-comma", "spelling", k, n, `${k.text} ${n.cap && lex.isPerson(n.text) ? n.text : n.text}`, k.low);

  /* --- by train, a car, an instrument, along --- */
  if (every(k, r => /^(juna|bussi|auto|lentokone|laiva|metro|taksi|raitiovaunu|pyörä)$/.test(r.lemma) && r.tag === "sg.ine") && [...before, ...later].some(x => some(x, r => finite(r) && /^(matkustaa|mennä|tulla|lähteä|kulkea|päästä)$/.test(r.lemma)) && every(x, verbish)) && [...before, ...later].some(x => some(x, r => /^sg\.(ill|all)$/.test(r.tag) && (place(r) || lex.names.has(r.lemma))) || /^(kotiin|töihin)$/.test(x.low)) && !before.some(x => every(x, r => r.cls === "noun" && /nom$/.test(r.tag)))) put("travel", "form", k, k, recast(k, "sg.ade"), k.r[0]!.lemma);
  if (some(k, r => r.lemma === "ajaa" && r.cls === "verb") && near(k, n) && every(n, r => /^(auto|pyörä|bussi|moottoripyörä|mopo|kuorma-auto|taksi)$/.test(r.lemma) && r.tag === "sg.nom") && stop(i + 1)) put("government", "form", n!, n!, recast(n!, "sg.par"), "ajaa");
  if (some(k, r => r.lemma === "soittaa" && r.cls === "verb") && near(k, n) && every(n, r => INSTRUMENT.has(r.lemma) && /^sg\.(nom|gen)$/.test(r.tag)) && stop(i + 1)) put("word-choice", "form", n!, n!, recast(n!, "sg.par"), "soittaa");
  if (k.first && /^(ota|ottakaa)$/.test(k.low) && every(n, r => noun(r) && r.tag === "sg.gen" && !r.poss) && m && /^mukaan$/.test(m.low)) put("imperative", "form", n!, n!, recast(n!, "sg.nom"), n!.r[0]!.lemma);
  if (some(k, r => r.cls === "verb" && /^(osallistua|ilmoittautua|liittyä|tutustua)$/.test(r.lemma)) && near(k, n)) { const q = phrase(i + 1); if (q && inCase(q, "ine ade") && headIs(q, set("kokous kurssi tapahtuma keskustelu juhla kilpailu retki koulutus työpaja talkoot projekti seminaari matka ryhmä tapaaminen peli tutkimus palaveri"))) put("government", "form", t[q.a]!, t[q.b]!, turn(q, "ill"), k.r.find(r => r.cls === "verb")!.lemma); }
  if (some(k, r => /^(tykätä|pitää|nauttia)$/.test(r.lemma) && finite(r) && PERSONAL.test(r.tag)) && n?.cap && near(k, n) && every(n, r => r.tag === "sg.gen") && near(n, m) && every(m, r => noun(r) && /^sg\.(gen|nom)$/.test(r.tag)) && stop(i + 2)) put("government", "form", m!, m!, recast(m!, "sg.ela"), k.r.find(finite)!.lemma);

  /* en tietä → tiedä; lapset voi leikkiä → voivat; avain on pöydässä → pöydällä; vastaan laskujen maksaminen → maksamisesta */
  if (k.low === "tietä" && p && near(p, k) && some(p, r => r.cls === "neg")) put("negation", "form", k, k, "tiedä", "tietää");
  if (k.low === "voi" && p && near(p, k) && near(k, n) && some(n, r => r.tag === "inf1") && !some(n, r => /^(ottaa|jättää|tuoda|viedä|hakea|ilmoittaa)$/.test(r.lemma)) && every(p, r => noun(r) && r.tag === "pl.nom" && (PERSON.has(r.lemma) || /^(lapsi|ihminen|vanhempi|nuori|asiakas|oppilas|opiskelija|työntekijä|naapuri|kaveri|ystävä|vanhus|eläin|koira|kissa)$/.test(r.lemma)))) put("person", "form", k, k, "voivat", "voida");
  if (k.low === "pöydässä" && p && near(p, k) && /^(on|oli|ovat|olivat)$/.test(p.low) && before.length === 2 && every(before[0], r => noun(r) && r.tag.endsWith("nom") && !PERSON.has(r.lemma))) put("where", "form", k, k, "pöydällä", "pöytä");
  if (k.low === "vastaan" && !some(p, r => /(par|gen)$/.test(r.tag)) && near(k, n)) { let j = i + 1; while (j < i + 3 && every(t[j], r => r.tag.endsWith("gen")) && near(t[j], t[j + 1])) j++; if (every(t[j], r => r.part === "minen" && r.tag === "sg.nom") && stop(j)) put("government", "form", t[j]!, t[j]!, recast(t[j]!, "sg.ela"), "vastata"); }
  /* kahvilassa soitetaan musiikki → musiikkia: not counted, so some of it */
  if (every(k, r => /^(pres|past)\.pass$/.test(r.tag)) && !some(k, r => HAS_ALL.test(r.lemma) || r.lemma === "unohtaa")) { let j = i + 1; while (adverb(t[j]) && near(t[j], t[j + 1])) j++; const q = near(k, n) ? phrase(j) : null; if (q && inCase(q, "nom") && q.tags.every(x => x === "sg.nom") && q.head.every(r => r.cls === "noun" && !r.poss && STUFF.has(r.lemma)) && stop(q.b)) put("much", "form", t[q.a]!, t[q.b]!, turn(q, "par"), q.head[0]!.lemma); }

  /* --- set phrases --- */
  if (near(k, n)) for (const [bad, good, rule] of SAID) {
    const w = bad.split(" "); if (w[0] !== k.low || !w.every((x, z) => t[i + z]?.low === x && (z === 0 || near(t[i + z - 1], t[i + z]))) || bad === good) continue;
    const last = t[i + w.length - 1]!; if (ONLY_AT_END.has(bad.replace(/ /g, "_")) && !(ends(last) && whoActs && i > from + 1 && !lemmaIs(p, "olla"))) continue;
    if (/puolelta$/.test(bad) && !k.first) continue;
    if (bad === "samassa päivässä" || bad === "tekee järkeä" && !/^(se|tämä|ei)$/.test(p?.low ?? "")) continue;
    put(rule, "form", k, last, like(k.text, good), k.low); break;
  }
}
