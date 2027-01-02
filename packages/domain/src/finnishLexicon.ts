/**
 * Reading a Finnish word form (LEARN-11): which word it is, in which form, with which possessive ending and clitic — and, for a
 * form that does not exist, which existing form was probably meant. Runs on the device over two open word lists
 * (knowledge/dictionaries/fi) and the inflection rules of finnishForms.ts; no model, no network.
 *
 * A reading is a possibility, not a verdict: «kuusi» is a spruce and six. Rules built on it must hold for every reading.
 */
import { adjectiveDerived, isBack, NEGATION, nominalForms, toWeak, verbForms, verbNominals, type NominalTag, type PartKind, type VerbTag } from "./finnishForms.ts";

export type WordClass = "noun" | "adj" | "verb" | "part" | "pron" | "num" | "neg" | "word";
export interface Reading {
  lemma: string; cls: WordClass; type: number;
  /** «sg.ine», «pres.sg1», … ; "" for words that are not inflected. */
  tag: string;
  poss?: string; clitic?: string;
  part?: PartKind;
  /** put together from two words here, not found as one word in the list */
  guess?: true;
}
export interface FormGuess { form: string; lemma: string; tag: string; cost: number; naive: boolean }
export interface FinnishWordData { words: string; common: string; adjectives: string; added: string; names: string; people: string; given: string }

/** The part that stays the same in words whose own superlative or stem changes earlier than in others: kaunein, lyhin, rankaisen. */
const EARLY_CHANGE: Readonly<Record<string, string>> = { kaunis: "kaun", lyhyt: "lyh", rangaista: "ran", vavista: "va" };
interface Entry { lemma: string; prefix: string; base: string; type: number; grade: string; cls: WordClass; root: string }

const POSSESSIVE = ["ni", "si", "nsa", "nsä", "mme", "nne"];
const CLITICS = ["kin", "kaan", "kään", "ko", "kö", "han", "hän", "pa", "pä"];
const MODIFIERS = new Set("ala ylä esi epä jälki etu taka ulko sisä keski lähi yli ali pää puoli suur pien nuoriso uus vara vasta viime ensi jatko kesken lisä loppu alku pika sala yhteis erikois moni yksi kaksi kolmi neli monen usean koko itse eri täys vaja huippu mini maksi super etä bio eko info auto kauko digi live valko puna alkeis uima bio mini kylmä kuuma kuiva syys".split(" "));

const SHORT_LAST = new Set("työ tie maa puu ero osa ala apu etu ikä jää koe kuu sää työt ovi olo".split(" "));

type Row = readonly [string, string];          // tag, forms
const PRONOUNS: Readonly<Record<string, readonly Row[]>> = {
  minä: [["sg.nom", "minä"], ["sg.gen", "minun"], ["sg.acc", "minut"], ["sg.par", "minua"], ["sg.ine", "minussa"], ["sg.ela", "minusta"], ["sg.ill", "minuun"], ["sg.ade", "minulla"], ["sg.abl", "minulta"], ["sg.all", "minulle"], ["sg.ess", "minuna"], ["sg.tra", "minuksi"]],
  sinä: [["sg.nom", "sinä"], ["sg.gen", "sinun"], ["sg.acc", "sinut"], ["sg.par", "sinua"], ["sg.ine", "sinussa"], ["sg.ela", "sinusta"], ["sg.ill", "sinuun"], ["sg.ade", "sinulla"], ["sg.abl", "sinulta"], ["sg.all", "sinulle"], ["sg.ess", "sinuna"], ["sg.tra", "sinuksi"]],
  hän: [["sg.nom", "hän"], ["sg.gen", "hänen"], ["sg.acc", "hänet"], ["sg.par", "häntä"], ["sg.ine", "hänessä"], ["sg.ela", "hänestä"], ["sg.ill", "häneen"], ["sg.ade", "hänellä"], ["sg.abl", "häneltä"], ["sg.all", "hänelle"], ["sg.ess", "hänenä"], ["sg.tra", "häneksi"]],
  me: [["pl.nom", "me"], ["pl.gen", "meidän"], ["pl.acc", "meidät"], ["pl.par", "meitä"], ["pl.ine", "meissä"], ["pl.ela", "meistä"], ["pl.ill", "meihin"], ["pl.ade", "meillä"], ["pl.abl", "meiltä"], ["pl.all", "meille"], ["pl.ess", "meinä"], ["pl.tra", "meiksi"]],
  te: [["pl.nom", "te"], ["pl.gen", "teidän"], ["pl.acc", "teidät"], ["pl.par", "teitä"], ["pl.ine", "teissä"], ["pl.ela", "teistä"], ["pl.ill", "teihin"], ["pl.ade", "teillä"], ["pl.abl", "teiltä"], ["pl.all", "teille"], ["pl.ess", "teinä"], ["pl.tra", "teiksi"]],
  he: [["pl.nom", "he"], ["pl.gen", "heidän"], ["pl.acc", "heidät"], ["pl.par", "heitä"], ["pl.ine", "heissä"], ["pl.ela", "heistä"], ["pl.ill", "heihin"], ["pl.ade", "heillä"], ["pl.abl", "heiltä"], ["pl.all", "heille"], ["pl.ess", "heinä"], ["pl.tra", "heiksi"]],
  tämä: [["sg.nom", "tämä"], ["sg.gen", "tämän"], ["sg.par", "tätä"], ["sg.ine", "tässä"], ["sg.ela", "tästä"], ["sg.ill", "tähän"], ["sg.ade", "tällä"], ["sg.abl", "tältä"], ["sg.all", "tälle"], ["sg.ess", "tänä"], ["sg.tra", "täksi"]],
  nämä: [["pl.nom", "nämä"], ["pl.gen", "näiden näitten"], ["pl.par", "näitä"], ["pl.ine", "näissä"], ["pl.ela", "näistä"], ["pl.ill", "näihin"], ["pl.ade", "näillä"], ["pl.abl", "näiltä"], ["pl.all", "näille"], ["pl.ess", "näinä"], ["pl.tra", "näiksi"]],
  tuo: [["sg.nom", "tuo"], ["sg.gen", "tuon"], ["sg.par", "tuota"], ["sg.ine", "tuossa"], ["sg.ela", "tuosta"], ["sg.ill", "tuohon"], ["sg.ade", "tuolla"], ["sg.abl", "tuolta"], ["sg.all", "tuolle"], ["sg.ess", "tuona"], ["sg.tra", "tuoksi"]],
  nuo: [["pl.nom", "nuo"], ["pl.gen", "noiden noitten"], ["pl.par", "noita"], ["pl.ine", "noissa"], ["pl.ela", "noista"], ["pl.ill", "noihin"], ["pl.ade", "noilla"], ["pl.abl", "noilta"], ["pl.all", "noille"], ["pl.ess", "noina"], ["pl.tra", "noiksi"]],
  se: [["sg.nom", "se"], ["sg.gen", "sen"], ["sg.par", "sitä"], ["sg.ine", "siinä"], ["sg.ela", "siitä"], ["sg.ill", "siihen"], ["sg.ade", "sillä"], ["sg.abl", "siltä"], ["sg.all", "sille"], ["sg.ess", "sinä"], ["sg.tra", "siksi"]],
  ne: [["pl.nom", "ne"], ["pl.gen", "niiden niitten"], ["pl.par", "niitä"], ["pl.ine", "niissä"], ["pl.ela", "niistä"], ["pl.ill", "niihin"], ["pl.ade", "niillä"], ["pl.abl", "niiltä"], ["pl.all", "niille"], ["pl.ess", "niinä"], ["pl.tra", "niiksi"]],
  joka: [["sg.nom", "joka"], ["sg.gen", "jonka"], ["sg.par", "jota"], ["sg.ine", "jossa"], ["sg.ela", "josta"], ["sg.ill", "johon"], ["sg.ade", "jolla"], ["sg.abl", "jolta"], ["sg.all", "jolle"], ["sg.ess", "jona"], ["sg.tra", "joksi"],
    ["pl.nom", "jotka"], ["pl.gen", "joiden joitten"], ["pl.par", "joita"], ["pl.ine", "joissa"], ["pl.ela", "joista"], ["pl.ill", "joihin"], ["pl.ade", "joilla"], ["pl.abl", "joilta"], ["pl.all", "joille"], ["pl.ess", "joina"], ["pl.tra", "joiksi"]],
  mikä: [["sg.nom", "mikä"], ["sg.gen", "minkä"], ["sg.par", "mitä"], ["sg.ine", "missä"], ["sg.ela", "mistä"], ["sg.ill", "mihin"], ["sg.ade", "millä"], ["sg.abl", "miltä"], ["sg.all", "mille"], ["sg.ess", "minä"], ["sg.tra", "miksi"], ["pl.nom", "mitkä"]],
  kuka: [["sg.nom", "kuka"], ["sg.gen", "kenen"], ["sg.acc", "kenet"], ["sg.par", "ketä"], ["sg.ine", "kenessä"], ["sg.ela", "kenestä"], ["sg.ill", "keneen kehen"], ["sg.ade", "kenellä"], ["sg.abl", "keneltä"], ["sg.all", "kenelle"], ["sg.tra", "keneksi"], ["pl.nom", "ketkä"], ["pl.gen", "keiden keitten"], ["pl.par", "keitä"], ["pl.ade", "keillä"], ["pl.all", "keille"]],
  joku: [["sg.nom", "joku"], ["sg.gen", "jonkun"], ["sg.par", "jotakuta"], ["sg.ela", "jostakusta"], ["sg.ill", "johonkuhun"], ["sg.ade", "jollakulla"], ["sg.all", "jollekulle"], ["pl.nom", "jotkut"], ["pl.gen", "joidenkuiden"], ["pl.par", "joitakuita"], ["pl.ade", "joillakuilla"], ["pl.all", "joillekuille"]],
  jokin: [["sg.nom", "jokin"], ["sg.gen", "jonkin"], ["sg.par", "jotakin jotain"], ["sg.ine", "jossakin jossain"], ["sg.ela", "jostakin jostain"], ["sg.ill", "johonkin"], ["sg.ade", "jollakin jollain"], ["sg.abl", "joltakin joltain"], ["sg.all", "jollekin"], ["sg.ess", "jonakin jonain"], ["sg.tra", "joksikin"],
    ["pl.nom", "jotkin"], ["pl.gen", "joidenkin"], ["pl.par", "joitakin joitain"], ["pl.ine", "joissakin joissain"], ["pl.ela", "joistakin joistain"], ["pl.ill", "joihinkin"], ["pl.ade", "joillakin joillain"], ["pl.all", "joillekin"]],
  kukaan: [["sg.nom", "kukaan"], ["sg.gen", "kenenkään"], ["sg.par", "ketään"], ["sg.ela", "kenestäkään"], ["sg.ill", "keneenkään kehenkään"], ["sg.ade", "kenelläkään"], ["sg.abl", "keneltäkään"], ["sg.all", "kenellekään"], ["pl.nom", "ketkään"]],
  mikään: [["sg.nom", "mikään"], ["sg.gen", "minkään"], ["sg.par", "mitään"], ["sg.ine", "missään"], ["sg.ela", "mistään"], ["sg.ill", "mihinkään"], ["sg.ade", "millään"], ["sg.abl", "miltään"], ["sg.all", "millekään"], ["pl.nom", "mitkään"]],
  itse: [["sg.nom", "itse"], ["sg.gen", "itsen"], ["sg.par", "itseä"], ["sg.ine", "itsessä"], ["sg.ela", "itsestä"], ["sg.ill", "itseen"], ["sg.ade", "itsellä"], ["sg.abl", "itseltä"], ["sg.all", "itselle"], ["poss", "itse"]],
  toinen: [["sg.gen", "toisen"], ["sg.par", "toista"], ["sg.all", "toiselle"], ["poss", "toise"], ["pl.poss", "toiste"]],
  moni: [["sg.nom", "moni"], ["sg.gen", "monen"], ["sg.par", "monta"], ["sg.ine", "monessa"], ["sg.ela", "monesta"], ["sg.ill", "moneen"], ["sg.ade", "monella"], ["sg.abl", "monelta"], ["sg.all", "monelle"], ["sg.ess", "monena"], ["pl.nom", "monet"], ["pl.gen", "monien"], ["pl.par", "monia"], ["pl.ine", "monissa"], ["pl.ela", "monista"], ["pl.ill", "moniin"], ["pl.ade", "monilla"], ["pl.abl", "monilta"], ["pl.all", "monille"], ["pl.ess", "monina"]],
};
/** Whole words outside the lists: numerals with a special stem and a few short function words. */
const NUMERALS: Readonly<Record<string, readonly Row[]>> = {
  kaksi: [["sg.nom", "kaksi"]], seitsemän: [["sg.nom", "seitsemän"], ["sg.gen", "seitsemän"], ["sg.par", "seitsemää"], ["sg.ine", "seitsemässä"], ["sg.ela", "seitsemästä"], ["sg.ill", "seitsemään"], ["sg.ade", "seitsemällä"], ["sg.abl", "seitsemältä"], ["sg.all", "seitsemälle"], ["sg.ess", "seitsemänä"], ["sg.tra", "seitsemäksi"]],
  kahdeksan: [["sg.nom", "kahdeksan"], ["sg.gen", "kahdeksan"], ["sg.par", "kahdeksaa"], ["sg.ine", "kahdeksassa"], ["sg.ela", "kahdeksasta"], ["sg.ill", "kahdeksaan"], ["sg.ade", "kahdeksalla"], ["sg.abl", "kahdeksalta"], ["sg.all", "kahdeksalle"], ["sg.ess", "kahdeksana"], ["sg.tra", "kahdeksaksi"]],
  yhdeksän: [["sg.nom", "yhdeksän"], ["sg.gen", "yhdeksän"], ["sg.par", "yhdeksää"], ["sg.ine", "yhdeksässä"], ["sg.ela", "yhdeksästä"], ["sg.ill", "yhdeksään"], ["sg.ade", "yhdeksällä"], ["sg.abl", "yhdeksältä"], ["sg.all", "yhdeksälle"], ["sg.ess", "yhdeksänä"], ["sg.tra", "yhdeksäksi"]],
  kymmenen: [["sg.nom", "kymmenen"], ["sg.gen", "kymmenen"], ["sg.par", "kymmentä"], ["sg.ine", "kymmenessä"], ["sg.ela", "kymmenestä"], ["sg.ill", "kymmeneen"], ["sg.ade", "kymmenellä"], ["sg.abl", "kymmeneltä"], ["sg.all", "kymmenelle"], ["sg.tra", "kymmeneksi"], ["pl.nom", "kymmenet"], ["pl.par", "kymmeniä"], ["pl.gen", "kymmenien"]],
};
const NUMERAL_LEMMAS = new Set("yksi kaksi kolme neljä viisi kuusi seitsemän kahdeksan yhdeksän kymmenen sata tuhat miljoona".split(" "));
const SMALL_WORDS = "livenä vähäsen määrin poikin huom omaatuntoa omantunnon keskenään keskenämme keskenänne peräisin sikin sokin ja tai sekä mutta vaan eli sillä että jottet jotteivat jotta koska kun kuin jos vaikka joten jolloin ennen kuten ettei ettemme ettette etteivät etten ettet jottei jottemme jotten jolleivät ellei ellen elleivät mutten muttei muttemme miksei vaikkei eikä enkä etkä emmekä ettekä eivätkä älä äläkä älkää älkääkä älkäämme älköön älköönkä älkööt kyllä niin näin noin myös vain ihan aivan liian melko hyvin tosi todella erittäin aika esim esimerkiksi ynnä muun muassa eri joka viime ensi koko pikku avoinna etänä kauaa hei moi terve kiitos ole anteeksi terveisin terveisiä ps klo kpl eur noin per alle yli km cm mm kg jne ns nk krs puh os nro krt min tms ym mm engl kyseessä kyseeseen toimesta puoltapäivää puoltayötä uutenavuotena vanhassakaupungissa vanhaankaupunkiin vanhankaupungin vanhastakaupungista vanhaakaupunkia kuukausittain viikoittain".split(" ");
const SMALL = new Set(SMALL_WORDS);
/** Common in speech and in messages between friends: never an error, but not the form of a letter to an office. */
export const SPOKEN: Readonly<Record<string, string>> = {
  ens: "ensi", täys: "täynnä", kuinkas: "kuinka", teiän: "teidän", meiän: "meidän", tärkeetä: "tärkeää", oikeen: "oikein",
  mä: "minä", sä: "sinä", mun: "minun", sun: "sinun", mua: "minua", sua: "sinua", mulla: "minulla", sulla: "sinulla", mulle: "minulle", sulle: "sinulle", multa: "minulta", sulta: "sinulta", musta: "minusta", susta: "sinusta",
  tossa: "tuossa", tosta: "tuosta", tolla: "tuolla", tolle: "tuolle", tohon: "tuohon", tota: "tuota", ton: "tuon", tän: "tämän", nois: "noissa", siel: "siellä", siin: "siinä", siit: "siitä", tääl: "täällä", täält: "täältä", sielt: "sieltä", meil: "meillä", teil: "teillä", mis: "missä", ite: "itse", itte: "itse", tarvii: "tarvitsee", tarvin: "tarvitsen", tarvi: "tarvitse", tarviin: "tarvitsen", tarviit: "tarvitset", tarviiko: "tarvitseeko", tarviitko: "tarvitsetko", tarvitko: "tarvitsetko", sut: "sinut", rupee: "rupeaa", lähen: "lähden", tehään: "tehdään", nähään: "nähdään", semmosta: "semmoista", sellasta: "sellaista", sellasen: "sellaisen", emmä: "en minä", mitäs: "mitä",
  haluisin: "haluaisin", haluisit: "haluaisit", haluis: "haluaisi", haluisi: "haluaisi", haluisimme: "haluaisimme",
  oon: "olen", oot: "olet", ootko: "oletko", oo: "ole", tuu: "tule", tuun: "tulen", tuut: "tulet", meen: "menen", meet: "menet", mee: "mene", tää: "tämä", toi: "tuo", noi: "nuo", nää: "nämä", tänne: "tänne", sit: "sitten", et: "että", kans: "kanssa", tos: "tuossa", täs: "tässä",
  yks: "yksi", kaks: "kaksi", viis: "viisi", kuus: "kuusi", kyl: "kyllä", mut: "mutta", ku: "kun", vaik: "vaikka", niinku: "niin kuin", semmonen: "semmoinen", tommonen: "tuommoinen", tollanen: "tuollainen", sellanen: "sellainen", millanen: "millainen", jotku: "jotkut", oisko: "olisiko", ois: "olisi", oisin: "olisin", kiva: "kiva",
};

const DIGIT_FORMS = new Map<string, string>();
for (const [tag, forms] of [
  ["sg.nom", "yksi kaksi kolme neljä viisi kuusi seitsemän kahdeksan yhdeksän kymmenen sata tuhat"], ["sg.gen", "yhden kahden kolmen neljän viiden kuuden seitsemän kahdeksan yhdeksän kymmenen sadan tuhannen"],
  ["sg.par", "yhtä kahta kolmea neljää viittä kuutta seitsemää kahdeksaa yhdeksää kymmentä sataa tuhatta"], ["sg.ine", "yhdessä kahdessa kolmessa neljässä viidessä kuudessa seitsemässä kahdeksassa yhdeksässä kymmenessä sadassa tuhannessa"],
  ["sg.ela", "yhdestä kahdesta kolmesta neljästä viidestä kuudesta seitsemästä kahdeksasta yhdeksästä kymmenestä sadasta tuhannesta"], ["sg.ill", "yhteen kahteen kolmeen neljään viiteen kuuteen seitsemään kahdeksaan yhdeksään kymmeneen sataan tuhanteen"],
  ["sg.ade", "yhdellä kahdella kolmella neljällä viidellä kuudella seitsemällä kahdeksalla yhdeksällä kymmenellä sadalla tuhannella"], ["sg.abl", "yhdeltä kahdelta kolmelta neljältä viideltä kuudelta seitsemältä kahdeksalta yhdeksältä kymmeneltä sadalta tuhannelta"],
  ["sg.all", "yhdelle kahdelle kolmelle neljälle viidelle kuudelle seitsemälle kahdeksalle yhdeksälle kymmenelle sadalle tuhannelle"], ["sg.tra", "yhdeksi kahdeksi kolmeksi neljäksi viideksi kuudeksi seitsemäksi kahdeksaksi yhdeksäksi kymmeneksi sadaksi tuhanneksi"],
] as const) for (const f of forms.split(" ")) if (!DIGIT_FORMS.has(f)) DIGIT_FORMS.set(f, tag);
/** kaksikymmentäviisi, viiteentoista, satakolmekymmentä: numerals written as one word. */
function numeralChain(w: string): Reading[] {
  const cut = (rest: string): string[] | null => {
    if (!rest) return [];
    if (rest.startsWith("toista")) { const t = cut(rest.slice(6)); if (t) return ["toista", ...t]; }
    for (const k of DIGIT_FORMS.keys()) if (rest.startsWith(k)) { const t = cut(rest.slice(k.length)); if (t) return [k, ...t]; }
    return null;
  };
  const parts = cut(w);
  return parts && parts.length > 1 && DIGIT_FORMS.has(parts[0]!) ? [{ lemma: w, cls: "num", type: 0, tag: DIGIT_FORMS.get(parts[0]!)! }] : [];
}

const norm = (s: string): string => s.replace(/[äå]/g, "a").replace(/ö/g, "o").replace(/y/g, "u");
/** The written form of a word as it sounds in relaxed speech: ollu → ollut, vois → voisi, kauheen → kauhean, esimerkiks → esimerkiksi. */
export function writtenForm(word: string, known: (w: string) => boolean): string | null {
  const w = word.toLowerCase(), own = SPOKEN[w], a = isBack(w) ? "a" : "ä";
  if (own) return own === w ? null : own;
  const tries = [/eesti$/.test(w) ? `${w.slice(0, -5)}easti` : "", /ee(ssa|ssä|sta|stä|lla|llä|lta|ltä|lle|na|nä|ksi)$/.test(w) ? w.replace(/ee(\p{L}+)$/u, `e${a}$1`) : "", /eet[aä]$/.test(w) ? `${w.slice(0, -3)}${a}${a}` : "", /n[uy]$/.test(w) || /(ss|ll|rr)[uy]$/.test(w) ? `${w}t` : "", /is$/.test(w) ? `${w}i` : "", /ks$/.test(w) ? `${w}i` : "", /(oo|ee|ii|uu|yy|öö)[nt]?$/.test(w) ? w.replace(/([oeiuyö])\1([nt]?)$/, (_, v: string, e: string) => `${v}${a}${e}`) : "",
    /(ii|aa|ää|ee)$/.test(w) ? `${w}n` : "", /nen$/.test(w) ? w.replace(/([aäouyö])nen$/, "$1inen") : "", ...[...w.matchAll(/[aou](?=(?:nen|sen|sta|set|sia|sella|selta|selle|seen|sesti|semmin|sempi|sin)$)|o(?=tt[aei]|ll[aeio])/g)].map(m => `${w.slice(0, m.index + 1)}i${w.slice(m.index + 1)}`)];
  return tries.find(t => t && known(t)) ?? null;
}
/** What one letter written for another costs; every pair is worked out once. */
const PAIRS = new Float64Array(65536).fill(-1);
function pair(x: string, y: string): number {
  if (x === y) return 0;
  const at = x.charCodeAt(0) * 256 + y.charCodeAt(0), had = PAIRS[at];                 // letters outside Latin-1 have no place in the table
  if (had !== undefined && had >= 0 && y < "\u0100") return had;
  const xy = x + y, cost = norm(x) === norm(y) ? 0.3
    : "tdt".includes(xy) || "kgk".includes(xy) || "pvp".includes(xy) ? 0.55
    : "mnm".includes(xy) || "bpb".includes(xy) || "cks".includes(x) && "cks".includes(y) || "ae".includes(x) && "ae".includes(y) ? 0.8
    : "eie".includes(xy) ? 0.5 : 1;
  if (at < 65536 && y < "\u0100") PAIRS[at] = cost;
  return cost;
}
/** Weighted distance of two spellings: dots, a doubled letter and the consonants that alternate cost little; stops above `max`. */
export function spellingDistance(a: string, b: string, max: number): number {
  const n = a.length, m = b.length;
  if (Math.abs(n - m) > max / 0.4) return Infinity;
  let prev2: number[] = [], prev = Array.from({ length: m + 1 }, (_, j) => j);
  for (let j = 1; j <= m; j++) prev[j] = prev[j - 1]! + 1;
  for (let i = 1; i <= n; i++) {
    const cur = [prev[0]! + 1];
    let low = cur[0]!;
    for (let j = 1; j <= m; j++) {
      const x = a[i - 1]!, y = b[j - 1]!;
      const del = prev[j]! + (x === a[i - 2] || x === a[i] ? 0.4 : x === "h" ? 0.8 : 1);
      const ins = cur[j - 1]! + (y === b[j - 2] || y === b[j] ? 0.4 : y === "h" ? 0.8 : y === "j" && b[j - 2] === "i" ? 0.15 : 1);
      let d = Math.min(prev[j - 1]! + pair(x, y), del, ins);
      if (i > 1 && j > 1 && x === b[j - 2] && a[i - 2] === y) d = Math.min(d, prev2[j - 2]! + 0.8);
      cur[j] = d; if (d < low) low = d;
    }
    if (low > max) return Infinity;
    prev2 = prev; prev = cur;
  }
  return prev[m]!;
}

const parse = (s: string): [string, [number, string][]][] => s.split("|").map(r => {
  const i = r.lastIndexOf(" "), t = r.slice(i + 1).split(",").map((x): [number, string] => { const m = /^(\d+)([A-Z]?)$/.exec(x)!; return [Number(m[1]), m[2]!]; });
  return [r.slice(0, i), t];
});
const NOT_INFLECTED = 99;
/** «puhelimin» is a form in the tables, but only these are met; the rest are learners' «puhelimin» for «puhelimen». */
const INSTRUCTIVE = new Set("käsin jaloin silmin korvin suin päin sanoin kerroin kerran ajoin varoin voimin toimin tavoin puolin paikoin osin aikoin öin päivin illoin aamuin mielin sormin hampain kasvoin hartioin rinnoin varpain askelin syin perustein keinoin ehdoin hinnoin tiedoin taidoin toivein terveisin tervehdyksin kyynelin valmiuksin kustannuksin välein pienin suurin piirtein isoin omin paljain kaksin kolmin nelin viisin joukoin parvin ryhmin luvuin numeroin kirjaimin värein kuvin esimerkein säännöin tuloksin edellytyksin rajoin arvoin varusin seurauksin poikkeuksin hyvin huonoin samoin muin eri kovin täysin avoimin yhteisin uusin vanhoin pitkin lyhyin monin harvoin useimmin".split(" "));

export class FinnishLexicon {
  private readonly types = new Map<string, [number, string][]>();
  private readonly buckets = new Map<string, Entry[]>();
  private readonly fixed = new Map<string, Reading[]>();
  private readonly finite = new Map<Entry, Map<string, string[]>>();
  private readonly nominals = new Map<Entry, Map<string, Reading[]>>();
  private readonly cache = new Map<string, readonly Reading[]>();
  private readonly guesses = new Map<string, FormGuess[]>();
  private ranked: Map<string, { e: Entry; first: string; head: string }[]> | null = null;
  /** «uusin säännöin»: real forms that learners hardly use; known when nothing else explains the word. */
  private readonly instructive = new Set<string>();
  private closed: Map<string, [string, Reading[]][]> | null = null;
  private readonly adjectives: ReadonlySet<string>;
  readonly rank = new Map<string, number>();
  readonly names = new Set<string>();
  private readonly plurals: string[] = [];
  private readonly derived = new Set<string>();
  /** First names and surnames met in the treebanks: known as names, without forms. */
  private readonly people: ReadonlySet<string>;
  readonly given: ReadonlySet<string>;

  constructor(data: FinnishWordData) {
    this.adjectives = new Set(data.adjectives.split(" "));
    this.given = new Set(data.given.split(" "));
    this.people = new Set([...data.people.split(" "), ...this.given]);
    data.common.split(" ").forEach((w, i) => { if (!this.rank.has(w)) this.rank.set(w, i); });
    for (const [w, t] of [...parse(data.words), ...parse(data.added), ...parse(data.names)]) { const k = w.toLowerCase(), have = this.types.get(k); if (have) have.push(...t); else this.types.set(k, t); }
    for (const [w] of parse(data.added)) if (!this.rank.has(w)) this.rank.set(w, 4000);
    for (const [w] of parse(data.names)) { this.names.add(w); if (!this.rank.has(w)) this.rank.set(w, 4000); }
    for (const [lemma, ts] of this.types) if (lemma.length > 1) for (const [type, grade] of ts) this.add(lemma, type, grade);
    // «eduskuntavaalit», «silmälasit»: words the list has only in the plural; the last part is a plural it knows
    for (const lemma of this.plurals) {
      let done = false;
      for (let i = 3; i <= lemma.length - 4 && !done; i++) for (const e of this.buckets.get(lemma.slice(i, i + 2)) ?? []) {
        if (e.prefix || e.type > 49 || !lemma.slice(i).startsWith(e.root) || !this.finiteOf(e).get(lemma.slice(i))?.includes("pl.nom")) continue;
        this.enter(lemma, lemma.slice(0, i), e.base, e.type, e.grade); done = true; break;
      }
      if (!done) this.fix(lemma, { lemma, cls: "noun", type: NOT_INFLECTED, tag: "pl.nom" });
    }
    const put = (lemma: string, cls: WordClass, rows: readonly Row[]) => { for (const [tag, forms] of rows) for (const f of forms.split(" ")) this.fix(f, { lemma, cls, type: 0, tag }); };
    for (const [l, rows] of Object.entries(PRONOUNS)) put(l, "pron", rows);
    for (const [l, rows] of Object.entries(NUMERALS)) put(l, "num", rows);
    for (const [p, f] of NEGATION) this.fix(f, { lemma: "ei", cls: "neg", type: 0, tag: `pres.${p}` });
    for (const w of SMALL_WORDS) this.fix(w, { lemma: w, cls: "word", type: NOT_INFLECTED, tag: "" });
  }
  private fix(form: string, r: Reading): void { const l = this.fixed.get(form); if (l) l.push(r); else this.fixed.set(form, [r]); }

  private add(lemma: string, type: number, grade: string): void {
    if (type === NOT_INFLECTED || type === 101) { this.fix(lemma, { lemma, cls: "word", type: NOT_INFLECTED, tag: "" }); return; }
    if (type === 0) {                                                  // a compound: its last part gives the type
      const base = this.lastPart(lemma);
      if (!base) {
        const own = /nen$/.test(lemma) ? 38 : /(suus|syys)$/.test(lemma) ? 40 : /vuotias$/.test(lemma) ? 41 : /j[aä]$/.test(lemma) ? 10 : 0;
        if (own) this.enter(lemma, "", lemma, own, ""); else if (lemma.endsWith("t")) this.plurals.push(lemma); else this.fix(lemma, { lemma, cls: "word", type: NOT_INFLECTED, tag: "" });
        return;
      }
      for (const [t, g] of this.types.get(base)!) if (t !== 0 && t !== NOT_INFLECTED) this.enter(lemma, lemma.slice(0, lemma.length - base.length), base, t, g);
      return;
    }
    if (type === 50 || type === 51) { const base = this.lastPart(lemma); if (base) for (const [t, g] of this.types.get(base)!) if (t > 0 && t < 50) this.enter(lemma, lemma.slice(0, lemma.length - base.length), base, t, g); return; }
    // «toimenpide» takes -ttä, though «toimen» has an o: the endings follow the last part of a compound; so do Rovaniemi and Keski-Eurooppa
    const last = isBack(lemma) && this.names.has(lemma) ? /(niemi|järvi|mäki|kylä|pää|lehti|joki|salmi|virta|kylpylä)$/.exec(lemma)?.[0] : undefined;
    if (last && last.length < lemma.length) { this.enter(lemma, lemma.slice(0, -last.length), last, type, grade); return; }
    if (lemma.endsWith("pide") && lemma.length > 4) { this.enter(lemma, lemma.slice(0, -4), "pide", type, grade); return; }
    this.enter(lemma, "", lemma, type, grade);
  }
  private lastPart(lemma: string): string | null {
    for (let i = 2; i <= lemma.length - 2; i++) { const b = lemma.slice(i); if (this.types.get(b)?.some(([t]) => t > 0 && t < 50 || t > 51 && t < 79)) return b; }
    return null;
  }
  private enter(lemma: string, prefix: string, base: string, type: number, grade: string): void {
    const cls: WordClass = type > 51 ? "verb" : NUMERAL_LEMMAS.has(lemma) ? "num" : this.adjectives.has(lemma) || (type === 34 && /t[oö]n$/.test(lemma)) || type === 47 ? "adj" : "noun";
    const drop = type === 67 && grade ? 6 : 4;                                  // kuunnella : kuuntelen changes six letters from the end
    const root = lemma.slice(0, Math.max(1, prefix.length ? prefix.length + Math.max(1, base.length - drop) : lemma.length - drop));
    const e: Entry = { lemma, prefix, base, type, grade, cls, root };
    // short words change early (joki : joen, työ : töitä), so they are filed under every beginning they have
    if (!prefix && type === 67) { const f = verbForms(lemma, type, grade).find(x => x[0] === "pres.pl3")?.[1]; if (f) this.derive(`${f.slice(0, -4)}${isBack(f) ? "u" : "y"}`, 2); }          // venytellä → venyttely
    if (!prefix && cls === "adj" && type === 38) this.derive(`${lemma.slice(0, -3)}${isBack(lemma) ? "suus" : "syys"}`, 40);                                  // yhteisöllinen → yhteisöllisyys
    const keys = new Set([lemma.slice(0, 2)]);
    if (!prefix && base.length <= 5) for (const f of this.finiteOf(e).keys()) keys.add(f.slice(0, 2));
    for (const k of keys) { const b = this.buckets.get(k); if (b) b.push(e); else this.buckets.set(k, [e]); }
    if (!prefix && base.length <= 5) { let r = lemma; for (const f of this.finiteOf(e).keys()) while (!f.startsWith(r)) r = r.slice(0, -1); e.root = r; }
    if (!prefix && EARLY_CHANGE[base]) e.root = EARLY_CHANGE[base]!;
  }

  private derive(lemma: string, type: number): void { if (!this.types.has(lemma) && !this.derived.has(lemma)) { this.derived.add(lemma); this.enter(lemma, "", lemma, type, ""); } }

  /** Every form of a word that is not a participle, with its tags. */
  private finiteOf(e: Entry): Map<string, string[]> {
    let m = this.finite.get(e);
    if (!m) {
      m = new Map();
      const rows: [string, string][] = e.type > 51 ? verbForms(e.base, e.type, e.grade) : nominalForms(e.base, e.type, e.grade);
      for (const [tag, f] of rows) { const k = e.prefix + f; if (tag === "pl.ins" && !INSTRUCTIVE.has(f)) { this.instructive.add(k); continue; } const l = m.get(k); if (!l) m.set(k, [tag]); else if (!l.includes(tag)) l.push(tag); }
      this.finite.set(e, m);
    }
    return m;
  }
  /** Participles and the verbal noun of a verb; comparative, superlative and adverb of an adjective. */
  private nominalsOf(e: Entry): Map<string, Reading[]> {
    let m = this.nominals.get(e);
    if (!m) {
      const map = m = new Map<string, Reading[]>();
      const put = (f: string, r: Reading) => { const k = e.prefix + f, l = map.get(k); if (l) l.push(r); else map.set(k, [r]); };
      if (e.type > 51) for (const n of verbNominals(e.base, e.type, e.grade)) for (const [tag, f] of nominalForms(n.lemma, n.type, n.grade)) put(f, { lemma: e.lemma, cls: n.kind === "minen" ? "noun" : "part", type: n.type, tag, part: n.kind });
      else if (e.cls === "adj" || (e.cls === "noun" && [1, 5, 9, 10, 15, 34, 38, 41].includes(e.type) && this.adjectives.has(e.base)) || e.type === 38 && e.cls === "noun" && /(ni|si|li|ri)nen$/.test(e.base)) {
        const d = adjectiveDerived(e.base, e.type, e.grade);
        if (d) {
          for (const [tag, f] of nominalForms(d.comparative, 16, "H")) put(f, { lemma: e.lemma, cls: "adj", type: 16, tag });
          for (const [tag, f] of nominalForms(d.superlative, 36, "")) put(f, { lemma: e.lemma, cls: "adj", type: 36, tag });
          for (const f of [d.adverb, `${d.comparative.slice(0, -2)}min`, `${d.superlative.slice(0, -1)}mmin`, `${d.superlative.slice(0, -1)}ten`]) put(f, { lemma: e.lemma, cls: "word", type: NOT_INFLECTED, tag: "adv" });
        }
      }
      this.nominals.set(e, m);
    }
    return m;
  }

  /** The word as it stands, without endings taken off. */
  private plain(w: string): Reading[] {
    const out: Reading[] = [...this.fixed.get(w) ?? []];
    for (const e of this.buckets.get(w.slice(0, 2)) ?? []) {
      if (!w.startsWith(e.root) || w.length < e.root.length) continue;
      for (const tag of this.finiteOf(e).get(w) ?? []) if (tag !== "poss") out.push({ lemma: e.lemma, cls: e.cls, type: e.type, tag });
      if (e.type > 51 || e.cls === "adj") for (const r of this.nominalsOf(e).get(w) ?? []) if (r.tag !== "poss") out.push(r);
    }
    return out;
  }
  private withTag(w: string, ok: (tag: string) => boolean): Reading[] {
    const out: Reading[] = (this.fixed.get(w) ?? []).filter(r => ok(r.tag) && (r.lemma === "itse" || r.lemma === "toinen"));
    for (const e of this.buckets.get(w.slice(0, 2)) ?? []) {
      if (!w.startsWith(e.root)) continue;
      for (const tag of this.finiteOf(e).get(w) ?? []) if (ok(tag)) out.push({ lemma: e.lemma, cls: e.cls, type: e.type, tag });
      if (e.type > 51 || e.cls === "adj") for (const r of this.nominalsOf(e).get(w) ?? []) if (ok(r.tag)) out.push(r);
    }
    return out;
  }
  private possessed(w: string): Reading[] {
    const out: Reading[] = [], put = (rs: Reading[], poss: string, tag?: string) => { for (const r of rs) out.push({ ...r, tag: tag ?? r.tag, poss }); };
    for (const s of POSSESSIVE) {
      if (!w.endsWith(s) || w.length < s.length + 3) continue;
      const b = w.slice(0, -s.length);
      put(this.withTag(b, t => t === "poss" || t === "pl.poss"), s, "sg.nom"); put(this.withTag(b, t => t === "poss"), s, "sg.gen"); put(this.withTag(b, t => t === "poss"), s, "pl.nom");
      put(this.withTag(b, t => /\.(ine|ela|ade|abl|all|ess|par|abe|com)$|^inf2\.ine|^inf3\.(ela|ade|abe)$/.test(t)), s);
      put(this.withTag(`${b}n`, t => t === "sg.ill" || t === "pl.ill" || t === "pl.gen"), s);
      if (b.endsWith("e")) { put(this.withTag(`${b.slice(0, -1)}i`, t => t.endsWith(".tra")), s); put(this.withTag(b, t => t === "inf1.tra"), s); }
    }
    const m = /([aeiouyäö])\1n$/.exec(w);
    if (m) { const b = w.slice(0, -2); put(this.withTag(b, t => /\.(ine|ela|ade|abl|all|ess|par|abe|com)$|^inf2\.(ine|pass)|^inf1\.tra$/.test(t)), "Vn"); if (b.endsWith("e")) put(this.withTag(`${b.slice(0, -1)}i`, t => t.endsWith(".tra")), "Vn"); }
    return out;
  }

  /** All readings of one word; an empty list means that no word of the lists has this form. */
  read(word: string): readonly Reading[] {
    const w = word.toLowerCase().replace(/[’´`]/g, "'");
    const had = this.cache.get(w);
    if (had) return had;
    let out = [...this.plain(w), ...this.possessed(w)];
    for (const c of CLITICS) if (w.endsWith(c) && w.length > c.length + 1) out.push(...this.read(w.slice(0, -c.length)).filter(r => !r.guess && !r.clitic?.includes(c)).map(r => ({ ...r, clitic: c + (r.clitic ?? "") })));
    out.push(...numeralChain(w));
    if (w === "uusi" || w === "uusin") out = out.filter(r => r.cls !== "verb");                             // «uusia» as a verb form only on paper
    if (out.length === 0) out = [ ...this.owned(w), ...(w.endsWith("isin") && this.withTag(`${w.slice(0, -3)}ssa`, t => t === "pl.ine").length + this.withTag(`${w.slice(0, -3)}ssä`, t => t === "pl.ine").length ? [{ lemma: w, cls: "word" as const, type: NOT_INFLECTED, tag: "" }] : [])];
    if (out.length === 0 && /(itse|ittain|ittäin)$/.test(w) && w.length > 8 && [w.slice(0, -3), w.slice(0, -4), w.slice(0, -5), `${w.slice(0, -5)}i`].some(x => this.types.has(x))) out = [{ lemma: w, cls: "word", type: NOT_INFLECTED, tag: "" }];      // sähköpostitse, pareittain
    if (out.length === 0 && (this.instructive.has(w) || /t[oö]n$/.test(w) && this.plain(`${w.slice(0, -3)}n`).some(r => r.cls === "noun" && r.tag === "sg.gen"))) out = [{ lemma: w, cls: /n$/.test(w) && /t[oö]n$/.test(w) ? "adj" : "word", type: 34, tag: /t[oö]n$/.test(w) ? "sg.nom" : "adv" }];
    if (out.length === 0) out = this.ofPlace(w);
    if (out.length === 0) out = this.joined(w);
    this.cache.set(w, out);
    return out;
  }
  /** kanssa-ni, luokse-si, mukaa(n)-nsa, tahalla(an)-ni, edellä-än: a postposition or an adverb with a possessive ending. */
  private owned(w: string): Reading[] {
    const bare = (b: string) => (this.fixed.get(b) ?? []).some(r => r.type === NOT_INFLECTED && r.tag === "");
    for (const s of POSSESSIVE) if (w.endsWith(s)) { const b = w.slice(0, -s.length); for (const x of [b, `${b}n`, `${b.slice(0, -1)}i`, `${b}${b.slice(-1)}n`]) if (x.length > 3 && bare(x)) return [{ lemma: x, cls: "word", type: NOT_INFLECTED, tag: "", poss: s }]; }
    if (/([aeiouyäö])\1n$/.test(w)) for (const x of [w.slice(0, -2), `${w.slice(0, -3)}i`]) if (x.length > 3 && bare(x)) return [{ lemma: x, cls: "word", type: NOT_INFLECTED, tag: "", poss: "Vn" }];
    return [];
  }
  /** A person's name, also with an ending on it: Olena, Olenalle. */
  isPerson(word: string): boolean { const w = word.toLowerCase(); for (let i = w.length; i >= 3; i--) if (this.people.has(w.slice(0, i))) return i === w.length || /^(n|a|ä|t|ta|tä|in|en|ssa|ssä|sta|stä|lla|llä|lta|ltä|lle|ksi|na|nä|an|än|on|un|yn|hin|kin|ko|kö)$/.test(w.slice(i)); return false; }
  /** kaupunki-lainen, ryhmä-läinen: a person or a thing of the place, the group, the country. */
  private ofPlace(w: string): Reading[] {
    const at = Math.max(w.lastIndexOf("lai"), w.lastIndexOf("läi")), base = w.slice(0, at);
    if (at < 3 || isBack(base) !== (w[at + 1] === "a") || !this.plain(base).some(r => r.cls === "noun" && /^sg\.(nom|gen)$/.test(r.tag))) return [];
    const lemma = isBack(base) ? "lainen" : "läinen", rest = w.slice(at);
    return nominalForms(lemma, 38, "").filter(([tag, f]) => f === rest && tag !== "poss").map(([tag]) => ({ lemma: base + lemma, cls: "adj" as const, type: 38, tag, guess: true as const }));
  }
  /** Two words written as one that the list does not have: the last part is inflected, the first is a basic form or a genitive. */
  private joined(w: string): Reading[] {
    const dash = w.lastIndexOf("-");
    if (dash > 0) return dash < w.length - 2 ? this.read(w.slice(dash + 1)).map(r => ({ ...r, lemma: w.slice(0, dash + 1) + r.lemma, guess: true as const })) : [{ lemma: w, cls: "word", type: NOT_INFLECTED, tag: "", guess: true }];
    for (let i = 3; i <= w.length - 3; i++) {
      const a = w.slice(0, i), b = w.slice(i);
      if (b.length < 4 && !(a.length > 3 && SHORT_LAST.has(b))) continue;
      if (!this.modifies(a) && !(a.length > 6 && this.modifies2(a)) && !(b.endsWith("nen") || /(sen|ses|sia|sta|stä|set|siä)\w*$/.test(b) ? this.plain(a).some(r => r.cls === "adj" && r.tag === "sg.gen") : false)) continue;
      const rs = [...this.plain(b), ...this.possessed(b)].filter(r => r.cls === "noun" || (r.cls === "adj" && r.lemma.length > 4));
      const cl = rs.length ? rs : CLITICS.flatMap(c => b.endsWith(c) && b.length > c.length + 3 ? [...this.plain(b.slice(0, -c.length)), ...this.possessed(b.slice(0, -c.length))].filter(r => r.cls === "noun").map(r => ({ ...r, clitic: c })) : []);
      if (cl.length) return cl.map(r => ({ ...r, lemma: a + r.lemma, guess: true as const }));
    }
    return [];
  }
  private modifies2(a: string): boolean { for (let i = 3; i <= a.length - 3; i++) if (this.modifies(a.slice(0, i)) && this.modifies(a.slice(i))) return true; return false; }
  private modifies(a: string): boolean {
    if (MODIFIERS.has(a)) return true;
    if (a.endsWith("s") && (this.types.has(`${a.slice(0, -1)}nen`) || this.types.has(`${a}et`))) return true;              // nais-kuoro, avajais-viikko
    if (a.endsWith("mis") && a.length > 5 && this.plain(`${a.slice(0, -1)}nen`).some(r => r.part === "minen")) return true;    // osallistumis-maksu
    return this.plain(a).some(r => (r.cls === "noun" || r.cls === "num" || r.part === "minen") && (r.tag === "sg.nom" || r.tag === "sg.gen" || r.tag === "pl.gen") && (a.length > 3 || r.tag === "sg.nom"));
  }
  /** «kielikurssi» → ["kieli", "kurssi"]; [] for a word that the list does not mark as a compound. */
  compoundParts(lemma: string): string[] {
    const own = this.types.get(lemma);
    if (own && !own.some(([t]) => t === 0)) return [];
    const dash = lemma.lastIndexOf("-");
    for (let i = dash > 0 ? dash + 1 : 2; i <= lemma.length - 3; i++) {
      const a = lemma.slice(0, i).replace(/-$/, ""), b = lemma.slice(i);
      if (!this.types.get(b)?.some(([t]) => t > 0 && t < 79) || !this.modifies(a)) continue;
      const first = this.plain(a).filter(r => r.cls !== "verb" && !r.part && /^(sg\.(nom|gen)|pl\.gen|)$/.test(r.tag)).sort((x, y) => (this.rank.get(x.lemma) ?? 1e6) - (this.rank.get(y.lemma) ?? 1e6))[0];
      return [first?.lemma ?? (this.types.has(`${a.slice(0, -1)}nen`) && a.endsWith("s") ? `${a.slice(0, -1)}nen` : a), b];
    }
    return [];
  }
  /** True for a word the list itself has as one word (used for compounds written apart). */
  hasWord(lemma: string): boolean { return this.types.has(lemma); }
  isAdjective(lemma: string): boolean { return this.adjectives.has(lemma); }

  /** The readings worth thinking about: a rare word is left out where a common one has the same form (tora : tori, vasta). */
  readCommon(word: string): readonly Reading[] {
    const all = this.read(word), known = all.filter(r => this.rank.has(r.lemma) || PRONOUNS[r.lemma] || r.cls === "neg" || r.cls === "num" || SMALL.has(r.lemma) || this.names.has(r.lemma)), best = Math.min(...known.map(r => this.rank.get(r.lemma) ?? 1)), limit = Math.max(3000, 5 * best);
    const some_ = known.length ? known.filter(r => (this.rank.get(r.lemma) ?? 1) <= limit) : all;           // tora beside tori, kerto beside kertoa
    return some_.some(r => r.cls === "pron" || r.cls === "num" || r.cls === "neg") ? some_.filter(r => r.cls !== "word" || SMALL.has(r.lemma)) : some_;
  }
  /** True when no reading belongs to a common word: «tanaan» is in the list, but the learner meant «tänään». */
  rare(rs: readonly Reading[]): boolean { return rs.length > 0 && rs.every(r => !this.rank.has(r.lemma) && !r.guess && !PRONOUNS[r.lemma] && !NUMERALS[r.lemma] && !SMALL.has(r.lemma) && r.cls !== "num" && !this.names.has(r.lemma) && !this.derived.has(r.lemma)); }
  /** The forms of a word for one tag: inflect("uusi", "sg.ine") → ["uudessa"]. */
  inflect(lemma: string, tag: string, cls?: WordClass): string[] {
    const own = PRONOUNS[lemma] ?? NUMERALS[lemma];
    if (NUMERALS[lemma] && cls !== "noun") { const f = NUMERALS[lemma]!.filter(r => r[0] === tag).flatMap(r => r[1].split(" ")); if (f.length) return f; }          // kuusi: six before the spruce, kahdeksan: kahdeksaan
    if (own && !this.types.get(lemma)?.some(([t]) => t > 0 && t < 79)) return own.filter(r => r[0] === tag).flatMap(r => r[1].split(" "));
    const out: string[] = [];
    for (const e of this.entries(lemma)) {
      if (cls && e.cls !== cls && !(cls !== "verb" && e.cls !== "verb")) continue;
      for (const [f, tags] of this.finiteOf(e)) if (tags.includes(tag) && !out.includes(f)) out.push(f);
    }
    if (out.length === 0) for (let i = 3; i <= lemma.length - 3; i++) if (this.types.has(lemma.slice(i)) && this.modifies(lemma.slice(0, i))) return this.inflect(lemma.slice(i), tag, cls).map(f => lemma.slice(0, i) + f);
    return out;
  }
  /** A noun with the possessive ending of its owner: possessed1("auto", "sg.ine", "ni") → "autossani". */
  possessed1(lemma: string, tag: string, suffix: string): string | null {
    if (tag === "sg.nom" || tag === "sg.gen" || tag === "pl.nom") { const b = this.inflect(lemma, "poss")[0]; return b ? b + suffix : null; }
    const f = this.inflect(lemma, tag)[0];
    if (!f) return null;
    return (tag.endsWith(".ill") || tag === "pl.gen" ? f.slice(0, -1) : tag.endsWith(".tra") ? `${f.slice(0, -1)}e` : f) + suffix;
  }
  /** The same reading in another form: also for participles, comparatives and possessive endings left out. */
  reinflect(r: Reading, tag: string): string[] {
    if (r.part || r.type === 16 || r.type === 36) {
      const out: string[] = [];
      for (const e of this.entries(r.lemma)) for (const [f, rs] of this.nominalsOf(e)) if (rs.some(x => x.tag === tag && x.part === r.part && x.type === r.type) && !out.includes(f)) out.push(f);
      return out;
    }
    return this.inflect(r.lemma, tag, r.cls);
  }
  /** halpa → halvempi */
  /** tullut, tulleet; tultu: the participles of a verb by its dictionary form. */
  partNut(lemma: string, tag: string): string | undefined { return this.reinflect({ lemma, cls: "part", type: 47, part: "nut", tag }, tag)[0]; }
  partTtu(lemma: string): string | undefined { return this.reinflect({ lemma, cls: "part", type: 1, part: "ttu", tag: "sg.nom" }, "sg.nom")[0]; }
  superlative(lemma: string): string | null { for (const e of this.entries(lemma)) if (e.cls === "adj") return adjectiveDerived(e.base, e.type, e.grade)?.superlative ?? null; return null; }
  /** True for «säännöin», «nimin»: a form of the instructive that a learner hardly means. */
  isInstructive(word: string): boolean { const r = this.read(word); return r.length === 1 && r[0]!.tag === "adv" && r[0]!.type === 34 && this.instructive.has(word.toLowerCase()); }
  comparative(lemma: string): string | null { for (const e of this.entries(lemma)) if (e.cls === "adj") return adjectiveDerived(e.base, e.type, e.grade)?.comparative ?? null; return null; }
  private entries(lemma: string): Entry[] { return (this.buckets.get(lemma.slice(0, 2)) ?? []).filter(e => e.lemma === lemma); }

  /** For a form that does not exist: existing forms it may stand for, the likeliest first. */
  guess(word: string, max = 3): FormGuess[] {
    const w = word.toLowerCase(), had = this.guesses.get(w);
    if (had) return had;
    if (!this.ranked) { this.ranked = new Map(); for (const [k, b] of this.buckets) this.ranked.set(k, b.filter(e => e.root && this.rank.has(e.lemma)).map(e => ({ e, first: norm(e.root![0]!), head: one(norm(e.root!)).slice(0, 4) }))); }
    const n = norm(w), nw = one(n), best = new Map<string, FormGuess>();
    const limit = w.length <= 4 ? 1 : w.length <= 7 ? 1.35 : 1.9;
    const keys = new Set([w.slice(0, 2), ...["a", "ä"].flatMap(a => ["o", "ö"].flatMap(o => ["u", "y"].map(u => n.slice(0, 2).replace(/a/g, a).replace(/o/g, o).replace(/u/g, u))))]);
    const put = (g: FormGuess) => { const have = best.get(g.form); if (!have || have.cost > g.cost) best.set(g.form, g); };
    const seen = new Set<Entry>();
    for (const k of keys) for (const { e, first, head: nr } of this.ranked.get(k) ?? []) {
      if (first !== n[0] || Math.abs(e.lemma.length - w.length) > 9 || seen.has(e)) continue;
      const rank = this.rank.get(e.lemma)!;
      seen.add(e);
      // the beginning has to be alike before the forms are worth building: that is where nearly all the time goes
      const wr = nw.slice(0, nr.length);
      if (nr.length > 2 && wr !== nr && spellingDistance(wr, nr, 1) > (nr.length > 3 ? 1 : 0.6)) continue;
      const pay = rank / 40000;                                            // among equals the more common word comes first
      for (const [tag, form] of naive(w, n, e, this.finiteOf(e))) if (form !== w) put({ form, lemma: e.lemma, tag, cost: 0.25 + pay + dots(w, e.lemma), naive: true });
      for (const [form, tags] of this.finiteOf(e)) {
        if (Math.abs(form.length - w.length) > 2) continue;
        const d = spellingDistance(w, form, limit);
        if (d <= limit) { const tag = tags.find(t => t !== "poss"); if (tag) put({ form, lemma: e.lemma, tag, cost: d + pay, naive: false }); }
      }
      if (e.type > 51 && w.length > 6) for (const [form, rs] of this.nominalsOf(e)) {
        if (Math.abs(form.length - w.length) > 2) continue;
        const d = spellingDistance(w, form, limit);
        if (d <= limit && rs[0]!.tag !== "poss") put({ form, lemma: e.lemma, tag: rs[0]!.tag, cost: d + pay + 0.25, naive: false });
      }
    }
    if (!this.closed) { this.closed = new Map(); for (const [form, rs] of this.fixed) if (form.length > 2 && (this.rank.has(form) || rs[0]!.cls !== "word" || SMALL.has(form))) { const c = norm(form[0]!), l = this.closed.get(c); if (l) l.push([form, rs]); else this.closed.set(c, [[form, rs]]); } }
    for (const [form, rs] of this.closed.get(n[0]!) ?? []) {
      if (Math.abs(form.length - w.length) > 2) continue;
      const d = spellingDistance(w, form, limit), rank = this.rank.get(form) ?? (rs[0]!.cls === "word" ? 9000 : 500);
      if (d <= limit) put({ form, lemma: rs[0]!.lemma, tag: rs[0]!.tag, cost: d + rank / 40000, naive: false });
    }
    const swap = w.replace(/[aäoöuy](?=[^aäoöuy]*$)/, v => ({ a: "ä", ä: "a", o: "ö", ö: "o", u: "y", y: "u" })[v]!), harmony = [swap, w.replace(/[aä](.?)[aä]?$/, x => x.replace(/[aä]/g, v => (v === "a" ? "ä" : "a"))), w.replace(/[aä]([^aä]*)[aä]$/, x => x.replace(/[aä]/g, v => (v === "a" ? "ä" : "a")))];
    for (const h of harmony) if (h !== w) { const rd = this.read(h).find(x => x.tag); if (rd) put({ form: h, lemma: rd.lemma, tag: rd.tag, cost: rd.guess ? 0.4 : 0.3, naive: false }); }
    const early = /^(.{3,}?)(ni|si|mme|nne|nsa|nsä)(lle|lla|llä|ssa|ssä|sta|stä|lta|ltä|ksi|n|a|ä)$/.exec(w);
    if (early) for (const [case_, tag] of [["lle", "sg.all"], ["lla", "sg.ade"], ["llä", "sg.ade"], ["ssa", "sg.ine"], ["ssä", "sg.ine"], ["sta", "sg.ela"], ["stä", "sg.ela"], ["lta", "sg.abl"], ["ltä", "sg.abl"], ["ksi", "sg.tra"]] as const) if (early[3] === case_) for (const lemma of [early[1]!, early[1]!.replace(/[ei]$/, "") + "i"]) if (this.rank.has(lemma)) { const f = this.possessed1(lemma, tag, early[2]!); if (f) put({ form: f, lemma, tag, cost: 0.1, naive: true }); }
    if (/[aä]mp/.test(w)) { const f = w.replace(/[aä](?=mp)/, "e"), rd = this.read(f).find(x => x.type === 16); if (rd) put({ form: f, lemma: rd.lemma, tag: rd.tag, cost: 0.2, naive: true }); }          // kylmämpi → kylmempi
    if (/n[uy]t$/.test(w)) for (const c of ["s", "l", "r"]) if (w.at(-4) === c) { const f = `${w.slice(0, -3)}${c}${w.slice(-2)}`, rd = this.read(f).find(x => x.part === "nut"); if (rd) put({ form: f, lemma: rd.lemma, tag: rd.tag, cost: 0.1, naive: true }); }          // nousnut → noussut
    if (/(ni|si|mme|nne)n$/.test(w)) { const r = this.read(w.slice(0, -1)).find(x => x.poss && x.cls === "noun" && !x.guess); if (r) put({ form: w.slice(0, -1), lemma: r.lemma, tag: r.tag, cost: 0.3, naive: true }); }          // vaimonin → vaimoni
    if (![...best.values()].some(g => g.cost < 0.9)) for (let c = w.length - 4; c >= 3; c--) {                                                     // urheilukentä: the last part is misspelt
      const head = w.slice(0, c); if (!this.modifies(head)) continue;
      for (const g of this.guess(w.slice(c))) if (g.cost < 0.6 && g.tag && (this.rank.get(g.lemma) ?? 1e5) < 6000) put({ ...g, form: head + g.form, lemma: head + g.lemma, cost: g.cost + 0.25 });
    }
    const out = [...best.values()].sort((a, b) => a.cost - b.cost).slice(0, max);
    this.guesses.set(w, out);
    return out;
  }
}

const one = (s: string): string => s.replace(/(.)\1/g, "$1");
const dots = (w: string, lemma: string): number => { let d = 0; for (let i = 0; i < Math.min(w.length, lemma.length) - 1; i++) if (w[i] !== lemma[i] && norm(w[i]!) === norm(lemma[i]!)) d += 0.2; return d; };
const ENDINGS: readonly (readonly [string, NominalTag])[] = [
  ["ssa", "sg.ine"], ["sta", "sg.ela"], ["lla", "sg.ade"], ["lta", "sg.abl"], ["lle", "sg.all"], ["na", "sg.ess"], ["ksi", "sg.tra"], ["ta", "sg.par"], ["tta", "sg.par"], ["a", "sg.par"], ["n", "sg.gen"], ["t", "pl.nom"],
  ["issa", "pl.ine"], ["ista", "pl.ela"], ["illa", "pl.ade"], ["ilta", "pl.abl"], ["ille", "pl.all"], ["ita", "pl.par"], ["ia", "pl.par"], ["ja", "pl.par"], ["jen", "pl.gen"], ["iden", "pl.gen"], ["ien", "pl.gen"], ["ihin", "pl.ill"], ["seen", "sg.ill"], ["hin", "sg.ill"], ["en", "sg.ill"], ["an", "sg.ill"], ["on", "sg.ill"], ["un", "sg.ill"], ["in", "sg.ill"],
];
const PERSONS: readonly (readonly [string, VerbTag])[] = [["n", "pres.sg1"], ["t", "pres.sg2"], ["mme", "pres.pl1"], ["tte", "pres.pl2"], ["vat", "pres.pl3"], ["in", "past.sg1"], ["imme", "past.pl1"], ["ivat", "past.pl3"], ["isin", "cond.sg1"], ["maan", "inf3.ill"], ["massa", "inf3.ine"]];
/** Endings put on the dictionary form or on a stem in the other grade: «kaupunkissa», «huonessa», «puhuan», «luken». */
function naive(w: string, n: string, e: Entry, forms: Map<string, string[]>): [string, string][] {
  const of = (tag: string) => { for (const [f, tags] of forms) if (tags.includes(tag)) return f; return null; };
  const stems = new Set<string>(), l = norm(e.lemma), out: [string, string][] = [];
  if (e.type > 51) {
    const inf = l.slice(0, -1);                                             // puhua-n, puhu-n, opiskel-an, tapaa-n
    for (const s of [l, inf, inf.slice(0, -1), `${l.slice(0, -2)}a`, `${l.slice(0, -2)}e`, l.slice(0, -2), `${l.slice(0, -2)}aa`]) stems.add(s);
    for (const t of ["pres.pl3"]) { const f = of(t); if (f) { stems.add(norm(f).slice(0, -3)); stems.add(toWeak(norm(f).slice(0, -3), e.grade)); } }
    for (const [end, tag] of PERSONS) if (n.endsWith(end) && stems.has(n.slice(0, -end.length))) { const f = of(tag); if (f && f !== w) out.push([tag, f]); }
    return out;
  }
  const stem = (end: string) => n.slice(0, -end.length);
  const poss = of("poss"), gen = of("sg.gen");
  if (e.type === 40) stems.add(`${l.slice(0, -1)}kse`);                       // terveykselle, as if from -us : -uksen
  for (const s of [l, `${l}i`, `${l}e`, ...(l.length > 4 ? [l.slice(0, -1)] : []), ...(poss ? [norm(poss)] : []), ...(gen ? [norm(gen).slice(0, -1)] : []), norm(toWeak(e.lemma, e.grade))]) stems.add(s);
  for (const [end, tag] of ENDINGS) if (n.endsWith(end) && stems.has(stem(end))) {
    if (tag === "sg.par" && end === "a" && l.endsWith("a") && n === l || /^[aouie]n$/.test(end) && n.at(-3) !== end[0] || /^sg/.test(tag) && stem(end) === `${l}i` && /[aeiou]$/.test(l)) continue;
    const f = of(tag); if (f && f !== w) out.push([tag, f]);
  }
  return out;
}
