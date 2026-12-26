/**
 * «Кур'єр» (gamification, task-based, evidence-guided-listening, contrast-uk-fi): a small town of twelve buildings. Either the
 * learner hears the way and finds the house, or writes the way in Finnish and the courier goes exactly where the words say:
 * the map answers, not a mark. A new way can always be made (`makeTrip`), so nothing here is learned by heart.
 *
 * The town is a grid: `cols` × `rows` blocks with a street around each. The courier stands at a crossing (x, y) and looks in
 * one of four directions (0 up, 1 right, 2 down, 3 left).
 */
import { CALM_WORDS, forms, readTokens, seeded, sentencesOf, mixed, unknownWord, type CommandAsk, type CommandNote, type CommandToken, type NounCase, type NounForms } from "./gameWords.ts";

export const TOWN_COLS = 3, TOWN_ROWS = 4;
export const TOWN_PLACES: Readonly<Record<string, { uk: string; /** кого, що */ what_uk: string; forms: NounForms }>> = Object.freeze({
  kirjasto: { uk: "бібліотека", what_uk: "бібліотеку", forms: forms("kirjasto kirjaston kirjastoa kirjastossa kirjastosta kirjastoon kirjastolla kirjastolta kirjastolle") },
  apteekki: { uk: "аптека", what_uk: "аптеку", forms: forms("apteekki apteekin apteekkia apteekissa apteekista apteekkiin apteekilla apteekilta apteekille") },
  pankki: { uk: "банк", what_uk: "банк", forms: forms("pankki pankin pankkia pankissa pankista pankkiin pankilla pankilta pankille") },
  kauppa: { uk: "магазин", what_uk: "магазин", forms: forms("kauppa kaupan kauppaa kaupassa kaupasta kauppaan kaupalla kaupalta kaupalle") },
  koulu: { uk: "школа", what_uk: "школу", forms: forms("koulu koulun koulua koulussa koulusta kouluun koululla koululta koululle") },
  kahvila: { uk: "кав'ярня", what_uk: "кав'ярню", forms: forms("kahvila kahvilan kahvilaa kahvilassa kahvilasta kahvilaan kahvilalla kahvilalta kahvilalle") },
  asema: { uk: "станція", what_uk: "станцію", forms: forms("asema aseman asemaa asemassa asemasta asemaan asemalla asemalta asemalle") },
  posti: { uk: "пошта", what_uk: "пошту", forms: forms("posti postin postia postissa postista postiin postilla postilta postille") },
  museo: { uk: "музей", what_uk: "музей", forms: forms("museo museon museota museossa museosta museoon museolla museolta museolle") },
  puisto: { uk: "парк", what_uk: "парк", forms: forms("puisto puiston puistoa puistossa puistosta puistoon puistolla puistolta puistolle") },
  uimahalli: { uk: "басейн", what_uk: "басейн", forms: forms("uimahalli uimahallin uimahallia uimahallissa uimahallista uimahalliin uimahallilla uimahallilta uimahallille") },
  sairaala: { uk: "лікарня", what_uk: "лікарню", forms: forms("sairaala sairaalan sairaalaa sairaalassa sairaalasta sairaalaan sairaalalla sairaalalta sairaalalle") },
});
export type TownPlace = string;
export type Heading = 0 | 1 | 2 | 3;
export interface CourierAt { x: number; y: number; h: Heading }
/** `places` row by row from the top left block; `closed` streets as pairs of crossings [x1, y1, x2, y2]. */
export interface Town { places: TownPlace[]; closed?: [number, number, number, number][] }
export type Side = "left" | "right";

const DX = [0, 1, 0, -1] as const, DY = [-1, 0, 1, 0] as const;
const turned = (h: Heading, by: 1 | 2 | 3): Heading => ((h + by) % 4) as Heading;
const inTown = (x: number, y: number) => x >= 0 && y >= 0 && x <= TOWN_COLS && y <= TOWN_ROWS;
const ahead = (at: CourierAt): CourierAt => ({ x: at.x + DX[at.h], y: at.y + DY[at.h], h: at.h });
export function roadAhead(town: Town, at: CourierAt): "open" | "closed" | "edge" {
  const to = ahead(at);
  if (!inTown(to.x, to.y)) return "edge";
  return (town.closed ?? []).some(([a, b, c, d]) => (a === at.x && b === at.y && c === to.x && d === to.y) || (c === at.x && d === at.y && a === to.x && b === to.y)) ? "closed" : "open";
}
/** The building beside the stretch of street that starts here and goes straight on. */
export function besideAhead(town: Town, at: CourierAt, side: Side): TownPlace | null {
  const to = ahead(at);
  if (!inTown(to.x, to.y)) return null;
  const x0 = Math.min(at.x, to.x), y0 = Math.min(at.y, to.y), right = side === "right";
  const [c, r] = at.h === 0 ? [right ? x0 : x0 - 1, y0] : at.h === 2 ? [right ? x0 - 1 : x0, y0] : at.h === 1 ? [x0, right ? y0 : y0 - 1] : [x0, right ? y0 - 1 : y0];
  return c < 0 || r < 0 || c >= TOWN_COLS || r >= TOWN_ROWS ? null : town.places[r * TOWN_COLS + c] ?? null;
}
const back = (at: CourierAt): CourierAt => ({ x: at.x - DX[at.h], y: at.y - DY[at.h], h: at.h });
const besideBehind = (town: Town, at: CourierAt, side: Side) => { const b = back(at); return inTown(b.x, b.y) ? besideAhead(town, b, side) : null; };

/* ---- what the words ask for ---- */

type Op =
  | { k: "straight"; n?: number; past?: TownPlace; to?: TownPlace; sure?: boolean; end?: true }
  | { k: "turn"; way: Side | "back"; nth?: number; after?: TownPlace; before?: TownPlace }
  | { k: "side"; place: TownPlace | null; side: Side; when?: "after" | "before" }
  | { k: "stop"; place: TownPlace | null }
  | { k: "arrived" }
  | { k: "nothing" };

const list = (s: string) => new Set(s.split(" "));
const GO = list("mene menkää menet mennään kävele kävelkää kävelet kävellään aja ajakaa ajat ajetaan jatka jatkakaa jatkat jatketaan kulje kulkekaa kuljet kuljetaan pyöräile pyöräilkää pyöräilet pyöräillään lähde lähtekää lähdet lähdetään ohita ohittakaa ohitat ohitetaan");
/** The forms after which a whole distance stands in the genitive: «kävelet yhden korttelin». */
const YOU_GO = list("menet kävelet ajat jatkat kuljet pyöräilet lähdet ohitat voit voitte voi voisitko voisitteko voitko voitteko saat"), PAST = list("ohita ohittakaa ohitat ohitetaan ohittaa");
const TURN = list("käänny kääntykää käännyt käännytään"), STOP = list("pysähdy pysähtykää pysähdyt pysähdytään");
const INF = list("mennä kävellä ajaa jatkaa kulkea pyöräillä kääntyä pysähtyä lähteä ohittaa"), NEEDS_INF = list("pitää täytyy pitäisi täytyisi kannattaa kannattaisi voit voitte voi voisitko voisitteko voitko voitteko saat");
const NOT_TO_YOU = list("menen kävelen ajan jatkan kuljen pyöräilen käännyn pysähdyn menee kävelee kulkee pyöräilee kääntyy pysähtyy menemme kävelemme käännymme menevät kävelevät kääntyvät");
const NUMBER: Readonly<Record<string, number>> = { yhden: 1, yksi: 1, kaksi: 2, kahden: 2, kolme: 3, kolmen: 3, neljä: 4, neljän: 4, "1": 1, "2": 2, "3": 3, "4": 4 };
const NTH: Readonly<Record<string, [number, NounCase]>> = {
  seuraavasta: [1, "ela"], ensimmäisestä: [1, "ela"], toisesta: [2, "ela"], kolmannesta: [3, "ela"], neljännestä: [4, "ela"], tästä: [0, "ela"],
  seuraavassa: [1, "ine"], ensimmäisessä: [1, "ine"], toisessa: [2, "ine"], kolmannessa: [3, "ine"], neljännessä: [4, "ine"], tässä: [0, "ine"],
  seuraavaan: [1, "ill"], ensimmäiseen: [1, "ill"], toiseen: [2, "ill"], kolmanteen: [3, "ill"], neljänteen: [4, "ill"],
  seuraavaa: [1, "par"], ensimmäistä: [1, "par"], toista: [2, "par"], kolmatta: [3, "par"],
  seuraavalta: [1, "abl"], ensimmäiseltä: [1, "abl"], toiselta: [2, "abl"], kolmannelta: [3, "abl"],
  seuraavalla: [1, "ade"], ensimmäisellä: [1, "ade"], toisella: [2, "ade"], kolmannella: [3, "ade"],
  seuraavalle: [1, "all"], ensimmäiselle: [1, "all"], toiselle: [2, "all"], kolmannelle: [3, "all"],
  seuraavan: [1, "gen"], ensimmäisen: [1, "gen"], toisen: [2, "gen"], kolmannen: [3, "gen"],
  seuraava: [1, "nom"], ensimmäinen: [1, "nom"], toinen: [2, "nom"], kolmas: [3, "nom"],
};
const CROSSING: Readonly<Record<string, NounCase>> = { risteys: "nom", risteyksen: "gen", risteystä: "par", risteyksessä: "ine", risteyksestä: "ela", risteykseen: "ill", risteyksellä: "ade", risteykselle: "all", kadunkulmasta: "ela", kadunkulmassa: "ine", kulma: "nom", kulman: "gen", kulmaa: "par", kulmassa: "ine", kulmasta: "ela", kulmaan: "ill" };
const STREET: Readonly<Record<string, NounCase>> = { katu: "nom", kadun: "gen", katua: "par", kadulta: "abl", kadulle: "all", kadulla: "ade", tie: "nom", tietä: "par", tien: "gen" };
const BLOCK: Readonly<Record<string, NounCase>> = { kortteli: "nom", korttelin: "gen", korttelia: "par", kortellia: "par", korttelit: "nom" };
const TO_SIDE: Readonly<Record<string, Side>> = { oikealle: "right", oikeaan: "right", vasemmalle: "left", vasempaan: "left" };
const ON_SIDE: Readonly<Record<string, Side>> = { oikealla: "right", vasemmalla: "left", oikeallasi: "right", vasemmallasi: "left", oikeassa: "right", vasemmassa: "left" };
const BARE_SIDE: Readonly<Record<string, Side>> = { oikea: "right", vasen: "left", oikealta: "right", vasemmalta: "left", vasemman: "left", oikean: "right" };
const THE_HOUSE = list("talo se määränpää paikka kohde");
const SMALL = list([...CALM_WORDS, "suoraan eteenpäin suuntaan puolella puolelle puolellasi löytyy tätä tästä siitä siinä siellä sieltä tuosta vasta vaan mutta päässä loppuun kohti pitkin verran asti saakka matkaa on olet tulet näet näkyy kunnes sinun teidän ohi yli takaisin ympäri perillä perille jälkeen ennen kohdalla kohdalle eteen edessä luo luokse luona vieressä viereen älä älkää"].join(" "));
const PLACE_FORM = new Map(Object.entries(TOWN_PLACES).flatMap(([id, p]) => (Object.entries(p.forms) as [NounCase, string][]).map(([c, f]) => [f, { id, c }] as const)));
const KNOWN = new Set([...GO, ...TURN, ...STOP, ...INF, ...NEEDS_INF, ...NOT_TO_YOU, ...Object.keys(NUMBER), ...Object.keys(NTH), ...Object.keys(CROSSING), ...Object.keys(STREET), ...Object.keys(BLOCK), ...Object.keys(TO_SIDE), ...Object.keys(ON_SIDE),
  ...Object.keys(BARE_SIDE), ...THE_HOUSE, ...SMALL, ...PLACE_FORM.keys(), "ja"]);

const say = (reply_fi: string, reply_uk: string, look_uk: string): CommandAsk => ({ reply_fi, reply_uk, look_uk });
const ASK = {
  whither: (w: string) => say("Anteeksi, minne minä käännyn?", "Перепрошую, куди мені повернути?", `Форма ${w} каже «де». Повернути — це «куди»: oikealle, vasemmalle.`),
  bare: say("Anteeksi, minne?", "Перепрошую, куди?", "Повертають куди: oikealle, vasemmalle."),
  which: say("Käännynkö oikealle vai vasemmalle?", "Мені повернути праворуч чи ліворуч?", "Додай, у який бік: oikealle або vasemmalle."),
  person: say("Anteeksi, kuka? Minäkö?", "Перепрошую, хто? Я?", "Коли просиш когось, дієслово стоїть у наказовій формі: mene, kävele, käänny; на «ви» — menkää, kävelkää, kääntykää."),
  infinitive: say("Anteeksi, mitä minun pitää tehdä?", "Перепрошую, що мені зробити?", "Це форма зі словника. Для прохання потрібна наказова: mene, kävele, käänny."),
  crossing: say("Anteeksi, mistä minä käännyn?", "Перепрошую, де мені повернути?", "Повертають «з перехрестя» або «на перехресті»: seuraavasta risteyksestä, seuraavassa risteyksessä."),
  sideIs: say("Anteeksi, missä talo on?", "Перепрошую, де будинок?", "Де він стоїть: oikealla, vasemmalla."),
  sideHouse: say("Kummalla puolella talo on?", "З якого боку будинок?", "Скажи наприкінці, з якого боку будинок: oikealla або vasemmalla."),
  aroundPlace: say("Ennen sitä vai sen jälkeen?", "До нього чи після нього?", "Уточни, на якому перехресті: ennen kirjastoa (partitiivi) або kirjaston jälkeen (genetiivi)."),
  what: say("Anteeksi, en ymmärtänyt. Voitko sanoa sen toisin?", "Перепрошую, не розумію. Можеш сказати інакше?", "Одне речення — одна дія: іти прямо, повернути або сказати, де будинок."),
  closed: say("Tie on poikki. Tästä ei pääse.", "Дорогу перекрито. Тут не пройти.", "Знайди інший шлях із цього місця."),
  edge: say("Tie loppuu tähän.", "Дорога тут закінчується.", "Далі можна тільки повернути. Глянь, куди дивиться стрілка."),
  notHere: (p: string) => say(`En näe täällä ${TOWN_PLACES[p]!.forms.par}.`, `Я не бачу тут цієї будівлі (${TOWN_PLACES[p]!.uk}).`, "Стрілка показує, куди дивиться кур'єр: праворуч і ліворуч — так, як бачить він."),
  farAway: (p: string) => say(`En tiedä, missä ${TOWN_PLACES[p]!.forms.nom} on. Voitko neuvoa reitin?`, "Я не знаю, де це. Можеш пояснити дорогу?", "Кур'єр не знає міста: веди його крок за кроком."),
  empty: say("Täällä ei ole taloa.", "Тут немає будинку.", "Стрілка показує, куди дивиться кур'єр: праворуч і ліворуч — так, як бачить він."),
} as const;

const ALLATIVE = ["", "seuraavalle", "toiselle", "kolmannelle"], INESSIVE = ["", "seuraavassa", "toisessa", "kolmannessa"];
/** `asked`: the sentence began «Voisitko…», so its verbs stand in the dictionary form. */
interface Piece { tokens: CommandToken[]; said: string; asked: "gen" | "nom" | null }
/** A sentence as separate commands: «Kävele suoraan ja käänny oikealle, sitten vasemmalle». */
function piecesOf(sentence: string, notes: CommandNote[]): Piece[] {
  const need = sentence.toLocaleLowerCase("fi-FI").split(/[\s,]+/).find(w => NEEDS_INF.has(w)), asked = !need ? null : YOU_GO.has(need) ? "gen" as const : "nom" as const;
  // «kääntykää sitten oikealle» is one command: «sitten» starts a new one only when it does not follow the verb itself
  const parts = sentence.split(/älä|älkää/iu.test(sentence) ? /,|\b(?:ja|vaan|mutta)\b(?:\s+sitten\b)?/iu : /,|\b(?:ja|mutta)\b(?:\s+sitten\b)?/iu).flatMap(p => {
    const cut = /\s+sitten\s+/iu.exec(p), before = cut ? p.slice(0, cut.index).trim().split(/\s+/).at(-1)!.toLocaleLowerCase("fi-FI") : "";
    return cut && !TURN.has(before) && !GO.has(before) ? [p.slice(0, cut.index), p.slice(cut.index + cut[0].length)] : [p];
  });
  return parts.map(p => p.trim()).filter(Boolean).map(said => {
    const r = readTokens(said, KNOWN);
    notes.push(...r.notes);
    return { said, tokens: r.tokens, asked };
  });
}
function readPiece(p: Piece, notes: CommandNote[]): Op | CommandAsk {
  const odd = p.tokens.find(t => t.word === null);
  if (odd) return unknownWord(odd.said);
  const w = p.tokens.map(t => t.word!), has = (x: string) => w.includes(x), pick = <T,>(m: Readonly<Record<string, T>>): [string, T] | null => { const k = w.find(x => Object.hasOwn(m, x)); return k ? [k, m[k]!] : null; };
  if (has("älä") || has("älkää")) return { k: "nothing" };
  if (w.some(x => NOT_TO_YOU.has(x))) return ASK.person;
  if (w.some(x => INF.has(x)) && !p.asked) return ASK.infinitive;
  const place = w.map(x => PLACE_FORM.get(x)).find(Boolean) ?? null;
  const whole = place ? TOWN_PLACES[place.id]!.forms : null, form = place && w.find(x => PLACE_FORM.has(x))!;
  const to = pick(TO_SIDE), on = pick(ON_SIDE), bare = pick(BARE_SIDE), nth = pick(NTH), cross = pick(CROSSING), street = pick(STREET);
  const turning = w.some(x => TURN.has(x)) || has("kääntyä"), stopping = w.some(x => STOP.has(x)) || has("pysähtyä");
  const need = (c: NounCase, why: string) => { if (place && place.c !== c) notes.push({ said: form!, better: whole![c], why_uk: why }); };

  if ((has("on") || has("löytyy") || (place && has("näet") && on)) && !(has("kunnes") && !on)) {                                                    // «Kirjasto on oikealla puolella»
    const house = place || w.some(x => THE_HOUSE.has(x));
    if (!house) return ASK.what;
    const side = on ?? (has("löytyy") && bare && /lta$/.test(bare[0]) ? bare : null);
    if (!side) return to || bare ? ASK.sideIs : ASK.sideHouse;
    if (place && !has("näet")) need("nom", "про кого або про що йдеться, стоїть у nominatiivi");
    return { k: "side", place: place?.id ?? null, side: side[1], ...(has("jälkeen") ? { when: "after" as const } : has("ennen") ? { when: "before" as const } : {}) };
  }
  if (has("perillä") || has("perille")) return { k: "arrived" };
  if (stopping) {
    if (!place) return { k: "nothing" };
    if (place.c === "nom" || place.c === "par") need("gen", "перед eteen, kohdalle, luo стоїть genetiivi");
    return { k: "stop", place: place.id };
  }
  if ((has("takaisin") || has("ympäri")) && !to) return { k: "turn", way: "back" };
  if (turning || to) {
    if (!to) return on ? ASK.whither(on[0]) : bare ? ASK.bare : ASK.which;
    if (place) {
      if (has("jälkeen")) { need("gen", "перед jälkeen стоїть genetiivi"); return { k: "turn", way: to[1], after: place.id }; }
      if (has("ennen")) { need("par", "після ennen стоїть partitiivi"); return { k: "turn", way: to[1], before: place.id }; }
      return ASK.aroundPlace;
    }
    if (nth) {
      const c = nth[1][1];
      if (street && (c === "par" || c === "all")) { if (c === "par") notes.push({ said: `${nth[0]} ${street[0]}`, better: `${ALLATIVE[nth[1][0]]} kadulle`, why_uk: "повертають куди — на вулицю: seuraavalle kadulle" }); return { k: "turn", way: to[1], nth: nth[1][0] }; }
      if (cross && c === "ade" && cross[1] === "ade") { notes.push({ said: `${nth[0]} ${cross[0]}`, better: `${INESSIVE[nth[1][0]]} risteyksessä`, why_uk: "на перехресті — закінчення -ssä" }); return { k: "turn", way: to[1], nth: nth[1][0] }; }
      if (cross && cross[1] !== c) return ASK.crossing;
      if (cross ? c !== "ela" && c !== "ine" && c !== "ill" : !(street || c === "ela" || c === "ine")) return ASK.crossing;
      return { k: "turn", way: to[1], nth: nth[1][0] };
    }
    if (cross && !["ela", "ine"].includes(cross[1])) return ASK.crossing;
    return { k: "turn", way: to[1], ...(cross ? { nth: 1 } : {}) };
  }
  if (place && w.some(x => PAST.has(x))) return { k: "straight", past: place.id };
  if (place && has("ohi")) { need("gen", "перед ohi стоїть genetiivi"); return { k: "straight", past: place.id }; }
  if (place) return { k: "straight", to: place.id, ...(has("kunnes") ? { sure: true } : {}) };
  const block = pick(BLOCK), num = pick(NUMBER);
  if (block) {
    const n = num?.[1] ?? 1, gen = has("verran") || has("päässä"), whole1 = gen || w.some(x => YOU_GO.has(x)) || p.asked === "gen";
    // «kävele yksi kortteli», «kävelet yhden korttelin», «yhden korttelin verran»; «kaksi korttelia», «kahden korttelin verran»
    const right = n > 1 ? gen ? "korttelin" : "korttelia" : whole1 ? "korttelin" : "kortteli", count = n > 1 ? null : whole1 ? "yhden" : "yksi";
    const why = n > 1 ? gen ? "перед verran стоїть genetiivi: kahden korttelin verran" : "після числа, більшого за один, стоїть partitiivi однини"
      : gen ? "перед verran стоїть genetiivi: yhden korttelin verran" : whole1 ? "тут відстань стоїть у genetiivi: voisitko kävellä yhden korttelin" : "після наказової форми відстань стоїть у nominatiivi: kävele yksi kortteli; з verran — genetiivi: yhden korttelin verran";
    if (block[0] !== right) notes.push({ said: block[0], better: right, why_uk: block[0] === "kortellia" ? "написання" : why });
    if (count && num && /^y/.test(num[0]) && num[0] !== count) notes.push({ said: num[0], better: count, why_uk: why });
    return { k: "straight", n };
  }
  if (cross) {
    if (num && cross[1] === "par") return { k: "straight", n: num[1] };
    if (cross[1] === "gen" && has("yli")) return { k: "straight", n: num?.[1] ?? nth?.[1][0] ?? 1 };
    if (cross[1] === "all") { notes.push({ said: cross[0], better: "risteykseen", why_uk: "ідуть до перехрестя: seuraavaan risteykseen" }); return { k: "straight", n: nth?.[1][0] ?? 1 }; }
    if (cross[1] !== "ill") return say("Anteeksi, minne asti minä menen?", "Перепрошую, до якого місця мені йти?", "Ідуть «до перехрестя»: seuraavaan risteykseen, toiseen risteykseen.");
    if (nth && nth[1][1] !== "ill") return ASK.crossing;
    return { k: "straight", n: nth?.[1][0] ?? 1 };
  }
  if (has("loppuun")) return { k: "straight", end: true };
  if (has("suoraan") || has("eteenpäin") || w.some(x => GO.has(x) || INF.has(x))) return { k: "straight" };
  return bare || on ? ASK.bare : ASK.what;
}

/* ---- going ---- */

/** One command as it went: the places the courier passed, and why it stopped there, if it did. */
export interface CourierStep { said: string; path: CourierAt[]; ask: CommandAsk | null; notes: CommandNote[] }
export interface CourierRun { at: CourierAt; moved: boolean; steps: CourierStep[]; /** The building it stands at, if the words named its side. */ found: TownPlace | null; blocks: number }
const isAsk = (x: Op | CommandAsk): x is CommandAsk => "reply_fi" in x;

/** The courier follows a message from where it stands and stops at the first thing it cannot do. */
export function followWords(town: Town, from: CourierAt, text: string, goal: TownPlace | null = null, movedBefore = false): CourierRun {
  let at = from, moved = movedBefore, found: TownPlace | null = null, blocks = 0;
  const steps: CourierStep[] = [], read: { said: string; op: Op | CommandAsk; notes: CommandNote[] }[] = [];
  for (const sentence of sentencesOf(text)) for (const p of (() => { const n: CommandNote[] = []; const ps = piecesOf(sentence, n); return ps.map((x, i) => ({ x, n: i === 0 ? n : [] })); })()) {
    const notes = [...p.n];
    if (p.x.tokens.every(t => t.word !== null && CALM_WORDS.includes(t.word))) continue;                                 // «Kiitos!»
    read.push({ said: p.x.said, op: readPiece(p.x, notes), notes });
  }
  if (read.length === 0) return { at, moved, steps: [{ said: text.trim(), path: [], ask: ASK.what, notes: [] }], found, blocks };
  /** «Kävele suoraan» alone says no distance: the next words may. */
  let open = false;
  for (let i = 0; i < read.length; i++) {
    const { said, op, notes } = read[i]!, path: CourierAt[] = [];
    let ask: CommandAsk | null = null;
    const go = (): boolean => {
      const road = roadAhead(town, at);
      if (road !== "open") { ask = road === "closed" ? ASK.closed : ASK.edge; return false; }
      at = ahead(at); moved = true; blocks++; path.push(at);
      return true;
    };
    const near = (p: TownPlace) => (["left", "right"] as const).some(s => besideAhead(town, at, s) === p), passed = (p: TownPlace) => moved && (["left", "right"] as const).some(s => besideBehind(town, at, s) === p);
    /** Is there such a building beside this street further on? Counted before the first step, so nobody is sent off in vain. */
    const onTheWay = (p: TownPlace) => { let a = at; for (let k = 0; k <= TOWN_COLS + TOWN_ROWS; k++) { if ((["left", "right"] as const).some(s => besideAhead(town, a, s) === p)) return true; if (roadAhead(town, a) !== "open") return false; a = ahead(a); } return false; };
    if (isAsk(op)) ask = op;
    else if (op.k === "arrived") { if (open) go(); open = false; if (i === read.length - 1) ask = ASK.sideHouse; }
    else if (op.k === "straight") {
      const next = read[i + 1]?.op;
      if (op.end) { open = false; while (roadAhead(town, at) === "open") go(); }
      else if (op.n === undefined && !op.past && !op.to) {
        if (next && !isAsk(next) && next.k !== "nothing" && next.k !== "arrived") open = true; else go();
      } else {
        open = false;
        const p = op.past ?? op.to;
        if (p) {
          if (op.past ? !onTheWay(p) : !onTheWay(p) && !passed(p)) ask = op.to && !op.sure ? ASK.farAway(p) : ASK.notHere(p);
          else if (op.past) { while (!near(p) && go()); if (!ask) go(); } else while (!near(p) && !passed(p) && go());
        } else for (let k = 0; k < op.n! && go(); k++);
      }
    } else if (op.k === "turn") {
      const p = op.after ?? op.before;
      if (p) {
        if (!onTheWay(p) && !(op.after && passed(p))) ask = ASK.notHere(p);
        else if (op.after) { if (!passed(p)) { while (!near(p) && go()); if (!ask) go(); } } else while (!near(p) && go());
      } else for (let k = 0; k < (op.nth ?? (open ? 1 : 0)) && go(); k++);
      if (!ask) { at = { ...at, h: turned(at.h, op.way === "right" ? 1 : op.way === "left" ? 3 : 2) }; moved = false; path.push(at); }
      open = false;
    } else if (op.k === "side" || op.k === "stop") {
      const at2 = (s: Side, when?: "after" | "before") => [when !== "before" && besideAhead(town, at, s), when !== "after" && moved && besideBehind(town, at, s)].filter((x): x is TownPlace => typeof x === "string");
      const sees = () => op.k === "side" ? at2(op.side, op.when) : (["left", "right"] as const).flatMap(s => at2(s));
      // «Museo on vasemmalla»: goes on until it is there
      if (op.place && !(op.k === "side" && op.when) && !sees().includes(op.place)) { const p = op.place, start = at, was = blocks; while (!sees().includes(p) && roadAhead(town, at) === "open") go(); if (!sees().includes(p)) { at = start; path.length = 0; blocks = was; } }
      else if (open) go();
      open = false;
      const here = sees(), p = op.place ?? (goal && here.includes(goal) ? goal : here[0] ?? null);
      if (p && here.includes(p)) found = p; else if (!ask) ask = op.place ? ASK.notHere(op.place) : ASK.empty;
    }
    steps.push({ said, path, ask, notes });
    if (ask) break;
  }
  return { at, moved, steps, found, blocks };
}

/** The fewest blocks from here to a place where the building stands beside the courier. */
export function shortestWay(town: Town, from: CourierAt, goal: TownPlace): number {
  const seen = new Map([[`${from.x},${from.y}`, 0]]), queue: CourierAt[] = [from];
  while (queue.length > 0) {
    const at = queue.shift()!, d = seen.get(`${at.x},${at.y}`)!;
    for (const h of [0, 1, 2, 3] as const) if ((["left", "right"] as const).some(s => roadAhead(town, { ...at, h }) !== "edge" && besideAhead(town, { ...at, h }, s) === goal)) return d;
    for (const h of [0, 1, 2, 3] as const) if (roadAhead(town, { ...at, h }) === "open") {
      const to = ahead({ ...at, h }), k = `${to.x},${to.y}`;
      if (!seen.has(k)) { seen.set(k, d + 1); queue.push(to); }
    }
  }
  return Infinity;
}

/* ---- trips ---- */

export interface CourierTrip {
  id: string; level: string; kind: "follow" | "guide"; title_uk: string; intro_uk: string;
  town: Town; from: CourierAt; goal: TownPlace;
  /** follow: the way as it is said; `plain_fi` is the same way in the words this file reads, when `lines_fi` says it more freely. */
  lines_fi?: string[]; lines_uk?: string[]; plain_fi?: string[];
  /** guide: one possible way, shown only afterwards. */ model_fi?: string[]; hint_uk?: string;
}
export function tripProblems(t: CourierTrip): string[] {
  const out: string[] = [], ids = Object.keys(TOWN_PLACES);
  if (t.town.places.length !== TOWN_COLS * TOWN_ROWS || new Set(t.town.places).size !== t.town.places.length || t.town.places.some(p => !ids.includes(p))) out.push("town");
  if (!t.town.places.includes(t.goal) || !inTown(t.from.x, t.from.y) || shortestWay(t.town, t.from, t.goal) === Infinity) out.push("goal");
  const words = t.kind === "follow" ? t.plain_fi ?? t.lines_fi : t.model_fi;
  if (!words?.length || (t.kind === "follow" && t.lines_uk?.length !== t.lines_fi?.length) || (t.plain_fi && t.plain_fi.length !== t.lines_fi?.length)) out.push("lines");
  else {
    const run = followWords(t.town, t.from, words.join(" "), t.goal);
    if (run.found !== t.goal || run.steps.some(s => s.ask || s.notes.length > 0)) out.push(`way: ${run.steps.find(s => s.ask)?.said ?? run.found}`);
  }
  return out;
}

const NTH_FROM = ["", "seuraavasta", "toisesta", "kolmannesta"], TO_NTH = ["", "seuraavaan", "toiseen", "kolmanteen"], FAR = ["", "yhden korttelin verran", "kaksi korttelia", "kolme korttelia"];
const NTH_UK = ["", "наступному", "другому", "третьому"], TO_NTH_UK = ["", "наступного", "другого", "третього"], FAR_UK = ["", "один квартал", "два квартали", "три квартали"];
const TURN_FI = { right: "oikealle", left: "vasemmalle" } as const, TURN_UK = { right: "праворуч", left: "ліворуч" } as const, ON_FI = { right: "oikealla", left: "vasemmalla" } as const;
/** Every sentence `makeTrip` can say: each has its own recording. */
export function tripLines(): { fi: string; uk: string }[] {
  const n = [1, 2, 3], sides = ["right", "left"] as const;
  return [
    ...n.map(k => ({ fi: `Kävele suoraan ${FAR[k]}.`, uk: `Іди прямо ${FAR_UK[k]}.` })), ...n.map(k => ({ fi: `Mene suoraan ${TO_NTH[k]} risteykseen.`, uk: `Іди прямо до ${TO_NTH_UK[k]} перехрестя.` })),
    ...n.flatMap(k => sides.map(s => ({ fi: `Käänny ${NTH_FROM[k]} risteyksestä ${TURN_FI[s]}.`, uk: `Поверни на ${NTH_UK[k]} перехресті ${TURN_UK[s]}.` }))), ...sides.map(s => ({ fi: `Käänny ${TURN_FI[s]}.`, uk: `Поверни ${TURN_UK[s]}.` })),
    ...Object.values(TOWN_PLACES).map(p => ({ fi: `Kulje ${p.forms.gen} ohi.`, uk: `Пройди повз ${p.what_uk}.` })), ...sides.map(s => ({ fi: `Talo on heti risteyksen jälkeen ${ON_FI[s]}.`, uk: `Будинок одразу за перехрестям ${TURN_UK[s]}.` })),
  ];
}
const LINE_UK = new Map(tripLines().map(l => [l.fi, l.uk]));

/** A new way each time: the same seed gives the same one. `turns` 1–3 makes it longer. */
export function makeTrip(kind: "follow" | "guide", seed: number, turns: 1 | 2 | 3): CourierTrip {
  const next = seeded(seed), int = (n: number) => Math.floor(next() * n);
  for (;;) {
    const town: Town = { places: mixed(Object.keys(TOWN_PLACES), next) };
    const bottom = next() < 0.5, from: CourierAt = bottom ? { x: int(TOWN_COLS + 1), y: TOWN_ROWS, h: 0 } : { x: next() < 0.5 ? 0 : TOWN_COLS, y: 1 + int(TOWN_ROWS - 1), h: 1 };
    if (!bottom) from.h = from.x === 0 ? 1 : 3;
    let at = from;
    const lines: string[] = [], open = (a: CourierAt) => { let n = 0; for (let b = a; roadAhead(town, b) === "open"; b = ahead(b)) n++; return n; };
    const walk = (n: number) => { for (let i = 0; i < n; i++) at = ahead(at); };
    let good = true;
    for (let t = 0; t < turns && good; t++) {
      const free = Math.min(3, open(at));
      if (free === 0) { good = false; break; }
      const n = 1 + int(free), s: Side = next() < 0.5 ? "right" : "left", way = int(3);
      const beside = [besideAhead(town, at, "left"), besideAhead(town, at, "right")].filter((x): x is string => !!x);
      if (way === 0) lines.push(`Käänny ${NTH_FROM[n]} risteyksestä ${TURN_FI[s]}.`);
      else lines.push(way === 1 && n === 1 && beside.length > 0 ? `Kulje ${TOWN_PLACES[beside[int(beside.length)]!]!.forms.gen} ohi.` : next() < 0.5 ? `Kävele suoraan ${FAR[n]}.` : `Mene suoraan ${TO_NTH[n]} risteykseen.`, `Käänny ${TURN_FI[s]}.`);
      walk(n); at = { ...at, h: turned(at.h, s === "right" ? 1 : 3) };
      if (open(at) === 0) good = false;
    }
    if (!good) continue;
    const side: Side = next() < 0.5 ? "right" : "left", goal = besideAhead(town, at, side);
    if (!goal || shortestWay(town, from, goal) < 1) continue;
    lines.push(`Talo on heti risteyksen jälkeen ${ON_FI[side]}.`);
    const run = followWords(town, from, lines.join(" "), goal);
    if (run.found !== goal || run.steps.some(x => x.ask || x.notes.length > 0)) continue;
    const common = { id: `gc-new-${kind}`, level: "", kind, title_uk: "Нова дорога", intro_uk: "", town, from, goal } as const;
    return kind === "follow" ? { ...common, lines_fi: lines, lines_uk: lines.map(l => LINE_UK.get(l)!) } : { ...common, model_fi: lines };
  }
}
