/**
 * «Кімната» (gamification, task-based, evidence-guided-listening, contrast-uk-fi): things and places in one room. Either the
 * learner hears where each thing goes and puts it there, or sees how the room should look and tells it in Finnish: the thing
 * lands exactly where the words put it. «Where to» (pöydälle, pöydän alle) against «where» (pöydällä, pöydän alla) is the
 * move itself here, not a question about grammar.
 */
import { CALM_WORDS, forms, mixed, readTokens, seeded, sentencesOf, unknownWord, type CommandAsk, type CommandNote, type NounCase, type NounForms } from "./gameWords.ts";

interface Noun { uk: string; /** кого, що */ what_uk: string; forms: NounForms }
const noun = (uk: string, row: string, what_uk = uk): Noun => ({ uk, what_uk, forms: forms(row) });
export const ROOM_THINGS: Readonly<Record<string, Noun>> = Object.freeze({
  lamppu: noun("лампа", "lamppu lampun lamppua lampussa lampusta lamppuun lampulla lampulta lampulle", "лампу"),
  kirja: noun("книжка", "kirja kirjan kirjaa kirjassa kirjasta kirjaan kirjalla kirjalta kirjalle", "книжку"),
  kissa: noun("кіт", "kissa kissan kissaa kissassa kissasta kissaan kissalla kissalta kissalle", "кота"),
  laukku: noun("сумка", "laukku laukun laukkua laukussa laukusta laukkuun laukulla laukulta laukulle", "сумку"),
  kukka: noun("квітка", "kukka kukan kukkaa kukassa kukasta kukkaan kukalla kukalta kukalle", "квітку"),
  pallo: noun("м'яч", "pallo pallon palloa pallossa pallosta palloon pallolla pallolta pallolle", "м'яч"),
  kello: noun("годинник", "kello kellon kelloa kellossa kellosta kelloon kellolla kellolta kellolle", "годинник"),
});
export const FURNITURE: Readonly<Record<string, Noun>> = Object.freeze({
  pöytä: noun("стіл", "pöytä pöydän pöytää pöydässä pöydästä pöytään pöydällä pöydältä pöydälle"),
  sohva: noun("диван", "sohva sohvan sohvaa sohvassa sohvasta sohvaan sohvalla sohvalta sohvalle"),
  hylly: noun("полиця", "hylly hyllyn hyllyä hyllyssä hyllystä hyllyyn hyllyllä hyllyltä hyllylle"),
  kaappi: noun("шафа", "kaappi kaapin kaappia kaapissa kaapista kaappiin kaapilla kaapilta kaapille"),
  ovi: noun("двері", "ovi oven ovea ovessa ovesta oveen ovella ovelta ovelle"),
  sänky: noun("ліжко", "sänky sängyn sänkyä sängyssä sängystä sänkyyn sängyllä sängyltä sängylle"),
  matto: noun("килим", "matto maton mattoa matossa matosta mattoon matolla matolta matolle"),
  ikkuna: noun("вікно", "ikkuna ikkunan ikkunaa ikkunassa ikkunasta ikkunaan ikkunalla ikkunalta ikkunalle"),
  ikkunalauta: noun("підвіконня", "ikkunalauta ikkunalaudan ikkunalautaa ikkunalaudassa ikkunalaudasta ikkunalautaan ikkunalaudalla ikkunalaudalta ikkunalaudalle"),
  lattia: noun("підлога", "lattia lattian lattiaa lattiassa lattiasta lattiaan lattialla lattialta lattialle"),
});
/** The places a thing can stand in: `to` answers «mihin?», `at` answers «missä?». */
export const ROOM_SPOTS: Readonly<Record<string, { to: string; at: string; to_uk: string; at_uk: string }>> = Object.freeze({
  "table-on": { to: "pöydälle", at: "pöydällä", to_uk: "на стіл", at_uk: "на столі" },
  "table-under": { to: "pöydän alle", at: "pöydän alla", to_uk: "під стіл", at_uk: "під столом" },
  "table-beside": { to: "pöydän viereen", at: "pöydän vieressä", to_uk: "біля столу (куди)", at_uk: "біля столу" },
  "sofa-on": { to: "sohvalle", at: "sohvalla", to_uk: "на диван", at_uk: "на дивані" },
  "sofa-front": { to: "sohvan eteen", at: "sohvan edessä", to_uk: "перед диваном (куди)", at_uk: "перед диваном" },
  "sofa-beside": { to: "sohvan viereen", at: "sohvan vieressä", to_uk: "біля дивана (куди)", at_uk: "біля дивана" },
  "shelf-on": { to: "hyllylle", at: "hyllyllä", to_uk: "на полицю", at_uk: "на полиці" },
  "closet-in": { to: "kaappiin", at: "kaapissa", to_uk: "у шафу", at_uk: "у шафі" },
  "closet-on": { to: "kaapin päälle", at: "kaapin päällä", to_uk: "на шафу", at_uk: "на шафі" },
  "door-front": { to: "oven eteen", at: "oven edessä", to_uk: "перед дверима (куди)", at_uk: "перед дверима" },
  "bed-on": { to: "sängylle", at: "sängyllä", to_uk: "на ліжко", at_uk: "на ліжку" },
  "bed-under": { to: "sängyn alle", at: "sängyn alla", to_uk: "під ліжко", at_uk: "під ліжком" },
  "between": { to: "sängyn ja pöydän väliin", at: "sängyn ja pöydän välissä", to_uk: "між ліжком і столом (куди)", at_uk: "між ліжком і столом" },
  "rug-on": { to: "matolle", at: "matolla", to_uk: "на килим", at_uk: "на килимі" },
  "window-on": { to: "ikkunalaudalle", at: "ikkunalaudalla", to_uk: "на підвіконня", at_uk: "на підвіконні" },
});
export type RoomSpot = string;
/** Thing → place. A second thing of the same kind carries a number: «kirja2». */
export type RoomState = Readonly<Record<string, RoomSpot>>;
export const thingKind = (id: string): string => id.replace(/\d$/, "");
export const thingAt = (r: RoomState, spot: RoomSpot): string | null => Object.keys(r).find(t => r[t] === spot) ?? null;

const list = (s: string) => new Set(s.split(" "));
const ON: Readonly<Record<string, RoomSpot>> = { pöytä: "table-on", sohva: "sofa-on", hylly: "shelf-on", sänky: "bed-on", matto: "rug-on", ikkuna: "window-on", ikkunalauta: "window-on", kaappi: "closet-on" };
type Rel = "on" | "in" | "under" | "beside" | "front" | "between" | "behind";
const REL_TO: Readonly<Record<string, Rel>> = { päälle: "on", sisään: "in", sisälle: "in", alle: "under", viereen: "beside", vierelle: "beside", luo: "beside", luokse: "beside", eteen: "front", väliin: "between", taakse: "behind" };
const REL_FROM = list("päältä sisältä alta vierestä luota edestä välistä takaa");
const REL_AT: Readonly<Record<string, string>> = { päällä: "päälle", sisällä: "sisään", alla: "alle", vieressä: "viereen", luona: "luo", edessä: "eteen", välissä: "väliin", takana: "taakse" };
const WITH_REL: Readonly<Record<string, RoomSpot>> = { "pöytä under": "table-under", "pöytä beside": "table-beside", "sohva front": "sofa-front", "sohva beside": "sofa-beside", "kaappi in": "closet-in", "ovi front": "door-front", "sänky under": "bed-under", "sänky beside": "between" };

const COMMAND = list("laita laittakaa laitetaan pane pankaa pannaan siirrä siirtäkää siirretään vie viekää viedään nosta nostakaa nostetaan laske laskekaa aseta asettakaa asetetaan heitä heittäkää heitetään tuo tuokaa pistä pistäkää pistetään laitapa panepa siirräpä viepä nostapa laitetaanko pannaanko siirretäänkö viedäänkö nostetaanko kuuluu");
const YOU = list("laitat laitatte panet panette siirrät siirrätte viet viette nostat nostatte pistät laittaisitko panisitko siirtäisitkö veisitkö nostaisitko laittaisitteko siirtäisittekö laitatko siirrätkö nostatko"), INF = list("laittaa panna siirtää viedä nostaa laskea asettaa heittää tuoda pistää");
const TAKE = list("ota ottakaa otetaan otat ottaa"), WITH_GEN = list("voi voit voitte voisit voisitko voisitteko voitko voitteko saat haluan haluaisin"), WITH_NOM = list("pitää täytyy pitäisi täytyisi kannattaa kannattaisi");
const NOT_TO_YOU = list("laitan panen siirrän vien nostan lasken asetan heitän tuon panee laitamme panemme siirrämme viemme");
const IT = list("se sen sitä");
const THING = new Map(Object.entries(ROOM_THINGS).flatMap(([id, n]) => (Object.entries(n.forms) as [NounCase, string][]).map(([c, f]) => [f, { id, c }] as const)));
const PIECE = new Map(Object.entries(FURNITURE).flatMap(([id, n]) => (Object.entries(n.forms) as [NounCase, string][]).map(([c, f]) => [f, { id, c }] as const)));
const KNOWN = new Set([...COMMAND, ...YOU, ...INF, ...TAKE, ...WITH_GEN, ...WITH_NOM, ...NOT_TO_YOU, ...IT, ...THING.keys(), ...PIECE.keys(), ...Object.keys(REL_TO), ...Object.keys(REL_AT), ...CALM_WORDS, "sinun", "teidän", "ja", "älä", "älkää", "pois", "tuo", "tuon", "tämä", "tämän", "on", "ovat", "vaan", "mutta", "takaisin", "sinne", "tuonne", "tänne", "paikka", "oleva", "olevan", "olevaa", ...REL_FROM]);

const say = (reply_fi: string, reply_uk: string, look_uk: string): CommandAsk => ({ reply_fi, reply_uk, look_uk });
const ASK = {
  whither: (said: string, better: string) => say("Anteeksi, mihin minä panen sen?", "Перепрошую, куди мені це покласти?", `Форма ${said} каже «де». Покласти — це «куди»: ${better}.`),
  noPlace: say("Mihin minä panen sen?", "Куди мені це покласти?", "Додай місце: pöydälle, kaappiin, sohvan eteen."),
  noThing: say("Mitä minä siirrän?", "Що мені перекласти?", "Додай річ: lamppu, kirja, laukku."),
  oneThing: say("Yksi tavara kerrallaan, kiitos.", "По одній речі, будь ласка.", "На одному місці стоїть одна річ: скажи окремо, куди покласти кожну."),
  person: say("Anteeksi, kuka? Minäkö?", "Перепрошую, хто? Я?", "Коли просиш когось, дієслово стоїть у наказовій формі: laita, pane, siirrä; на «ви» — laittakaa, pankaa, siirtäkää."),
  infinitive: say("Anteeksi, mitä minun pitää tehdä?", "Перепрошую, що мені зробити?", "Це форма зі словника. Для прохання потрібна наказова: laita, pane, siirrä."),
  floor: say("Mihin kohtaan lattiaa?", "Куди саме на підлогу?", "Назви предмет поруч: sohvan eteen, pöydän viereen, sängyn alle."),
  closet: say("Kaappiin vai kaapin päälle?", "У шафу чи на шафу?", "Усередину — kaappiin, зверху — kaapin päälle."),
  between: say("Minkä väliin?", "Між чим?", "Назви обидва предмети в genetiivi: sängyn ja pöydän väliin."),
  noRoom: say("Siihen en voi panna mitään.", "Туди я не можу нічого покласти.", "Обери місце, позначене на малюнку."),
  told: say("Niin on. Mitä minä teen?", "Так і є. Що мені зробити?", "Це речення описує кімнату. Додай прохання: laita, pane, siirrä — і куди."),
  taken: (t: string) => { const n = ROOM_THINGS[thingKind(t)]!; return say(`Siinä on jo ${n.forms.nom}.`, `Там уже щось є (${n.uk}).`, "Спершу звільни це місце або обери інше."); },
  notHere: (t: string) => { const n = ROOM_THINGS[t]!; return say(`Täällä ei ole ${n.forms.par}.`, `Тут немає такої речі (${n.uk}).`, "Подивися, які речі є в кімнаті."); },
  what: say("Anteeksi, en ymmärtänyt. Voitko sanoa sen toisin?", "Перепрошую, не розумію. Можеш сказати інакше?", "Одне прохання — одна річ і одне місце: Laita kirja pöydälle."),
} as const;

export interface RoomMove { said: string; thing: string | null; to: RoomSpot | null; ask: CommandAsk | null; notes: CommandNote[] }
export interface RoomRun { room: RoomState; moves: RoomMove[] }

/** The words of one command without what only says which thing is meant: «matolla oleva», «sängyn alta», «lampun viereen». */
function bare(words: string[]): string[] {
  const w = [...words], cut = (i: number) => { w.splice(i, 1); };
  for (let i = w.length - 1; i >= 0; i--) {
    const x = w[i];
    if (x === undefined) continue;
    if (/^oleva[an]?$/.test(x)) { cut(i); let j = i - 1; if (j >= 0 && Object.hasOwn(REL_AT, w[j]!)) cut(j--); if (j >= 0 && PIECE.has(w[j]!)) cut(j); }
    else if (REL_FROM.has(x)) { cut(i); let j = i - 1; while (j >= 0 && (w[j] === "ja" || PIECE.get(w[j]!)?.c === "gen")) cut(j--); }
    // «pöydälle lampun viereen»: the lamp only helps to find the place
    else if (Object.hasOwn(REL_TO, x) && i > 0 && (THING.get(w[i - 1]!)?.c === "gen" || w[i - 1] === "sen")) { cut(i); cut(i - 1); }
  }
  return w;
}
/** One command's words → the thing and the place, or a question. */
function readCommand(words: string[], notes: CommandNote[], last: string | null, asked: "gen" | "nom" | null): { thing: string; to: RoomSpot } | { only: string; told?: true } | CommandAsk | null {
  let w = bare(words);
  if (w.includes("älä") || w.includes("älkää")) return null;
  if (w.some(x => NOT_TO_YOU.has(x))) return ASK.person;
  if (w.some(x => INF.has(x)) && !asked) return ASK.infinitive;
  const things = w.flatMap(x => { const t = THING.get(x); return t ? [{ ...t, said: x }] : []; });
  if (new Set(things.map(t => t.id)).size > 1) return ASK.oneThing;
  const it = w.some(x => IT.has(x) || x === "vaan") ? last : null, thing = things[0]?.id ?? it, says = w.includes("on") || w.includes("ovat"), belongs = says && w.includes("paikka");
  if (says && !belongs && !w.some(x => COMMAND.has(x) || YOU.has(x) || INF.has(x))) return thing ? { only: thing, told: true } : ASK.what;      // «Kirja on matolla. Laita se…»
  // «Kirjan paikka on hyllyllä»: said with «where», meant as «where to»
  if (belongs) w = w.map(x => REL_AT[x] ?? (PIECE.get(x)?.c === "ade" ? FURNITURE[PIECE.get(x)!.id]!.forms.all : PIECE.get(x)?.c === "ine" ? FURNITURE[PIECE.get(x)!.id]!.forms.ill : x));
  // «Laita lamppu…», but «Voisitko laittaa lampun…» and «Laitat lampun…»
  const right: NounCase = belongs || asked === "gen" || w.some(x => YOU.has(x)) ? "gen" : "nom", t = things[0];
  if (t && t.c !== right && (t.c === "nom" || t.c === "gen" || t.c === "par")) notes.push({ said: t.said, better: ROOM_THINGS[t.id]!.forms[right],
    why_uk: right === "gen" ? "тут уся річ стоїть у genetiivi: voisitko laittaa lampun" : asked ? "після pitää, täytyy, kannattaa річ стоїть у nominatiivi: pitää laittaa lamppu" : "після наказової форми (laita, pane) річ стоїть у nominatiivi" });
  const from = (c: NounCase) => c === "abl" || c === "ela", relI = w.findIndex(x => Object.hasOwn(REL_TO, x)), relAt = w.find(x => Object.hasOwn(REL_AT, x));
  const pieces = w.flatMap((x, i) => { const p = PIECE.get(x); return p ? [{ ...p, said: x, i }] : []; }).filter(p => !from(p.c));
  if (w.some(x => TAKE.has(x)) && thing && relI < 0 && pieces.length === 0) return { only: thing };                   // «Ota kirja hyllyltä»
  // «pöydälle ikkunan viereen»: a place that is whole by itself wins, what follows only describes it; the floor is never enough
  const whole = pieces.find(p => p.id !== "lattia" && (p.c === "all" || (p.c === "ill" && p.id === "kaappi")) && p.i !== relI - 1);
  const rel = relI >= 0 && !whole ? w[relI]! : null, goal = rel ? pieces.filter(p => p.i < relI && !(p.id === "lattia" && pieces.length > 1)) : whole ? [whole] : pieces.filter(p => !(p.id === "lattia" && pieces.length > 1));
  if (!rel && !relAt && goal.length === 0) return !thing ? ASK.what : ASK.noPlace;
  if (!thing) return ASK.noThing;
  if (relAt && !rel && !whole) return ASK.whither(relAt, REL_AT[relAt]!);
  if (rel) {
    const kind = REL_TO[rel]!, p = goal.at(-1);
    if (!p) return kind === "between" ? ASK.between : ASK.noPlace;
    for (const x of kind === "between" ? goal : [p]) if (x.c !== "gen") notes.push({ said: x.said, better: FURNITURE[x.id]!.forms.gen, why_uk: `перед ${rel} стоїть genetiivi` });
    if (kind === "between") return goal.length < 2 ? ASK.between : new Set(goal.map(x => x.id)).size === 2 && goal.every(x => x.id === "sänky" || x.id === "pöytä") ? { thing, to: "between" } : ASK.noRoom;
    const to = kind === "on" ? ON[p.id] : WITH_REL[`${p.id} ${kind}`];
    return to ? { thing, to } : p.id === "lattia" ? ASK.floor : ASK.noRoom;
  }
  const p = goal[0]!, f = FURNITURE[p.id]!.forms, good = p.id === "kaappi" ? f.ill : f.all;
  if (p.id === "lattia") return p.c === "all" || p.c === "ill" ? ASK.floor : ASK.whither(p.said, f.all);
  if (p.id === "ovi") return ASK.noRoom;
  if (p.c === "ade" || p.c === "ine") return ASK.whither(p.said, good);
  if (p.id === "kaappi") return p.c === "ill" ? { thing, to: "closet-in" } : p.c === "all" ? ASK.closet : ASK.noPlace;
  if (p.c === "all") return { thing, to: ON[p.id]! };
  if (p.c === "ill") {
    if (p.id !== "sänky" && p.id !== "hylly") notes.push({ said: p.said, better: f.all, why_uk: "на поверхню — закінчення -lle" });              // sänkyyn and hyllyyn are said too
    return { thing, to: ON[p.id]! };
  }
  return ASK.noPlace;
}

/** The helper in the room does what a message says, one thing after another, and stops at the first thing it cannot do. */
export function tidyByWords(room: RoomState, text: string, before: string | null = null): RoomRun {
  let now: RoomState = room, last = before, told = false;
  const moves: RoomMove[] = [];
  for (const sentence of sentencesOf(text)) {
    const { tokens, notes } = readTokens(sentence, KNOWN);
    if (tokens.every(t => t.word !== null && CALM_WORDS.includes(t.word))) continue;
    const has = (m: Set<string>) => tokens.some(t => t.word !== null && m.has(t.word)), asked = has(WITH_GEN) ? "gen" as const : has(WITH_NOM) ? "nom" as const : null;
    // «Laita lamppu pöydälle ja kirja hyllylle»: a new command starts when the one before it is whole
    const commands: typeof tokens[] = [[]];
    // «laita tuo kirja», «siirrä tuo lamppu»: «that», not «bring»
    tokens.forEach((t, i) => { if (t.word === "tuo" && (asked || (i > 0 && !["ja", "sitten", "vaan", "mutta"].includes(tokens[i - 1]!.word ?? "")))) t.word = "tämä"; });
    const verb = (x: string) => COMMAND.has(x) || YOU.has(x) || INF.has(x) || TAKE.has(x) || NOT_TO_YOU.has(x), goal = (x: string) => Object.hasOwn(REL_TO, x) || Object.hasOwn(REL_AT, x) || (PIECE.has(x) && !["nom", "gen", "par", "abl", "ela"].includes(PIECE.get(x)!.c));
    for (const [n, t] of tokens.entries()) {
      const cur = commands.at(-1)!, w = cur.map(x => x.word ?? ""), x = t.word ?? "", then = tokens[n + 1]?.word ?? "", mark = (THING.get(x)?.c === "gen" || x === "sen") && Object.hasOwn(REL_TO, then);
      if (x === "vaan" || x === "mutta" || ((x === "älä" || x === "älkää") && w.some(goal))) { commands.push([t]); continue; }
      if (w.some(y => y === "älä" || y === "älkää")) { cur.push(t); continue; }                                  // all that is asked not to be done
      if ((verb(x) && w.some(verb)) || ((verb(x) || THING.has(x) || IT.has(x)) && !mark && !(w.includes("oleva") && !w.some(verb)) && w.some(goal) && w.some(y => THING.has(y) || IT.has(y)))) commands.push([t]); else cur.push(t);
    }
    for (const [i, all] of commands.entries()) {
      const c = all.filter(t => t.word !== "mutta");
      if (c.every(t => t.word !== null && (CALM_WORDS.includes(t.word) || t.word === "ja"))) continue;
      const own = i === 0 ? notes : [], said = c.map(t => t.said).join(" "), odd = c.find(t => t.word === null);
      const got = odd ? unknownWord(odd.said) : readCommand(c.map(t => t.word!), own, last, asked);
      if (got === null) { last = c.map(t => THING.get(t.word!)?.id).find(Boolean) ?? last; moves.push({ said, thing: null, to: null, ask: null, notes: own }); continue; }
      let ask = "reply_fi" in got ? got : null, to: RoomSpot | null = null;
      const thing = "reply_fi" in got ? null : "only" in got ? got.only : got.thing;
      if (thing && !(thing in now)) ask = ASK.notHere(thing);
      else if (thing) {
        last = thing;
        if ("to" in got) { const there = thingAt(now, got.to); if (there && there !== thing) ask = ASK.taken(there); else { to = got.to; now = { ...now, [thing]: to }; } }
      }
      moves.push({ said, thing, to, ask, notes: own });
      told = "told" in got;
      if (ask) return { room: now, moves };
    }
  }
  if (told) moves[moves.length - 1] = { ...moves.at(-1)!, ask: ASK.told };                                               // a description alone moves nothing
  return { room: now, moves: moves.length > 0 ? moves : [{ said: text.trim(), thing: null, to: null, ask: ASK.what, notes: [] }] };
}

/* ---- tasks ---- */

export interface RoomStep { fi: string; uk: string; thing: string; to: RoomSpot }
export interface RoomTask {
  id: string; level: string; kind: "put" | "tell"; title_uk: string; intro_uk: string; start: RoomState;
  /** put: what is heard, one thing at a time. */ steps?: RoomStep[];
  /** tell: how the room should look, and one way to say it, shown only afterwards. */ target?: RoomState; model_fi?: string[]; hint_uk?: string;
}
export const sameRoom = (a: RoomState, b: RoomState): boolean => Object.keys({ ...a, ...b }).every(t => a[t] === b[t]);
/** Things that do not stand where they should. */
export const roomLeft = (now: RoomState, target: RoomState): string[] => Object.keys(target).filter(t => now[t] !== target[t]);
export function roomProblems(t: RoomTask): string[] {
  const out: string[] = [], good = (r: RoomState | undefined) => !!r && Object.entries(r).every(([k, v]) => thingKind(k) in ROOM_THINGS && v in ROOM_SPOTS) && new Set(Object.values(r)).size === Object.keys(r).length;
  if (!good(t.start)) out.push("start");
  if (t.kind === "put") {
    let now = t.start;
    if (!t.steps?.length) out.push("steps");
    for (const s of t.steps ?? []) { if (!(s.thing in now) || !(s.to in ROOM_SPOTS) || now[s.thing] === s.to || thingAt(now, s.to)) out.push(`step: ${s.fi}`); now = { ...now, [s.thing]: s.to }; }
  } else if (!good(t.target) || !t.model_fi?.length || Object.keys(t.start).some(k => /\d$/.test(k)) || Object.keys(t.start).sort().join() !== Object.keys(t.target!).sort().join()) out.push("target");
  else {
    const r = tidyByWords(t.start, t.model_fi.join(" "));
    if (!sameRoom(r.room, t.target!) || r.moves.some(m => m.ask || m.notes.length > 0)) out.push(`model: ${r.moves.find(m => m.ask || m.notes.length > 0)?.said ?? "room"}`);
  }
  return out;
}

/** What stands is put, what lies is laid, a cat is seated. */
const PUT_UK: Readonly<Record<string, string>> = { lamppu: "постав", kukka: "постав", kello: "постав", kissa: "посади" };
const VERBS = [["Laita", "Поклади"], ["Pane", "Поклади"], ["Siirrä", "Перемісти"]] as const;
/** «Laita lamppu pöydälle.»: each thing and place has one sentence of its own, with its own recording. */
export function roomLine(thing: string, to: RoomSpot): { fi: string; uk: string } {
  const [v, u] = VERBS[(Object.keys(ROOM_THINGS).indexOf(thing) + Object.keys(ROOM_SPOTS).indexOf(to)) % VERBS.length]!, where = ROOM_SPOTS[to]!.to_uk.replace(" (куди)", ""), what = ROOM_THINGS[thing]!.what_uk, put = PUT_UK[thing] ?? "поклади";
  // «перед диваном» says only where a thing stands: with «move» Ukrainian needs a second verb
  const uk = u !== "Перемісти" ? `${put[0]!.toUpperCase()}${put.slice(1)} ${what} ${where}` : /^(перед|між)/.test(where) ? `Перенеси ${what} і ${put} ${where}` : `Перемісти ${what} ${where.replace("біля", "до")}`;
  return { fi: `${v} ${ROOM_THINGS[thing]!.forms.nom} ${ROOM_SPOTS[to]!.to}.`, uk: `${uk}.` };
}
export const roomLines = (): { fi: string; uk: string }[] => Object.keys(ROOM_THINGS).flatMap(t => Object.keys(ROOM_SPOTS).map(s => roomLine(t, s)));
/** A new room each time: the same seed gives the same one. */
export function makeRoom(kind: "put" | "tell", seed: number, count: 3 | 4 | 5): RoomTask {
  const next = seeded(seed), things = mixed(Object.keys(ROOM_THINGS), next).slice(0, count), spots = mixed(Object.keys(ROOM_SPOTS), next);
  const start = Object.fromEntries(things.map((t, i) => [t, spots[i]!])), target = Object.fromEntries(things.map((t, i) => [t, spots[count + i]!]));
  const steps = things.map(t => ({ ...roomLine(t, target[t]!), thing: t, to: target[t]! }));
  return { id: `gr-new-${kind}`, level: "", kind, title_uk: "Нова кімната", intro_uk: "", start, ...(kind === "put" ? { steps } : { target, model_fi: steps.map(s => s.fi) }) };
}
