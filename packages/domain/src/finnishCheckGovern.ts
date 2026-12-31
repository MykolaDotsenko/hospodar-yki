/**
 * «Розбір тексту», broad tables: the case, the form of the second verb, the place word and the link word that whole groups
 * of Finnish words ask for. Written from grammar, not from single learner texts, so that it also holds for sentences nobody
 * has shown it. A rule keeps silent where a careful writer could have meant the form (R03, R04-T04).
 */
import { ends, every, finite, near, nominal, set, some, CONJ, GOVERNS, LANGUAGE, MASS, MONTH, ORDINAL, PERSON, PRONOUN, TIME, type Kit, type Need, type Phrase, type Tok } from "./finnishCheckBase.ts";
import type { Reading } from "./finnishLexicon.ts";

const verbish = (r: Reading) => r.cls === "verb" || r.cls === "neg";
const noun = (r: Reading) => nominal(r) && r.cls === "noun";
const PERSONAL = /(sg1|sg2|pl1|pl2)$/;
const PEOPLE = /(mies|nainen|taja|täjä|kija|kijä|ttaja|ttäjä|kkija|kkijä|vuokralainen|asukas|asiakas|oppilas|sairas|tuttava|sukulainen|naapuri|lääkäri|poliisi|kollega|sijainen|isännöitsijä|päällikkö|johtaja|valmentaja)$/;
const person = (r: Reading) => PERSON.has(r.lemma) || PEOPLE.test(r.lemma);
const each = (words: string, need: Need): Record<string, Need> => Object.fromEntries(words.split(" ").map(w => [w, need]));

/** pyytää häntä tulemaan: someone in the partitive, the second verb in -maan. */
const MAKES = set("pyytää kutsua opettaa neuvoa kehottaa pakottaa houkutella kannustaa rohkaista auttaa ohjata patistaa suostutella velvoittaa innostaa motivoida totuttaa yllyttää");
/** oikeus saada, lupa käyttää: these nouns take the basic form. */
const RIGHT_TO = set("oikeus lupa mahdollisuus aikomus tarve halu velvollisuus tilaisuus tapa vaikeus kyky taito syy");
/** Who asks, wonders or checks: the clause after the comma is a question, so mikä, kuka and mitkä are right there. */
const WONDERS = /^(tietää|kysyä|kysellä|tiedustella|muistaa|kertoa|sanoa|miettiä|pohtia|selvittää|selvitä|arvata|ihmetellä|katsoa|nähdä|kuulla|tarkistaa|päättää|valita|ymmärtää|huomata|unohtaa|näyttää|selittää|kuvata|kuvailla|arvioida|keskustella|puhua|sopia|ilmoittaa|riippua|testata|keksiä|tutkia|oppia|opettaa|osoittaa|lukea|kirjoittaa|vaikuttaa|ratkaista|löytää|tunnistaa|mainita|listata|merkitä|vastata|etsiä|esittää|kiinnostaa|neuvoa|esitellä|vertailla|olennainen)$/;
const JOKA: Readonly<Record<string, string>> = { mitkä: "jotka", ketkä: "jotka", kuka: "joka", kenen: "jonka", ketä: "jota", kenet: "jonka", kenelle: "jolle", keneltä: "jolta", kenestä: "josta", kenellä: "jolla", keneen: "johon", minkä: "jonka" };
const MODAL = set("pitää täytyä kannattaa voida saada olla sopia kuulua ei tulla tarvita");

/** Where one goes and where one is: ulos – ulkona, tänne – täällä. */
const INTO: Readonly<Record<string, string>> = { ulkona: "ulos", sisällä: "sisään", täällä: "tänne", siellä: "sinne", tuolla: "tuonne", kotona: "kotiin", lähellä: "lähelle", ylhäällä: "ylös", alhaalla: "alas", ulkomailla: "ulkomaille" };
const BEING_AT: Readonly<Record<string, string>> = { ulos: "ulkona", sisään: "sisällä", tänne: "täällä", sinne: "siellä", tuonne: "tuolla", kotiin: "kotona", ulkomaille: "ulkomailla" };
const GOES = set("mennä lähteä tulla saapua muuttaa palata viedä tuoda matkustaa");
const STAYS = set("olla asua työskennellä opiskella leikkiä nukkua odottaa istua viihtyä juhlia grillata levätä käydä");

/** Case asked by a verb. The wrong cases are those the verb never takes right after it. */
const VERBS: Readonly<Record<string, Need>> = {
  ...each("osallistua tutustua", ["all ine ela par", "ill"]), ilmoittautua: ["ela par", "ill"], ...each("keskittyä tottua luottaa sopeutua kyllästyä pettyä ihastua rakastua suhtautua erikoistua sairastua", ["ela par all ine", "ill"]),
  ...each("myöhästyä", ["all ill gen par", "ela"]), ...each("riippua johtua koostua", ["all ill gen par ade", "ela"]), ...each("nauttia haaveilla unelmoida huolehtia toipua luopua erota huolestua ilahtua kiinnostua innostua yllättyä", ["all ill par gen", "ela"]),
  vaikuttaa: ["par", "ill"], epäonnistua: ["ill ela all", "ine"], onnistua: ["ela all", "ine"], menestyä: ["ill ela", "ine"],
  ...each("vertailla koskea tukea kunnioittaa ihailla kiittää tervehtiä onnitella ehdottaa vastustaa ikävöidä kritisoida moittia kehua odottaa harrastaa auttaa rakastaa pelätä kuunnella häiritä lähestyä arvostaa seurata syyttää epäillä suositella", ["gen all ela", "par"]),
};
/** Whole things in the nominative after a verb that asks for the partitive: vertaili hinnat, tukee lapset. */
const PART_OF = set("vertailla koskea tukea kunnioittaa ihailla kiittää tervehtiä onnitella ehdottaa vastustaa harrastaa auttaa rakastaa pelätä kuunnella häiritä arvostaa seurata");
/** What a state asks for: varma tästä, huolissani lapsesta, valmis lähtöön. */
const STATES: readonly (readonly [RegExp, string, string, string])[] = [
  [/^huolissa(ni|si|an|mme|nne)$/, "all ill par gen ine", "ela", "huolissaan"], [/^pahoilla(ni|si|an|mme|nne)$/, "all ill par gen", "ela", "pahoillaan"], [/^innoissa(ni|si|an|mme|nne)$/, "all ill par gen", "ela", "innoissaan"],
  [/^(varma|varmoja)$/, "ill all par", "ela", "varma"], [/^(iloinen|iloisia|onnellinen|onnellisia)$/, "all ill par", "ela", "iloinen"], [/^(kiitollinen|kiitollisia)$/, "all ill par", "ela", "kiitollinen"], [/^vastuussa$/, "ill par gen", "ela", "vastuu"], [/^(tietoinen|tietoisia)$/, "ill all par", "ela", "tietoinen"],
  [/^(ylpeä|ylpeitä|kiinnostunut|kiinnostuneita|riippuvainen|riippuvaisia)$/, "ill all par", "ela", "ylpeä"], [/^(kateellinen|kateellisia|vihainen|vihaisia)$/, "ela ill", "all", "kateellinen"], [/^täynnä$/, "ela gen", "par", "täynnä"], [/^(tyytyväinen|tyytyväisiä|tyytymätön|tyytymättömiä|pettynyt|pettyneitä|ihastunut|kyllästynyt|väsynyt|tottunut)$/, "ela all par", "ill", "tyytyväinen"],
];
/** First halves that are never words of their own: lempiruoka, etätyö. */
const FIRST_HALF = set("lempi etä lähi pika jatko perus erikois nyky varhais suur yleis esi väli ala ylä lisä ulko sisä");
const JOINED = set("naudanliha sianliha kananmuna vanhainkoti lastenvaunut lastentarha potilasohje ruuanlaitto ruoanlaitto autonkuljettaja bussinkuljettaja kodinkone hammasharja työntekijä vuokranantaja siivousvuoro puheenvuoro päivänvalo elämäntapa ajanvaraus lääkärintodistus lapsenvahti maahanmuuttaja asunnonhaku työnantaja työnhaku kielitaito mielipide joukkoliikenne");
/** One whole thing: after «sain», «löysin» it is taken whole. */
const WHOLE = set("asunto työpaikka auto polkupyörä pyörä talo avain puhelin laukku takki lippu sopimus kortti paketti tietokone todistus ajokortti kirja huone lompakko reppu koira kissa sohva pöytä tuoli ovi ikkuna sateenvarjo kännykkä lasku");
const NAMES_IT = set("jalkapallo jääkiekko koripallo lentopallo salibandy uinti tanssi musiikki kuoro teatteri käsityö urheilu liikunta polkupyörä vuokra pesu kahvi suomi työ syntymäpäivä kesä talvi koulu");
/** Days, evenings and years take -na after sama, eräs, ensimmäinen; weeks and times take -lla. */
const ON_DAY = set("päivä ilta aamu vuosi yö maanantai tiistai keskiviikko torstai perjantai lauantai sunnuntai viikonloppu"), IN_WEEK = set("viikko hetki kerta matka");
const OUT_OF = /^(tarkistaa|katsoa|selvittää|kysellä|varmistaa|testata)$/;
const PLACES = set("oma sama muu toinen eräs uusi koko");
/** Past forms made by the plain rule from verbs that change: löyti, pyyti, ymmärti. */
const CHANGES: Readonly<Record<string, string>> = { löyt: "löys", pyyt: "pyys", huut: "huus", kielt: "kiels", rakent: "rakens", ymmärt: "ymmärs", lent: "lens", käänt: "kääns", siirt: "siirs", kiert: "kiers", tiet: "ties", halu: "halus", osat: "osas", korjas: "korjas", lähtt: "läht", tunt: "tuns", pyör: "pyör", työnt: "työns", kiit: "kiitt", piirt: "piirs", hoit: "hoit" };
const OWN: Readonly<Record<string, string>> = { minun: "ni", sinun: "si", meidän: "mme", teidän: "nne" };
const LAND = set("ukraina suomi ruotsi viro saksa puola espanja italia ranska englanti norja tanska helsinki turku espoo oulu lahti kuopio kiova pori kotka porvoo kerava lohja salo vaasa");
const PHRASE: Readonly<Record<string, string>> = { "eri mieli": "eri mieltä", "sama mieli": "samaa mieltä", "sama mieltä": "samaa mieltä", "eri mielessä": "eri mieltä", "samassa mielessä": "samaa mieltä", "ensimmäisessä tilassa": "ensi tilassa", "pidä sormet": "pidä peukkuja", "pitää sormet": "pitää peukkuja", "pitäkää sormet": "pitäkää peukkuja", "vaihdan mielen": "muutan mieltäni", "vaihdoin mielen": "muutin mieltäni", "vaihdoin mieltä": "muutin mieltäni", "vaihdoin mieleni": "muutin mieltäni", "minun mieleen": "mieleeni", "väärässä ajassa": "väärään aikaan", "millä viikonlopulla": "minä viikonloppuna", "millä päivällä": "minä päivänä", "missä päivässä": "minä päivänä" };
/** Verbs that put a thing somewhere, and those that want the whole of what follows. */
const PUTS = set("laittaa panna pistää liittää pakata asettaa kuulua");
const TAKES = set("ostaa vuokrata korjata syödä saada löytää murtaa varata tilata myydä avata sulkea tarjota lähettää tuoda viedä maksaa kirjoittaa täyttää allekirjoittaa unohtaa kadottaa hukata menettää hankkia valita rakentaa remontoida selittää järjestää keksiä perustaa leipoa keittää ottaa antaa peruuttaa perua siirtää palauttaa vaihtaa lainata tehdä hakea solmia julkaista toimittaa asentaa tarvita haluta");
const HOME: Readonly<Record<string, string>> = { kotissa: "kotona", kotilla: "kotona", kotona: "kotona", kotista: "kotoa", kotinen: "kotiin", kotille: "kotiin", eläkkeessä: "eläkkeellä", eläkeessä: "eläkkeellä", eläkeellä: "eläkkeellä" };

const asks = (w: string) => w + (/[aou]/.test(w) ? "ko" : "kö");

/** Before the words are looked up one by one: what only the neighbour explains. */
export function early(kit: Kit, i: number): void {
  makes(kit, i);
  const { t, lex, put, recast, seg, adverb } = kit, k = t[i]!, n = t[i + 1], p = t[i - 1], [from, to] = seg(i), before = t.slice(from, i), later = t.slice(i + 1, to + 1);
  const heads = before.some(x => some(x, r => r.cls === "verb" && /^(mennä|palata|tulla|lähteä|ajaa|viedä|tuoda|muuttaa)$/.test(r.lemma))), home = k.low === "kotissa" && heads ? "kotiin" : HOME[k.low]; if (home && home !== k.low) { const whose = p && near(p, k) && some(p, r => nominal(r) && /(gen|ine|ela|ade)$/.test(r.tag) && !verbish(r)) && !some(p, verbish); if (!whose || /^eläk/.test(k.low)) put(/^eläk/.test(k.low) ? "where" : "word-form", "form", k, k, cap(k, home), home); }
  const past = /^(.+?)(in|i|it|imme|itte|ivat)$/.exec(k.low), stem = past && CHANGES[past[1]!]; if (stem && !k.r.some(r => r.cls !== "verb") && !some(k, finite)) put("word-form", "form", k, k, cap(k, stem + past![2]!), lex.read(stem + "i").find(r => r.cls === "verb")?.lemma);
  if (k.low === "täyty" && !(p && some(p, r => r.cls === "neg"))) { const who = p && near(p, k) && some(p, r => nominal(r) && r.tag.endsWith("nom") && (r.cls === "pron" || person(r))) ? p : null, own = who?.r.find(r => r.tag.endsWith("nom")); put("necessity", "form", who ?? k, k, who && own ? `${recast(who, `${own.tag.slice(0, 2)}.gen`)} täytyy` : "täytyy", "täytyä"); }

  if (FIRST_HALF.has(k.low) && !k.cap && !(k.low === "ala" && p && some(p, r => r.cls === "neg")) && near(k, n) && every(n, nominal) && n!.r.some(r => r.cls === "noun") && !(k.low === "lisä" && !lex.hasWord(k.low + n!.r[0]!.lemma))) put("compound", "spelling", k, n!, k.text + n!.low, k.low);
  if (near(k, n) && every(k, r => noun(r) && !r.poss && /^(sg\.(gen|nom)|pl\.gen)$/.test(r.tag)) && n!.r.some(r => r.cls === "noun")) { const whole = lex.readCommon(k.low + n!.low).find(r => JOINED.has(r.lemma)); if (whole) put("compound", "spelling", k, n!, k.text + n!.low, whole.lemma); else if (NAMES_IT.has(k.r[0]!.lemma) && !(k.cap && !k.first) && !k.first && k.r[0]!.tag === "sg.nom" && every(n, r => noun(r) && /\.(ine|ela|ill|ade|abl|all)$/.test(r.tag)) && lex.readCommon(k.low + n!.low).some(r => r.cls === "noun") && before.some(x => some(x, finite)) && !(p && near(p, k) && some(p, r => nominal(r) && r.tag.endsWith("nom")))) put("compound", "spelling", k, n!, k.text + n!.low, k.low); }

  /* odotan sinun vastaus, tykkäsivät minun ruoka: the owner stands between the verb and its word */
  const v0 = every(k, verbish) ? k.r.find(r => r.cls === "verb")?.lemma ?? "" : "", ask = GOVERNS[v0]?.[1] ?? VERBS[v0]?.[1], own = near(k, n) && every(n, r => r.cls === "pron" && r.tag.endsWith(".gen")) ? OWN[n!.low] : undefined, x0 = own ? t[i + 2] : undefined;
  if (ask && own && x0 && near(n, x0) && every(x0, r => noun(r) && !r.poss && /\.(nom|gen)$/.test(r.tag) && !(PERSON.has(r.lemma) && v0 === "auttaa")) && (ends(x0) || CONJ.test(t[i + 3]?.low ?? "") || adverb(t[i + 3]))) put("government", "form", x0, x0, lex.possessed1(x0.r[0]!.lemma, `${x0.r[0]!.tag.slice(0, 2)}.${ask}`, own), v0);

  /* asumme kolmas kerroksessa, tulemme kaksi autolla, kahdeksan neljään */
  if (/^(kolmas|neljäs|viides|kuudes|seitsemäs|kahdeksas|yhdeksäs|kymmenes|oma|muu)$/.test(k.low) && near(k, n) && every(n, r => noun(r) && /^sg\.(ine|ela|ill|ade|abl|all|ess)$/.test(r.tag)) && !n!.r[0]!.poss) put("agree", "form", k, k, recast(k, n!.r[0]!.tag), n!.r[0]!.lemma);
  if (every(k, r => r.cls === "num" && r.tag === "sg.nom" && r.lemma !== "yksi") && near(k, n) && near(p, k)) {
    if (every(n, r => noun(r) && /^sg\.(ine|ela|ade|abl|all)$/.test(r.tag) && !TIME.has(r.lemma)) && ends(n) && every(p, verbish) && some(p, r => PERSONAL.test(r.tag))) put("agree", "form", k, k, recast(k, n!.r[0]!.tag), k.r[0]!.lemma);
    if (every(n, r => r.cls === "num" && r.tag === "sg.ill") && !/^(kello|klo)$/.test(p!.low)) put("clock", "form", k, k, recast(k, "sg.ela"), "kello");
  }
  if (k.low === "numeroa" && near(k, n) && /^\d+$/.test(n!.text) && p && every(p, r => noun(r))) put("government", "form", k, k, "numero", "numero");

  /* kolmannella kerroksessa, viikkoa ennen, kahden kerran, perjantaina mennessä */
  if (every(k, r => nominal(r) && /^sg\.(ine|ela|ade|abl|all|ill)$/.test(r.tag) && /^(ensimmäinen|toinen|kolmas|neljäs|viides|kuudes|seitsemäs|kahdeksas|yhdeksäs|kymmenes)$/.test(r.lemma)) && near(k, n) && every(n, r => noun(r) && /^sg\.(ine|ela|ade|abl|all|ill)$/.test(r.tag) && !TIME.has(r.lemma) && !r.poss) && n!.r[0]!.tag !== k.r[0]!.tag) put("agree", "form", k, k, recast(k, n!.r[0]!.tag), n!.r[0]!.lemma);
  if (k.low === "ennen" && ends(k) && before.some(x => some(x, r => /^past/.test(r.tag) || r.part === "nut")) && p && near(p, k) && some(p, r => TIME.has(r.lemma) && r.tag === "sg.par") && t[i - 2] && (some(t[i - 2], r => r.cls === "num") || /^(monta|pari|\d+)$/.test(t[i - 2]!.low))) put("adposition", "form", k, k, "sitten", "sitten");
  if (every(k, r => r.cls === "num" && r.tag === "sg.gen" && !/^(yksi|sata|tuhat|miljoona|miljardi)$/.test(r.lemma)) && near(k, n) && (n!.low === "kerran" && (ends(n) || every(t[i + 2], r => TIME.has(r.lemma))) || every(n, r => noun(r) && r.tag === "sg.par")) && !(near(n, t[i + 2]) && some(t[i + 2], r => r.tag.endsWith(".gen")))) { const a = recast(k, "sg.nom"); if (a) put("agree", "form", k, n!, n!.low === "kerran" ? `${a} kertaa` : `${a} ${n!.text}`, k.r[0]!.lemma); }
  if (k.low === "mennessä" && p && near(p, k) && every(p, r => noun(r) && !/\.(ill|par)$/.test(r.tag) && (TIME.has(r.lemma) || /kuu$/.test(r.lemma)))) put("adposition", "form", p, p, recast(p, "sg.ill"), "mennessä");
  if (every(k, r => /(tai|viikko)$/.test(r.lemma) && ON_DAY.has(r.lemma) && r.tag === "sg.ade") && !/^(viikolla)$/.test(k.low)) put("when", "form", k, k, recast(k, "sg.ess"), k.r[0]!.lemma);
  if (/^(kanssa|luona|luokse|takia|vuoksi|jälkeen|puolesta|lisäksi)$/.test(k.low) && p && near(p, k) && every(p, r => noun(r) && !r.poss && /\.(nom|par)$/.test(r.tag)) && near(t[i - 2], p) && every(t[i - 2], r => (r.cls === "adj" || r.cls === "pron" || r.cls === "noun" && ORDINAL.test(r.lemma)) && r.tag === p.r[0]!.tag)) { const c = `${p.r[0]!.tag.slice(0, 2)}.gen`, a = recast(t[i - 2]!, c), b = recast(p, c); if (a && b) put("adposition", "form", t[i - 2]!, p, `${a} ${b}`, k.low); }
  if (k.low === "muita" && near(k, n) && /^(kanssa|takia|vuoksi)$/.test(n!.low)) put("adposition", "form", k, k, "muiden", n!.low);
  if (/^(täytyykö|pitääkö|pitäisikö|täytyisikö|täytyikö|pitikö)$/.test(k.low) && near(k, n) && every(n, r => r.tag.endsWith(".nom") && (PRONOUN[r.lemma] !== undefined || person(r)))) put("necessity", "form", n!, n!, recast(n!, `${n!.r[0]!.tag.slice(0, 2)}.gen`), k.low.replace(/k[oö]$/, ""));
  if (/^kaikki$/i.test(k.low) && near(k, n) && every(n, r => noun(r) && /^pl\.(ade|all|abl|ine|ela|ill)$/.test(r.tag)) && !ends(n) && (k.first || i === from || some(p, finite))) { const c = lex.inflect("kaikki", n!.r[0]!.tag)[0]; if (c) put("agree", "form", k, k, cap(k, c), n!.r[0]!.lemma); }
  if (/^[abc][12]$/.test(k.low) && near(k, n) && every(n, r => r.lemma === "taso" || r.lemma === "todistus")) put("compound", "spelling", k, n!, `${k.text.toUpperCase()}-${n!.low}`, "taso");

  /* enemmän hyvä, en pääsi läpi */
  if (k.low === "enemmän" && near(k, n) && ends(n) && p && some(p, r => r.lemma === "olla")) { const a = n!.r.find(r => r.cls === "adj" && /^(sg|pl)\.(nom|par)$/.test(r.tag) && r.type !== 16), c = a && !/^(suuri|uusi)$/.test(a.lemma) && every(n, r => r.cls === "adj") ? lex.comparative(a.lemma) : null; if (c && a?.tag === "sg.nom") put("more", "form", k, n!, cap(k, c), a.lemma); }
  if (every(k, r => r.cls === "neg") && near(k, n) && every(n, r => r.cls === "verb" && !r.clitic) && some(n, r => /^past\.sg3$/.test(r.tag)) && !some(n, r => /neg$/.test(r.tag))) { const r = n!.r.find(x => x.tag === "past.sg3")!, plural = /^(emme|ette|eivät)/.test(k.low); put("negation", "form", n!, n!, lex.partNut(r.lemma, plural ? "pl.nom" : "sg.nom"), r.lemma); }

  /* set phrases */
  const two = n && near(k, n) ? `${k.low} ${n.low}` : "", said = PHRASE[two]; if (said && n) put("set-phrase", "form", k, n, cap(k, said), said);
  if (two === "toisella puolella" && k.first && (/^,/.test(n!.after) || some(t[i + 2], finite)) && !(t[i + 2] && some(t[i + 2], r => r.tag.endsWith(".par")))) put("set-phrase", "form", k, n!, cap(k, "toisaalta"), "toisaalta");
  if (k.low === "tosi" && ends(k) && p && /^(on|oli|ole)$/.test(p.low) && /^(se|tämä|ei|tuo)$/.test(t[i - 2]?.low ?? "")) put("predicate", "form", k, k, "totta", "tosi");

  /* suurempi mitä, liikaa kallis, kaikkein kallis */
  if (/(mpi|mmin|mmän|mpää|mpaa|mman|mmat|mmät)$/.test(k.low) && near(k, n) && n!.low === "mitä" && !before.some(x => /^(sitä|mitä)$/.test(x.low))) put("kuin", "spelling", n!, n!, "kuin");
  if (k.low === "liikaa" && near(k, n) && (every(n, r => r.cls === "adj" && r.tag.endsWith("nom")) || /^(paljon|vähän|usein|harvoin|aikaisin|myöhään|kauan)$/.test(n!.low) || /sti$/.test(n!.low))) put("very", "form", k, k, cap(k, "liian"), "liian");
  if (k.low === "kaikkein" && near(k, n)) { const a = n!.r.find(r => r.cls === "adj" && r.tag === "sg.nom" && r.type !== 16), s = a && !/(in|mpi)$/.test(n!.low) ? lex.superlative(a.lemma) : null; if (s) put("superlative", "form", n!, n!, s, a!.lemma); }

  /* samana viikossa, siinä tapauksella, omassa huone */
  const local = /^sg\.(ine|ela|ade|abl|all|ill|ess)$/, kt = k.r.find(r => local.test(r.tag) && (PLACES.has(r.lemma) || /^(tämä|se|tuo)$/.test(r.lemma) || ORDINAL.test(r.lemma) && r.lemma !== "itse"));
  if (kt && every(k, r => nominal(r) && r.tag === kt.tag) && near(k, n) && every(n, r => r.cls === "noun" && !r.poss && /^sg\./.test(r.tag)) && !n!.r.some(r => r.tag === kt.tag) && !n!.cap) {
    const what = n!.r[0]!, here = kt.tag.slice(3), there = what.tag.slice(3), both = ON_DAY.has(what.lemma) && here === "ess" ? "ess" : IN_WEEK.has(what.lemma) && /^(ess|ine|ade)$/.test(here) && /^(ess|ine|ade)$/.test(there) ? "ade" : what.lemma === "tapaus" && /^(ine|ade)$/.test(here) ? "ine" : "";
    if (both && /^(ess|ine|ade|nom|par|gen)$/.test(there)) { const a = recast(k, `sg.${both}`), b = recast(n!, `sg.${both}`); if (a && b) { if (a === k.text) put("agree", "form", n!, n!, b, what.lemma); else if (b === n!.text) put("agree", "form", k, k, a, what.lemma); else put("agree", "form", k, n!, `${a} ${b}`, what.lemma); } }
    else if (!both && here !== "ess" && there === "nom" && !/^(tämä|se|tuo)$/.test(kt.lemma) && !TIME.has(what.lemma)) put("agree", "form", n!, n!, recast(n!, `sg.${here}`), what.lemma);
  }

  if (/^(lähellä|vieressä|takana|edessä|vastapäätä)$/.test(k.low) && p && near(p, k) && every(p, r => noun(r) && r.tag === "sg.nom" && !r.poss) && near(t[i - 2], p) && every(t[i - 2], r => finite(r) && PERSONAL.test(r.tag) && /^(asua|työskennellä|olla|odottaa|istua|seisoa)$/.test(r.lemma))) put("adposition", "form", p, p, recast(p, k.low === "vastapäätä" ? "sg.par" : "sg.gen"), k.low);

  /* talo, mitkä: after a noun the link word is joka, unless someone asks or wonders */
  const link = JOKA[k.low];
  if (link && p && /^,\s+$/.test(p.after) && near(k, n) && every(p, r => noun(r) || r.cls === "adj" && !!r.poss) && !t.slice(Math.max(0, i - 9), i).some(x => some(x, r => WONDERS.test(r.lemma) || /^(kysymys|tieto|epäselvä|varma|esimerkki)$/.test(r.lemma)))) {
    const who = some(p, person) || some(p, r => /^(ihminen|nainen|mies|perhe|tyyppi|poika|tyttö)$/.test(r.lemma)), many = some(p, r => r.tag.startsWith("pl.")) || t.slice(Math.max(0, i - 4), i).some(x => some(x, r => r.cls === "num" && r.lemma !== "yksi") || /^(monta|pari|muutama|paljon)$/.test(x.low));
    if (/^(mitkä|ketkä)$/.test(k.low) ? many : k.low === "minkä" ? !many && !every(p, r => /^(kaikki|jokin|se|moni|muu|mikään|ainoa|paras)$/.test(r.lemma)) && !/^(kaikki|kaiken|kaikkea|jotain|jotakin|muuta|mitään|ainoa)$/.test(p.low) && !/^(vuoksi|takia|jälkeen|lisäksi|ansiosta|kanssa|johdosta|mukaan|perusteella|verran|seurauksena)$/.test(n!.low) && some(n, r => finite(r) && PERSONAL.test(r.tag) || r.cls === "pron" && r.tag.endsWith("nom")) : who) if (later.some(x => some(x, finite))) put("relative", "form", k, k, link, "joka");
  }
  if (k.low === "mikä" && p && /^,\s+$/.test(p.after) && near(k, n) && every(p, r => noun(r) && r.tag.startsWith("sg.")) && /^(sijaitsee|sijaitsi|maksaa|maksoi|kuuluu|toimii|löytyy|lähtee|alkaa|on|oli)$/.test(n!.low) && !t.slice(Math.max(0, i - 9), i).some(x => some(x, r => WONDERS.test(r.lemma)))) {
    const x = t[i + 3] && adverb(t[i + 2]) ? t[i + 3] : t[i + 2], q = near(n, t[i + 2]) ? kit.phrase(t[i + 2] === x ? i + 2 : i + 3) : null;
    if (!/^(on|oli)$/.test(n!.low) ? true : !!q && kit.inCase(q, "ine ade") && !kit.headIs(q, set("mieli tapaus hetki")) || !!x && near(n, x) && /^(lähellä|keskellä|vieressä|täällä|siellä)$/.test(x.low) || every(t[i + 2], r => r.tag === "sg.gen") && /^(lähellä|keskellä|vieressä|edessä|takana)$/.test(t[i + 3]?.low ?? "") || !!q && kit.inCase(q, "gen") && !!t[q.b + 1] && some(t[q.b + 1], r => /^sg\.(ine|ade)$/.test(r.tag))) put("relative", "form", k, k, "joka", "joka");
  }
}
const cap = (k: Tok, s: string) => /^[A-ZÅÄÖ]/.test(k.text) ? s[0]!.toUpperCase() + s.slice(1) : s;

/** pyytää, neuvoa, opettaa: who is asked and what they are asked to do. Runs first: other rules would see only half of it. */
export function makes(kit: Kit, i: number): void {
  const { t, put, phrase, turn, inCase, headIs, adverb, conj } = kit, k = t[i]!, n = t[i + 1];
  const verb = every(k, r => verbish(r) || r.part === "nut") || kit.acts(i) ? k.r.find(r => r.cls === "verb" && finite(r)) ?? k.r.find(r => r.cls === "verb") ?? k.r.find(r => r.part === "nut" && r.tag.endsWith("nom")) : undefined;
  const asks = /^(pyytää|neuvoa|auttaa|opettaa)$/.test(verb?.lemma ?? "") ? "ask" as const : "infinitive" as const;
  const skip = (j: number) => { let x = j; while (x < j + 3 && t[x] && adverb(t[x]) && near(t[x], t[x + 1])) x++; return x; };
  const inf = (x: Tok | undefined) => every(x, verbish) && x!.low !== "pitää" ? x!.r.find(r => r.tag === "inf1") : undefined, into = (l: string) => conj(l, "inf3.ill");
  /* --- pyytää jotakuta tekemään; neuvoa, auttaa, opettaa --- */
  if (verb && MAKES.has(verb.lemma) && near(k, n)) {
    const a = skip(i + 1), x = inf(t[a]);
    if (x && near(t[a - 1], t[a]) && !(verb.lemma === "pyytää" && /^(saada|päästä)$/.test(x.lemma)) && !(verb.lemma === "auttaa" && !finite(verb))) put(asks, "form", t[a]!, t[a]!, into(x.lemma), verb.lemma);
    const named = t[a], y0 = t[a + 1]; if (named?.cap && !named.first && !named.r.length && /[aä]$/.test(named.low) && near(named, y0) && inf(y0) && /^(pyytää|neuvoa|auttaa|opettaa|kehottaa)$/.test(verb.lemma)) put(asks, "form", y0!, y0!, into(inf(y0)!.lemma), verb.lemma);
    const q = phrase(near(t[a], t[a + 1]) && every(t[a], r => r.cls === "pron" && r.tag.endsWith(".gen") && PRONOUN[r.lemma] !== undefined) && some(t[a + 1], noun) ? a + 1 : a), whom = !!q && (headIs(q, PERSON) || q.head.some(r => person(r) || PRONOUN[r.lemma] !== undefined || r.lemma === "kaikki"));
    if (q && whom && near(t[q.b], t[q.b + 1])) {
      const b = skip(q.b + 1), y = t[b], v = near(t[b - 1], y) ? inf(y) ?? (inCase(q, "par") && !every(y, nominal) ? y!.r.find(r => r.tag === "inf1") : undefined) : undefined, w = every(y, r => r.tag === "inf3.ill" || r.part === "ma");
      if (v || w) { if (inCase(q, "abl all ela gen nom") && !(inCase(q, "gen nom") && /^(auttaa|kutsua|ohjata|pakottaa|innostaa|houkutella|motivoida|totuttaa)$/.test(verb.lemma)) && !(verb.lemma === "auttaa" && !inCase(q, "all"))) put("government", "form", t[q.a]!, t[q.b]!, turn(q, "par"), verb.lemma); if (v && !(verb.lemma === "auttaa" && inCase(q, "nom"))) put(asks, "form", y!, y!, into(v.lemma), verb.lemma); }
    }
  }
}

export function govern(kit: Kit, i: number): void {
  const { t, lex, text, put, recast, phrase, turn, inCase, alone, seg, adverb, headIs, conj } = kit;
  const k = t[i]!, n = t[i + 1], p = t[i - 1], [from, to] = seg(i), before = t.slice(from, i), later = t.slice(i + 1, to + 1);
  const stop = (j: number) => ends(t[j]) || CONJ.test(t[j + 1]?.low ?? "");
  const verb = !some(k, r => r.part === "va" && !verbish(r)) && (every(k, r => verbish(r) || r.part === "nut") || kit.acts(i)) ? k.r.find(r => r.cls === "verb" && finite(r)) ?? k.r.find(r => r.cls === "verb") ?? k.r.find(r => r.part === "nut" && r.tag.endsWith("nom")) : undefined, orders = some(k, r => /^imp/.test(r.tag)) && !some(p, r => r.cls === "neg");
  const skip = (j: number) => { let x = j; while (x < j + 3 && t[x] && adverb(t[x]) && near(t[x], t[x + 1])) x++; return x; };
  const inf = (x: Tok | undefined) => every(x, verbish) ? x!.r.find(r => r.tag === "inf1") : undefined;
  const into = (l: string) => conj(l, "inf3.ill"), plainNoun = (q: Phrase) => q.head.every(r => (r.cls === "noun" || r.cls === "pron") && !r.poss);
  const it = (j: number): Phrase | null => phrase(j) ?? (every(t[j], r => r.cls === "pron" && /^(tämä|se|tuo)$/.test(r.lemma)) && stop(j) ? { a: j, b: j, tags: t[j]!.r.map(r => r.tag), head: t[j]!.r } : null);
  const denied = before.some(x => some(x, r => r.cls === "neg"));

  if (/^(valmis|valmiita|valmiina)$/.test(k.low) && p && some(p, r => r.lemma === "olla" && PERSONAL.test(r.tag) || r.cls === "neg") && near(k, n)) { const a = skip(i + 1), v = inf(t[a]); if (v && near(t[a - 1], t[a])) put("infinitive", "form", t[a]!, t[a]!, into(v.lemma), "valmis"); }
  if (every(k, r => noun(r) && RIGHT_TO.has(r.lemma) && /^sg\.(nom|par|gen)$/.test(r.tag)) && near(k, n) && every(n, r => r.tag === "inf3.ill" || r.part === "ma") && some(n, r => r.tag === "inf3.ill") && before.some(x => some(x, r => finite(r) && /^(olla|saada|antaa)$/.test(r.lemma)))) { const v = n!.r.find(r => r.tag === "inf3.ill")!; put("infinitive", "form", n!, n!, conj(v.lemma, "inf1"), k.r[0]!.lemma); }

  /* --- kysyä joltakulta --- */
  if (verb?.lemma === "kysyä" && near(k, n)) {
    const q = phrase(skip(i + 1)), z = q && t[q.b + 1];
    if (q && plainNoun(q) && q.head.some(r => person(r) || PRONOUN[r.lemma] !== undefined) && (inCase(q, "gen") && /^,\s/.test(t[q.b]!.after) || inCase(q, "ela") && q.head.every(r => r.cls === "noun") && (/^,\s/.test(t[q.b]!.after) && !!z && !/^(joka|jotka|jonka|mutta|koska)$/.test(z.low)))) put("government", "form", t[q.a]!, t[q.b]!, turn(q, "abl"), "kysyä");
  }

  /* --- what a verb, a state asks for --- */
  if (verb && near(k, n)) {
    const need = VERBS[verb.lemma], q = it(skip(i + 1));
    if (q && plainNoun(q) && !headIs(q, TIME) && near(t[q.a - 1], t[q.a]) && alone(q)) {
      const right = need?.[1], held = right && t.slice(from, to + 1).some((x, z) => z + from !== q.b && some(x, r => nominal(r) && r.tag.endsWith(`.${right}`) && !TIME.has(r.lemma)) && !some(x, verbish));
      const who = q.head.some(r => person(r) || PRONOUN[r.lemma] !== undefined), safe = right === "par" ? inCase(q, "all") && who && !/^(ehdottaa|suositella|kehua|seurata|epäillä|odottaa|koskea|vertailla)$/.test(verb.lemma) || inCase(q, "ela") && /^(pelätä|rakastaa|harrastaa|kunnioittaa|arvostaa|auttaa|kuunnella)$/.test(verb.lemma) && stop(q.b) || inCase(q, "gen") && PART_OF.has(verb.lemma) && stop(q.b) && (PERSONAL.test(verb.tag) || verb.tag === "inf1") : true;
      if (need && right && !held && t[q.b]!.low !== "paikalle" && !(headIs(q, MONTH) && inCase(q, "ine")) && !(inCase(q, "ela") && q.head.some(r => r.cls === "pron")) && inCase(q, need[0]) && safe && !(inCase(q, "par") && right !== "par" && (some(t[q.a], r => r.cls === "word") || !stop(q.b))) && !(inCase(q, "gen") && right !== "par" && !stop(q.b)) && !(verb.lemma === "onnistua" && who) && !(verb.lemma === "osallistua" && inCase(q, "all") && q.head.some(r => /(kurssi|leiri|retki|matka|luento|tunti|vaellus)$/.test(r.lemma))) && !(inCase(q, "ela") && right === "ill" && /^(ilmoittautua|erikoistua|sairastua|osallistua)$/.test(verb.lemma) && who)
        && !(inCase(q, "all ade ine") && /^(keskittyä|tutustua|tottua|sopeutua|rakastua|sairastua|erikoistua|suhtautua)$/.test(verb.lemma) && !inCase(q, "all")) && !(inCase(q, "all") && who && right === "ela") && !(verb.lemma === "erota" && !inCase(q, "all ill")) && !(verb.lemma === "nauttia" && inCase(q, "par") && /^(alkoholi|viini|olut|ruoka|lounas|illallinen|kahvi|lääke|juoma|päivällinen|aamiainen)$/.test(q.head[0]!.lemma)) && !(near(t[q.b], t[q.b + 1]) && some(t[q.b + 1], r => r.tag.endsWith(".tra"))) && !(verb.lemma === "ilmoittautua" && inCase(q, "all") && who)) put("government", "form", t[q.a]!, t[q.b]!, turn(q, right), verb.lemma);
    }
    /* vertaili hinnat, koskee kaikki perheet: a nominative that cannot be the one who acts */
    const z = phrase(skip(i + 1)); if (z && PART_OF.has(verb.lemma) && inCase(z, "nom") && z.head.every(r => r.cls === "noun" && !r.poss) && !headIs(z, TIME) && !(verb.lemma === "kuunnella" && headIs(z, set("uutinen ohjelma laulu levy podcast viesti"))) && !orders && !verb.clitic && (stop(z.b) || t[z.b + 1]!.low === "eri" || every(t[z.b + 1], r => /\.(ine|ade)$/.test(r.tag))) && (before.some(x => some(x, r => nominal(r) && r.tag.endsWith("nom") && !TIME.has(r.lemma))) || PERSONAL.test(verb.tag) || verb.tag === "inf1") && !(verb.tag === "inf1" && before.some(x => /^(pitää|täytyy|pitäisi|täytyisi|on|oli)$/.test(x.low))) && !/^imp/.test(verb.tag)) put("government", "form", t[z.a]!, t[z.b]!, turn(z, "par"), verb.lemma);
    const w = phrase(skip(i + 1)); if (w && verb.lemma === "soittaa" && inCase(w, "gen") && stop(w.b) && w.head.every(r => r.cls === "noun" && !r.poss && person(r))) put("tell", "form", t[w.a]!, t[w.b]!, turn(w, "all"), "soittaa");
    if (w && !denied && inCase(w, "par") && w.tags.every(x => x === "sg.par") && w.head.some(r => WHOLE.has(r.lemma)) && /^(saada|löytää|ostaa|menettää|kadottaa|palauttaa|avata|sulkea|unohtaa|vuokrata|hukata)$/.test(verb.lemma) && /^past\.(sg|pl)[12]$/.test(verb.tag) && !later.some(x => /^(kun|monta)$/.test(x.low))) put("object", "form", t[w.a]!, t[w.b]!, turn(w, "gen"), verb.lemma);
    if (w && verb.lemma === "unohtaa" && inCase(w, "ela") && stop(w.b) && plainNoun(w) && !denied && w.head.every(r => r.cls === "noun")) put("object", "form", t[w.a]!, t[w.b]!, turn(w, w.tags.every(x => x.startsWith("pl")) ? "nom" : "gen"), "unohtaa");
    /* unohdin avaimet kotona, jätin puhelimen töissä */
    if (w && /^(unohtaa|jättää)$/.test(verb.lemma) && w.head.every(r => r.cls === "noun" && !person(r)) && near(t[w.b], t[w.b + 1]) && !headIs(w, TIME)) { const x = t[w.b + 1]!; if (/^(kotona|siellä|töissä)$/.test(x.low) && stop(w.b + 1)) put("where-to", "form", x, x, { kotona: "kotiin", siellä: "sinne", töissä: "töihin" }[x.low], verb.lemma); }
    if (w && verb.lemma === "ottaa" && inCase(w, "gen nom par") && headIs(w, set("päätös"))) put("set-phrase", "form", k, k, cap(k, conj("tehdä", verb.tag) ?? ""), "päätös");
    if (verb.lemma === "ottaa" && n!.low === "huomiossa") put("set-phrase", "form", n!, n!, "huomioon", "huomio");
  }
  /* lapset ovat nukkua, hän on töissä sairaalaan, isäni asuu Ukrainalla */
  if (verb?.lemma === "olla" && /^pres/.test(verb.tag) && near(k, n) && (PERSONAL.test(verb.tag) || before.some(x => some(x, r => /nom$/.test(r.tag) && (r.cls === "pron" && PRONOUN[r.lemma] !== undefined || r.cls === "noun" && person(r))))) && !before.some(x => some(x, r => r.tag.endsWith(".ade")))) { const a = skip(i + 1), v = inf(t[a]); if (v && near(t[a - 1], t[a]) && !/^(olla|saada)$/.test(v.lemma)) put("infinitive", "form", t[a]!, t[a]!, conj(v.lemma, "inf3.ine"), "olla"); }
  if (k.low === "töissä" && near(k, n) && before.some(x => some(x, r => r.lemma === "olla"))) { const q = phrase(i + 1); if (q && inCase(q, "ill") && q.head.every(r => kit.place(r)) && stop(q.b)) put("where", "form", t[q.a]!, t[q.b]!, turn(q, q.head.some(r => kit.onto(r.lemma)) ? "ade" : "ine"), "olla"); }
  if (k.cap && !k.first && every(k, r => LAND.has(r.lemma) && /^sg\.(ade|abl|all)$/.test(r.tag)) && before.some(x => every(x, verbish) && some(x, r => /^(asua|muuttaa|matkustaa|työskennellä|opiskella|käydä|syntyä|tulla|palata|lähteä|mennä)$/.test(r.lemma)))) { const c = k.r[0]!.tag.slice(3), into_ = c === "all" ? "ill" : c === "abl" ? "ela" : before.some(x => every(x, verbish) && some(x, r => /^(muuttaa|matkustaa|tulla|palata|lähteä|mennä)$/.test(r.lemma))) ? "ill" : "ine"; put(into_ === "ill" ? "where-to" : "where", "form", k, k, recast(k, `sg.${into_}`), k.r[0]!.lemma); }
  if (verb?.lemma === "tavata" && /^past\.(sg|pl)[12]$/.test(verb.tag) && near(k, n)) { const q = phrase(skip(i + 1)); if (q && inCase(q, "par") && q.tags.every(x => x === "sg.par") && q.head.some(person) && !headIs(q, set("isä äiti")) && stop(q.b)) put("object", "form", t[q.a]!, t[q.b]!, turn(q, "gen"), "tavata"); }
  if (/^(on|oli)$/.test(k.low) && p && near(p, k) && every(p, r => r.cls === "pron" && r.tag.endsWith(".ade")) && near(k, n)) { const x = t[skip(i + 1)]!; if (/^(hauska|mukava|kiva|ihana|tylsä)$/.test(x.low) && (stop(t.indexOf(x)) || adverb(t[t.indexOf(x) + 1]) || some(t[t.indexOf(x) + 1], r => /\.(ine|ade|ess)$/.test(r.tag)))) put("on-adjective", "form", x, x, recast(x, "sg.par"), x.low); }
  /* töissä on hauska kollegat; ostin uudet kenkä */
  if (every(k, r => r.cls === "adj" && r.tag === "sg.nom") && near(k, n) && every(n, r => noun(r) && r.tag === "pl.nom" && !r.poss) && p && /^(on|oli)$/.test(p.low) && near(p, k) && some(t[i - 2], r => /\.(ine|ade)$/.test(r.tag)) && stop(i + 1)) put("agree", "form", k, n!, `${recast(k, "pl.par")} ${recast(n!, "pl.par")}`, n!.r[0]!.lemma);
  if (every(k, r => r.cls === "adj" && r.tag === "pl.nom") && near(k, n) && every(n, r => noun(r) && r.tag === "sg.nom" && !r.poss) && stop(i + 1) && before.some(x => some(x, r => finite(r) && PERSONAL.test(r.tag)))) put("agree", "form", n!, n!, recast(n!, "pl.nom"), n!.r[0]!.lemma);
  /* emme pääse huomenna teatterissa, lähdin kaupassa; kirjat laitetaan repussa; jäädä eläkkeellä */
  const goes = verb && /^(mennä|lähteä|päästä|matkustaa|muuttaa|palata)$/.test(verb.lemma), puts = verb && PUTS.has(verb.lemma) && verb.lemma !== "kuulua";
  if ((goes || puts) && near(k, n)) {
    let j = i + 1; while (t[j] && j < i + 6 && near(t[j], t[j + 1]) && (adverb(t[j]) || every(t[j], r => TIME.has(r.lemma) && /\.(ess|ade)$/.test(r.tag)) || puts && every(t[j], r => (nominal(r) && /\.(nom|gen|par|acc)$/.test(r.tag))) && every(t[j + 1], r => noun(r) && /\.(ine|gen|ade)$/.test(r.tag) || r.cls === "adj"))) j++;
    const q = phrase(j); if (q && near(t[j - 1], t[j]) && inCase(q, puts ? "ine ade" : "ine") && q.head.every(r => r.cls === "noun" && !TIME.has(r.lemma) && !/^(juna|bussi|auto|lentokone|laiva|raitiovaunu|metro|kiire|tapaus|ryhmä|vaihe|kunto|tilanne|työ|osa|rauha|vuoro|kirje|seura)$/.test(r.lemma) && (puts ? /^(pöytä|reppu|laukku|kaappi|jääkaappi|hylly|laatikko|tasku|kassi|lattia|seinä|roskis|roskakori|viesti|hakemus|kansio|sähköposti|pussi|lautanen|liite|lomake)$/.test(r.lemma) : kit.place(r) || r.lemma === "teatteri")) && stop(q.b) && !(goes && before.some(x => some(x, r => /\.ill$/.test(r.tag) && r.cls === "noun")))) put("where-to", "form", t[q.a]!, t[q.b]!, turn(q, inCase(q, "ade") || q.head.some(r => kit.onto(r.lemma)) ? "all" : "ill"), verb!.lemma);
  }
  if (verb && /^(jäädä|lähteä|päästä|siirtyä)$/.test(verb.lemma) && near(k, n)) { let j = i + 1; while (t[j] && t[j]!.low !== "eläkkeellä" && j < i + 4 && near(t[j], t[j + 1])) j++; if (t[j]?.low === "eläkkeellä") put("where-to", "form", t[j]!, t[j]!, "eläkkeelle", verb.lemma); }
  if (k.low === "varaa" && near(k, n) && before.some(x => /^(on|ole|oli|ollut|olisi)$/.test(x.low))) { const q = it(i + 1); if (q && inCase(q, "ine ela all") && !headIs(q, PERSON) && stop(q.b)) put("government", "form", t[q.a]!, t[q.b]!, turn(q, "ill") ?? recast(t[q.a]!, "sg.ill"), "vara"); }
  if (verb?.lemma === "pitää" && finite(verb) && near(k, n) && before.some(x => some(x, r => r.tag.endsWith(".nom")))) { const a = skip(i + 1), x = t[a]; if (every(x, r => r.part === "minen" && /\.(nom|par)$/.test(r.tag)) && stop(a)) put("government", "form", x!, x!, recast(x!, "sg.ela"), "pitää"); }
  /* kutsuivat minua saunalle; lähettäkää minua lasku; puhuu vähän suomen; aloin uuden työn */
  if (verb?.lemma === "kutsua" && near(k, n) && every(n, r => r.cls === "pron" && r.tag.endsWith(".par") && PRONOUN[r.lemma] !== undefined) && near(n, t[i + 2]) && !denied && every(t[i + 2], r => /\.(all|ill)$/.test(r.tag)) && !some(p, r => r.cls === "neg")) { const a = lex.inflect(n!.r[0]!.lemma, `${n!.r[0]!.tag.slice(0, 2)}.acc`)[0]; if (a) put("object", "form", n!, n!, a, "kutsua"); }
  if (verb && /^(lähettää|antaa|näyttää|tuoda|ostaa)$/.test(verb.lemma) && near(k, n) && every(n, r => r.cls === "pron" && r.tag.endsWith(".par") && PRONOUN[r.lemma] !== undefined) && near(n, t[i + 2]) && every(t[i + 2], r => nominal(r) && /\.(nom|gen|par)$/.test(r.tag)) && t[i + 2]!.low !== "itseään") put("tell", "form", n!, n!, lex.inflect(n!.r[0]!.lemma, `${n!.r[0]!.tag.slice(0, 2)}.all`)[0], verb.lemma);
  if (verb && /^(puhua|osata|opiskella|ymmärtää|oppia|harjoitella)$/.test(verb.lemma) && near(k, n)) { const a = skip(i + 1), x = t[a]; if (every(x, r => LANGUAGE.has(r.lemma) && r.tag === "sg.gen") && stop(a) && near(t[a - 1], x)) put("government", "form", x!, x!, recast(x!, "sg.par"), verb.lemma); }
  if (verb?.lemma === "alkaa" && every(k, verbish) && (PERSONAL.test(verb.tag) || verb.tag === "inf1" && before.some(x => some(x, r => finite(r) && PERSONAL.test(r.tag)))) && near(k, n)) { const q = phrase(i + 1); if (q && inCase(q, "gen nom par") && q.head.every(r => r.cls === "noun") && !headIs(q, TIME) && (stop(q.b) || adverb(t[q.b + 1]) || some(t[q.b + 1], r => TIME.has(r.lemma)))) put("word-choice", "form", k, k, cap(k, verb.tag === "inf1" ? "aloittaa" : conj("aloittaa", verb.tag) ?? ""), "aloittaa"); }
  /* ostin verkkokaupasta pesukone, tarjoan sinulle lounas: what is taken stands further on */
  if (verb && TAKES.has(verb.lemma) && (PERSONAL.test(verb.tag) || verb.tag === "inf1" && before.some(x => some(x, r => finite(r) && PERSONAL.test(r.tag)))) && !orders && near(k, n) && !denied && !before.some(x => /^(pitää|täytyy|pitäisi|täytyisi|on|oli)$/.test(x.low))) {
    let j = i + 1; while (t[j] && j < i + 6 && !t[j]!.first && !/[,;:]/.test(t[j - 1]!.after) && (/^\d/.test(t[j]!.text) || adverb(t[j]) || every(t[j], r => nominal(r) && /\.(all|abl|ine|ela|ade|ess)$/.test(r.tag)) || every(t[j], r => MONTH.has(r.lemma)))) j++;
    const q = phrase(j);
    if (q && q.tags.every(x => x === "sg.nom") && every(t[q.b], r => noun(r) && !r.poss && !TIME.has(r.lemma) && !MASS.has(r.lemma) && !person(r)) && !t[q.b]!.cap && !/[,;:]/.test(t[q.a - 1]!.after) && (stop(q.b) || every(t[q.b + 1], r => nominal(r) && /\.(all|abl|ine|ela|ade|ess|ill)$/.test(r.tag)))) put("object", "form", t[q.a]!, t[q.b]!, turn(q, "gen"), verb.lemma);
  }
  const st = STATES.find(x => x[0].test(k.low));
  if (st && near(k, n) && before.some(x => some(x, r => r.lemma === "olla" || /^(tulla|tuntua|näyttää)$/.test(r.lemma)))) {
    const q = it(skip(i + 1));
    if (q && plainNoun(q) && !(inCase(q, "par") && k.r.some(r => r.tag.endsWith(".par"))) && !(inCase(q, "gen") && q.head.some(r => r.cls === "pron")) && inCase(q, st[1]) && !headIs(q, TIME) && (inCase(q, "all ill") ? !(inCase(q, "all") && /kiitolli/.test(k.low) && q.head.some(r => person(r) || PRONOUN[r.lemma] !== undefined)) : stop(q.b)) && !later.some(x => some(x, r => nominal(r) && r.tag.endsWith(`.${st[2]}`))) && !some(t[q.b + 1], r => !!r.part)) put("government", "form", t[q.a]!, t[q.b]!, turn(q, st[2]), st[3]);
  }
  if (k.low === "mieltä" && p?.low === "samaa" && near(k, n) && every(n, r => r.cls === "pron" && r.tag.endsWith(".all") && PRONOUN[r.lemma] !== undefined)) { const r = n!.r[0]!, own = { "minä": "ni", "sinä": "si", "hän": "an", "me": "mme", "te": "nne", "he": "an" }[r.lemma]!; put("government", "form", n!, n!, `${lex.inflect(r.lemma, `${r.tag.slice(0, 2)}.gen`)[0]} kanssa${own}`, "mieltä"); }

  /* --- where to, where --- */
  if (verb && near(k, n) && n) {
    const go = INTO[n.low], at = BEING_AT[n.low], y = t[i + 2], act = finite(verb) || /^(inf1|imp|inf3\.ill|pres\.neg|past)/.test(verb.tag) || verb.part === "nut";
    if (go && act && GOES.has(verb.lemma) && !(/^(viedä|tuoda)$/.test(verb.lemma) && !/^(ulkona|kotona|sisällä)$/.test(n.low)) && !(verb.lemma === "tulla" && /^(ulkona|lähellä|siellä|kotona)$/.test(n.low) && !PERSONAL.test(verb.tag) && verb.tag !== "inf1") && !(verb.lemma === "matkustaa" && /^(täällä|siellä|tuolla)$/.test(n.low)) && !(verb.lemma === "mennä" && !PERSONAL.test(verb.tag) && !/^inf/.test(verb.tag) && !/^ulkona$/.test(n.low)) && !(near(n, y) && every(y, r => noun(r) && /\.(ine|ade)$/.test(r.tag))) && !(n.low === "lähellä" && near(n, y))) put("where-to", "form", n, n, go, verb.lemma);
    if (at && act && STAYS.has(verb.lemma) && verb.tag !== "inf3.ill" && !later.slice(0, 5).some(x => some(x, r => !!r.part || /^inf3/.test(r.tag))) && !/^(päin|asti|saakka|menossa|tulossa|matkalla)$/.test(y?.low ?? "") && !(verb.lemma === "käydä" && !/^(kotiin|sinne|tänne)$/.test(n.low)) && !(verb.lemma === "istua" && /^(sisään|ulos)$/.test(n.low)) && !before.some(x => some(x, r => GOES.has(r.lemma) && r.cls === "verb")) && !(verb.lemma === "olla" && !(ends(n) || PERSONAL.test(verb.tag)))) put("where", "form", n, n, at, verb.lemma);
    if (n.low === "mukana" && /^(ottaa|tulla|lähteä)$/.test(verb.lemma) && (verb.lemma === "ottaa" || /^inf1|^imp|^cond/.test(verb.tag)) && !near(n, y)) put("where-to", "form", n, n, "mukaan", verb.lemma);
    if (n.low === "töihin" && verb.lemma === "olla" && finite(verb) && (ends(n) || some(y, r => TIME.has(r.lemma)) || /^(tänään|huomenna|nyt|joka|taas)$/.test(y?.low ?? ""))) put("where", "form", n, n, "töissä", "olla");
  }

  /* --- minulla nyt flunssa, mielestäni hyvä idea: nothing says «is» --- */
  if (k.first && near(k, n)) {
    let e = i; while (t[e + 1] && !t[e + 1]!.first) e++;
    const all = t.slice(i, e + 1), silent = !t.slice(i, to + 1).some(x => some(x, verbish)) && all.length > 2;
    if (silent && /^(minulla|sinulla|hänellä|meillä|teillä|heillä)$/.test(k.low)) { const q = phrase(skip(i + 1)); if (q && inCase(q, "nom par") && q.head.every(r => r.cls === "noun")) put("copula", "form", k, k, `${k.text} on`, "olla"); }
    if (silent && /^(minusta|mielestäni)$/.test(k.low)) { const a = skip(i + 1), x = t[a]; if (every(x, r => r.cls === "adj" && /^sg\.(nom|par)$/.test(r.tag))) put("copula", "form", k, k, `${k.text} on`, "olla"); }
  }

  /* --- esimies täytyy: whoever must stands in the genitive --- */
  if (/^(täytyy|täytyi|täytyisi|pitäisi|pitää|piti)(kö)?$/.test(k.low) && near(k, n)) {
    const a = skip(i + 1), v = inf(t[a]), y = t[a + 1], who = !/kö$/.test(k.low) && p && near(p, k) && every(p, r => r.cls === "noun" && /^(sg|pl)\.nom$/.test(r.tag) && person(r)) ? p : null;
    if (who && v && near(t[a - 1], t[a]) && !before.slice(0, -1).some(x => some(x, r => r.tag.endsWith(".gen"))) && (/^(tulla|mennä|lähteä|soittaa|olla|muistaa|opiskella|odottaa|nukkua|levätä|vastata|osallistua|ilmoittaa|käydä|työskennellä)$/.test(v.lemma) || near(t[a], y) && some(y, r => nominal(r) && /(nom|par)$/.test(r.tag)))) { const r = who.r[0]!; put("necessity", "form", who, who, recast(who, `${r.tag.slice(0, 2)}.gen`), k.low); }
  }

  /* --- who acts and how many: jokainen saavat, jotka käy, suurin osa ovat --- */
  if (k.low === "jotka" && near(k, n) && every(n, r => verbish(r)) && some(n, r => r.cls === "verb" && /\.sg3$/.test(r.tag) && !MODAL.has(r.lemma) && !r.clitic) && (some(p, person) || some(p, r => /^(ihminen|perhe|nuori|vanhus|aikuinen|kissa|koira)$/.test(r.lemma)) || some(n, r => /^(asua|käydä|toimia|sijaita|lähteä|tulla|mennä|maksaa|alkaa|kestää|olla)$/.test(r.lemma)))) { const r = n!.r.find(x => /\.sg3$/.test(x.tag))!; put("person", "form", n!, n!, conj(r.lemma, r.tag.replace("sg3", "pl3")), r.lemma); }
  if (/^(jokainen|moni|kukaan|joku|kumpikin)$/.test(k.low) && (k.first || i === from || CONJ.test(p?.low ?? ""))) {
    const own = near(k, n) && every(n, r => r.cls === "noun" && /^(sg|pl)\.nom$/.test(r.tag)) ? n! : null, v = t[skip(own ? i + 2 : i + 1)];
    if (v && every(v, r => verbish(r) || r.part === "va") && some(v, r => /\.pl3$/.test(r.tag))) { const r = v.r.find(x => /\.pl3$/.test(x.tag))!; put("person", "form", v, v, conj(r.lemma, r.tag.replace("pl3", "sg3")), r.lemma); if (own && every(own, r => r.tag === "pl.nom")) put("agree", "form", own, own, recast(own, "sg.nom"), own.r[0]!.lemma); }
  }
  if (k.low === "osa" && /^(suurin|iso)$/.test(p?.low ?? "") && (p!.first || t.indexOf(p!) === from)) { const a = near(k, n) && some(n, r => r.tag === "pl.ela") ? i + 2 : i + 1, v = t[a]; if (v && every(v, verbish) && some(v, r => /\.pl3$/.test(r.tag))) { const r = v.r.find(x => /\.pl3$/.test(x.tag))!; put("person", "form", v, v, conj(r.lemma, r.tag.replace("pl3", "sg3")), r.lemma); } }
  if (/^(kaikki|monet|useat|jotkut|molemmat)$/.test(k.low) && i === from && near(k, n)) { const own = every(n, r => noun(r) && r.tag === "pl.nom"), v = own ? t[i + 2] : k.low === "kaikki" ? undefined : n; if (v && near(t[t.indexOf(v) - 1], v) && every(v, verbish) && some(v, r => r.cls === "verb" && /\.sg3$/.test(r.tag) && !MODAL.has(r.lemma)) && !later.some(x => some(x, r => r.cls === "pron" && r.tag === "sg.nom"))) { const r = v.r.find(x => /\.sg3$/.test(x.tag))!; put("person", "form", v, v, conj(r.lemma, r.tag.replace("sg3", "pl3")), r.lemma); } }

  /* --- liikaa ihmiset, lisää työntekijät --- */
  if (/^(liikaa|lisää|enemmän|vähemmän|tarpeeksi|riittävästi|paljon|vähän)$/.test(k.low) && near(k, n) && before.some(x => some(x, r => finite(r) || r.tag === "inf1")) && !before.some(x => /^(yhtä|sitä)$/.test(x.low))) { const q = phrase(i + 1); if (q && q.head.every(r => r.cls === "noun" && !r.poss) && inCase(q, "nom") && stop(q.b) && !(/^(paljon|vähän)$/.test(k.low) && q.a < q.b && q.tags.every(x => x === "sg.nom")) && !later.some(x => some(x, finite))) put("much", "form", t[q.a]!, t[q.b]!, turn(q, "par"), k.low); }

  /* --- link words --- */
  if (k.low === "sekä" && near(k, n) && (k.first || every(p, verbish) && some(p, finite)) && !later.some(x => x.low === "että") && !/\bettä\b/.test(text.slice(k.end, k.end + 160).split(/[.!?]/)[0]!)) { const q = phrase(i + 1), a = q && t[q.b + 1], w = q && a?.low === "ja" && near(t[q.b], a) ? phrase(q.b + 2) : null; if (q && a && w && w.tags.some(x => q.tags.some(y => x.slice(3) === y.slice(3))) && !(near(t[w.b], t[w.b + 1]) && /^(ja|sekä)$/.test(t[w.b + 1]!.low))) put("word-choice", "form", a, a, "että", "sekä"); }
  if (k.low === "mutta" && /,\s+$/.test(p?.after ?? "") && near(k, n)) {
    const [a, b] = seg(i - 1), first = t.slice(a, Math.min(b, i - 1) + 1), not = first.find(x => some(x, r => r.cls === "neg")), rest = t.slice(i + 1, to + 1).filter(x => x !== k);
    if (not && rest.length > 0 && rest.length < 5 && ends(t[to]) && !rest.some(x => every(x, r => verbish(r) || !!r.part) || /^(kyllä|muuten|silti|onneksi|melkein|vain|ehkä|kuitenkin|valitettavasti|toki|nyt|jo)$/.test(x.low) || !x.r.length)) {
      const q = phrase(i + 1), said = first.at(-1); if (q && q.b === to && some(said, r => nominal(r) && q.tags.some(y => y.slice(3) === r.tag.slice(3)))) put("word-choice", "form", k, k, "vaan", "vaan");
    }
    if (/^myös$/.test(n!.low) && not && first.some(x => /^(vain|ainoastaan|pelkästään)$/.test(x.low))) put("word-choice", "form", k, k, "vaan", "vaan");
  }

  /* --- en ole varma, jos ehdin: an indirect question --- */
  if (k.low === "jos" && p && /^,\s+$/.test(p.after) && near(k, n)) {
    const main = t.slice(seg(i - 1)[0], i), asks_ = main.slice(-3).some(x => some(x, r => r.cls === "verb" && OUT_OF.test(r.lemma))) || main.some(x => some(x, r => r.cls === "neg")) && p.low === "varma";
    if (asks_) { const m = later.findIndex(x => every(x, verbish) && some(x, finite)), v = later[m]; if (v && m === 0) put("indirect", "form", k, v, asks(v.low), "jos"); else if (v && m <= 3) put("indirect", "form", k, v, `${asks(v.low)} ${text.slice(n!.start, later[m - 1]!.end)}`, "jos"); }
  }

  /* --- times and places in words --- */
  if (/^(kello|klo)$/.test(k.low) && near(k, n) && every(n, r => r.cls === "num" && r.tag === "sg.ade") && !(near(n, t[i + 2]) && some(t[i + 2], r => /\.ade$/.test(r.tag)))) put("clock", "form", n!, n!, recast(n!, "sg.abl"), "kello");
  if (/^(takana|takaisin)$/.test(k.low) && p && near(p, k) && some(p, r => TIME.has(r.lemma) && r.tag === "sg.par") && t[i - 2] && (some(t[i - 2], r => r.cls === "num") || /^(monta|pari|\d+)$/.test(t[i - 2]!.low))) put("adposition", "form", k, k, "sitten", "sitten");
}
