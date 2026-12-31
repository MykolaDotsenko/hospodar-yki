/**
 * Rules of «Розбір тексту» that look at a small pattern of words: «minulla olen», «on kiva istumaan», «etkö sinä muistat»,
 * «joka työskentelevät», «kauppa edessä». They run before the general rules of finnishCheck.ts, because they know more.
 * Every rule names a mistake that adult learners of Finnish make in any topic; none is written for one sentence.
 */
import type { Reading } from "./finnishLexicon.ts";
import { cased, ends, every, finite, lemmaIs, like, near, nominal, set, some, CONJ, FREE, HAS_OBJECT, INNER, LANGUAGE, MASS, MONTH, OUTER_TOWNS, PERSON, PRONOUN, TIME, WEEKDAY, type Kit, type Tok } from "./finnishCheckBase.ts";

/** Adjectives that ask for a case: tyytyväinen johonkin, ylpeä jostakin. */
export const ADJECTIVE_ASKS: Readonly<Record<string, readonly [string, string]>> = { tyytyväinen: ["nom gen par ela", "ill"], ylpeä: ["nom gen par ill", "ela"], kiinnostunut: ["nom gen par ill all", "ela"], riippuvainen: ["nom gen par", "ela"], allerginen: ["nom gen par ela", "all"], vihainen: ["ela par ill", "all"], tottunut: ["nom gen par all", "ill"], väsynyt: ["nom gen par ela", "ill"] };
const PLEASANT = set("kiva hauska vaikea helppo tärkeä hyvä mukava ihana mahdollista mahdoton pakko parempi terveellistä turhaa turha vaarallista");
/** Verbs whose second verb stands in -mista, -masta or in the first infinitive. */
const STOPS = set("lakata kieltäytyä välttyä"), FORBIDS = set("kieltää estää varoittaa"), LIKES_TO = set("tykätä rakastaa päättää luvata unohtaa muistaa toivoa haluta alkaa kannattaa");
const TOY = set("nukke auto lelu palikka lego pikkuauto"), EVENT = set("kurssi koulu kokous tunti loma elokuva työ juhla kevät kesä talvi syksy lukukausi ohjelma konsertti kokoukset esitys");
const PLACE_VERB = set("tavata nähdä odottaa istua seisoa");
/** What one holds rather than likes: pidän tauon, pidän puheen. */
export const HOLDS = set("tauko puhe kiire huoli kokous juhla luento päiväkirja esitelmä vapaa loma esitys ääni kirja yhteys silmä pää suu puoli huolto ero määrä");
const OF_ALL = set("maailman suomen euroopan elämäni elämänsä luokan kaupungin vuoden");
const NOT_PLAIN = set("valtavan hirveän kauhean kamalan erityisen melkoisen äärimmäisen suhteellisen ihmeellisen todellisen aikamoisen");
const WITH_OWNER = set("kanssa luona luokse takia mielestä vieressä edessä takana puolesta");
const ADVERB_OF: Readonly<Record<string, string>> = { hyvä: "hyvin", huono: "huonosti", nopea: "nopeasti", hidas: "hitaasti", selvä: "selvästi", helppo: "helposti", kaunis: "kauniisti", rauhallinen: "rauhallisesti" };
const HOW = set("puhua osata ymmärtää kirjoittaa nukkua laulaa toimia sujua mennä voida ajaa juosta syödä käyttäytyä");
const PAIRS = set("silmälasit housut sakset farkut kengät hiukset häät kasvot hanskat sukat");

const verbish = (r: Reading) => r.cls === "verb" || r.cls === "neg";
const inf1 = (r: Reading) => r.tag === "inf1";
/** «istumaan», read only as a verb form; «sataa», «nostaa»: a first infinitive that can be nothing but a verb (or the numeral). */
const inTo = (k: Tok | null | undefined): boolean => !!k && every(k, r => r.tag === "inf3.ill" || r.part === "ma") && some(k, r => r.tag === "inf3.ill");
const plain = (k: Tok | null | undefined): boolean => !!k && every(k, r => verbish(r) || r.cls === "num") && some(k, inf1);
const verbOf = (k: Tok | null | undefined): string => (k!.r.find(r => r.cls === "verb") ?? k!.r[0]!).lemma;
const local = /(ssa|ssä|sta|stä|lla|llä|lta|ltä|lle|aan|ään|een|iin|oon|uun|yyn|öön|hin)$/;

export function patterns(kit: Kit, i: number): void {
  const { t, lex, text, put, recast, phrase, turn, inCase, alone, next, seg, adverb, headIs, conj, onto, place } = kit;
  const k = t[i]!, n = t[i + 1], p = t[i - 1], [from, to] = seg(i);
  const verb = k.r.find(r => r.cls === "verb" && finite(r)) ?? k.r.find(inf1);
  const personal = !!verb && /(sg1|sg2|pl1|pl2)$/.test(verb.tag);
  const before = t.slice(from, i), later = t.slice(i + 1, to + 1);
  /** The next word that is not an adverb. */
  const after = (j: number): number => { let m = j + 1; while (t[m] && near(t[m - 1], t[m]) && adverb(t[m]) && near(t[m], t[m + 1])) m++; return m; };
  const human = (r: Reading) => PERSON.has(r.lemma) || /(ja|jä|lainen|läinen|nainen|mies|poika|ööri|teeri|leipuri|kokki|poliisi|arkkitehti|juristi|mekaanikko|freelancer|vapaaehtoinen|kuski|vahti|vartija|maisteri|tohtori)$/.test(r.lemma);
  const person = (r: Reading | undefined): string | undefined => r && PRONOUN[r.lemma];
  const swap = (a: Tok, b: Tok, x: string, y: string) => put("order", "form", a, b, `${x}${text.slice(a.end, b.start)}${y}`);

  /* --- who has: minulla olen, meidän on iso piha, siskoni on kaksi koiraa --- */
  const pron = k.r.find(r => r.cls === "pron" && PRONOUN[r.lemma]);
  if (pron?.tag.endsWith(".ade") && near(k, n) && every(n, r => r.lemma === "olla" && finite(r)) && !some(n, r => r.tag.endsWith("sg3"))) put("have", "form", n!, n!, conj("olla", `${n!.r[0]!.tag.split(".")[0]}.sg3`), pron.lemma);
  if (pron?.tag.endsWith(".gen") && every(k, r => r.cls === "pron") && near(k, n) && /^(on|oli)$/.test(n!.low) && !later.some(x => some(x, r => inf1(r) || /^inf3|nut|ttava/.test(r.part ?? r.tag))) && !/^(pakko|hyvä|parempi|aika|helppo|vaikea|kylmä|kuuma|nälkä|jano)$/.test(t[i + 2]?.low ?? "")) {
    const q = phrase(i + 2); if (q && near(n, t[i + 2]) && q.tags.includes("sg.nom") && q.head.some(r => r.cls === "noun") && !p) put("have", "form", k, k, like(k.text, lex.inflect(pron.lemma, `${pron.tag.slice(0, 2)}.ade`)[0] ?? ""), pron.lemma);
  }
  if (some(k, r => r.cls === "noun" && r.tag === "sg.nom" && (PERSON.has(r.lemma) || !!r.poss)) && !/^(ikä|hinta)/.test(k.r[0]?.lemma ?? "") && k.first && near(k, n) && /^(on|oli)$/.test(n!.low) && every(t[i + 2], r => r.cls === "num" && r.tag === "sg.nom" && r.lemma !== "yksi") && every(t[i + 3], r => r.cls === "noun" && r.tag === "sg.par" && !TIME.has(r.lemma)) && (ends(t[i + 3]) || CONJ.test(t[i + 4]?.low ?? ""))) put("have", "form", k, k, recast(k, "sg.ade"), k.r[0]!.lemma);
  if (pron?.tag === "sg.nom" && pron.lemma === "minä" && near(k, n) && n!.low === "olen" && /^(kylmä|kuuma|nälkä|jano)$/.test(t[i + 2]?.low ?? "") && ends(t[i + 2])) put("have", "form", k, n!, `${like(k.text, "minulla")} on`);

  /* --- the verb after a verb --- */
  if (some(k, r => r.cls === "neg") && /(kö|ko)$/.test(k.low) && near(k, n) && some(n, r => r.cls === "pron" && !!person(r))) {           // etkö sinä muistat
    const v = t[i + 2]; if (near(n, v) && every(v, verbish) && some(v, finite) && !some(v, r => /neg$|^inf1/.test(r.tag))) { const r = v!.r.find(finite)!; put("negation", "form", v!, v!, conj(r.lemma, "pres.neg"), r.lemma); }
  }
  if (/^(pitää|täytyy|pitäisi|täytyisi|piti|kannattaa)$/.test(k.low) && some(p, cased("gen"))) { const v = t[after(i)]; if (inTo(v)) put("infinitive", "form", v!, v!, conj(verbOf(v), "inf1"), verb?.lemma ?? "pitää"); }
  if (/^(on|oli|olisi)(ko)?$/.test(k.low)) {
    const a = after(i), v = t[a + 1];
    if (t[a] && PLEASANT.has(t[a]!.low) && near(t[a], v) && inTo(v) && !(/^(hyvä|parempi)$/.test(t[a]!.low) && t.slice(from, i).some(x => some(x, r => r.tag === "sg.nom")))) put("infinitive", "form", v!, v!, conj(verbOf(v), "inf1"), t[a]!.low);
    if (/^mahdollinen$/.test(t[a]?.low ?? "") && near(t[a], v) && plain(v)) put("on-adjective", "form", t[a]!, t[a]!, recast(t[a]!, "sg.par"), t[a]!.low);
  }
  if (verb && near(k, n)) {
    const a = after(i), v = t[a], cl = later.slice(0, 5);
    if (STOPS.has(verb.lemma) && plain(v)) put("infinitive", "form", v!, v!, conj(verbOf(v), "inf3.ela"), verb.lemma);
    if (LIKES_TO.has(verb.lemma) && inTo(v) && verb.lemma !== "alkaa") put("infinitive", "form", v!, v!, conj(verbOf(v), "inf1"), verb.lemma);
    if (FORBIDS.has(verb.lemma)) { const q = phrase(a), x = q && t[q.b + 1]; if (q && inCase(q, "par") && near(t[q.b], x!) && plain(x)) put("infinitive", "form", x!, x!, conj(verbOf(x), "inf3.ela"), verb.lemma); }
    if (verb.lemma === "harrastaa" && plain(v)) put("infinitive", "form", v!, v!, lex.reinflect({ lemma: verbOf(v), cls: "noun", type: 38, tag: "sg.nom", part: "minen" }, "sg.par")[0], "harrastaa");
    if (verb.lemma === "lopettaa" && plain(v)) put("infinitive", "form", v!, v!, lex.reinflect({ lemma: verbOf(v), cls: "noun", type: 38, tag: "sg.nom", part: "minen" }, "sg.gen")[0], "lopettaa");
    if (verb.lemma === "aloittaa" && plain(v)) put("word-choice", "form", k, k, like(k.text, conj("alkaa", verb.tag) ?? ""), "alkaa");
    if (verb.lemma === "käydä" && finite(verb)) for (let m = i + 1; m <= Math.min(to, i + 4) && near(t[m - 1], t[m]); m++) {
      const x = t[m]!; if (plain(x)) { put("purpose", "form", x, x, conj(verbOf(x), "inf3.ine"), "käydä"); break; }
      if (every(x, r => (INNER.has(r.lemma) || onto(r.lemma)) && /^sg\.(ill|all)$/.test(r.tag) && !r.poss)) { put("where", "form", x, x, recast(x, onto(x.r[0]!.lemma) ? "sg.ade" : "sg.ine"), "käydä"); break; }
      if (!adverb(x) && !every(x, r => nominal(r) && (TIME.has(r.lemma) || place(r)))) break;
    }
    /* tietää, kysyä, aloittaa, rikkoa: another verb is meant */
    if (/\.(sg\d|pl\d|neg)$/.test(verb.tag) && verb.lemma === "tietää" && plain(v) && !some(v, r => /^(varata|varautua|odottaa|ottaa|valita|etsiä|kysyä|pyytää|hakea|varoa|tuoda|olla)$/.test(r.lemma))) put("word-choice", "form", k, k, like(k.text, conj("osata", verb.tag) ?? ""), "osata");
    if (verb.lemma === "kysyä") { const q = phrase(a), x = q && t[q.b + 1]; if (q && q.tags.some(y => y.endsWith("par")) && near(t[q.b], x!) && inTo(x)) put("word-choice", "form", k, k, like(k.text, conj("pyytää", verb.tag) ?? ""), "pyytää"); }
    /* what the verb asks for */
    const q = phrase(next(i)), w = q && t[q.a]!;
    if (q && w && verb.lemma === "pitää" && personal && inCase(q, "nom par") && !q.head.some(r => HOLDS.has(r.lemma) || r.poss || inf1(r)) && alone(q) && !later.some(x => some(x, r => /\.(ess|ine)$/.test(r.tag)))) put("government", "form", w, t[q.b]!, turn(q, "ela"), "pitää");
    if (q && w && verb.lemma === "valittaa" && inCase(q, "nom gen par") && alone(q) && !headIs(q, PERSON) && q.head.every(r => r.cls === "noun")) put("government", "form", w, t[q.b]!, turn(q, "ela"), "valittaa");
    if (q && w && verb.lemma === "leikkiä" && inCase(q, "par") && headIs(q, TOY)) put("government", "form", w, t[q.b]!, turn(q, "ade"), "leikkiä");
    if (q && w && verb.lemma === "soittaa" && inCase(q, "par") && headIs(q, PERSON) && alone(q)) put("government", "form", w, t[q.b]!, turn(q, "all"), "soittaa");
    if (w && verb.lemma === "tavata" && !before.some(x => some(x, r => r.cls === "neg")) && every(w, r => r.cls === "pron" && PRONOUN[r.lemma] !== undefined && r.tag.endsWith("par"))) put("object", "form", w, w, lex.inflect(w.r[0]!.lemma, `${w.r[0]!.tag.slice(0, 2)}.acc`)[0] ?? ({ minä: "minut", sinä: "sinut", hän: "hänet", me: "meidät", te: "teidät", he: "heidät" } as Record<string, string>)[w.r[0]!.lemma], "tavata");
    if (q && w && /^(työskennellä|toimia)$/.test(verb.lemma) && q.tags.every(x => x === "sg.nom") && q.head.every(r => r.cls === "noun" && human(r) && !r.poss) && !t[q.b + 1]?.cap && (personal || before.some(x => some(x, r => r.tag.endsWith("nom"))))) put("as", "form", w, t[q.b]!, turn(q, "ess"), verb.lemma);
    if (q && w && (verb.lemma === "tulla" && (personal || inf1(verb)) || verb.lemma === "opiskella") && q.tags.every(x => x === "sg.nom") && headIs(q, PERSON) && ends(t[q.b])) put("become", "form", w, t[q.b]!, turn(q, "tra"), verb.lemma);
    if (/^(sanoa|kertoa|selittää|vastata|kysyä|kirjoittaa)$/.test(verb.lemma)) { const x = cl.find(y => every(y, r => LANGUAGE.has(r.lemma) && r.tag === "sg.par")), m = x ? t.indexOf(x) : -1; if (x && ends(x) && (verb.lemma !== "kirjoittaa" || t.slice(i + 1, m).some(y => some(y, r => r.cls === "noun" && /gen$/.test(r.tag))))) put("language", "form", x, x, recast(x, "sg.tra"), verb.lemma); }
    if (PLACE_VERB.has(verb.lemma)) { const x = t[next(i)]!; if (every(x, r => r.lemma === "asema" && r.tag === "sg.ine")) put("where", "form", x, x, recast(x, "sg.ade"), "asema"); }
    if (verb.lemma === "muuttaa" && finite(verb)) { const x = later.find(y => every(y, r => (lex.names.has(r.lemma) || /^(kaupunki|ulkomaa)$/.test(r.lemma)) && /^sg\.(ine|ade)$/.test(r.tag))); if (x && !later.some(y => some(y, r => place(r) && /\.(ill|all)$/.test(r.tag)))) put("where-to", "form", x, x, recast(x, OUTER_TOWNS.has(x.r[0]!.lemma) ? "sg.all" : "sg.ill"), x.r[0]!.lemma); }
    /* jätin avaimen bussissa → bussiin */
    if (/^(jättää|unohtaa)$/.test(verb.lemma) && personal && !later.some(x => some(x, inf1))) { const x = later.find(y => every(y, r => (INNER.has(r.lemma) || /^(bussi|juna|raitiovaunu|metro|taksi|auto|juna|laukku)$/.test(r.lemma)) && r.tag === "sg.ine" && !r.poss)), m = x ? t.indexOf(x) : 0; if (x && t.slice(i + 1, m).some(y => some(y, r => r.cls === "noun" && (/gen$/.test(r.tag) || !!r.poss)))) put("where-to", "form", x, x, recast(x, "sg.ill"), verb.lemma); }
    /* tapasin vanha ystäväni */
    if (HAS_OBJECT.has(verb.lemma) && personal && q && q.a < q.b && q.head.some(r => !!r.poss) && q.tags.includes("sg.nom") && every(t[q.a], r => r.tag === "sg.nom")) put("agree", "form", t[q.a]!, t[q.a]!, recast(t[q.a]!, "sg.gen"), t[q.a]!.r[0]!.lemma);
    /* voin huono → huonosti */
    if (HOW.has(verb.lemma) && finite(verb)) for (let m = i + 1; m <= to && near(t[m - 1], t[m]) && !every(t[m], verbish); m++) { const x = t[m]!, good = ADVERB_OF[x.low]; if (good && (ends(x) || CONJ.test(t[m + 1]?.low ?? "")) && !before.some(y => /^(se|tämä|kuka|mikä)$/.test(y.low) && verb.lemma === "mennä")) { put("well", "form", x, x, good, x.low); break; } }
    /* kurssi aloittaa maanantaina → alkaa; puhelin rikkoi → rikkoutui */
    const thing = p && near(p, k) && some(p, r => r.cls === "noun" && r.tag.endsWith("nom")), object = later.some(x => some(x, r => nominal(r) && /(gen|par)$/.test(r.tag) && !TIME.has(r.lemma) || inf1(r)));
    if (thing && some(p, r => EVENT.has(r.lemma)) && !object && /^(aloittaa|lopettaa)$/.test(verb.lemma) && /3$/.test(verb.tag)) put("word-choice", "form", k, k, conj(verb.lemma === "aloittaa" ? "alkaa" : "loppua", verb.tag), verb.lemma === "aloittaa" ? "alkaa" : "loppua");
  }
  if (verb && ends(k) && p && near(p, k) && verb.lemma === "rikkoa" && /sg3$/.test(verb.tag) && some(p, r => r.cls === "noun" && r.tag.endsWith("nom") && !PERSON.has(r.lemma))) put("word-choice", "form", k, k, conj("rikkoutua", verb.tag), "rikkoutua");
  /* en ole saanut palkan → palkkaa; jääkaapissa ei ole maito → maitoa */
  const neg = k.r.find(r => r.cls === "neg");
  if (neg && near(k, n) && /^(ole|ollut)$/.test(n!.low)) {
    const v = t[after(i + 1)], q = v ? phrase(next(t.indexOf(v))) : null;
    if (v && some(v, r => r.part === "nut" && HAS_OBJECT.has(r.lemma)) && q && inCase(q, "gen") && !headIs(q, TIME) && q.head.every(r => r.cls === "noun") && alone(q)) put("none", "form", t[q.a]!, t[q.b]!, turn(q, "par"), q.head[0]!.lemma);
    const e = phrase(after(i + 1)), inside = p && near(p, k) && every(p, r => r.cls === "noun" && /\.(ine|ade)$/.test(r.tag) || r.cls === "pron" && r.tag.endsWith("ine"));
    if (neg.tag === "pres.sg3" && inside && e && inCase(e, "nom") && e.head.every(r => r.cls === "noun" && !r.poss) && alone(e) && !headIs(e, TIME) && !/^(nälkä|jano|kiire|ikävä|olo|kylmä|kuuma|pakko)$/.test(e.head[0]!.lemma) && !(e.tags.every(x => x === "pl.nom") && some(p, r => r.tag.endsWith("ade")))) put("none", "form", t[e.a]!, t[e.b]!, turn(e, "par"), e.head[0]!.lemma);
  }
  if (neg && near(k, n) && n!.low === "tiedä" && plain(t[after(i + 1)])) put("word-choice", "form", n!, n!, "osaa", "osata");
  if (neg && near(k, n) && n!.low === "myös" && near(n, t[i + 2])) put("also", "form", n!, n!, "myöskään", "myöskään");
  if (/^(muista|voit|älä)$/.test(k.low) && k.low === "muista" && near(k, n) && n!.low === "ottaa" && t[i + 3]?.low === "mukaan") { const x = t[i + 2]!; if (every(x, r => r.cls === "noun" && r.tag === "sg.gen")) put("imperative", "form", x, x, recast(x, "sg.nom"), x.r[0]!.lemma); }
  if (some(k, inf1) && p && near(p, k) && every(p, r => verbish(r)) && some(p, r => r.tag === "imp.sg2") && !some(p, finite) && some(k, r => HAS_OBJECT.has(r.lemma))) { const q = phrase(next(i)); if (q && q.tags.every(x => x === "sg.gen") && q.head.every(r => r.cls === "noun" && !r.poss) && ends(t[q.b])) put("imperative", "form", t[q.a]!, t[q.b]!, turn(q, headIs(q, MASS) ? "par" : "nom"), q.head[0]!.lemma); }

  /* --- words that ask for a case --- */
  if (k.low === "kiitos" && k.first && near(k, n)) { const q = phrase(i + 1); if (q && inCase(q, "nom gen") && q.head.every(r => r.cls === "noun") && alone(q) && !t[q.a]!.cap) put("government", "form", t[q.a]!, t[q.b]!, turn(q, "ela"), "kiitos"); }
  if (k.low === "ikävä" && near(k, n) && before.some(x => /^(on|oli|olisi)$/.test(x.low))) { const q = phrase(i + 1); if (q && !inCase(q, "par") && (q.head.every(r => r.cls === "pron") || headIs(q, PERSON)) && !q.tags.some(x => /par|ade$/.test(x))) put("government", "form", t[q.a]!, t[q.b]!, turn(q, "par"), "ikävä"); else if (/^(minut|sinut|hänet|meidät|teidät|heidät)$/.test(n!.low)) put("government", "form", n!, n!, ({ minut: "minua", sinut: "sinua", hänet: "häntä", meidät: "meitä", teidät: "teitä", heidät: "heitä" } as Record<string, string>)[n!.low], "ikävä"); }
  const asks = k.r.map(r => ADJECTIVE_ASKS[r.lemma] ?? ADJECTIVE_ASKS[k.low]).find(Boolean);
  if (asks && some(k, r => /nom$|par$/.test(r.tag)) && near(k, n) && before.some(x => lemmaIs(x, "olla")) && !before.some(x => some(x, r => r.tag.endsWith(asks[1]!)))) { const q = phrase(i + 1); if (q && inCase(q, asks[0]) && alone(q) && q.head.every(r => r.cls === "noun" || r.cls === "pron") && !headIs(q, TIME)) put("government", "form", t[q.a]!, t[q.b]!, turn(q, asks[1]), k.r.find(r => ADJECTIVE_ASKS[r.lemma])?.lemma ?? k.low); }
  if (k.low === "kotoisin" && near(k, n) && every(n, r => r.cls === "noun" && /^sg\.(nom|gen|ine|ill)$/.test(r.tag))) { const f = recast(n!, "sg.ela"); put("government", "form", n!, n!, f && f[0]!.toUpperCase() + f.slice(1), "kotoisin"); }
  if (/^(mitään|jotain|jotakin|mitä)$/.test(k.low) && near(k, n) && n!.low !== "kello" && every(n, r => nominal(r) && r.tag === "sg.nom" && (r.cls === "adj" || k.low === "mitään" && r.cls === "noun")) && (ends(n) || k.low === "mitään")) put("any", "form", n!, n!, recast(n!, "sg.par"), k.low);

  /* --- small words of place with a noun in the dictionary form: on kauppa edessä --- */
  if (FREE.has(k.low) && p && near(p, k) && every(p, r => r.cls === "noun" && r.tag === "sg.nom" && !r.poss)) {
    const v = t.slice(from, i - 1).findIndex(x => some(x, r => finite(r) && r.cls === "verb")); if (v > 0 && t.slice(from, from + v).some(x => some(x, r => nominal(r) && r.tag.endsWith("nom") && r.cls !== "adj"))) put("adposition", "form", p, p, recast(p, "sg.gen"), k.low);
  }
  if (/^(ilman|ennen)$/.test(k.low) && near(k, n) && every(n, r => r.cls === "noun" && !!r.poss && /(nom|gen)$/.test(r.tag)) && !(some(t[i + 2], r => nominal(r)) && near(n, t[i + 2]))) put("before", "form", n!, n!, recast(n!, "sg.par"), k.low);
  const owner = { minun: "ni", sinun: "si", hänen: "3", meidän: "mme", teidän: "nne", heidän: "3" }[k.low];
  if (owner && near(k, n) && WITH_OWNER.has(n!.low)) put("possessive", "tone", n!, n!, owner === "3" ? `${n!.low}${n!.low.at(-1)}n` : n!.low + owner, n!.low);

  /* --- time --- */
  if (k.low === "vuosi" && near(k, n) && /^(19|20)\d\d$/.test(n!.text) && p && near(p, k) && some(p, r => !r.tag.endsWith("nom")) && !some(t[i + 2], finite)) put("when", "form", k, k, "vuonna", "vuosi");
  if (every(k, r => MONTH.has(r.lemma) && r.tag === "sg.nom") && p && /^\d{1,2}$/.test(p.text) && /^\.\s$/.test(k.gap) && !(near(k, n) && every(n, finite))) put("month", "form", k, k, recast(k, "sg.par"), k.low);
  if (k.low === "joka" && !/,/.test(k.gap) && near(k, n) && every(n, r => r.cls === "noun" && (/^(päivä|viikko|kuukausi|vuosi|aamu|ilta|kesä|talvi|syksy|kevät)$/.test(r.lemma) && /^sg\.(ade|ess|ine|par)$/.test(r.tag) || WEEKDAY.has(r.lemma) && r.tag === "sg.ess"))) put("each", "form", n!, n!, n!.r[0]!.lemma, "joka");
  if (k.low === "kun" && near(k, n) && n!.low === "olin" && /^(lapsi|nuori|pieni|opiskelija)$/.test(t[i + 2]?.low ?? "") && t[i + 2]?.after.startsWith(",")) { const v = t[i + 3]; if (every(v, r => finite(r) && r.tag === "pres.sg1")) put("tense", "form", v!, v!, conj(v!.r[0]!.lemma, "past.sg1"), "kun"); }
  /* jos minulla on aikaa, laulaisin → olisi */
  if (k.low === "jos" && opensSentence(k)) { const v = t.slice(i + 1, to + 1).find(x => some(x, finite)), m = t[to + 1]; if (v && /^(on|olen)$/.test(v.low) && /^(minulla|minä|olen)$/.test(n?.low ?? "") && every(m, r => r.tag === "cond.sg1" && !/^(voida|haluta)$/.test(r.lemma)) && m && !m.first) put("condition", "form", v, v, v.low === "on" ? "olisi" : "olisin", "jos"); }

  /* --- number and gender of small words --- */
  if (k.low === "joka" && p && /,/.test(k.gap) && near(k, n) && some(n, r => finite(r) && r.tag.endsWith("pl3")) && every(n, r => verbish(r) || r.part === "va")) put("relative", "form", k, k, "jotka", "joka");
  if (k.low === "joka" && p && /,/.test(k.gap) && n?.low === "ei" && t[i + 2]?.low === "ole" && every(t[i + 3], r => r.cls === "noun" && r.tag.endsWith("par"))) put("relative", "form", k, k, "jossa", "joka");
  if (k.low === "jonka" && near(k, n) && some(n, r => finite(r) && /^(antaa|lähettää|kertoa|ostaa|näyttää|lainata)$/.test(r.lemma) && !/3$/.test(r.tag)) && every(t[i + 2], r => r.cls === "noun" && /gen$/.test(r.tag)) && ends(t[i + 2])) put("relative", "form", k, k, "jolle", n!.r[0]!.lemma);
  if (k.low === "se" && near(k, n) && every(n, r => r.cls === "noun" && r.tag === "pl.nom" && !r.poss) && !(near(n, t[i + 2]) && some(t[i + 2], r => finite(r) && !r.tag.endsWith("pl3")))) put("these", "form", k, k, like(k.text, "ne"), n!.r[0]!.lemma);
  if (k.low === "molemmat" && near(k, n) && every(n, r => r.cls === "noun" && r.tag === "sg.nom")) put("these", "form", n!, n!, recast(n!, "pl.nom"), "molemmat");
  if (OF_ALL.has(k.low) && near(k, n) && every(n, r => r.cls === "adj" && r.type === 16 && r.tag === "sg.nom") && every(t[i + 2], r => r.cls === "noun" && r.tag === "sg.nom")) put("superlative", "form", n!, n!, lex.superlative(n!.r[0]!.lemma) ?? undefined, n!.r[0]!.lemma);

  if (/^(monta|montako)$/.test(k.low) && near(k, n) && every(n, r => r.cls === "noun" && r.tag === "pl.nom")) put("quantity", "form", n!, n!, recast(n!, "sg.par"), k.low);
  if (k.low === "enemmän" && near(k, n) && every(n, r => nominal(r) && r.tag === "pl.nom") && (ends(n) || CONJ.test(t[i + 2]?.low ?? "")) && before.some(x => some(x, r => verbish(r)))) put("quantity", "form", n!, n!, recast(n!, "pl.par"), "enemmän");

  /* --- adjective and noun --- */
  if (near(k, n) && every(k, r => r.cls === "adj" && !r.poss) && every(n, r => r.cls === "noun")) {
    const a = k.r[0]!, b = n!.r[0]!, free = !near(n, t[i + 2]) || !some(t[i + 2], nominal);
    if (every(k, r => r.tag === "sg.gen") && every(n, r => /^sg\.(ine|ela|ade|abl|all)$/.test(r.tag)) && !NOT_PLAIN.has(k.low) && !/(lainen|läinen|vanha|nuori|sairas|vanhempi|pieni|toinen)$/.test(a.lemma) && a.type !== 16 && !/^(parhaan|kylmän)$/.test(k.low) && !/^(joukko|puute|puoli|vuoro|kuluttua)$/.test(b.lemma) && !n!.cap && !k.cap) put("agree", "form", k, k, recast(k, b.tag), a.lemma);
    if (p?.low === "monta" && a.tag === "sg.nom" && b.tag === "sg.par") put("agree", "form", k, k, recast(k, "sg.par"), a.lemma);
  }
  if (near(k, n) && every(k, r => r.cls === "adj" && !r.poss && r.tag === "pl.par") && some(n, r => r.cls === "noun" && r.tag === "sg.gen") && !some(n, r => r.tag === "pl.par") && before.some(x => every(x, verbish) && some(x, finite)) && (ends(n) || CONJ.test(t[i + 2]?.low ?? "") || adverb(t[i + 2]))) put("agree", "form", k, k, recast(k, "sg.gen"), k.r[0]!.lemma);
  if (near(k, n) && every(k, r => r.part === "ttu" && r.tag === "sg.nom" || r.tag === "") && some(k, r => r.part === "ttu") && every(n, r => r.cls === "noun" && r.tag === "sg.par") && before.some(x => some(x, r => finite(r) && /(sg1|sg2|pl1|pl2)$/.test(r.tag) && r.lemma !== "olla" && r.cls === "verb"))) put("agree", "form", k, k, recast(k, "sg.par", r => r.part === "ttu"), k.low);
  /* järvet ovat kesällä puhdas; silmälasini ovat vanha */
  if (/^(ovat|olivat)$/.test(k.low) && p && near(k, n)) {
    const x = t[next(i)]; if (x && every(x, r => r.cls === "adj" && r.tag === "sg.nom") && (ends(x) || CONJ.test(t[t.indexOf(x) + 1]?.low ?? "")) && some(p, r => r.tag === "pl.nom")) put("plural-predicate", "form", x, x, recast(x, some(p, r => PAIRS.has(r.lemma)) ? "pl.nom" : "pl.par"), x.low);
  }

  /* --- order of words --- */
  if (k.first && n && near(k, n) && every(k, r => r.cls === "pron" || r.cls === "noun") && some(n, r => finite(r) && !!r.clitic?.startsWith("k") && /^k[oö]/.test(r.clitic)) && !n.cap) swap(k, n, like(k.text, n.low), k.cap && !lex.isPerson(k.text) ? k.low : k.text);
  if (/^(on|oli)$/.test(k.low) && p && /^(tämä|se|tuo|hän)$/.test(p.low) && near(k, n) && every(n, r => r.cls === "noun" && r.tag === "sg.nom") && near(n, t[i + 2]) && every(t[i + 2], r => r.cls === "adj" && r.tag === "sg.nom") && ends(t[i + 2])) swap(n!, t[i + 2]!, t[i + 2]!.low, n!.low);

  /* --- commas --- */
  if (k.low === "kuin" && p && /^,\s+$/.test(k.gap) && (some(p, r => r.type === 16) || p.low === "enemmän") && !later.some(x => some(x, finite))) put("comma", "spelling", p, k, `${p.text} ${k.text}`, "kuin");
  if (/^(kun|jos|koska|että|vaikka)$/.test(k.low) && p && near(p, k) && t[from]?.first && some(t[from], r => r.tag === "imp.sg2" || r.tag === "imp.pl2") && !some(t[from], r => finite(r) || nominal(r) && lex.rank.has(r.lemma) && (lex.rank.get(r.lemma) ?? 0) < 1500) && later.some(x => some(x, finite)) && !/^(ja|tai|myös|vain|heti|vasta|silloin|sitten|niin)$/.test(p.low)) put("comma", "spelling", p, k, `${p.text}, ${k.text}`, k.low);
  /* ja en → enkä: how written Finnish joins a negation */
  if (k.low === "ja" && near(k, n) && every(n, r => r.cls === "neg") && /^(en|et|ei|emme|ette|eivät)$/.test(n!.low)) put("and-not", "tone", k, n!, `${n!.low}${/[aou]/.test(n!.low) ? "ka" : "kä"}`, n!.low);

  /* opiskelijat kannattaa hakea tukea → opiskelijoiden */
  if (/^(kannattaa|pitää|täytyy|pitäisi|täytyisi|kannattaisi|piti)$/.test(k.low) && p && near(p, k) && every(p, r => r.cls === "noun" && r.tag.endsWith("nom") && !r.poss) && some(p, human) && some(n, inf1)) {
    const q = phrase(next(i + 1)); if (q && inCase(q, "par") || some(n, r => /^(mennä|tulla|olla|lähteä|opiskella|puhua|odottaa|nukkua|levätä)$/.test(r.lemma))) put("necessity", "form", p, p, recast(p, `${p.r[0]!.tag.slice(0, 2)}.gen`), k.low);
  }

  function opensSentence(x: Tok): boolean { return x.first; }
}
/** Words after which a place name in a local case is surely a place and not a language: kotoisin Ukrainasta. */
export const looksLocal = (w: string): boolean => local.test(w);
