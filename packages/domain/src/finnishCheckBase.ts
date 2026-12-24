/** What the rules of «Розбір тексту» share: the kinds of findings, the words of a text, and the closed word lists. */
import type { FinnishLexicon, Reading } from "./finnishLexicon.ts";

import type { CheckFinding, CheckLayer, CheckRule } from "./textCheckNotes.ts";

export interface Tok { text: string; low: string; start: number; end: number; first: boolean; gap: string; after: string; r: readonly Reading[]; cap: boolean }

export const set = (s: string): ReadonlySet<string> => new Set(s.trim().split(/\s+/));
export const WORD = /[A-Za-zÀ-ÖØ-öø-ž]+(?:['’:-][A-Za-zÀ-ÖØ-öø-ž]+)*|\d+(?:[.,:]\d+)*/g;

/* ---------- tokens ---------- */
export function tokens(text: string, lex: FinnishLexicon): Tok[] {
  const out: Tok[] = [];
  let end = 0;
  for (const m of text.matchAll(WORD)) {
    const gap = text.slice(end, m.index), t = m[0], prev = out.at(-1);
    const first = !prev || /[.!?…]\s*["»”)]?\s+|\n|^\s*[-–•]\s/.test(gap) && !(/^\.\s*[–-]?\s*$/.test(gap) && !(/^\d/.test(prev.text) && /^[A-ZÅÄÖ]/.test(t)) && /^\d[\d.:]*$|^(esim|klo|kpl|puh|os|n|huom|lat|ven|myöh|vrt|mm|nk|ns|mm|ym|tms|jne|krt|nro)$/i.test(prev.text));
    if (prev) prev.after = gap;
    out.push({ text: t, low: t.toLowerCase(), start: m.index, end: m.index + t.length, first, gap, after: "", r: /^\d/.test(t) ? [] : !first && /^[A-ZÅÄÖŠŽ]/.test(t) && lex.readCommon(t).some(x => lex.names.has(x.lemma)) ? lex.readCommon(t).filter(x => lex.names.has(x.lemma)) : !first && /^[A-ZÅÄÖŠŽ]/.test(t) && lex.isPerson(t) ? lex.readCommon(t).filter(x => x.cls === "noun") : lex.readCommon(t), cap: /^[A-ZÅÄÖŠŽ]/.test(t) });
    end = m.index + t.length;
  }
  if (out.length) out.at(-1)!.after = text.slice(end);
  return out;
}
export const nominal = (r: Reading) => /^(sg|pl)\.\w+$/.test(r.tag) && r.cls !== "verb";
export const finite = (r: Reading) => (r.cls === "verb" || r.cls === "neg") && /^(pres|past|cond)\.(sg|pl)\d$/.test(r.tag);
export const every = (t: Tok | undefined, p: (r: Reading) => boolean): boolean => !!t && t.r.length > 0 && t.r.every(p);
export const some = (t: Tok | undefined, p: (r: Reading) => boolean): boolean => !!t && t.r.some(p);
export const lemmaIs = (t: Tok | undefined, l: ReadonlySet<string> | string): boolean => some(t, r => typeof l === "string" ? r.lemma === l : l.has(r.lemma));
export const cased = (...c: string[]) => (r: Reading) => c.includes(r.tag.slice(3)) && nominal(r);
export const near = (a: Tok | undefined, b: Tok | undefined): boolean => !!a && !!b && /^\s+$/.test(a.after) && !b.first;
export const ends = (t: Tok | undefined): boolean => !t || /[.,;:!?)\n…]/.test(t.after) || t.after === "";
export const like = (from: string, to: string): string => /^[A-ZÅÄÖ]/.test(from) ? to[0]!.toUpperCase() + to.slice(1) : to;

/* ---------- closed lists ---------- */
/** How long, or how long before: odotan hetken, viikkoa ennen kurssia. */
export const SPAN = set("hetki sekunti minuutti tunti päivä viikko kuukausi vuosi");
export const TIME = set("viikko tunti hetki päivä vuosi minuutti kuukausi kerta aika ilta aamu yö kesä talvi syksy kevät viikonloppu vuorokausi sekunti maanantai tiistai keskiviikko torstai perjantai lauantai sunnuntai metri kilometri euro aamupäivä iltapäivä vuosi arkipäivä joulu");
export const WEEKDAY = set("maanantai tiistai keskiviikko torstai perjantai lauantai sunnuntai");
export const MONTH = set("tammikuu helmikuu maaliskuu huhtikuu toukokuu kesäkuu heinäkuu elokuu syyskuu lokakuu marraskuu joulukuu");
export const PRONOUN: Readonly<Record<string, string>> = { minä: "sg1", sinä: "sg2", hän: "sg3", me: "pl1", te: "pl2", he: "pl3" };
export const INF1 = set("voida haluta osata aikoa yrittää jaksaa uskaltaa täytyä kannattaa taitaa tahtoa viitsiä");
export const INF3 = set("mennä lähteä ruveta oppia pystyä joutua päästä suostua kyetä jäädä");
export const LANGUAGE = set("suomi ruotsi englanti saksa ranska espanja italia venäjä ukraina viro kiina japani unkari turkki norja tanska puola");
/** Places one is «on»: torilla, asemalla. The first list never takes -ssa for the place itself. */
export const ONLY_ONTO = set("maaseutu tori kirpputori lentokenttä pysäkki bussipysäkki rautatieasema linja-autoasema huoltoasema parkkipaikka uimaranta leirintäalue työmaa");
export const ONTO = set("tori kirpputori asema lentokenttä ranta kurssi loma matka lääkäri hammaslääkäri tunti kylä mökki luento bussipysäkki pysäkki piha katu työmaa vastaanotto terveysasema huoltoasema rautatieasema linja-autoasema parkkipaikka kassa lounas kahvi illallinen päivällinen retki uimaranta leirintäalue maaseutu tampere vantaa rovaniemi seinäjoki riihimäki hyvinkää järvenpää venäjä kirkkonummi raahe nurmijärvi imatra kangasala siilinjärvi");
export const OUTER_TOWNS = set("tampere vantaa rovaniemi seinäjoki riihimäki hyvinkää järvenpää venäjä kirkkonummi raahe nurmijärvi imatra kangasala siilinjärvi");
export const INNER = set("kauppa koulu työ kirjasto pankki posti kaupunki maa metsä kahvila ravintola sairaala apteekki toimisto virasto kerrostalo talo asunto keskusta puisto museo teatteri uimahalli kuntosali kirkko hotelli yliopisto päiväkoti ulkomaa satama tehdas ruokakauppa leipomo elokuvateatteri helsinki espoo turku oulu lahti kuopio pori joensuu suomi ruotsi viro kiova tallinna saksa puola vaasa jyväskylä lappeenranta hämeenlinna juhla konsertti kokous tapaaminen");
export const GOING = set("mennä lähteä matkustaa muuttaa palata"), BEING = set("asua työskennellä opiskella"), BUYING = set("ostaa hakea lainata");
export const WITH_GENITIVE = set("kanssa jälkeen luona luokse luo vieressä viereen vierestä edessä eteen takana taakse alla päällä päälle aikana takia vuoksi ansiosta avulla puolesta sijasta sijaan välissä ulkopuolella sisäpuolella yläpuolella alapuolella ympärillä ympärille johdosta perässä varrella varrelle keskellä kautta läpi");
export const POST = set([...WITH_GENITIVE].join(" ") + " mukaan ohella lisäksi yli ali kesken kohdalla osalta myötä vastapäätä lähellä jäljessä perusteella välityksellä toimesta verran ajan sisällä aikaan mukaisesti ulkopuolelta kautta suhteen kera päästä päähän tavoin tapaan johdolla varalta keskelle reunalla reunassa alle alta väliin välillä edestä takaa kuluttua");
export const ADVERB = set("hyvin vähän vielä jo nyt ihan aivan tosi todella oikein liian melko aika varsin kovin täysin erittäin yllättäen heti pian taas usein joskus aina myös vain kyllä ehkä sitten vasta juuri kaikki eniten mieluiten varmasti viimeistään viikoittain päivittäin");
export const FREE = set("alla päällä edessä takana ympärillä keskellä läpi yli ali perässä välissä luo");     // also stand alone or before their word
export const PARTITIVE_BEFORE = set("ennen ilman kohti"), PARTITIVE_AFTER = set("pitkin varten kohtaan");
export type Need = readonly [wrong: string, right: string];
/** What a verb asks of its word: the cases that are marked and the case to write. */
export const GOVERNS: Readonly<Record<string, Need>> = {
  tykätä: ["nom gen par all ill", "ela"], nauttia: ["nom gen par", "ela"], kiinnostua: ["nom gen par ill all", "ela"], huolehtia: ["nom gen par", "ela"], riippua: ["nom gen par ade ill", "ela"], haaveilla: ["nom gen par", "ela"], unelmoida: ["nom gen par", "ela"], johtua: ["nom gen par", "ela"], keskustella: ["nom gen par", "ela"], innostua: ["nom gen par ill", "ela"], toipua: ["nom gen par", "ela"],
  odottaa: ["nom gen all", "par"], kuunnella: ["nom gen", "par"], katsella: ["nom gen", "par"], harjoitella: ["nom gen", "par"], vastustaa: ["nom gen", "par"], etsiä: ["nom", "par"], auttaa: ["nom gen all", "par"], rakastaa: ["nom gen", "par"], harrastaa: ["nom gen", "par"], opiskella: ["nom gen", "par"], pelätä: ["nom gen ela", "par"], vihata: ["nom gen", "par"], kaivata: ["nom gen", "par"], arvostaa: ["nom gen", "par"], häiritä: ["nom gen all", "par"], onnitella: ["nom gen all", "par"], kiittää: ["nom gen all", "par"], tavoitella: ["nom gen", "par"], ajatella: ["nom", "par"], käyttää: ["nom gen", "par"], tarvita: ["ela", "par"], opettaa: ["nom", "par"], seurata: ["nom gen", "par"],
  soittaa: ["ill", "all"], vastata: ["nom gen par", "ill"], vilkuttaa: ["nom gen par", "all"], hymyillä: ["nom gen par", "all"],
  tutustua: ["nom gen par ela all", "ill"], osallistua: ["nom gen par ine", "ill"], keskittyä: ["nom gen par all", "ill"], tottua: ["nom gen par all", "ill"], luottaa: ["nom gen par all", "ill"], rakastua: ["nom gen par", "ill"], tyytyä: ["nom gen par", "ill"], kuulua: ["gen", "ill"], ilmoittautua: ["nom gen par", "ill"],
  valmistua: ["nom gen", "tra"], ryhtyä: ["nom gen", "tra"],
};
/** The one who is told, asked or given something. */
export const TO_PERSON: Readonly<Record<string, Need>> = { kertoa: ["par", "all"], sanoa: ["par", "all"], antaa: ["par ill", "all"], lähettää: ["ill", "all"], kirjoittaa: ["par", "all"], kysyä: ["all", "abl"], ostaa: ["ill", "all"] };
export const HAS_OBJECT = set("ostaa nähdä syödä juoda saada löytää tuntea ymmärtää lukea tehdä ottaa omistaa myydä maksaa kirjoittaa kuulla tavata unohtaa muistaa täyttää lähettää tuoda viedä avata sulkea hakea varata tilata vuokrata korjata pestä siivota aloittaa lopettaa vaihtaa antaa perua palauttaa hankkia menettää kadottaa valita laittaa panna keittää leipoa hoitaa uusia allekirjoittaa tulostaa ladata lainata haluta tarvita");
export const COPULA = set("olla tulla tuntua näyttää jäädä pysyä vaikuttaa");
export const MASS = set("aika raha työ vesi ruoka apu tieto melu liikenne kahvi maito tee leipä liha juusto lumi tekeminen musiikki energia voima vapaa-aika kokemus tila stressi sokeri suola voi riisi mehu kala kana jauho jauhot bensa olut viini jäätelö suklaa salaatti keitto puuro öljy kerma hunaja hillo jogurtti");
export const MEASURE = set("kilo litra desilitra gramma lasi kuppi paketti pala pussi purkki pullo viipale tölkki lusikallinen lautasellinen laatikko");
export const STATE = set("flunssa kuume nälkä jano kiire yskä nuha krapula migreeni päänsärky loma syntymäpäivä vapaapäivä allergia diabetes ikävä vuosipäivä palaveri kokous");
export const PERSON = set("ystävä kaveri äiti isä poika tytär sisko veli mies vaimo lääkäri opettaja naapuri pomo esimies kollega lapsi mummo ukki vanhemmat vanhempi isäntä isännöitsijä asiakas johtaja hoitaja tyttö nainen poliisi täti setä serkku työkaveri isoäiti isoisä anoppi vieras potilas minä sinä hän me te he");
export const ORDINAL = /^(ensimmäinen|toinen|kolmas|neljäs|viides|muu|sama|millainen|sellainen|tällainen|kumpi|kumpikin|molemmat|oma|itse|täysi|koko)$/;
export const INSTRUMENT = set("piano kitara viulu huilu rumpu rummut haitari kantele trumpetti saksofoni");
export const STOP_BEFORE_CLAUSE = set("ilman ja mutta tai sekä vaan eli niin silloin vain aina varsinkin etenkin myös kuin että heti vasta sen jopa paitsi siis eikä sillä vaikka juuri kunnes siitä sitten koska kun jos enkä joten ihan vaikkakin sille sitä siihen yhtä samalla samoin ennen jälkeen sellainen sellaista toisin sekin");
export const CLAUSE_WORD = set("että koska jotta vaikka kun jos"), RELATIVE = set("jonka jossa josta johon jolla jolta jolle jota jotka joiden joita joissa joista joihin joilla joille");
export const ASKING = set("missä mistä mihin minne milloin miten miksi mitä mikä kuka kenen kuinka paljonko montako mille millä millainen millaista");
export const CONJ = /^(ja|tai|sekä|mutta|vaan|eli|että|jotta|koska|kun|kuin|jos|vaikka|joten|kunnes|eikä|enkä|sillä|niin|jotta)$/;
export const ADAPTED = set("väsynyt innostunut kiinnostunut tyytynyt pettynyt rakastunut hermostunut masentunut suuttunut järkyttynyt");


/** Words that go together: adjectives and their noun, with the cases all of them can be in. */
export interface Phrase { a: number; b: number; tags: string[]; head: readonly Reading[] }
/** What checkFinnish lends to the rules in finnishCheckPatterns.ts. */
export interface Kit {
  t: readonly Tok[]; lex: FinnishLexicon; text: string;
  put(rule: CheckRule, layer: CheckLayer, a: Tok, b: Tok, fix: string | null | undefined, lemma?: string, sure?: boolean): void;
  recast(k: Tok, tag: string, p?: (r: Reading) => boolean): string | undefined;
  phrase(i: number): Phrase | null; turn(p: Phrase, case_: string, number?: string): string | undefined;
  inCase(p: Phrase, cases: string): boolean; alone(p: Phrase): boolean; next(i: number, places?: boolean): number;
  seg(i: number): [number, number]; adverb(k: Tok | undefined): boolean; headIs(p: Phrase, l: ReadonlySet<string>): boolean;
  conj(lemma: string, tag: string): string | undefined; onto(lemma: string): boolean; place(r: Reading): boolean; acts(i: number): boolean;
}
