/**
 * Rules of «Розбір тексту» about whole kinds of mistakes, added after the second half of the whole learner texts was measured
 * (see first_run in packages/domain/test/fixtures/learner-errors-v1.json): counted words, times without an ending, the
 * negation before other words, objects of verbs that always take the partitive. Same terms as in finnishCheckPatterns.ts.
 */
import type { Reading } from "./finnishLexicon.ts";
import { ends, SPAN, every, finite, LANGUAGE, lemmaIs, like, near, nominal, set, some, CONJ, WEEKDAY, type Kit } from "./finnishCheckBase.ts";

const COUNTED = set("euro sentti vuosi kuukausi viikko päivä tunti minuutti kerta henki kilo litra metri kilometri lapsi huone sivu");
const NUMBER = set("kaksi kolme neljä viisi kuusi seitsemän kahdeksan yhdeksän kymmenen kaksitoista viisitoista kaksikymmentä kolmekymmentä");
const UNTIL: Readonly<Record<string, string>> = { yksi: "yhteen", kaksi: "kahteen", kolme: "kolmeen", neljä: "neljään", viisi: "viiteen", kuusi: "kuuteen", seitsemän: "seitsemään", kahdeksan: "kahdeksaan", yhdeksän: "yhdeksään", kymmenen: "kymmeneen", yksitoista: "yhteentoista", kaksitoista: "kahteentoista" };
const PART: Readonly<Record<string, string>> = { aamu: "aamulla", ilta: "illalla", yö: "yöllä", iltapäivä: "iltapäivällä", aamupäivä: "aamupäivällä" };
/** «Коли?» with tämä: tällä viikolla, tänä iltana. */
const THIS: Readonly<Record<string, string>> = { viikko: "tällä viikolla", kuukausi: "tässä kuussa", vuosi: "tänä vuonna", kesä: "tänä kesänä", syksy: "tänä syksynä", talvi: "tänä talvena", kevät: "tänä keväänä", ilta: "tänä iltana", aamu: "tänä aamuna", viikonloppu: "tänä viikonloppuna" };
/** Verbs whose object is always in the partitive. */
/** The part of the day after the name of a day: perjantai aamulla is another mistake. */
const DAYTIME = /^(aamulla|illalla|yöllä|päivällä|aamuna|iltana)$/;
const ALWAYS_PART = set("ihmetellä rakastaa odottaa auttaa arvostaa suositella pelätä harrastaa kuunnella katsella vihata kaivata ajatella");
/** Verbs that put a thing somewhere: samaan säiliöön, not samassa säiliössä. */
const PUT = set("heittää laittaa panna");
const LEARN_BY = set("oppia");
const SURE_PAST = set("tiesi halusi osasi kertoi sanoi lähti");
const PEOPLE = /^(naapurit|ihmiset|lapset|suomalaiset|ukrainalaiset|asiakkaat|opiskelijat|oppilaat|vanhemmat|nuoret|asukkaat|työkaverit|ystävät)$/;

const noun = (r: Reading) => nominal(r) && r.cls === "noun";
const verbish = (r: Reading) => r.cls === "verb" || r.cls === "neg";

export function general(kit: Kit, i: number): void {
  const { t, lex, put, recast, phrase, turn, inCase, alone, seg, conj, onto, place, acts } = kit;
  const k = t[i]!, n = t[i + 1], m = t[i + 2], p = t[i - 1], [from, to] = seg(i), before = t.slice(from, i), later = t.slice(i + 1, to + 1);
  const stop = (j: number) => ends(t[j]) || CONJ.test(t[j + 1]?.low ?? "");
  const verb = every(k, r => verbish(r) || r.part === "nut" || r.part === "va") || acts(i) ? k.r.find(r => r.cls === "verb" && finite(r)) : undefined;
  const inf = k.r.find(r => r.tag === "inf1"), act = (verb ?? inf)?.lemma ?? "";

  /* --- counting: kuusi eurot, kolme vuosi, puoli tunti, paljon aika --- */
  if (NUMBER.has(k.low) && near(k, n) && every(n, r => COUNTED.has(r.lemma) && r.cls === "noun" && /^(sg|pl)\.nom$/.test(r.tag) && !r.poss) && !/^(kello|klo|numero|sivu|luku)$/.test(p?.low ?? "")) put("quantity", "form", n!, n!, recast(n!, "sg.par"), k.low);
  if (k.low === "puoli" && near(k, n) && /^(tunti|vuosi|kilo|litra)$/.test(n!.low)) put("quantity", "form", n!, n!, recast(n!, "sg.par", noun), "puoli");
  if (/^(paljon|vähän|enemmän|liikaa)$/.test(k.low) && near(k, n) && /^(aika|vesi|raha|työ)$/.test(n!.low) && stop(i + 1)) put("much", "form", n!, n!, recast(n!, "sg.par", noun), k.low);
  /* a long time: odottaa pitkä aika */
  if (k.low === "pitkä" && n?.low === "aika" && near(k, n) && ends(n) && p && near(p, k) && some(p, r => verbish(r) && r.lemma !== "olla") && !some(p, noun)) put("when", "form", k, n, "pitkään", "pitkään");

  /* --- when: viime yö, eilen aamu, tämä viikko, kello kaksi asti, 14. maaliskuussa --- */
  if (/^(viime|ensi)$/.test(k.low) && n?.low === "yö" && near(k, n)) put("last-week", "form", n, n, "yönä", "yö");
  if (/^(eilen|huomenna|tänään|maanantaina|tiistaina|keskiviikkona|torstaina|perjantaina|lauantaina|sunnuntaina)$/.test(k.low) && n && PART[n.low] && near(k, n) && !lemmaIs(t[i + 2], "olla") && !before.some(x => some(x, r => r.lemma === "olla"))) put("when", "form", n, n, PART[n.low], n.low);
  if (k.low === "tämä" && n && THIS[n.low] && near(k, n) && (ends(n) || t[i + 2] === undefined) && before.some(x => some(x, r => finite(r) || r.cls === "neg")) && !before.some(x => some(x, r => /^(olla|sopia|tulla)$/.test(r.lemma)))) put("when", "form", k, n, THIS[n.low], n.low);
  if (every(k, r => WEEKDAY.has(r.lemma) && r.tag === "sg.nom") && p && near(p, k) && (acts(i - 1) && some(p, r => finite(r) && /(sg1|sg2|pl1|pl2)$/.test(r.tag) && !/^(sopia|käydä|olla|valita|ehdottaa)$/.test(r.lemma)) || some(p, r => r.tag === "inf1") && before.some(x => some(x, r => finite(r) && /(sg1|sg2|pl1|pl2)$/.test(r.tag)))) && near(k, n) && every(n, r => r.cls === "noun" && /\.(ill|ine|ade|all|ela)$/.test(r.tag)) && !DAYTIME.test(n!.low)) put("when", "form", k, k, recast(k, "sg.ess"), k.low);
  if (WEEKDAY.has(k.low) && p && near(p, k) && every(p, r => r.cls === "verb") && some(p, r => r.tag.startsWith("imp")) && !some(p, r => r.lemma === "käydä") && (ends(k) || /^(kello|klo)$/.test(n?.low ?? ""))) put("when", "form", k, k, recast(k, "sg.ess"), k.low);
  if (k.low === "asti" && p && near(p, k) && UNTIL[p.low] && /^(kello|klo)$/.test(t[i - 2]?.low ?? "")) put("clock", "form", p, p, UNTIL[p.low], p.low);
  if (/^\d{1,2}$/.test(k.text) && /^\.\s+$/.test(k.after) && n && every(n, r => /kuu$/.test(r.lemma) && r.tag === "sg.ine")) put("when", "form", n, n, recast(n, "sg.par"), n.r[0]!.lemma);

  /* --- the negation: kukaan ei tiesi mitään, selkä on ei enää kipeä, kaikki ei mahtuneet --- */
  const no = k.r.find(r => r.cls === "neg" && r.tag.endsWith("sg3"));
  if (no && near(k, n) && SURE_PAST.has(n!.low)) { const r = n!.r.find(x => finite(x) && x.tag === "past.sg3"); if (r) put("negation", "form", n!, n!, lex.partNut(r.lemma, "sg.nom"), r.lemma); }
  if (/^(on|oli)$/.test(k.low) && n?.low === "ei" && near(k, n) && p && near(p, k)) { if (m && near(n, m) && /^(enää|vielä|koskaan)$/.test(m.low)) put("order", "form", k, m, `ei ${k.low === "on" ? "ole" : "ollut"} ${m.low}`, "ei"); else put("order", "form", k, n, `ei ${k.low === "on" ? "ole" : "ollut"}`, "ei"); }
  if (no && k.low === "ei" && p && near(p, k) && /^(kaikki|jotkut|monet)$/.test(p.low) && near(k, n) && some(n, r => r.part === "nut" && r.tag === "pl.nom")) put("person", "form", k, k, "eivät", "ei");

  /* --- a verb that is not finished: voin aloitta, kaupunki tarvitse rahaa --- */
  if (/^(voida|haluta|pitää|täytyä|osata|yrittää|aikoa)$/.test(act) && near(k, n) && !some(n, r => r.tag === "inf1") && !some(n, noun) && lex.read(`${n!.low}${/[aou]/.test(n!.low) ? "a" : "ä"}`).some(r => r.tag === "inf1") && every(n, r => verbish(r))) put("word-length", "spelling", n!, n!, `${n!.text}${/[aou]/.test(n!.low) ? "a" : "ä"}`);
  if (k.low === "tarvitse" && p && near(p, k) && every(p, r => noun(r) && r.tag === "sg.nom") && !before.some(x => some(x, r => r.cls === "neg"))) put("person", "form", k, k, "tarvitsee", "tarvita");
  if (/^aloittan(ut|eet)$/.test(k.low) && near(k, n) && some(n, r => r.tag === "inf1")) put("word-choice", "form", k, k, k.low === "aloittanut" ? "alkanut" : "alkaneet", "alkaa");
  if (LEARN_BY.has(act)) for (const x of later) if (every(x, r => r.tag === "inf3.ine")) { put("purpose", "form", x, x, conj(x.r[0]!.lemma, "inf3.ade"), "oppia"); break; }

  /* --- objects --- */
  if (ALWAYS_PART.has(act) && (verb || inf) && near(k, n)) {
    if (/^(tämän|sen|tuon|hänet|heidät|minut|sinut|meidät|teidät|minun|sinun|hänen)$/.test(n!.low) && stop(i + 1)) put("government", "form", n!, n!, recast(n!, `${n!.r[0]!.tag.slice(0, 2)}.par`, r => r.cls === "pron"), act);
    else { const q = phrase(i + 1); if (q && inCase(q, "nom gen") && alone(q) && stop(q.b) && q.head.every(r => r.cls === "noun" && !r.poss) && !q.head.some(r => SPAN.has(r.lemma)) && !t[q.a]!.cap && (before.some(x => some(x, r => /nom$/.test(r.tag))) || !/sg3$/.test(verb?.tag ?? "sg3"))) put("government", "form", t[q.a]!, t[q.b]!, turn(q, "par"), act); }
  }
  if (/^(löytää|nähdä|ottaa|ostaa|tuoda|viedä|palauttaa|korjata|tehdä)$/.test(act) && verb && n?.low === "se" && near(k, n) && p && some(p, r => /nom$/.test(r.tag)) && (stop(i + 1) || every(m, r => /\.(ade|ess|ine)$/.test(r.tag)))) put("object", "form", n, n, "sen", "se");
  if (act === "kutsua" && near(k, n) && /^(minulle|sinulle|hänelle|meille|teille|heille)$/.test(n!.low)) put("object", "form", n!, n!, recast(n!, `${n!.r[0]!.tag.slice(0, 2)}.acc`, r => r.cls === "pron"), "kutsua");
  if (act === "saada" && verb?.tag === "pres.sg3" && !before.some(x => some(x, r => /nom$/.test(r.tag))) && before.length > 0) { const q = phrase(i + 1); if (q && inCase(q, "nom") && q.head.every(r => noun(r) && r.tag === "sg.nom") && alone(q) && ends(t[q.b])) put("object", "form", t[q.a]!, t[q.b]!, turn(q, "gen"), "saada"); }
  if (act === "sopia" && near(k, n) && /^(minua|sinua|häntä|meitä|teitä|heitä)$/.test(n!.low)) put("government", "form", n!, n!, recast(n!, `${n!.r[0]!.tag.slice(0, 2)}.all`, r => r.cls === "pron"), "sopia");
  if (/^(uskoa)$/.test(k.r.find(verbish)?.lemma ?? "") && near(k, n) && /^(tästä|siitä)$/.test(n!.low) && stop(i + 1)) put("government", "form", n!, n!, n!.low === "tästä" ? "tähän" : "siihen", "uskoa");
  if (act === "tietää" && near(k, n) && every(n, r => LANGUAGE.has(r.lemma) && r.tag === "sg.par")) put("word-choice", "form", k, k, conj("osata", verb?.tag ?? "inf1"), "osata");

  /* --- places --- */
  if (PUT.has(act) && near(k, n)) for (let j = i + 1; j <= to && j <= i + 3; j++) {
    const q = phrase(j); if (!q || !inCase(q, "ine ade") || !q.head.every(r => noun(r) && !r.poss && /^(roskakori|säiliö|astia|laukku|kaappi|jääkaappi|reppu|pöytä|uuni|laatikko|kori|lokero)$/.test(r.lemma))) continue;
    put("where-to", "form", t[q.a]!, t[q.b]!, turn(q, q.head[0]!.lemma === "pöytä" ? "all" : "ill"), q.head[0]!.lemma); break;
  }
  if (act === "mennä" && inf && near(k, n) && every(n, r => noun(r) && place(r) && !r.poss && /^sg\.(ine|ade|nom|gen)$/.test(r.tag)) && !some(m, r => r.tag === "inf1")) put("where-to", "form", n!, n!, recast(n!, onto(n!.r[0]!.lemma) ? "sg.all" : "sg.ill"), n!.r[0]!.lemma);
  if (act === "käydä" && near(k, n) && /^(kävelylle|ostoksille|lenkille|retkelle)$/.test(n!.low)) put("where", "form", n!, n!, recast(n!, `${n!.r[0]!.tag.slice(0, 2)}.ade`), n!.r[0]!.lemma);
  if (/^(jättää)$/.test(act)) for (const x of later) if (x.low === "kotona") { put("where-to", "form", x, x, "kotiin", "koti"); break; }
  if (act === "myöhästyä" && near(k, n) && /^(työhön|työstä)$/.test(n!.low)) put("government", "form", n!, n!, "töistä", "myöhästyä");

  /* --- words that go together --- */
  if (k.low === "useampi" && near(k, n) && every(n, r => noun(r) && r.tag === "pl.nom")) put("these", "form", k, k, "useammat", "useampi");
  if (/mpi$/.test(k.low) && k.low !== "useampi" && every(k, r => r.tag === "sg.nom") && !(p && near(p, k) && some(p, r => r.tag === "sg.nom")) && near(k, n) && every(n, r => noun(r) && r.tag === "pl.nom")) put("agree", "form", k, k, recast(k, "pl.nom"), n!.low);
  if (/^(seuraava|viimeinen|ensimmäinen|edellinen|uusi|vanha|sama|toinen)$/.test(k.low) && near(k, n) && every(n, r => noun(r) && /^sg\.(ine|ela|ill|ade|abl|all)$/.test(r.tag) && !r.poss)) put("agree", "form", k, k, recast(k, n!.r[0]!.tag), n!.r[0]!.lemma);
  if (/^(monella|jollain|kaikilla)$/.test(k.low) && near(k, n) && every(n, r => noun(r) && /\.ine$/.test(r.tag) && /^(perhe|ihminen|lapsi|asiakas)$/.test(r.lemma))) put("agree", "form", n!, n!, recast(n!, `${n!.r[0]!.tag.slice(0, 2)}.ade`), n!.r[0]!.lemma);
  if (every(k, r => noun(r) && r.tag === "sg.nom" && !r.poss) && near(k, n) && every(n, r => noun(r) && /minen$/.test(r.lemma) && !/nom$/.test(r.tag)) && !k.cap && p && near(p, k) && every(p, r => /\.(par|gen)$/.test(r.tag) || verbish(r))) { const g = recast(k, "sg.gen"); if (g && g !== k.text) put("adposition", "form", k, k, g, n!.r[0]!.lemma); }
  if (/^(varten|kohtaan)$/.test(k.low) && p && near(p, k) && t[i - 2]?.low === "ja" && near(t[i - 2], p) && near(t[i - 3], t[i - 2]) && every(p, r => noun(r) && /nom$/.test(r.tag)) && every(t[i - 3], r => noun(r) && /nom$/.test(r.tag))) { const a = recast(t[i - 3]!, "sg.par"), b = recast(p, "sg.par"); if (a && b) put("adposition", "form", t[i - 3]!, p, `${a} ja ${b}`, k.low); }

  /* --- who does it --- */
  if (PEOPLE.test(k.low) && near(k, n) && acts(i + 1) && some(n, r => r.tag === "pres.sg3") && !some(n, r => /^(pitää|täytyä|kannattaa|voida|tulla|saada)$/.test(r.lemma)) && !(p && near(p, k) && !CONJ.test(p.low))) { const r = n!.r.find(x => x.tag === "pres.sg3")!; put("person", "form", n!, n!, conj(r.lemma, "pres.pl3"), r.lemma); }
  if (/tkin$|jatkin$|etkin$/.test(k.low) && near(k, n) && /^(pitää|täytyy|pitäisi|täytyisi)$/.test(n!.low) && some(k, r => noun(r) && r.tag === "pl.nom") && later.some(x => some(x, r => r.tag === "inf1"))) { const r = k.r.find(noun)!, g = lex.inflect(r.lemma, "pl.gen", r.cls)[0]; if (g) put("necessity", "form", k, k, like(k.text, `${g}kin`), r.lemma); }

  /* --- small things --- */
  if (/^(etten|ettet|ettei|ettemme|ettette|etteivät)$/.test(k.low) && p && near(p, k) && !/^(niin|siten|sen|ja|mutta|tai|eli|vaan|ilman)$/.test(p.low)) put("comma", "spelling", p, k, `${p.text}, ${k.text}`, k.low);
  if (/^[A-ZÅÄÖ]/.test(k.text) && !k.first && every(k, r => LANGUAGE.has(r.lemma) && r.tag === "sg.par") && before.some(x => some(x, r => /^(puhua|osata|oppia|opiskella|ymmärtää|harjoitella)$/.test(r.lemma)))) put("small-letter", "spelling", k, k, k.low, "kieli");
}
