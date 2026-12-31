/**
 * More rules of «Розбір тексту»: two words that Ukrainian does not tell apart (tietää — tuntea, kysyä — pyytää), what goes
 * with one verb only (luin lehdestä, löysin netistä), commas between clauses, and conditions. Same terms as in
 * finnishCheckPatterns.ts: a rule is about a kind of mistake, never about one sentence.
 */
import type { Reading } from "./finnishLexicon.ts";
import { ends, every, finite, lemmaIs, like, near, nominal, set, some, CLAUSE_WORD, CONJ, LANGUAGE, PERSON, PRONOUN, RELATIVE, TIME, WEEKDAY, WITH_GENITIVE, MONTH, type Kit, type Tok } from "./finnishCheckBase.ts";

const SPORT = set("jalkapallo jääkiekko tennis koripallo lentopallo salibandy shakki sulkapallo golf pesäpallo peli tietokonepeli korttipeli padel");
const ACHE = set("päänsärky kuume flunssa kipu vaiva yskä särky selkäkipu stressi unettomuus allergia");
const VEHICLE = set("bussi juna metro raitiovaunu lentokone laiva taksi polkupyörä pyörä ratikka");
const READ_FROM = set("lehti sanomalehti internet netti kirja uutinen aikakauslehti nettisivu verkkosivu iltapäivälehti");
const SURFACE = set("pöytä hylly tuoli sohva lattia piha penkki keittiönpöytä työpöytä kirjahylly");
const FEELS = set("kiinnostaa väsyttää pelottaa harmittaa ärsyttää huolestuttaa naurattaa itkettää janottaa kiukuttaa suututtaa surettaa hävettää jännittää");
const RISES = set("hinta vuokra lämpötila palkka määrä korko vesi kustannus vero"), BUILT = set("talo rakennus silta koulu kirkko kerrostalo rivitalo omakotitalo tie sairaala");
const CHANGED = set("työpaikka vaate juna bussi lääkäri puhelin koulu lamppu rengas"), TOLD = set("tarina juttu vitsi uutinen satu salaisuus totuus");
const KNOWN = set("ihminen naapuri mies nainen lääkäri opettaja perhe suomalainen ukrainalainen asukas henkilö"), ALSO_PEOPLE = set("nuori vanha aikuinen suomalainen ukrainalainen ulkomaalainen vanhus eläkeläinen työtön sairas");
const ASKS_WHAT = set("tietää kysyä muistaa ymmärtää kertoa selvittää miettiä ihmetellä selittää tarkistaa katsoa kuulla unohtaa"), QUESTION = /^(missä|mistä|mihin|minne|milloin|miksi|miten|kuinka|kuka|mikä|mitä|montako|paljonko|kenen|kenelle|millainen|minkä)$/;
const ME: Readonly<Record<string, readonly [string, string]>> = { minä: ["minua", "minun"], sinä: ["sinua", "sinun"], hän: ["häntä", "hänen"], me: ["meitä", "meidän"], te: ["teitä", "teidän"], he: ["heitä", "heidän"] };
const TO_ME: Readonly<Record<string, string>> = { minulle: "minua", sinulle: "sinua", hänelle: "häntä", meille: "meitä", teille: "teitä", heille: "heitä" };
const ACCUSATIVE: Readonly<Record<string, string>> = { minä: "minut", sinä: "sinut", hän: "hänet", me: "meidät", te: "teidät", he: "heidät" };
const BETTER: Readonly<Record<string, string>> = { parempi: "paremmin", huonompi: "huonommin", nopeampi: "nopeammin", hitaampi: "hitaammin", helpompi: "helpommin", selvempi: "selvemmin" };
const verbish = (r: Reading) => r.cls === "verb" || r.cls === "neg";
const PERSONAL = /(sg1|sg2|pl1|pl2)$/;

export function clauses(kit: Kit, i: number): void {
  const { t, lex, text, put, recast, phrase, turn, inCase, alone, next, seg, adverb, headIs, conj } = kit;
  const k = t[i]!, n = t[i + 1], p = t[i - 1], [from, to] = seg(i), before = t.slice(from, i), later = t.slice(i + 1, to + 1);
  const asked = t.slice(from, i).some(x => some(x, r => finite(r) && r.cls === "verb") && every(x, verbish));
  const verb = (asked ? k.r.find(r => r.tag === "inf1") : undefined) ?? k.r.find(r => r.cls === "verb" && finite(r)) ?? k.r.find(r => r.tag === "inf1"), personal = !!verb && PERSONAL.test(verb.tag);
  const nut = k.r.find(r => r.part === "nut" && /nom$/.test(r.tag)), aux = [...before].reverse().find(x => (lemmaIs(x, "olla") || some(x, r => r.cls === "neg")) && some(x, finite));
  const act = verb?.lemma ?? (nut && aux ? nut.lemma : undefined), negative = before.some(x => some(x, r => r.cls === "neg")), after = (j: number) => { let m = j + 1; while (t[m] && near(t[m - 1], t[m]) && adverb(t[m]) && near(t[m], t[m + 1])) m++; return m; };
  const sentence = (): Tok[] => { let a = i; while (a > 0 && !t[a]!.first) a--; let b = i; while (t[b + 1] && !t[b + 1]!.first) b++; return t.slice(a, b + 1); };
  const other = (lemma: string) => { const f = verb ? conj(lemma, verb.tag) : undefined; if (f) put("word-choice", "form", k, k, like(k.text, f), lemma); else if (nut) { const g = lex.partNut(lemma, nut.tag); if (g) put("word-choice", "form", k, k, g, lemma); } };

  /* --- one verb, another word --- */
  if (act && near(k, n)) {
    const q = phrase(next(i)), w = q && t[q.a]!, find = (l: ReadonlySet<string>, tag: RegExp) => later.find(x => every(x, r => nominal(r) && l.has(r.lemma) && tag.test(r.tag) && !r.poss));
    if (act === "tietää" && (n!.low === "paljon" && some(t[i + 2], r => KNOWN.has(r.lemma)) || q && (every(w!, r => PRONOUN[r.lemma] !== undefined && /(acc|par)$/.test(r.tag)) || headIs(q, KNOWN) && /(par|gen)$/.test(q.tags[0]!) && alone(q)))) other("tuntea");
    if (act === "oppia" && every(n, r => LANGUAGE.has(r.lemma) && r.tag === "sg.par") && later.some(x => some(x, r => /^(vuosi|kuukausi|viikko)$/.test(r.lemma) && r.tag === "sg.par"))) other("opiskella");
    if (act === "nostaa" && !q && !later.some(x => some(x, r => /(gen|par)$/.test(r.tag) && r.cls === "noun")) && before.some(x => some(x, r => RISES.has(r.lemma) && r.tag.endsWith("nom")))) other("nousta");
    else if (act === "nostaa" && before.some(x => some(x, r => RISES.has(r.lemma) && r.tag.endsWith("nom"))) && !later.some(x => some(x, r => nominal(r) && /(gen|par|nom)$/.test(r.tag) && !TIME.has(r.lemma) && r.cls === "noun"))) other("nousta");
    if (act === "muuttaa" && q && inCase(q, "par") && headIs(q, CHANGED)) other("vaihtaa");
    if (act === "sanoa" && later.some(x => every(x, r => TOLD.has(r.lemma) && /(gen|par)$/.test(r.tag)))) other("kertoa");
    /* the case that goes with this verb */
    if (act === "muistuttaa" && TO_ME[n!.low]) put("government", "form", n!, n!, TO_ME[n!.low], "muistuttaa");
    if (act === "kiittää") { const x = phrase(some(n, r => PRONOUN[r.lemma] !== undefined && r.tag.endsWith("par")) ? i + 2 : i + 1); if (x && x.a === i + 2 && inCase(x, "par") && x.head.some(r => r.cls === "noun")) put("government", "form", t[x.a]!, t[x.b]!, turn(x, "ela"), "kiittää"); }
    if (act === "vastata" && every(n, r => /^(kysymys|viesti|kirje|puhelu|sähköposti|tarjous|kutsu)$/.test(r.lemma) && /par$/.test(r.tag) && !!r.poss)) put("government", "form", n!, n!, recast(n!, `${n!.r[0]!.tag.slice(0, 2)}.ill`), "vastata");
    if (/^(muuttaa|siirtyä|matkustaa|lähteä|ajaa|lentää|tulla|mennä)$/.test(act)) { const x = later.find(y => y.cap && every(y, r => /^sg\.ade$/.test(r.tag))); if (x && t[t.indexOf(x) - 1]?.r.some(r => /\.(ela|abl)$/.test(r.tag))) put("where-to", "form", x, x, like(x.text, recast(x, "sg.all") ?? ""), act); }
    if (act === "myöhästyä" && q && inCase(q, "ill nom gen") && alone(q) && !headIs(q, TIME)) put("government", "form", w!, t[q.b]!, turn(q, "ela"), "myöhästyä");
    if (act === "pelata" && every(n, r => SPORT.has(r.lemma) && /^sg\.(ine|nom|gen|ade)$/.test(r.tag))) put("government", "form", n!, n!, recast(n!, "sg.par"), "pelata");
    if (act === "auttaa" && later.some(x => every(x, r => ACHE.has(r.lemma) && r.tag === "sg.ela"))) { const x = find(ACHE, /^sg\.ela$/); if (x) put("government", "form", x, x, recast(x, "sg.ill"), "auttaa"); }
    if (act === "keskittyä" && q && inCase(q, "ine") && alone(q)) put("government", "form", w!, t[q.b]!, turn(q, "ill"), "keskittyä");
    if (act === "käyttää" && personal && q && inCase(q, "ade") && !headIs(q, TIME) && ends(t[q.b])) put("government", "form", w!, t[q.b]!, turn(q, "par"), "käyttää");
    if (/^(löytää|lukea)$/.test(act)) { const x = find(READ_FROM, /^sg\.ine$/); if (x && !later.slice(0, later.indexOf(x)).some(y => some(y, r => r.tag === "inf3.ade")) && !(act === "lukea" && later.some(y => some(y, r => r.lemma === "olla")))) put("buy-where", "form", x, x, recast(x, "sg.ela"), act); }
    if (/^(tulla|mennä|palata|jäädä|lähteä|saapua)$/.test(act) && verb && finite(verb)) { const x = later.find(y => y.low === "kotona"); if (x && !later.some(y => /^(kotiin|kotoa)$/.test(y.low) || some(y, r => /\.(ill|all)$/.test(r.tag)))) put("where-to", "form", x, x, "kotiin", act); }
    if (/^(mennä|tulla|kulkea|lähteä|ajaa)$/.test(act)) { const x = find(VEHICLE, /^sg\.ine$/); if (x) put("travel", "form", x, x, recast(x, "sg.ade"), x.r[0]!.lemma); }
    if (/^(jättää|unohtaa|laittaa|panna)$/.test(act)) { const x = find(SURFACE, /^sg\.ade$/), m = x ? t.indexOf(x) : 0; if (x && t.slice(i + 1, m).some(y => some(y, r => r.cls === "noun" && (/^(sg\.gen|pl\.nom)$/.test(r.tag) || !!r.poss)))) put("where-to", "form", x, x, recast(x, "sg.all"), act); }
    if (/^(tuntea|nähdä)$/.test(act) && !negative && personal && every(n, r => PRONOUN[r.lemma] !== undefined && r.tag.endsWith("par")) && t[i + 2]?.low !== "kohtaan") put("object", "form", n!, n!, ACCUSATIVE[n!.r[0]!.lemma], act);
    if (/^(varata|saada|perua|siirtää)$/.test(act) && n!.low === "aika" && !/^(täytyy|pitää|pitäisi|pakko)$/.test(before.at(-1)?.low ?? "") && [...before, k].some(x => some(x, r => finite(r) && PERSONAL.test(r.tag))) && !some(t[i + 2], finite)) put("object", "form", n!, n!, "ajan", act);
    if (/^(lukea|syödä|juoda|katsoa|kirjoittaa|siivota)$/.test(act) && !negative && n!.low === "koko" && some(t[i + 2], r => r.cls === "noun" && r.tag === "sg.par") && !some(t[i + 2], r => TIME.has(r.lemma))) put("object", "form", t[i + 2]!, t[i + 2]!, recast(t[i + 2]!, "sg.gen"), act);
    if (/^(työskennellä|toimia)$/.test(act) && (personal || aux)) { const x = later.at(-1); if (x && x !== n && every(x, r => r.cls === "noun" && r.tag === "sg.nom" && !r.poss && (PERSON.has(r.lemma) || /(ja|jä|mies|nainen|ööri|kokki|kuski)$/.test(r.lemma)))) put("as", "form", x, x, recast(x, "sg.ess"), act); }
    if (/^tulla$/.test(act) && later.some(x => /^(isona|aikuisena)$/.test(x.low))) { const x = later.at(-1)!; if (every(x, r => r.cls === "noun" && r.tag === "sg.nom")) put("become", "form", x, x, recast(x, "sg.tra"), "tulla"); }
    if (/^(sanoa|kertoa|selittää|vastata|kirjoittaa)$/.test(act)) { const x = later.find(y => LANGUAGE.has(y.low.replace(/ss[aä]$/, "i")) && !y.cap || !y.cap && every(y, r => LANGUAGE.has(r.lemma) && r.tag === "sg.ine")); if (x) put("language", "form", x, x, x.low.replace(/ss[aä]$/, "ksi"), act); }
  }
  if (act === "pyytää" && n && /,/.test(n.gap) && QUESTION.test(n.low)) other("kysyä");
  if (act === "kuunnella" && personal && t.slice(i + 1, i + 4).some(x => x.low === "että") && !later.some(x => some(x, r => /par$/.test(r.tag) && !TIME.has(r.lemma)))) other("kuulla");
  /* the subject of a feeling: minä kiinnostaa → minua */
  if (near(k, n) && ME[k.low] && some(n, r => finite(r) && FEELS.has(r.lemma) && r.tag.endsWith("sg3"))) put("experiencer", "form", k, k, like(k.text, ME[k.low]![0]), n!.r.find(r => FEELS.has(r.lemma))!.lemma);
  if (near(k, n) && ME[k.low] && /^(kannattaa|kannattaisi)$/.test(n!.low) && some(t[i + 2], r => r.tag === "inf1")) put("necessity", "form", k, k, like(k.text, ME[k.low]![1]), "kannattaa");
  /* työntekijät pitää ilmoittaa poissaolosta → työntekijöiden */
  if (every(k, r => PERSON.has(r.lemma) || /(ja|jä)$/.test(r.lemma)) && some(k, r => /nom$/.test(r.tag)) && /^(pitää|täytyy|pitäisi|kannattaa|kannattaisi)$/.test(n?.low ?? "") && near(k, n) && every(t[i + 2], r => /^(ilmoittaa|ilmoittautua|osallistua|tulla|mennä|olla|odottaa|kysyä|huolehtia|vastata|keskittyä)$/.test(r.lemma))) put("necessity", "form", k, k, recast(k, `${k.r[0]!.tag.slice(0, 2)}.gen`), k.r[0]!.lemma);
  if (/^(minut|sinut|hänet|meidät|teidät|heidät)$/.test(k.low) && i === from && near(k, n) && every(n, verbish) && some(n, r => finite(r) && r.tag.endsWith("sg3") && !/^(saada|tavoittaa|voida|pitää|täytyä|erottaa|tuntea|tunnistaa)$/.test(r.lemma)) && !later.some(x => some(x, r => nominal(r) && r.tag.endsWith("nom")))) { const r = n!.r.find(finite)!; put("passive", "form", n!, n!, conj(r.lemma, `${r.tag.split(".")[0]}.pass`), r.lemma); }
  if (nut?.lemma === "rakentaa" && aux && before.some(x => some(x, r => BUILT.has(r.lemma) && r.tag.endsWith("nom"))) && !later.some(x => some(x, r => r.cls === "noun" && /(gen|par)$/.test(r.tag) && !TIME.has(r.lemma)))) put("passive", "form", k, k, "rakennettu", "rakentaa");

  /* --- olla and the form after it --- */
  if (lemmaIs(k, "olla") && some(k, finite) && near(k, n)) {
    const a = after(i), v = t[a], cond = some(k, r => r.tag.startsWith("cond"));
    if (v && every(v, r => r.cls === "verb") && some(v, r => finite(r) && /^past/.test(r.tag) && (lex.rank.get(r.lemma) ?? 9999) < 3000) && !some(v, r => r.lemma === "olla") && /^(jo|juuri|aina|usein|vasta|nyt|)$/.test(a === i + 1 ? "" : t[a - 1]!.low)) { const r = v.r.find(finite)!; const f = lex.partNut(r.lemma, r.tag.endsWith("pl3") ? "pl.nom" : "sg.nom"); if (f) put("perfect", "form", v, v, f, r.lemma); }
    if (cond && (/(sg1|sg2|pl1|pl2)$/.test(k.r.find(finite)!.tag) || p && ME[p.low]) && every(n, r => r.cls === "verb") && some(n, r => r.tag === "inf1")) { const r = n!.r.find(x => x.tag === "inf1")!, f = lex.partNut(r.lemma, /pl/.test(k.r.find(finite)!.tag) ? "pl.nom" : "sg.nom"); if (f) put("condition", "form", n!, n!, f, r.lemma); }
    if (/^onko$/.test(k.low) && /^(minä|sinä|me|te|he)$/.test(n!.low) && t.slice(i + 2, i + 5).some(x => some(x, r => r.part === "nut"))) put("person", "form", k, k, like(k.text, `${conj("olla", `pres.${{ minä: "sg1", sinä: "sg2", me: "pl1", te: "pl2", he: "pl3" }[n!.low as "me"]}`)}ko`), "olla");
    if (/^(ovat|olivat)$/.test(k.low) && every(n, r => r.cls === "num" && r.tag === "sg.nom" && r.lemma !== "yksi") && p && before.some(x => some(x, r => /\.(ine|ade)$/.test(r.tag))) && !before.some(x => some(x, r => r.tag === "pl.nom"))) put("number-verb", "form", k, k, k.low === "ovat" ? "on" : "oli", "olla");
  }
  if (/^(minun|sinun|hänen|meidän|teidän|heidän)$/.test(k.low) && near(k, n) && /^(on|oli)$/.test(n!.low)) { const m = next(i + 1), q = phrase(m); if (m > i + 2 && q && q.tags.includes("sg.nom") && q.head.some(r => r.cls === "noun") && ends(t[q.b]) && !later.some(x => some(x, r => r.tag === "inf1"))) put("have", "form", k, k, like(k.text, lex.inflect(k.r.find(r => r.cls === "pron")!.lemma, `${k.r.find(r => r.cls === "pron")!.tag.slice(0, 2)}.ade`)[0] ?? "")); }

  /* --- after a negation --- */
  const no = k.r.find(r => r.cls === "neg");
  if (no && no.tag === "pres.sg3" && near(k, n) && every(n, r => /^(past|pres)\.pass$/.test(r.tag))) { const r = n!.r[0]!; put("negation", "form", n!, n!, r.tag === "past.pass" ? lex.partTtu(r.lemma) : conj(r.lemma, "pass.neg"), r.lemma); }
  if (/^(jotain|jotakin)$/.test(k.low) && negative && !before.some(x => /^(jos|kun|mikäli)$/.test(x.low) || some(x, r => r.cls === "neg" && !!r.clitic))) put("any", "form", k, k, "mitään", "mitään");
  if (k.low === "mutta" && p && !/,/.test(k.gap) && near(p, k) && negative && every(p, nominal) && some(n, r => nominal(r) && p.r.some(x => x.tag === r.tag)) && ends(n) && !later.some(x => some(x, finite) && every(x, verbish))) put("word-choice", "form", k, k, "vaan", "vaan");
  if (no && PERSONAL.test(no.tag) && near(k, n)) { const v = t[after(i)], q = v ? phrase(next(t.indexOf(v))) : null; if (v && some(v, r => r.part === "nut" && /^(ymmärtää|nähdä|kuulla|saada|löytää|lukea|ostaa|tehdä|syödä|muistaa|tietää|huomata|katsoa)$/.test(r.lemma)) && q && q.tags.every(x => /^(sg|pl)\.nom$/.test(x)) && q.head.every(r => r.cls === "noun") && ends(t[q.b])) put("none", "form", t[q.a]!, t[q.b]!, turn(q, "par"), q.head[0]!.lemma); }
  if (k.low === "ilman" && near(k, n) && some(n, r => /^inf3\.abe$/.test(r.tag))) put("before", "form", k, n!, like(k.text, n!.low), "ilman");

  /* --- people and number --- */
  if (near(k, n) && every(n, r => verbish(r) || r.part === "va" || r.cls === "adj" && r.tag === "pl.nom") && some(n, r => finite(r) && r.cls === "verb")) {
    const r = n!.r.find(finite)!;
    if (/^perhee(ni|si|mme|nne)$/.test(k.low) && r.tag.endsWith("pl3")) put("person", "form", n!, n!, conj(r.lemma, r.tag.replace("pl3", "sg3")), r.lemma);
    if (p?.low === "osa" && every(k, x => x.tag === "pl.ela") && !some(t[i + 2], x => x.cls === "noun" && x.tag === "pl.nom") && r.tag.endsWith("pl3")) put("person", "form", n!, n!, conj(r.lemma, r.tag.replace("pl3", "sg3")), r.lemma);
    if (/^(molemmat|kaikki)$/.test(p?.low ?? "") && some(k, x => x.cls === "noun" && x.tag === "pl.nom") && r.tag.endsWith("sg3") && !some(t[i + 2], x => x.part === "ttu")) put("person", "form", n!, n!, conj(r.lemma, r.tag.replace("sg3", "pl3")), r.lemma);
    if (i === from && every(k, x => ALSO_PEOPLE.has(x.lemma) && x.tag === "pl.nom") && r.tag.endsWith("sg3") && !/^(pitää|täytyä|kannattaa|saada|voida)$/.test(r.lemma)) put("person", "form", n!, n!, conj(r.lemma, r.tag.replace("sg3", "pl3")), r.lemma);
  }
  if (/^(paljon|vähän|lisää|enemmän)$/.test(k.low) && near(k, n) && near(n, t[i + 2]) && every(n, r => (r.cls === "adj" || r.part === "nut") && r.tag === "pl.nom") && every(t[i + 2], r => r.cls === "noun" && /^pl\.(nom|par)$/.test(r.tag))) { const x = t[i + 2]!; put("quantity", "form", n!, x, `${recast(n!, "pl.par")} ${some(x, r => r.tag === "pl.par") ? x.text : recast(x, "pl.par")}`, k.low); }
  if (/^(paljon|vähän|lisää|enemmän)$/.test(k.low) && n?.low === "ihmiset") put("much", "form", n, n, "ihmisiä", k.low);
  if (every(k, r => r.cls === "num" && r.tag === "sg.nom" && r.lemma !== "yksi") && n?.low === "eri" && every(t[i + 2], r => r.cls === "noun" && /^sg\.(ine|ela|ade|abl|all|ill)$/.test(r.tag))) put("agree", "form", k, k, recast(k, t[i + 2]!.r[0]!.tag, r => r.cls === "num"), k.r[0]!.lemma);
  if (/^(tästä|tässä|tähän|tällä|tälle|tältä|näistä|näissä|näihin|näillä|näille)$/.test(k.low) && !k.first && near(k, n) && every(n, r => r.cls === "noun" && r.tag.endsWith("nom") && !r.poss) && !some(t[i + 2], finite) && !t[i + 2]?.cap && !ends(n)) put("agree", "form", n!, n!, recast(n!, `${/^n/.test(k.low) ? "pl" : "sg"}.${{ stä: "ela", ssä: "ine", hän: "ill", hin: "ill", llä: "ade", lle: "all", ltä: "abl" }[k.low.slice(-3)]}`), n!.r[0]!.lemma);
  if (/^(monista|monissa|monilla|useista|useissa|kaikista|kaikissa)$/.test(k.low) && near(n, t[i + 2]) && every(n, r => r.cls === "adj" && r.tag === "pl.par") && every(t[i + 2], r => r.cls === "noun" && /^pl\.(ela|ine|ade)$/.test(r.tag))) put("agree", "form", n!, n!, recast(n!, t[i + 2]!.r[0]!.tag), n!.r[0]!.lemma);
  if (every(k, r => r.cls === "adj" && r.tag === "sg.par") && near(k, n) && every(n, r => r.cls === "noun" && r.tag === "sg.ela") && before.some(x => lemmaIs(x, set("pitää tykätä puhua kertoa kiinnostua nauttia")))) put("agree", "form", k, k, recast(k, "sg.ela"), k.r[0]!.lemma);
  if (every(k, r => r.part === "nut" && r.tag === "sg.nom") && near(k, n) && every(n, r => r.cls === "noun" && r.tag === "sg.par") && before.some(x => some(x, r => finite(r) && /^(etsiä|odottaa|auttaa|katsoa)$/.test(r.lemma))) && !before.some(x => lemmaIs(x, "olla") || some(x, r => r.cls === "neg"))) put("agree", "form", k, k, recast(k, "sg.par", r => r.part === "nut"), k.low);
  if (/^(ovat|olivat)$/.test(k.low) && p && /^(liian|hyvin|tosi|erittäin|aika|melko|todella)$/.test(n?.low ?? "")) { const x = t[i + 2]; if (every(x, r => r.cls === "adj" && r.tag === "sg.nom") && (ends(x) || every(t[i + 3], r => nominal(r) && /(ill|all|ine|ade)$/.test(r.tag))) && some(p, r => r.tag === "pl.nom")) put("plural-predicate", "form", x!, x!, recast(x!, some(p, r => !!r.poss || /^(housut|kengät|silmälasit|sakset|farkut|hiukset|häät|sukat|hanskat)$/.test(r.lemma)) ? "pl.nom" : "pl.par"), x!.low); }
  /* meidän kadumme → katumme: the possessive goes on the strong stem */
  if (/^(minun|sinun|meidän|teidän)$/.test(k.low) && near(k, n)) { const s = { minun: "ni", sinun: "si", meidän: "mme", teidän: "nne" }[k.low as "minun"]; if (n!.low.endsWith(s) && !some(n, nominal)) { const g = lex.readCommon(`${n!.low.slice(0, -s.length)}n`).find(r => r.cls === "noun" && r.tag === "sg.gen"), f = g && lex.possessed1(g.lemma, "sg.nom", s); if (f && f !== n!.low) put("word-form", "form", n!, n!, like(n!.text, f), g.lemma); } }
  /* tullessa kotiin huomasin → tullessani */
  if (k.first && every(k, r => r.tag === "inf2.ine" && !r.poss)) { const v = t.slice(i + 1, i + 8).find(x => some(x, finite) && every(x, verbish)), g = v?.r.find(finite); if (v && g && PERSONAL.test(g.tag) && !t.slice(i + 1, t.indexOf(v)).some(x => some(x, r => r.tag.endsWith("nom") && r.cls === "pron"))) put("possessive", "form", k, k, `${k.text}${{ sg1: "ni", sg2: "si", pl1: "mme", pl2: "nne" }[g.tag.split(".")[1] as "sg1"]}`, g.lemma); }

  /* on toisella kerroksella → toisessa kerroksessa; olen lomassa → lomalla; naimisissa hänelle → hänen kanssaan */
  if (every(k, r => r.lemma === "kerros" && r.tag === "sg.ade") && p && near(p, k) && every(p, r => /ade$/.test(r.tag))) put("where", "form", p, k, `${recast(p, "sg.ine", () => true)} kerroksessa`, "kerros");
  if (k.low === "lomassa" && before.some(x => lemmaIs(x, "olla")) && (!some(p, r => /gen$/.test(r.tag)) || some(p, r => TIME.has(r.lemma) || MONTH.has(r.lemma)))) put("where", "form", k, k, "lomalla", "loma");
  if (k.low === "naimisissa" && near(k, n)) { const q = phrase(i + 1); if (q && inCase(q, "all ade") && !headIs(q, TIME)) put("government", "form", t[q.a]!, t[q.b]!, `${turn(q, "gen")} kanssa`, "naimisissa"); }
  /* kokouksessa päätetty, että */
  if (n && /^,/.test(n.gap) && n.low === "että" && every(k, r => r.part === "ttu" && r.tag === "sg.nom") && !before.some(x => some(x, finite)) && before.length > 0) put("passive", "form", k, k, conj(k.r[0]!.lemma, "past.pass"), k.r[0]!.lemma);

  /* --- time --- */
  if (/^(viime|ensi)$/.test(k.low) && /^(viikossa|vuodessa)$/.test(n?.low ?? "")) put("last-week", "form", n!, n!, n!.low === "viikossa" ? "viikolla" : "vuonna", "viime");
  if (every(k, r => r.lemma === "vuosi" && /^sg\.(ine|gen|nom)$/.test(r.tag)) && !/^vuoden$/.test(k.low) && near(k, n) && /^(19|20)\d\d$/.test(n!.text) && (/ine$/.test(k.r[0]!.tag))) put("when", "form", k, k, "vuonna", "vuosi");
  if (k.low === "ennen" && every(n, r => r.cls === "num" && r.tag === "sg.nom") && some(t[i + 2], r => /^(vuosi|kuukausi|viikko|päivä|tunti)$/.test(r.lemma) && r.tag === "sg.par")) put("last-week", "form", k, t[i + 2]!, like(k.text, `${n!.low} ${t[i + 2]!.low} sitten`), "sitten");
  if (k.low === "kun" && near(k, n) && n!.low === "olin" && /^(lapsi|nuori|pieni|opiskelija|koulussa)$/.test(t[i + 2]?.low ?? "") && t[i + 2]?.after.startsWith(",") && /^(minä|me)$/.test(t[i + 3]?.low ?? "")) { const v = t[i + 4]; if (every(v, r => finite(r) && /^pres\.(sg|pl)1$/.test(r.tag))) put("tense", "form", v!, v!, conj(v!.r[0]!.lemma, v!.r[0]!.tag.replace("pres", "past")), "kun"); }
  /* jos asuisin maalla, hankin → hankkisin */
  if (k.low === "jos" && k.first) { const v = later.find(x => some(x, r => finite(r) && r.tag.startsWith("cond"))), m = t[to + 1]; if (v && m && !m.first && every(m, r => finite(r) && r.tag.endsWith("sg1")) && some(m, r => r.tag === "pres.sg1") && some(v, r => r.tag === "cond.sg1")) put("condition", "form", m, m, conj(m.r.find(r => r.tag === "pres.sg1")!.lemma, "cond.sg1"), "jos"); }
  /* hän kysyi, jos minä voin tulla → voinko minä */
  if (k.low === "jos" && p && /,/.test(k.gap) && t.slice(seg(i - 1)[0], i).some(x => lemmaIs(x, set("kysyä tiedustella ihmetellä miettiä")) && !some(x, r => /^imp/.test(r.tag)))) { const v = t[i + 2]; if (near(k, n) && near(n, v) && (ME[n!.low] || every(n, r => (r.cls === "pron" || r.cls === "noun") && r.tag.endsWith("nom"))) && every(v, verbish) && some(v, finite)) put("indirect", "form", k, v!, `${v!.low}${/[aou]/.test(v!.low) ? "ko" : "kö"} ${n!.text}`, "kysyä"); }

  /* --- comparing --- */
  if (BETTER[k.low] && (n?.low === "kuin" || ends(k)) && !before.some(x => lemmaIs(x, "olla") || lemmaIs(x, "tulla")) && before.some(x => lemmaIs(x, set("puhua osata ymmärtää kirjoittaa nukkua laulaa toimia sujua mennä voida ajaa juosta oppia muistaa")))) put("well", "form", k, k, BETTER[k.low], k.low);
  if (/^(maailman|suomen|euroopan|kaupungin|luokan|elämäni|vuoden)$/.test(k.low) && before.some(x => lemmaIs(x, "olla")) && some(n, r => r.cls === "adj" && r.type === 16 && r.tag === "sg.nom") && every(t[i + 2], r => r.cls === "noun" && r.tag === "sg.nom") && ends(t[i + 2])) { const base = n!.r.find(r => r.cls === "adj")!.lemma, f = lex.superlative(base === "parempi" ? "hyvä" : base); if (f) put("superlative", "form", n!, n!, f, base); }

  /* miksi on juna myöhässä → miksi juna on; kuinka paljon maksaa kurssi → kurssi maksaa */
  if (/^(miksi|milloin|paljon)$/.test(k.low) && p && (k.low === "paljon" ? /^(kuinka|miten)$/.test(p.low) && /,/.test(p.gap) : /,/.test(k.gap)) && near(k, n) && near(n, t[i + 2]) && every(n, verbish) && some(n, finite) && every(t[i + 2], r => (r.cls === "noun" || r.cls === "pron") && r.tag.endsWith("nom")) && !ends(t[i + 2])) put("order", "form", n!, t[i + 2]!, `${t[i + 2]!.text} ${n!.text}`, k.low);

  /* --- which --- */
  if (k.low === "joka" && WITH_GENITIVE.has(n?.low ?? "") && near(k, n)) put("relative", "form", k, k, "jonka", n!.low);
  if (/^(mikä|mitä|mitkä)$/.test(k.low) && p && /,/.test(k.gap) && every(p, r => r.cls === "noun") && some(t[i - 2], r => /^(se|tämä|tuo)$/.test(r.lemma)) && some(n, verbish)) put("relative", "tone", k, k, { mikä: "joka", mitä: "jota", mitkä: "jotka" }[k.low as "mikä"], "joka");

  /* --- one word or two --- */
  const m = /^(suomen|englannin|ukrainan|venäjän|ruotsin|saksan|viron|ranskan)(kiel\w+)$/.exec(k.low) ?? /^(viime|ensi)(viikolla|vuonna|kesänä|talvena|kuussa|viikonloppuna|keväänä|syksynä|yönä)$/.exec(k.low) ?? /^(tänä|tällä|joka)(aamuna|iltana|vuonna|viikolla|päivä|viikko|vuosi|ilta|aamu|kerta)$/.exec(k.low);
  if (m && !/^kieli[ns]/.test(m[2]!)) put("split", "spelling", k, k, `${k.text.slice(0, m[1]!.length)} ${m[2]}`, k.low);
  if (k.low === "myöhän") put("word-length", "spelling", k, k, like(k.text, "myöhään"), "myöhään");

  /* --- commas --- */
  const comma = (a: Tok, b: Tok, why: string) => put("comma", "spelling", a, b, `${a.text}, ${b.text}`, why);
  if (p && near(p, k) && QUESTION.test(k.low) && some(p, r => ASKS_WHAT.has(r.lemma) && r.cls === "verb") && every(p, r => verbish(r)) && later.length > 1 && later.some(x => some(x, r => finite(r)))) comma(p, k, k.low);
  if (p && near(p, k) && some(k, r => finite(r) && /^k[oö]/.test(r.clitic ?? "")) && every(p, verbish) && some(p, r => ASKS_WHAT.has(r.lemma)) && !k.first) comma(p, k, "kysyä");
  if ((k.low === "joka" || k.low === "jotka" || RELATIVE.has(k.low) && k.low.length > 4) && p && near(p, k) && every(p, r => r.cls === "noun" && r.tag.endsWith("nom")) && i - 1 === from && some(n, r => finite(r) && r.cls === "verb") && !some(n, r => nominal(r))) comma(p, k, k.low);
  if (t[from]!.first && /^(jos|kun|koska|vaikka)$/.test(t[from]!.low) && i > from + 1 && near(k, n) && some(k, finite) && some(k, r => r.cls === "verb") && !some(k, r => r.cls === "neg" || /^(voida|olla|saada|pitää|täytyä|haluta)$/.test(r.lemma)) && every(n, r => finite(r) && r.cls === "verb") && !n!.r.some(r => r.clitic)) comma(k, n!, t[from]!.low);
  /* mieheni kävi kaupassa, ja osti leipää: one subject, no comma */
  if (/^(ja|tai)$/.test(k.low) && p && /^,\s+$/.test(k.gap) && every(n, r => finite(r) && r.cls === "verb") && near(k, n)) {
    const [a] = seg(i - 1), head = t.slice(a, i), v = head.find(x => every(x, verbish) && some(x, finite)), r = v?.r.find(finite), g = n!.r[0]!;
    if (v && r && n?.low !== undefined && !/^(on|oli|ei)$/.test(n.low) && t[a]!.first && !head.some(x => CLAUSE_WORD.has(x.low) || RELATIVE.has(x.low) || CONJ.test(x.low) || QUESTION.test(x.low)) && /3$/.test(g.tag) && !g.clitic && head.length <= 7 && r.tag.split(".")[1] === g.tag.split(".")[1] && head.slice(0, head.indexOf(v)).some(x => every(x, y => nominal(y) && y.tag.endsWith("nom")))) put("extra-comma", "spelling", p, k, `${p.text} ${k.text}`, k.low);
  }
  /* viime kesänä, mieheni työskenteli: no comma after a time at the beginning */
  if (p && /^,\s+$/.test(k.gap) && !CLAUSE_WORD.has(k.low) && !CONJ.test(k.low) && !QUESTION.test(k.low) && k.low !== "joka" && !RELATIVE.has(k.low)) {
    const [a] = seg(i - 1), head = t.slice(a, i);
    if (t[a]!.first && head.length <= 3 && head.length > 1 && head.every(x => /^(viime|ensi|tänä|joka|\d+)$/.test(x.low) || every(x, r => TIME.has(r.lemma) || WEEKDAY.has(r.lemma) || MONTH.has(r.lemma))) && some(k, r => r.tag.endsWith("nom") || finite(r)) && [k, ...later].some(x => some(x, finite)) && sentence().length > head.length + 2) put("extra-comma", "spelling", p, k, `${p.text} ${k.text}`, p.low);
  }
}
