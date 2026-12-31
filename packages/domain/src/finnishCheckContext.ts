/**
 * Rules of «Розбір тексту» that need the sentence around a word: the place of rest after «olla», the form «vaikuttaa» asks of
 * an adjective, who is counted in «vieraita tulee», a sentence without «on». Written after a check of whole learner texts
 * (docs: the numbers are in packages/domain/test/fixtures/learner-errors-v1.json). They run first: they know more than the
 * general rules. Same terms as in finnishCheckPatterns.ts.
 */
import type { Reading } from "./finnishLexicon.ts";
import { cased, ends, every, finite, GOING, lemmaIs, like, MONTH, near, nominal, set, some, TIME, CONJ, HAS_OBJECT, PERSON, type Kit, type Tok } from "./finnishCheckBase.ts";

/** vaikuttaa, tuntua, maistua ask how something seems: -lta. */
const SEEMS = set("vaikuttaa tuntua kuulostaa maistua tuoksua haista näyttää");
const REST: Readonly<Record<string, string>> = { sisään: "sisällä", ulos: "ulkona", alas: "alhaalla", ylös: "ylhäällä", kotiin: "kotona", tänne: "täällä", sinne: "siellä" };
const MOVE: Readonly<Record<string, string>> = { siellä: "sinne", täällä: "tänne", ulkona: "ulos", sisällä: "sisään", kotona: "kotiin" };
/** Verbs with which something new comes into view and is counted: vieraita tulee, ihmisiä kuolee. */
const APPEARS = set("tulla syntyä kuolla riittää puuttua löytyä mahtua käydä");
/** Whole things one gets, loses or gives back: sain työpaikan. */
const WHOLE = set("työpaikka asunto auto puhelin tietokone lippu passi ajokortti lasku tuote paketti kirje viesti huone takki pyörä sohva pöytä tuoli sänky televisio kamera reppu laukku avain lompakko todistus kirja sopimus");
const SHOP = set("kauppa verkkokauppa apteekki kirpputori tori kirjasto ruokakauppa kioski ostoskeskus tavaratalo kahvila leipomo netti nettikauppa kirjakauppa");
const VEHICLE = set("auto bussi juna metro raitiovaunu lentokone laiva taksi polkupyörä pyörä ratikka");
/** Things that somebody else repairs, washes or organises. */
const DONE_TO = set("hana lamppu hissi palautus pesukone ovi ikkuna laite katto putki tie talo remontti juhla tapaaminen asunto huone lukko patteri astianpesukone sauna tietokone puhelin jääkaappi hakemus maksu vuokra kokous");
const DOING = set("tehdä korjata pestä järjestää siivota rakentaa vaihtaa huoltaa toimittaa asentaa maalata tarkistaa hoitaa lähettää");
const PEOPLE = /^(vanhemmat|nuoret|aikuiset|vanhukset|sairaat|työttömät|suomalaiset|ulkomaalaiset|ukrainalaiset|venäläiset|virolaiset|kaikki lapset|lapset|naapurit|ihmiset|opiskelijat|oppilaat|työkaverit|asukkaat|miehet|naiset)$/;
const COUNTED = set("asia idea ajatus ratkaisu paikka kaupunki maa vaihtoehto ihminen tapa päivä ongelma mahdollisuus opettaja ystävä kirja elokuva");
const WITHOUT: Readonly<Record<string, string>> = { riippumatta: "ela", huolimatta: "ela" };
/** Everyday compounds that are never two words side by side; the general rule keeps silent where the parts could be. */
const TOGETHER = set(`bussipysäkki lääkäriaika hammaslääkäriaika lemmikkieläin kielikurssi talvitakki kotitehtävä sähkölasku pyörätie työaika työpaikka työhaastattelu
  työhakemus työsopimus työkaveri koulupäivä kesäloma talviloma vuokrasopimus vuokra-asunto asiakaspalvelu kerrostalo rivitalo omakotitalo parkkipaikka juna-asema rautatieasema lentolippu junalippu
  bussilippu kirjastokortti pankkikortti ajokortti henkilökortti puhelinnumero sähköpostiosoite kotiosoite postinumero syntymäpäivä syntymäaika ruokakauppa uimahalli kuntosali jääkaappi pesukone olohuone makuuhuone kylpyhuone
  lapsiperhe perhepäivähoito varhaiskasvatus terveysasema terveyskeskus sairausloma lääkäriasema poissaolo läsnäolo irtisanomisaika aukioloaika kahvitauko ruokatauko lounasaika viikonloppu kesätyö kesämökki tietokone matkapuhelin`);
const HOUR: Readonly<Record<string, string>> = { yhdessä: "yhdeltä", kahdessa: "kahdelta", kolmessa: "kolmelta", neljässä: "neljältä", viidessä: "viideltä", kuudessa: "kuudelta", seitsemässä: "seitsemältä", kahdeksassa: "kahdeksalta", yhdeksässä: "yhdeksältä", kymmenessä: "kymmeneltä", yhdessätoista: "yhdeltätoista", kahdessatoista: "kahdeltatoista" };
const BE: Readonly<Record<string, string>> = { minä: "olen", sinä: "olet", hän: "on", se: "on", tämä: "on", me: "olemme", te: "olette", he: "ovat", ne: "ovat" };
const PERSONAL = /(sg1|sg2|pl1|pl2)$/;
const verbish = (r: Reading) => r.cls === "verb" || r.cls === "neg";
const noun = (r: Reading) => nominal(r) && r.cls === "noun";
const adj = (r: Reading) => nominal(r) && r.cls === "adj" && !r.poss;

export function context(kit: Kit, i: number): void {
  const { t, lex, text, put, recast, phrase, turn, inCase, alone, next, seg, adverb, headIs, conj, onto, place, acts } = kit;
  const k = t[i]!, n = t[i + 1], p = t[i - 1], [from, to] = seg(i), before = t.slice(from, i), later = t.slice(i + 1, to + 1);
  const verb = every(k, r => verbish(r) || r.part === "nut" || r.part === "va") || acts(i) ? k.r.find(r => r.cls === "verb" && finite(r)) : undefined, personal = !!verb && PERSONAL.test(verb.tag);
  const inf = k.r.find(r => r.tag === "inf1"), into = k.r.find(r => r.tag === "inf3.ill"), not = p && some(p, r => r.cls === "neg") ? k.r.find(r => r.cls === "verb" && r.tag === "pres.neg") : undefined, act = (not ?? verb ?? inf ?? into)?.lemma ?? "";
  const denied = [...before, ...later].some(x => some(x, r => r.cls === "neg"));
  const stop = (x: Tok | undefined) => ends(x) || CONJ.test(t[t.indexOf(x!) + 1]?.low ?? "");
  const adverbs = (j: number) => { while (t[j + 1] && near(t[j], t[j + 1]) && (adverb(t[j]) || /^(itse|heti|taas)$/.test(t[j]!.low))) j++; return j; };

  /* --- a verb after a verb --- */
  /* haluan kutsun sinut, haluan opin uudet sanat: «kutsun» is a noun too, but not before its own object */
  if (verb && /^(haluta|voida|yrittää|aikoa|osata|jaksaa)$/.test(act)) {
    const j = adverbs(i + 1), v = t[j], f = v?.r.find(r => r.cls === "verb" && finite(r) && r.tag.endsWith("sg1") && !r.clitic), y = t[j + 1];
    if (v && f && verb.tag.endsWith("sg1") && some(v, noun) && !some(v, r => r.tag === "inf1") && near(v, y) && (some(y, r => r.cls === "pron" && /\.(acc|par|all)$/.test(r.tag)) || some(y, r => (adj(r) || noun(r)) && /^(pl\.nom|sg\.par|pl\.par)$/.test(r.tag)) && !some(y, verbish))) put("infinitive", "form", v, v, conj(f.lemma, "inf1"), act);
    if (v && every(v, r => r.cls === "verb") && some(v, r => r.tag === "imp.pl2") && !some(v, r => r.tag === "inf1")) put("infinitive", "form", v, v, conj(v.r[0]!.lemma, "inf1"), act);
  }
  if (/^(pitää|täytyy|pitäisi|täytyisi|piti|kannattaa|kannattaisi)$/.test(k.low) && some(p, cased("gen")) && near(k, n)) {
    const a = adverbs(i + 1), v = t[a], f = v?.r.find(r => r.cls === "verb" && (finite(r) || r.tag === "pres.neg"));
    if (v && f && every(v, r => r.cls === "verb") && !some(v, r => r.tag === "inf1")) put("infinitive", "form", v, v, conj(f.lemma, "inf1"), k.low);
    // pitäisi saa(da) itse valitsee
    const b = adverbs(a + 1), w = t[b], g = w?.r.find(r => r.cls === "verb" && finite(r));
    if (v && w && g && near(t[b - 1], w) && some(v, r => /^(saada|voida|haluta|osata)$/.test(r.lemma)) && every(w, r => r.cls === "verb") && !some(w, r => r.tag === "inf1")) put("infinitive", "form", w, w, conj(g.lemma, "inf1"), v.r[0]!.lemma);
  }
  /* sinä ei tarvitse tuoda, en tarvitse tulla: with another verb it is the one who must, in the genitive */
  if (some(k, r => r.cls === "neg") && n?.low === "tarvitse" && near(k, n)) {
    const v = t[adverbs(i + 2)], who = p && near(p, k) ? p.r.find(r => r.cls === "pron" && r.tag.endsWith(".nom")) : undefined;
    if (who && some(v, r => r.tag === "inf1") && every(v, r => r.cls === "verb")) put("necessity", "form", p!, k, `${like(p!.text, lex.inflect(who.lemma, `${who.tag.slice(0, 2)}.gen`)[0] ?? "")} ei`, who.lemma);
  }

  /* --- the negation: kukaan ei vastasi («vastasi» is also «your bath whisk») --- */
  if (k.r.some(r => r.cls === "neg" && r.tag.endsWith("sg3")) && near(k, n) && !every(n, verbish) && some(n, r => finite(r) && r.tag === "past.sg3") && every(n, r => verbish(r) || noun(r) && !!r.poss) && ends(n)) put("negation", "form", n!, n!, lex.partNut(n!.r.find(finite)!.lemma, "sg.nom"), n!.r.find(finite)!.lemma);

  /* --- the case a word asks for --- */
  if (SEEMS.has(act) && (verb || not) && near(k, n)) {
    const x = t[adverbs(i + 1)]!;
    if (every(x, r => adj(r) && /\.(nom|par)$/.test(r.tag)) && stop(x) && (act !== "näyttää" || before.length > 0)) put("government", "form", x, x, recast(x, some(x, r => r.tag.startsWith("sg")) ? "sg.abl" : "pl.abl"), act);
  }
  if (WITHOUT[k.low] && p && near(p, k) && every(p, r => noun(r) && /\.(nom|gen|par|ade|all|ine)$/.test(r.tag))) put("government", "form", p, p, recast(p, `${p.r[0]!.tag.slice(0, 2)}.ela`), k.low);
  if (/^(perheessä|ryhmässä|tiimissä|hintaan|hinnassa|vuokrassa)(ni|si|mme|nne|än|nsä)?$/.test(k.low) && every(k, r => r.tag === "sg.ine") && near(k, n) && lemmaIs(n, "kuulua") && some(n, finite)) put("government", "form", k, k, recast(k, "sg.ill"), "kuulua");
  /* pyydän teidät lähettämään → teitä; lukee häntä satuja → hänelle */
  if (/^(pyytää|neuvoa|kehottaa|auttaa)$/.test(act) && near(k, n) && every(n, r => r.cls === "pron" && r.tag.endsWith(".acc")) && some(t[i + 2], r => r.tag === "inf3.ill")) put("government", "form", n!, n!, lex.inflect(n!.r[0]!.lemma, `${n!.r[0]!.tag.slice(0, 2)}.par`)[0], act);
  if (/^(lukea|lähettää|ostaa|näyttää|antaa|kertoa|opettaa)$/.test(act) && act !== "opettaa" && near(k, n) && every(n, r => r.cls === "pron" && r.tag === "sg.par" && /^(minä|sinä|hän)$/.test(r.lemma)) && near(n, t[i + 2])) { const q = phrase(i + 2); if (q && inCase(q, "par gen") && q.head.every(noun)) put("tell", "form", n!, n!, lex.inflect(n!.r[0]!.lemma, "sg.all")[0], act); }
  /* käytän ämpäri → ämpäriä; vietän aika lasten kanssa → aikaa */
  if (act === "käyttää" && near(k, n) && !denied && !/^(joku|jokainen|kuka)$/.test(n!.low)) { const q = phrase(next(i)); if (q && inCase(q, "nom") && q.head.every(r => noun(r) && !r.poss) && alone(q) && (personal || (!!inf || !!into) && !verb && before.some(x => some(x, r => finite(r) && PERSONAL.test(r.tag))) || before.some(x => some(x, r => r.tag.endsWith("nom"))))) put("government", "form", t[q.a]!, t[q.b]!, turn(q, "par"), act); }
  if (act === "viettää" && n?.low === "aika" && near(k, n) && (ends(n) || some(t[i + 2], cased("gen", "ine", "ade")) || /^(yhdessä|kotona|siellä|täällä)$/.test(t[i + 2]?.low ?? ""))) put("object", "form", n, n, "aikaa", "aika");

  /* --- where and where to --- */
  if (verb && /^(olla|leikkiä|istua|odottaa|seistä|seisoa|asua|pelata)$/.test(act)) {
    const j = adverbs(i + 1), x = [t[i + 1], t[j]].find(y => y && REST[y.low] && near(k, n));
    if (x && !(act !== "olla" && x.low === "kotiin") && !later.some(y => some(y, r => r.part === "nut" || r.part === "ttu" || r.part === "ma" || /^inf3/.test(r.tag) || r.lemma === "matka" || r.lemma === "meno")) && !(act === "olla" && !personal && !before.some(y => some(y, r => r.tag.endsWith("nom"))))) put("where", "form", x, x, REST[x.low], act);
    // olimme lääkärille → lääkärissä
    const y = t[j]; if (act === "olla" && personal && near(t[j - 1], y) && every(y, r => noun(r) && !r.poss && /^sg\.(ill|all)$/.test(r.tag) && place(r)) && stop(y)) put("where", "form", y!, y!, recast(y!, onto(y!.r[0]!.lemma) && !/lääkäri$/.test(y!.r[0]!.lemma) ? "sg.ade" : "sg.ine"), y!.r[0]!.lemma);
  }
  if (inf && !verb && /^(leikkiä|istua|odottaa|pelata|asua)$/.test(act)) { const x = t[i + 1]; if (x && near(k, x) && /^(ulos|sisään)$/.test(x.low)) put("where", "form", x, x, REST[x.low], act); }
  if (personal && (GOING.has(act) || act === "tulla") && n && MOVE[n.low] && near(k, n) && stop(n)) put("where-to", "form", n, n, MOVE[n.low], act);
  /* muutin uudessa asunnossa → uuteen asuntoon */
  if (act === "muuttaa" && near(k, n)) { const q = phrase(next(i)), x = q && q.tags.every(y => y === "sg.ine") && q.head.every(r => /^(asunto|talo|kaupunki|maa|huone|kämppä|yksiö|kaksio|kolmio|rivitalo|kerrostalo|kylä)$/.test(r.lemma) && !r.poss) ? q : null; if (x) put("where-to", "form", t[x.a]!, t[x.b]!, turn(x, "ill"), x.head[0]!.lemma); }
  /* löysin kirpputorissa, tilasin verkkokaupassa → -sta, -lta */
  if (/^(löytää|tilata|ostaa|hakea|lainata)$/.test(act)) for (const x of later) if (!later.slice(0, later.indexOf(x)).some(y => some(y, r => r.tag === "inf3.ade")) && every(x, r => noun(r) && /^sg\.(ine|ade)$/.test(r.tag) && [...SHOP].some(s => r.lemma === s || s.length > 4 && r.lemma.endsWith(s)))) {
    const l = x.r[0]!.lemma; if (act !== "löytää" || /(kirpputori|kauppa|netti)$/.test(l)) { put("buy-where", "form", x, x, recast(x, onto(l) ? "sg.abl" : "sg.ela"), l); break; }
  }
  /* mennä auton kanssa → autolla */
  if ((GOING.has(act) || /^(tulla|kulkea|matkustaa|päästä|liikkua)$/.test(act))) { const m = later.findIndex(x => every(x, r => VEHICLE.has(r.lemma) && r.tag === "sg.gen")), x = later[m], y = later[m + 1]; if (x && y?.low === "kanssa" && near(x, y)) put("travel", "form", x, y, recast(x, "sg.ade"), x.r[0]!.lemma); }

  /* --- who does it --- */
  /* vieraita tulevat → tulee; jos hoitajia olisivat enemmän → olisi */
  if (every(k, r => noun(r) && r.tag === "pl.par") && near(k, n) && (every(n, verbish) || /^(tulevat|riittävät|puuttuvat|löytyvät|mahtuvat|käyvät)$/.test(n!.low) && !(some(t[i + 2], r => nominal(r) && r.tag === "pl.nom") && near(n, t[i + 2]))) && before.every(x => some(x, r => r.cls === "word" || /\.(ine|ade|par|ess)$/.test(r.tag)))) {
    const f = n!.r.find(r => finite(r) && r.tag.endsWith("pl3"));
    if (f && (APPEARS.has(f.lemma) || f.lemma === "olla" && t.slice(i + 2, to + 1).some(x => /^(enemmän|vähemmän|paljon|vähän|liian|tarpeeksi|liikaa)$/.test(x.low)))) put("number-verb", "form", n!, n!, conj(f.lemma, f.tag.replace("pl3", "sg3")), k.r[0]!.lemma);
  }
  /* monet vanhemmat antaa, kotikaupungissani pienet kaupat oli kiinni */
  if (near(k, n) && every(n, verbish) && some(n, r => finite(r) && r.tag.endsWith("sg3")) && !(some(n, r => r.tag === "inf1") && [...before, ...t.slice(i + 2, to + 1)].some(x => some(x, r => finite(r) || r.cls === "neg"))) && !(lemmaIs(n, set("voida tulla")) && t.slice(i + 2, to + 1).some(x => some(x, r => r.tag === "inf1"))) && !lemmaIs(n, set("pitää täytyä kannattaa saada")) && !(p && near(p, k) && /^(ja|tai)$/.test(p.low))) {
    const many = PEOPLE.test(k.low) && some(k, r => r.tag === "pl.nom") || every(k, r => noun(r) && r.tag === "pl.nom" && !r.poss), a = before.findIndex(x => some(x, r => r.tag === "pl.nom"));
    const lead = a < 0 ? before : before.slice(0, a), rest = a < 0 ? [] : before.slice(a), of = every(n, r => r.lemma === "olla");
    if (many && !some(k, r => r.tag === "sg.nom") && lead.every(x => every(x, r => /^sg\.(ine|ade|ess|gen)$/.test(r.tag) || r.cls === "word") || CONJ.test(x.low)) && !(of && (lead.some(x => some(x, r => /\.ade$/.test(r.tag))) || t.slice(i + 2, i + 5).some(x => some(x, r => r.part === "ttu" || r.part === "tava" || r.tag === "inf1" || r.tag.endsWith("nom") && r.cls === "noun")))) && rest.every(x => some(x, r => r.tag === "pl.nom"))
      && !(t[i + 2]?.low === "itse" && ends(t[i + 2]!) && !PEOPLE.test(k.low))                                              // asiat näkee itse: anyone sees them
      && !(t[from]!.low === "jos" && some(n, r => r.tag === "cond.sg3" && (HAS_OBJECT.has(r.lemma) || r.lemma === "maalata")) && !PEOPLE.test(k.low) && !some(k, r => PERSON.has(r.lemma)))      // jos seinät maalaisi: if one painted them
      && !(t[i + 2]?.cap && lex.isPerson(t[i + 2]!.text)) && !later.slice(1).some(x => every(x, r => r.tag === "sg.nom" && (r.cls === "noun" || r.cls === "pron")))) {
      const f = n!.r.find(r => finite(r) && r.tag.endsWith("sg3"))!; put("person", "form", n!, n!, f.cls === "neg" ? "eivät" : conj(f.lemma, f.tag.replace("sg3", "pl3")), f.lemma);
    }
  }
  /* miten palautus tekee, milloin lamput korjaavat: the thing does not do it itself */
  if (verb && DOING.has(act) && /^(pres|past|cond)\.(sg3|pl3)$/.test(verb.tag) && p && near(p, k) && every(p, r => noun(r) && /^(sg|pl)\.nom$/.test(r.tag) && !r.poss && DONE_TO.has(r.lemma)) && !later.some(x => x.low !== "mahdollisimman" && some(x, r => nominal(r) && r.cls !== "num" && /\.(nom|gen|par|acc)$/.test(r.tag) && !TIME.has(r.lemma)))) put("passive", "form", k, k, conj(act, `${verb.tag.split(".")[0]}.pass`), act);
  /* työskentelee kuin insinööri → insinöörinä */
  if (/^(työskennellä|toimia)$/.test(act)) { const m = later.findIndex(x => x.low === "kuin"), x = later[m], y = later[m + 1]; if (x && y && near(x, y) && every(y, r => noun(r) && r.tag === "sg.nom") && stop(y)) put("as", "form", x, y, recast(y, "sg.ess"), act); }

  /* --- what is done to it --- */
  /* sain työpaikkaa → työpaikan */
  if ((/^(saada|löytää|kadottaa|menettää|unohtaa)$/.test(act) && personal || act === "palauttaa" && (personal || !!inf && before.some(x => some(x, r => finite(r) && PERSONAL.test(r.tag))))) && !denied && near(k, n) && !/\?/.test(text.slice(t[to]!.end, t[to]!.end + 1))) {
    const q = phrase(next(i)); if (q && inCase(q, "par") && q.tags.every(x => x === "sg.par") && headIs(q, WHOLE) && q.head.every(r => !r.poss)) put("object", "form", t[q.a]!, t[q.b]!, turn(q, "gen"), q.head[0]!.lemma);
  }
  /* lapset saavat lämmin ateria, maksan viimeisen lasku */
  if (verb && HAS_OBJECT.has(act) && !denied && near(k, n)) {
    const q = phrase(next(i)), subject = p && near(p, k) && (verb.tag.endsWith("pl3") ? some(p, r => (r.cls === "noun" || r.cls === "pron") && r.tag === "pl.nom") : false);
    if (q && subject && q.tags.every(x => x === "sg.nom") && q.head.every(r => noun(r) && !r.poss && !TIME.has(r.lemma)) && alone(q)) put("object", "form", t[q.a]!, t[q.b]!, turn(q, "gen"), q.head[0]!.lemma);
    const x = t[next(i)], y = x && t[t.indexOf(x) + 1];
    if (personal && x && y && near(x, y) && every(x, r => adj(r) && r.tag === "sg.gen") && every(y, r => noun(r) && r.tag === "sg.nom" && !r.poss) && (!near(y, t[t.indexOf(y) + 1]) || !some(t[t.indexOf(y) + 1], r => nominal(r) && r.tag.endsWith("nom")))) put("object", "form", y, y, recast(y, "sg.gen"), y.r[0]!.lemma);
  }
  /* otimme kotoa leipä mukaan */
  if (personal && HAS_OBJECT.has(act) && !denied && near(k, n) && /^(kotoa|kotiin|mukaan|sieltä|kaupasta)$/.test(n!.low) && near(n, t[i + 2])) { const q = phrase(i + 2); if (q && q.tags.every(x => x === "sg.nom") && q.head.every(r => noun(r) && !r.poss && !TIME.has(r.lemma)) && alone(q)) put("object", "form", t[q.a]!, t[q.b]!, turn(q, /^(leipä|vesi|kahvi|maito|raha|ruoka|juusto|liha)$/.test(q.head[0]!.lemma) ? "par" : "gen"), q.head[0]!.lemma); }
  /* lapsi ei tarvitse oma puhelin → omaa puhelinta */
  if (some(k, r => (r.tag === "pres.neg" || r.tag === "cond.neg" || r.part === "nut") && (HAS_OBJECT.has(r.lemma) || r.lemma === "tarvita")) && p && near(p, k) && near(k, n)) {
    const neg = p.r.find(r => r.cls === "neg"), s = t[i - 2]; if (neg && (PERSONAL.test(neg.tag) || neg.tag.endsWith("pl3") || s && near(s, p) && some(s, r => (r.cls === "noun" || r.cls === "pron") && r.tag.endsWith("nom")))) {
      const q = phrase(next(i)); if (q && inCase(q, "nom") && q.head.every(r => noun(r) && !r.poss && !TIME.has(r.lemma)) && alone(q)) put("none", "form", t[q.a]!, t[q.b]!, turn(q, "par"), q.head[0]!.lemma);
    }
  }
  /* tuo oman tuolin! */
  if (k.low === "tuo" && near(k, n)) { const q = phrase(i + 1); if (q && q.a < q.b && q.tags.every(x => x === "sg.gen") && q.head.every(r => noun(r) && !r.poss) && stop(t[q.b]!)) put("imperative", "form", t[q.a]!, t[q.b]!, turn(q, "nom"), q.head[0]!.lemma); }
  /* on hyvä asiaa → asia */
  if (/^(on|oli|olisi)$/.test(k.low) && near(k, n)) { const j = adverbs(i + 1), x = t[j], y = t[j + 1]; if (x && y && near(x, y) && every(x, r => adj(r) && r.tag === "sg.nom") && every(y, r => noun(r) && r.tag === "sg.par" && COUNTED.has(r.lemma)) && stop(y)) put("predicate", "form", y, y, recast(y, "sg.nom"), y.r[0]!.lemma); }

  /* --- questions --- */
  if (k.first && near(k, n) && verb && !verb.clitic && /(sg2|pl2)$/.test(verb.tag) && n!.low === (verb.tag.endsWith("sg2") ? "sinä" : "te") && /^[^.!?]*\?/.test(text.slice(k.end))) put("order", "form", k, k, `${k.text}${/[aouAOU]/.test(k.text) ? "ko" : "kö"}`, verb.lemma);
  if (k.low === "jos" && p && /,/.test(k.gap) && near(k, n) && t.slice(seg(i - 1)[0], i).some(x => some(x, r => /^(tietää|kysyä|muistaa|ihmetellä|miettiä|tiedustella)$/.test(r.lemma) && r.cls === "verb" && (/neg$/.test(r.tag) || r.lemma !== "tietää" && r.lemma !== "muistaa")) && !(some(x, r => /^imp/.test(r.tag)) && some(x, r => r.lemma === "kysyä")))) {
    const m = later.findIndex(x => some(x, finite) && every(x, verbish)), v = later[m];
    if (v && m >= 1 && m <= 3) put("indirect", "form", k, v, `${v.low}${/[aou]/.test(v.low) ? "ko" : "kö"} ${text.slice(n!.start, later[m - 1]!.end)}`, "jos");
  }

  /* --- time --- */
  if (every(k, r => MONTH.has(r.lemma) && /^sg\.(ade|ess)$/.test(r.tag))) put("month", "form", k, k, recast(k, "sg.ine"), k.r[0]!.lemma);
  if (HOUR[k.low] && k.low !== "yhdessä" && !(near(k, n) && some(n, nominal)) && !(p && near(p, k) && every(p, r => r.cls === "num" || r.tag.endsWith("gen"))) && [...before, ...later].some(x => some(x, r => /^(alkaa|loppua|lähteä|tulla|herätä|tavata|saapua|sulkeutua|avautua|syödä|nousta|mennä|palata)$/.test(r.lemma) && (finite(r) || r.tag === "inf1")))) put("clock", "form", k, k, like(k.text, HOUR[k.low]!), k.r[0]?.lemma);
  if (k.low === "puoli" && near(k, n) && HOUR[n!.low]) put("clock", "form", n!, n!, HOUR[n!.low], n!.r[0]?.lemma);
  if (every(k, r => r.cls === "num" && r.tag === "sg.ela") && near(k, n) && every(n, r => /^(vuosi|kuukausi|viikko|päivä|tunti)$/.test(r.lemma) && r.tag === "sg.ela") && ends(n) && before.some(x => lemmaIs(x, "olla")) && before.some(x => some(x, r => r.part === "nut"))) put("duration", "form", k, n!, `${recast(k, "sg.nom", () => true)} ${recast(n!, "sg.par")}`, n!.r[0]!.lemma);
  /* hana on rikki jo kaksi viikkoa → on ollut */
  if (/^(on|olen|olemme|ovat)$/.test(k.low) && verb && near(k, n)) {
    const m = later.findIndex(x => x.low === "jo"), a = later[m + 1], b = later[m + 2];
    if (m >= 1 && every(a, r => r.cls === "num" && r.tag === "sg.nom") && every(b, r => TIME.has(r.lemma) && r.tag === "sg.par") && ends(b) && !later.slice(0, m).some(x => some(x, r => r.part === "nut" || r.part === "ttu"))) put("perfect", "form", k, k, `${k.text} ${verb.tag.endsWith("pl1") || verb.tag.endsWith("pl3") ? "olleet" : "ollut"}`, "olla");
  }
  if (k.low === "aikassa" && p && near(p, k) && some(p, cased("gen"))) put("adposition", "form", k, k, "aikana", "aikana");

  /* --- comparing --- */
  if (k.low === "kun" && before.some(x => /^(mieluummin|ennemmin|enemmän|vähemmän|paremmin|huonommin|nopeammin|helpommin)$/.test(x.low) || some(x, r => r.type === 16 && r.cls === "adj")) && !later.some(x => some(x, r => finite(r) || r.tag === "inf1")) && later.length > 0 && !/,/.test(k.gap)) put("kuin", "spelling", k, k, "kuin", "kuin");
  if (/(mmin)$/.test(k.low) && near(k, n) && every(n, r => r.cls === "pron" && /^(minä|sinä|hän|me|te|he)$/.test(r.lemma) && r.tag.endsWith("ela")) && ends(n)) put("kuin", "form", n!, n!, `kuin ${n!.r[0]!.lemma}`, "kuin");

  /* --- one word written as two: irtisanomis aika, poissa oloni, arki iltaisin --- */
  if (near(k, n) && (!k.cap || k.first) && !n!.cap) {
    const joined = (s: string) => lex.read(k.low + s).some(r => !r.guess && lex.hasWord(r.lemma) && r.cls !== "verb");
    if (/(mis|poissa|läsnä)$/.test(k.low) && k.low.length > 4 && !(k.low === "poissa" || k.low === "läsnä" ? !some(n, r => r.lemma === "olo") : k.r.length > 0) && some(n, noun) && joined(n!.low)) put("compound", "spelling", k, n!, k.text + n!.low, k.low + (n!.r.find(noun)?.lemma ?? ""));
    const c = n!.r.find(r => noun(r) && (TOGETHER.has(k.low + r.lemma) || TOGETHER.has(`${k.low}-${r.lemma}`)));
    if (c && !(p && near(p, k) && /^(joka|tämä|se|viime|ensi)$/.test(p.low))) put("compound", "spelling", k, n!, `${k.text}${TOGETHER.has(k.low + c.lemma) ? "" : "-"}${n!.low}`, `${k.low}${TOGETHER.has(k.low + c.lemma) ? "" : "-"}${c.lemma}`);
    if (k.low === "arki" && /^(ilta|aamu|päivä)/.test(n!.low)) put("compound", "spelling", k, n!, `${k.text}${n!.low[0] === "i" ? "-" : ""}${n!.low}`, "arki");
  }

  /* --- a sentence without «on»: Maalla hiljaista. Hän opettaja. --- */
  const whole = (): boolean => { let a = i, b = i; while (a > 0 && !t[a]!.first) a--; while (t[b + 1] && !t[b + 1]!.first) b++; return !t.slice(a, b + 1).some(x => some(x, r => r.cls === "verb" || r.cls === "neg" || !!r.part)) && t.slice(a, b + 1).every(x => x.r.length > 0 || x.cap); };
  const silent = !t.slice(from, to + 1).some(x => some(x, r => r.cls === "verb" || r.cls === "neg"));
  if (silent && i === from && near(k, n) && to - from <= 4) {
    const last = t[to]!, be = BE[k.low];
    if (be && k.first && every(k, r => r.cls === "pron") && whole() && every(last, r => (r.cls === "noun" || r.cls === "adj") && nominal(r) && /\.(nom|par|ine|ade)$/.test(r.tag)) && !/^(itse|kaikki)$/.test(n!.low)) put("copula", "form", k, n!, `${k.text} ${be} ${n!.text}`, "olla");
    else if (k.first && /^(minulla|sinulla|hänellä|meillä|teillä|heillä)$/.test(k.low) && whole() && every(n, r => (noun(r) || r.cls === "num") && /^(sg|pl)\.nom$/.test(r.tag))) put("copula", "form", k, n!, `${k.text} on ${n!.text}`, "olla");
    else if (k.first && every(k, r => noun(r) && /^sg\.(ade|ine)$/.test(r.tag)) && to === from + 1 && every(n, r => adj(r) && r.tag === "sg.par")) put("copula", "form", k, n!, `${k.text} on ${n!.text}`, "olla");
    else if (/^(vaikka|koska|että|mutta|kun)$/.test(k.low) && to >= from + 2) { const s = t[from + 1]!, x = t[from + 2]!; if (to === from + 2 && near(s, x) && every(s, r => (r.cls === "noun" || r.cls === "pron") && r.tag === "sg.nom") && every(x, r => adj(r) && r.tag === "sg.nom")) put("copula", "form", s, x, `${s.text} ${t.slice(0, from).some(y => some(y, r => finite(r) && r.tag.startsWith("past")) && every(y, verbish)) ? "oli" : "on"} ${x.text}`, "olla"); }
  }
}
