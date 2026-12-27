/**
 * «Кав'ярня» (gamification, task-based, evidence-guided-listening, contrast-uk-fi; SENS-09, IV2-06): guests order by ear, the
 * learner keeps the orders in mind and tells the kitchen in Finnish. The kitchen puts on the tray exactly what was said:
 * «kaksi kahvia» is two coffees, whatever was meant. The guests then see whether everything is there, and those who miss
 * something say their order once more, now with its text.
 */
import { CALM_WORDS, mixed, readTokens, seeded, sentencesOf, unknownWord, type CommandAsk, type CommandNote } from "./gameWords.ts";
import type { GameEnd } from "./games.ts";

interface Item { nom: string; gen: string; par: string; pl: string; plPar: string; one: string; two: string; three: string; uk: string }
const item = (fi: string, one: string, two: string, three: string, uk: string): Item => { const [nom, gen, par, pl, plPar] = fi.split(" ") as [string, string, string, string, string]; return { nom, gen, par, pl, plPar, one, two, three, uk }; };
export const CAFE_ITEMS: Readonly<Record<string, Item>> = {
  kahvi: item("kahvi kahvin kahvia kahvit kahveja", "одну каву", "дві кави", "три кави", "кава"),
  tee: item("tee teen teetä teet teitä", "один чай", "два чаї", "три чаї", "чай"),
  kaakao: item("kaakao kaakaon kaakaota kaakaot kaakaoita", "одне какао", "два какао", "три какао", "какао"),
  mehu: item("mehu mehun mehua mehut mehuja", "один сік", "два соки", "три соки", "сік"),
  pulla: item("pulla pullan pullaa pullat pullia", "одну солодку булочку", "дві солодкі булочки", "три солодкі булочки", "солодка булочка"),
  munkki: item("munkki munkin munkkia munkit munkkeja", "один пончик", "два пончики", "три пончики", "пончик"),
  sämpylä: item("sämpylä sämpylän sämpylää sämpylät sämpylöitä", "одну хлібну булочку", "дві хлібні булочки", "три хлібні булочки", "хлібна булочка"),
  voileipä: item("voileipä voileivän voileipää voileivät voileipiä", "один бутерброд", "два бутерброди", "три бутерброди", "бутерброд"),
  piirakka: item("piirakka piirakan piirakkaa piirakat piirakoita", "один шматок пирога", "два шматки пирога", "три шматки пирога", "шматок пирога"),
  keitto: item("keitto keiton keittoa keitot keittoja", "один суп", "два супи", "три супи", "суп"),
  salaatti: item("salaatti salaatin salaattia salaatit salaatteja", "один салат", "два салати", "три салати", "салат"),
  jäätelö: item("jäätelö jäätelön jäätelöä jäätelöt jäätelöitä", "одне морозиво", "два морозива", "три морозива", "морозиво"),
};
export type Tray = Readonly<Record<string, number>>;
export interface CafeOrder { item: string; count: 1 | 2 | 3 }
const NUMBER = ["", "yksi", "kaksi", "kolme"] as const, UK = ["", "one", "two", "three"] as const;
/** One way to order for each thing and number, so that every order has one proofread sentence and one recording. */
export function cafeLine({ item: id, count }: CafeOrder): { fi: string; uk: string } {
  const it = CAFE_ITEMS[id]!, uk = it[UK[count] as "one" | "two" | "three"], way = (Object.keys(CAFE_ITEMS).indexOf(id) + count) % 3, much = count === 1 ? "" : `${NUMBER[count]} ${it.par}`;
  if (count === 1) return way === 0 ? { fi: `Minä otan yhden ${it.gen}.`, uk: `Я візьму ${uk}.` } : way === 1 ? { fi: `Saisinko yhden ${it.gen}?`, uk: `Можна мені ${uk}?` } : { fi: `Minulle yksi ${it.nom}, kiitos.`, uk: `Мені ${uk}, будь ласка.` };
  return way === 0 ? { fi: `Me otamme ${much}.`, uk: `Ми візьмемо ${uk}.` } : way === 1 ? { fi: `Saisimmeko ${much}?`, uk: `Можна нам ${uk}?` } : { fi: `Meille ${much}, kiitos.`, uk: `Нам ${uk}, будь ласка.` };
}
export const cafeLines = (): { fi: string; uk: string }[] => Object.keys(CAFE_ITEMS).flatMap(id => ([1, 2, 3] as const).map(count => cafeLine({ item: id, count })));
export const trayOf = (orders: readonly CafeOrder[]): Tray => { const t: Record<string, number> = {}; for (const o of orders) t[o.item] = (t[o.item] ?? 0) + o.count; return t; };
export const sameTray = (a: Tray, b: Tray): boolean => Object.keys({ ...a, ...b }).every(k => (a[k] ?? 0) === (b[k] ?? 0));

export interface CafeTask { id: string; level: string; title_uk: string; orders: CafeOrder[]; /** The same as sentences: what is printed and heard. */ lines_fi: string[]; editor_check?: unknown }
/** `size` + 1 orders; from four orders on, two guests want the same thing and the kitchen has to hear the sum. */
export function makeCafe(seed: number, size: number): CafeTask {
  const next = seeded(seed), n = Math.min(5, Math.max(2, size + 1)), ids = mixed(Object.keys(CAFE_ITEMS), next), orders: CafeOrder[] = ids.slice(0, n).map(id => ({ item: id, count: (1 + Math.floor(next() * 3)) as 1 | 2 | 3 }));
  if (orders.every(o => o.count === orders[0]!.count)) orders[0] = { ...orders[0]!, count: orders[0]!.count === 1 ? 2 : 1 };
  if (n >= 4) { const first = orders[0]!, last = orders[n - 1]!; orders[n - 1] = { item: first.item, count: last.count === first.count ? (first.count === 1 ? 2 : 1) : last.count }; }
  return { id: "gk-new-order", level: "A2.1", title_uk: "", orders, lines_fi: orders.map(o => cafeLine(o).fi) };
}
export const cafeProblems = (t: CafeTask): string[] => [
  ...(t.orders.length < 2 || t.orders.length > 5 || t.orders.some(o => !(o.item in CAFE_ITEMS) || ![1, 2, 3].includes(o.count)) ? ["orders"] : []),
  ...(t.orders.some((o, i) => cafeLine(o).fi !== t.lines_fi[i]) || t.lines_fi.length !== t.orders.length ? ["lines"] : []),
];
/** One way to say the whole order to the kitchen: shown only afterwards. */
const COUNT_FI = ["", "yksi", "kaksi", "kolme", "neljä", "viisi", "kuusi", "seitsemän", "kahdeksan", "yhdeksän", "kymmenen"] as const;
export function kitchenModel(t: Pick<CafeTask, "orders">): string {
  const parts = Object.entries(trayOf(t.orders)).map(([id, n]) => `${COUNT_FI[n]} ${n === 1 ? CAFE_ITEMS[id]!.nom : CAFE_ITEMS[id]!.par}`), all = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} ja ${parts.at(-1)}` : parts[0]!;
  return `${all[0]!.toUpperCase()}${all.slice(1)}, kiitos.`;
}
/** What stands on the tray, in Ukrainian: the learner checks their own words against it. */
export const trayWords = (id: string, n: number): string => `${CAFE_ITEMS[id]!.uk} — ${n}`;

/* ---- what the kitchen understands ---- */

export interface KitchenStep { said: string; item: string | null; add: number; ask: CommandAsk | null; notes: CommandNote[] }
const say = (reply_fi: string, reply_uk: string, look_uk: string): CommandAsk => ({ reply_fi, reply_uk, look_uk });
const cap = (w: string) => `${w[0]!.toUpperCase()}${w.slice(1)}`;
const ASK = {
  what: say("Anteeksi, mitä saisi olla?", "Перепрошую, що саме?", "Скажи кількість і назву: kaksi kahvia, yksi pulla."),
  many: (par: string) => say(`Montako ${par}?`, "Скільки?", `Без числа форма ${par} не каже, скільки саме. Додай число: kaksi ${par}.`),
  of: (said: string, n: number) => say(`${cap(said)} ${n > 1 ? "mitä" : said === "yhden" ? "minkä" : "mikä"}?`, "Чого саме?", `Після ${said} бракує назви.`),
  toomany: say("Niinkö monta? Niin paljon ei mahdu tarjottimelle.", "Аж стільки? Стільки не вміститься на тацю.", "На тацю вміститься не більше десяти однакових речей."),
  notThere: (par: string) => say(`Tarjottimella ei ole ${par}.`, "Цього на таці немає.", "Прибрати можна лише те, що вже стоїть на таці."),
  fewer: (n: number, it: Item) => say(`Tarjottimella on vain ${COUNT_FI[n]} ${n === 1 ? it.nom : it.par}.`, `На таці лише стільки: ${n}.`, "Не можна прибрати більше, ніж є."),
  no: say("Mitä otan pois?", "Що прибрати?", "Щоб прибрати зайве, скажи: Ota pois yksi pulla."),
  menu: say("Sitä meillä ei tänään ole.", "Цього сьогодні немає.", `Сьогодні є: ${Object.values(CAFE_ITEMS).map(x => x.nom).join(", ")}.`),
} as const;
type NumCase = "nom" | "gen" | "pl" | "other";
const NUM = new Map<string, { n: number; c: NumCase }>([...COUNT_FI.slice(1).map((w, i) => [w as string, { n: i + 1, c: "nom" as NumCase }] as const), ["yhden", { n: 1, c: "gen" }], ["toinen", { n: 1, c: "nom" }], ["pari", { n: 2, c: "nom" }], ["yhdet", { n: 1, c: "pl" }], ["kahdet", { n: 2, c: "pl" }],
  ...["yhtä", "kahta", "kolmea", "neljää", "viittä"].map((w, i) => [w, { n: i + 1, c: "other" as NumCase }] as const), ...["kahden", "kolmen", "neljän", "viiden"].map((w, i) => [w, { n: i + 2, c: "other" as NumCase }] as const), ...["yksitoista", "kaksitoista", "viisitoista", "kaksikymmentä", "sata"].map(w => [w, { n: 11, c: "nom" as NumCase }] as const), ...Array.from({ length: 10 }, (_, i) => [String(i + 1), { n: i + 1, c: "nom" as NumCase }] as const)]);
type Form = "nom" | "gen" | "par" | "pl" | "plPar";
const FORMS = ["nom", "gen", "par", "pl", "plPar"] as const;
const ITEM = new Map<string, { id: string; c: Form }>([...Object.entries(CAFE_ITEMS).flatMap(([id, it]) => FORMS.map(c => [it[c], { id, c }] as const)),
  ...([["voileipä", "leipä leivän leipää leivät leipiä"], ["voileipä", "voikkari voikkarin voikkaria voikkarit voikkareita"], ["piirakka", "piiras piiraan piirasta piiraat piiraita"], ["munkki", "donitsi donitsin donitsia donitsit donitseja"], ["jäätelö", "jätski jätskin jätskiä jätskit jätskejä"]] as const).flatMap(([id, row]) => row.split(" ").map((w, i) => [w, { id, c: FORMS[i]! }] as const))]);
/** «kaksi kuppia kahvia», «pala piirakkaa»: the thing itself stays in the partitive. */
const MEASURES = "kuppi kupin kuppia kupit|muki mukin mukia mukit|lasi lasin lasia lasit|pullo pullon pulloa pullot|pala palan palaa palat|annos annoksen annosta annokset|lautanen lautasen lautasta lautaset|kulho kulhon kulhoa kulhot|kupillinen kupillisen kupillista kupilliset|lasillinen lasillisen lasillista lasilliset".split("|").map(r => r.split(" "));
const MEASURE = new Map<string, { row: string[]; c: "nom" | "gen" | "par" | "pl" }>(MEASURES.flatMap(row => row.map((w, i) => [w, { row, c: (["nom", "gen", "par", "pl"] as const)[i]! }] as const)));
const words = (s: string) => new Set(s.split(" "));
/** «Otan yhden kahvin»: after these, one whole thing is in the genitive. */
const WANT = words("haluan haluaisin haluamme haluaisimme haluaa haluaisi haluavat haluaisivat otan otamme ottaisin ottaisimme ottaa ottavat otetaan saisinko saisimmeko saanko saammeko saisiko saako tarvitsen tarvitsemme tarvitsee tarvitsevat tarvitaan pyydän pyydämme tilaan tilaamme tilaa tilaavat tilasivat tilasi tilaisin tilaisimme voisinko voinko voitko voisitko voisiko voisitteko laittaa antaa saada tilata tehdä tuoda");
/** «Saisiko olla yksi kahvi», «Pitää laittaa yksi kahvi»: here it stays in the nominative. */
const NOMINATIVE = words("olla olisi pitää pitäisi täytyy täytyisi tarvittaisiin");
const ORDER = words("laita laittakaa laitetaan anna antakaa tuo tuokaa ota ottakaa pistä pistäkää keitä keittäkää tehkää lisää lisätkää");
const SMALL = words("sanoa unohdin tulee on ovat saisi sinun yhteensä lisäksi pöytään pöydälle asiakkaalle asiakkaat asiakas vieras vieraat vieraalle he hän me minä minulle meille heille ne se sen sitä keittiö tarjottimelle tilaus siinä tässä kappaletta kpl x muuta kaikki terve anteeksi joo ok okei puuttuu puuttuvat vain että pienen iso ison laitatko");
const OFF = words("pois poista poistakaa vähemmän liikaa"), NOT = words("ei ilman eikä älä älkää"), MAKE = words("tee teen teette teemme");
const MENU = words("korvapuusti korvapuustin korvapuustia kakku kakun kakkua leivos leivoksen vesi veden vettä maito maidon maitoa limsa limsan limsaa olut oluen olutta viini viiniä pizza pizzan pizzaa hampurilainen hampurilaisen hampurilaista");
const SPOKEN: Readonly<Record<string, string>> = Object.fromEntries(Object.entries({
  minä: "mä", minulle: "mulle", me: "myö", saisinko: "saisko saisinks", voisinko: "voisko voisinks", voisitko: "voitsä voisitsä", haluan: "haluun", haluaisin: "haluisin", ottaisin: "ottasin", saanko: "saanks", pistä: "pistäs", laitatko: "laitatsä",
  yksi: "yks", kaksi: "kaks", kolme: "kol", viisi: "viis", kuusi: "kuus", seitsemän: "seittemän seiska", kahdeksan: "kaheksan", yhdeksän: "yheksän", neljä: "nelj",
}).flatMap(([w, xs]) => xs.split(" ").map(x => [x, w] as const)).concat(["kahvi", "mehu", "munkki", "keitto", "salaatti", "jäätelö", "kaakao", "donitsi"].map(w => [`${w}${w.at(-1)}`, ITEM.get(w)!.id === "munkki" && w !== "munkki" ? "donitsia" : CAFE_ITEMS[w]!.par] as const)));
const KNOWN = new Set<string>([...NUM.keys(), ...ITEM.keys(), ...MEASURE.keys(), ...WANT, ...NOMINATIVE, ...ORDER, ...SMALL, ...OFF, ...NOT, ...MAKE, ...MENU, ...CALM_WORDS]);
const HEADS = [...ITEM.keys()].filter(w => w.length > 3 && /^(mehu|piirak|piira|kahvi|sämpyl|leip|leiv|voilei|keit|salaat|munk|pulla)/.test(w)).sort((a, b) => b.length - a.length);
const RULES = {
  alias: (s: string): string | undefined => {
    if (Object.hasOwn(SPOKEN, s)) return SPOKEN[s];
    const times = /^(\d{1,2})(x|kpl)$/.exec(s);
    // «omenamehu», «mustikkapiirakkaa»: a juice and a pie all the same
    return times && NUM.has(times[1]!) ? times[1] : HEADS.find(h => s.length > h.length + 2 && s.endsWith(h));
  },
  exact: new Set([...MENU, ...NOT, ...MAKE, "x", "teitä", "toinen", "kaikki", "vieras"]),
  // «munkia» is near munkkia and munkin: one thing, and the number says which form was meant
  pick: (near: readonly string[], before: readonly { word: string | null }[], said: string) => {
    const at = near.map(x => ITEM.get(x)?.id ?? MEASURE.get(x)?.row[0]);
    if (at.some(x => !x) || new Set(at).size > 1) return null;
    const num = NUM.get(before.at(-1)?.word ?? ""), want = (num && num.n > 1) || (!num && /[aä]$/.test(said)) || MEASURE.has(before.at(-1)?.word ?? "") ? "par" : num?.c === "gen" ? "gen" : "nom";
    return near.find(x => (ITEM.get(x)?.c ?? MEASURE.get(x)?.c) === want) ?? null;
  },
};
export const TRAY_MOST = 10;

/** A message to the kitchen, one thing after another, up to the first that is not clear. */
export function toKitchen(tray: Tray, text: string): { tray: Tray; steps: KitchenStep[] } {
  let now: Tray = tray;
  const steps: KitchenStep[] = [];
  for (const sentence of sentencesOf(text)) {
    let want = false, order = false, nominative = false, taking = false;
    // each thing stands in a part of its own: «Ota pois yksi kahvi | lisää yksi mehu»
    for (const part of sentence.split(/,|(?<![\p{L}\d])(?:ja|sekä)(?![\p{L}\d])/iu)) {
      const { tokens, notes } = readTokens(part, KNOWN, RULES), w = tokens.map(t => t.word ?? ""), has = (s: ReadonlySet<string>) => w.some(x => s.has(x));
      if (tokens.length === 0) continue;
      let words: string[] = [], num: { said: string; n: number; c: NumCase } | null = null, measure: { said: string; row: string[]; c: string } | null = null, any = false;
      const stop = (ask: CommandAsk) => { steps.push({ said: tokens.slice(tokens.findIndex(t => t.said === words[0])).map(t => t.said).join(" "), item: null, add: 0, ask, notes: [] }); return { tray: now, steps }; };
      const itemAfter = (i: number) => w.slice(i + 1).some(x => ITEM.has(x));
      const firstItem = w.findIndex((x, i) => ITEM.has(x) && !(MAKE.has(x) && itemAfter(i) && !w.slice(0, i).some(y => NUM.has(y) || MEASURE.has(y)))), off = w.findIndex(x => OFF.has(x));
      if (off >= 0) taking = off < firstItem || firstItem < 0; else if (has(ORDER) || has(WANT)) taking = false;
      const away = taking || off >= 0, no = has(NOT), total = w.includes("vain") || w.includes("yhteensä");
      if (has(WANT)) want = true;
      if (has(NOMINATIVE)) nominative = true;
      if (has(ORDER) || (MAKE.has(w[0] ?? "") && itemAfter(0))) order = true;
      for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i]!, x = w[i]!;
        words.push(t.said);
        if (t.word === null) return stop(unknownWord(t.said));
        if (MENU.has(x)) return stop(ASK.menu);
        if (MAKE.has(x) && !num && !measure && itemAfter(i)) { if (x !== "tee" || !["nom", "gen"].includes(ITEM.get(w[i + 1] ?? "")?.c ?? "") || i === 0) { order = true; continue; } }
        const nr = NUM.get(x);
        if (nr) { if (num) return stop(ASK.of(num.said, num.n)); num = { said: t.said, ...nr }; continue; }
        // «Yksi haluaa kahvin»: one guest, not one coffee
        if (num?.n === 1 && (WANT.has(x) || x === "asiakas" || x === "vieras")) { num = null; continue; }
        const m = MEASURE.get(x);
        if (m) { measure = { said: t.said, ...m }; continue; }
        const it = ITEM.get(x);
        if (!it) continue;
        any = true;
        const f = CAFE_ITEMS[it.id]!, have = now[it.id] ?? 0, own = notes.filter(n => words.includes(n.said)), note = (said: string, better: string, why_uk: string) => { if (said !== better) own.push({ said, better, why_uk }); }, all = [...ITEM.keys()], row = all.slice(all.indexOf(x) - FORMS.indexOf(it.c)), form = (c: Form) => t.word === t.said || !HEADS.some(h => t.said.endsWith(h) && t.said !== h) ? row[FORMS.indexOf(c)]! : t.said.slice(0, t.said.length - x.length) + row[FORMS.indexOf(c)]!;
        // «kahvia kaksi», «kahvi 2»: the number may come after, when nothing else follows it
        if (!num && !measure) { const k = w[i + 1] === "x" ? i + 2 : i + 1, later = NUM.get(w[k] ?? ""); if (later && !w.slice(k + 1).some(y => ITEM.has(y) || MEASURE.has(y) || MENU.has(y))) { while (i < k) words.push(tokens[++i]!.said); num = { said: "", ...later }; } }
        const many = it.c === "pl" || it.c === "plPar" || it.c === "par", every = !num && !measure && have > 0 && (no || (away && (many || w.includes("kaikki"))));
        if (no && !every) { if (have === 0 && !num) { words = []; continue; } return stop(ASK.no); }
        let n: number;
        if (every) n = have;
        else if (measure) {
          if (!num && (measure.c === "par" || measure.c === "pl")) return stop(ASK.many(measure.row[2]!));
          n = num?.n ?? 1;
          if (it.c !== "par") note(t.said, form("par"), `після ${measure.said} назва стоїть у partitiivi`);
          if (n > 1) note(measure.said, measure.row[2]!, "після числа, більшого за один, — partitiivi");
          else if (want && !nominative && measure.c === "nom") note(num ? `${num.said} ${measure.said}` : measure.said, `${num ? "yhden " : ""}${measure.row[1]}`, "один цілий предмет після цього дієслова — у genetiivi");
        } else if (!num) {
          if (many) return stop(away && have === 0 ? ASK.notThere(f.par) : ASK.many(form("par")));
          n = 1;
          if (want && !nominative && it.c === "nom") note(t.said, form("gen"), "один цілий предмет після цього дієслова — у genetiivi");
          else if (order && !want && !away && it.c === "gen") note(t.said, form("nom"), "після наказової форми — без змін: laita kahvi");
        } else {
          n = num.n;
          if (num.said === "") { /* a list: «kahvi 2» */ }
          else if (num.c === "pl") { if (it.c !== "pl") note(`${num.said} ${t.said}`, n === 1 ? `yksi ${form("nom")}` : `kaksi ${form("par")}`, "число й назва стоять в одній формі"); }
          else if (n > 1) { if (it.c !== "par") note(t.said, form("par"), "після чисел від двох — partitiivi в однині"); if (num.c === "other") note(num.said, COUNT_FI[n]!, "тут число стоїть без змін"); }
          else if (num.c === "gen") { if (it.c !== "gen") note(t.said, form("gen"), `yhden і назва стоять в одній формі: yhden ${form("gen")}`); else if (order && !want && !nominative) note(`${num.said} ${t.said}`, `yksi ${form("nom")}`, "після наказової форми — без змін: laita yksi kahvi"); }
          else if (want && !nominative) note(`${num.said} ${t.said}`, `yhden ${form("gen")}`, "один цілий предмет після цього дієслова — у genetiivi");
          else if (it.c !== "nom") note(t.said, form("nom"), `yksi і назва стоять в одній формі: yksi ${form("nom")}`);
        }
        // «Vain kaksi kahvia» about what already stands there: the number is set, not added
        const add = away || every ? -n : total && have > 0 ? n - have : n;
        if (have + add > TRAY_MOST) return stop(ASK.toomany);
        if (have + add < 0) return stop(have === 0 ? ASK.notThere(f.par) : ASK.fewer(have, f));
        now = { ...now, [it.id]: have + add };
        steps.push({ said: words.join(" "), item: it.id, add, ask: null, notes: own });
        words = []; num = null; measure = null;
      }
      if (num && !no) return stop(ASK.of(num.said, num.n));                                                            // «…, ei kolme» only repeats what was not meant
      if (measure) return stop(ASK.what);
      if (!any && off >= 0) return stop(ASK.no);
      const closing = w.every(x => CALM_WORDS.includes(x) || SMALL.has(x) || x === "ei" || x === "se");
      if (!any && !no && !closing && !has(ORDER) && !has(WANT) && !has(NOMINATIVE)) return stop(ASK.what);
    }
  }
  return steps.length > 0 ? { tray: now, steps } : { tray: now, steps: [{ said: text.trim(), item: null, add: 0, ask: ASK.what, notes: [] }] };
}

/* ---- how it goes ---- */

export interface CafeRun {
  /** At the table the orders are heard; in the kitchen they are remembered; `again`: some guests repeat theirs. */ phase: "table" | "kitchen" | "again" | "done";
  tray: Tray; log: { text: string; steps: KitchenStep[] }[]; read: boolean; text: boolean; /** Went back to the table to hear the orders again. */ returns: number; serves: number; stops: number; /** The first tray was right. */ right: boolean; solved: boolean;
}
export function replayCafe(t: CafeTask, events: readonly string[]): CafeRun {
  const r: CafeRun = { phase: "table", tray: {}, log: [], read: false, text: false, returns: 0, serves: 0, stops: 0, right: false, solved: false }, want = trayOf(t.orders);
  for (const e of events) {
    if (r.phase === "done") break;
    if (e === "text") { r.text = true; if (r.serves === 0) r.read = true; }
    else if (e === "go" && r.phase === "table") r.phase = "kitchen";
    else if (e === "back" && r.phase === "kitchen") { r.phase = "table"; r.returns++; }
    else if (r.phase === "table") continue;
    else if (e === "reset") r.tray = {};
    else if (e.startsWith("say:")) { const text = e.slice(4), k = toKitchen(r.tray, text); r.tray = k.tray; r.log.push({ text, steps: k.steps }); if (k.steps.some(s => s.ask)) r.stops++; }
    else if (e === "serve" && Object.values(r.tray).some(n => n > 0)) {
      r.serves++;
      r.solved = sameTray(r.tray, want);
      if (r.serves === 1) r.right = r.solved;
      r.text = true;
      r.phase = r.solved || r.serves === 2 ? "done" : "again";
    }
  }
  return r;
}
/** Whose order is not on the tray as it was said: these guests say it once more. */
export const missedOrders = (t: CafeTask, tray: Tray): number[] => { const want = trayOf(t.orders); return t.orders.flatMap((o, i) => (tray[o.item] ?? 0) === want[o.item] ? [] : [i]); };
/** What nobody ordered. */
export const extraItems = (t: CafeTask, tray: Tray): string[] => { const want = trayOf(t.orders); return Object.keys(tray).filter(k => tray[k]! > 0 && !(k in want)); };
export const cafeEnd = (t: CafeTask, events: readonly string[]): GameEnd | null => {
  const r = replayCafe(t, events);
  return r.phase !== "done" ? null : { taskId: t.id, answer: { skill: r.read ? "reading" : "listening", correct: r.right, text: `serves: ${r.serves}; back: ${r.returns}; ${r.log.map(l => l.text).join(" / ")}`.slice(0, 600) } };
};
