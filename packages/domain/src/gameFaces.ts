/**
 * «Знайди людину» (gamification, task-based, information-gap-decisions, evidence-guided-listening; SENS-09, IV2-06): twelve
 * drawn people, one of them is meant. By ear a description leads to that person; the other way round the learner asks in
 * Finnish, and each answer takes away the people it does not fit. The question is the move: what cannot be understood takes
 * nobody away and is asked about. A slip that leaves the question clear is answered, and the better form is named beside it.
 */
import { CALM_WORDS, mixed, readTokens, seeded, sentencesOf, unknownWord, type CommandAsk, type CommandNote } from "./gameWords.ts";
import type { GameEnd } from "./games.ts";

export type HairColour = "vaaleat" | "tummat" | "punaiset" | "harmaat";
export interface Face { name: string; hair: { colour: HairColour; long: boolean } | null; on: string[]; shirt: string; pet: string | null; does: string | null; smiles: boolean }

/** What can be asked and said: `yes` and `no` are whole sentences, each with its own recording. */
export interface Trait { yes_fi: string; no_fi: string; yes_uk: string; no_uk: string }
interface Thing { nom: string; par: string; gen: string; uk: string; plural?: true; also?: readonly [nom: string, par: string, gen: string][] }
const THINGS: Readonly<Record<string, Thing>> = {
  silmälasit: { nom: "silmälasit", par: "silmälaseja", gen: "silmälasien", uk: "окуляри", plural: true, also: [["lasit", "laseja", "lasien"], ["rillit", "rillejä", "rillien"]] },
  parta: { nom: "parta", par: "partaa", gen: "parran", uk: "борода" },
  viikset: { nom: "viikset", par: "viiksiä", gen: "viiksien", uk: "вуса", plural: true },
  hattu: { nom: "hattu", par: "hattua", gen: "hatun", uk: "капелюх" },
  pipo: { nom: "pipo", par: "pipoa", gen: "pipon", uk: "шапка", also: [["myssy", "myssyä", "myssyn"]] },
  korvakorut: { nom: "korvakorut", par: "korvakoruja", gen: "korvakorujen", uk: "сережки", plural: true, also: [["korvarenkaat", "korvarenkaita", "korvarenkaiden"], ["korvikset", "korviksia", "korvisten"], ["korvakoru", "korvakorua", "korvakorun"], ["korvis", "korvista", "korviksen"]] },
  kaulaliina: { nom: "kaulaliina", par: "kaulaliinaa", gen: "kaulaliinan", uk: "шарф", also: [["huivi", "huivia", "huivin"], ["kaulahuivi", "kaulahuivia", "kaulahuivin"]] },
  koira: { nom: "koira", par: "koiraa", gen: "koiran", uk: "собака" },
  kissa: { nom: "kissa", par: "kissaa", gen: "kissan", uk: "кіт" },
};
const NO_UK: Readonly<Record<string, string>> = { silmälasit: "окулярів", parta: "бороди", viikset: "вусів", hattu: "капелюха", pipo: "шапки", korvakorut: "сережок", kaulaliina: "шарфа", koira: "собаки", kissa: "кота" };
/** Adjectives: plural for hiukset, its partitive, and the singular for tukka and paita with its partitive. */
const ADJ: Readonly<Record<string, readonly [pl: string, plPar: string, sg: string, sgPar: string, uk: string, noUk: string]>> = {
  vaaleat: ["vaaleat", "vaaleita", "vaalea", "vaaleaa", "світле", "світлого"], tummat: ["tummat", "tummia", "tumma", "tummaa", "темне", "темного"],
  punaiset: ["punaiset", "punaisia", "punainen", "punaista", "руде", "рудого"], harmaat: ["harmaat", "harmaita", "harmaa", "harmaata", "сиве", "сивого"],
  pitkät: ["pitkät", "pitkiä", "pitkä", "pitkää", "довге", "довгого"], lyhyet: ["lyhyet", "lyhyitä", "lyhyt", "lyhyttä", "коротке", "короткого"],
};
const SHIRTS: Readonly<Record<string, readonly [nom: string, par: string, uk: string, noUk: string]>> = {
  sininen: ["sininen", "sinistä", "синя", "синьої"], punainen: ["punainen", "punaista", "червона", "червоної"], vihreä: ["vihreä", "vihreää", "зелена", "зеленої"], keltainen: ["keltainen", "keltaista", "жовта", "жовтої"],
};
const DOES: Readonly<Record<string, { yes: string; no: string; uk: string; no_uk: string }>> = {
  lukee: { yes: "lukee kirjaa", no: "ei lue kirjaa", uk: "читає книжку", no_uk: "не читає книжки" }, juo: { yes: "juo kahvia", no: "ei juo kahvia", uk: "п'є каву", no_uk: "не п'є кави" },
  puhuu: { yes: "puhuu puhelimessa", no: "ei puhu puhelimessa", uk: "говорить по телефону", no_uk: "не говорить по телефону" }, hymyilee: { yes: "hymyilee", no: "ei hymyile", uk: "усміхається", no_uk: "не усміхається" },
};
const WORN = new Set(["hattu", "pipo", "kaulaliina"]);
const has = (fi: string, no: string, uk: string, noUk: string, worn = false): Trait => { const who = worn ? "На цій людині" : "У цієї людини"; return { yes_fi: `Hänellä on ${fi}.`, no_fi: `Hänellä ei ole ${no}.`, yes_uk: `${who} ${uk}.`, no_uk: `${who} немає ${noUk}.` }; };
export const TRAITS: Readonly<Record<string, Trait>> = {
  ...Object.fromEntries(Object.entries(ADJ).map(([id, a]) => [`hair:${id}`, { yes_fi: `Hänellä on ${a[0]} hiukset.`, no_fi: `Hänellä ei ole ${a[1]} hiuksia.`, yes_uk: `У цієї людини ${a[4]} волосся.`, no_uk: `У цієї людини немає ${a[5]} волосся.` }])),
  kalju: { yes_fi: "Hän on kalju.", no_fi: "Hän ei ole kalju.", yes_uk: "Ця людина лиса.", no_uk: "Ця людина не лиса." },
  ...Object.fromEntries(Object.entries(THINGS).map(([id, t]) => [`on:${id}`, has(t.nom, t.par, t.uk, NO_UK[id]!, WORN.has(id))])),
  ...Object.fromEntries(Object.entries(SHIRTS).map(([id, s]) => [`shirt:${id}`, has(`${s[0]} paita`, `${s[1]} paitaa`, `${s[2]} сорочка`, `${s[3]} сорочки`, true)])),
  ...Object.fromEntries(Object.entries(DOES).map(([id, d]) => [`does:${id}`, { yes_fi: `Hän ${d.yes}.`, no_fi: `Hän ${d.no}.`, yes_uk: `Ця людина ${d.uk}.`, no_uk: `Ця людина ${d.no_uk}.` }])),
};
export const traitLine = (id: string, yes: boolean): { fi: string; uk: string } => { const t = TRAITS[id]!; return yes ? { fi: t.yes_fi, uk: t.yes_uk } : { fi: t.no_fi, uk: t.no_uk }; };
/** Every sentence the game can say: proofread in game-lines-v1.json, one recording each. */
export const faceLines = (): { fi: string; uk: string }[] => Object.keys(TRAITS).flatMap(id => [traitLine(id, true), traitLine(id, false)]);

export function hasTrait(f: Face, id: string): boolean {
  const [kind, what] = id.split(":") as [string, string | undefined];
  if (kind === "kalju") return f.hair === null;
  if (kind === "hair") return f.hair !== null && (what === "pitkät" ? f.hair.long : what === "lyhyet" ? !f.hair.long : f.hair.colour === what);
  if (kind === "shirt") return f.shirt === what;
  if (kind === "does") return what === "hymyilee" ? f.smiles : f.does === what;
  return f.on.includes(what!) || f.pet === what;
}
/** One person in Ukrainian, for those who do not see the picture: never the Finnish words the game is about. */
export const faceWords = (f: Face): string => [
  f.hair ? `${ADJ[f.hair.colour]![4]} ${f.hair.long ? "довге" : "коротке"} волосся` : "без волосся", ...f.on.map(x => THINGS[x]!.uk), `${SHIRTS[f.shirt]![2]} сорочка`,
  ...(f.pet ? [`поруч ${THINGS[f.pet]!.uk}`] : []), ...(f.does ? [DOES[f.does]!.uk] : []), ...(f.smiles ? ["усміхається"] : []),
].join(", ");

/* ---- the people ---- */

/** First names that are given to anybody in Finland: a drawn person is only «hän» here. */
export const FACE_NAMES = ["Kaino", "Vieno", "Kuura", "Tuisku", "Rae", "Sävel", "Runo", "Myrsky", "Valo", "Usva", "Halla", "Taika"] as const;
const sign = (f: Face) => Object.keys(TRAITS).map(id => hasTrait(f, id) ? 1 : 0).join("");
/** Twelve people, no two alike; the same seed gives the same ones. */
export function makeFaces(seed: number): Face[] {
  const next = seeded(seed), deal = (xs: readonly string[]): (string | null)[] => mixed([...xs, ...Array.from({ length: FACE_NAMES.length - xs.length }, () => "")], next).map(x => x || null);
  const some = (x: string, n: number) => Array.from({ length: n }, () => x);
  for (;;) {
    const colour = deal([...some("vaaleat", 3), ...some("tummat", 3), ...some("punaiset", 2), ...some("harmaat", 2)]), long = deal(some("x", 6)), glasses = deal(some("silmälasit", 5)), face = deal([...some("parta", 3), ...some("viikset", 3)]);
    const head = deal([...some("hattu", 3), ...some("pipo", 2)]), ears = deal(some("korvakorut", 4)), neck = deal(some("kaulaliina", 4)), shirt = deal(Object.keys(SHIRTS).flatMap(s => some(s, 3)));
    const pet = deal([...some("koira", 3), ...some("kissa", 2)]), does = deal([...some("lukee", 3), ...some("juo", 3), ...some("puhuu", 2)]), smile = deal(some("x", 5));
    const faces = FACE_NAMES.map((name, i): Face => ({ name, hair: colour[i] ? { colour: colour[i] as HairColour, long: long[i] !== null } : null, on: [glasses[i], face[i], head[i], ears[i], neck[i]].filter((x): x is string => !!x),
      shirt: shirt[i]!, pet: pet[i]!, does: does[i]!, smiles: smile[i] !== null }));
    if (new Set(faces.map(sign)).size === faces.length) return faces;
  }
}

/* ---- tasks ---- */

export interface FaceSay { trait: string; yes: boolean }
/** `find`: the description is heard. `ask`: the learner asks. Everything follows from the seed, so a task is the same every time. */
export interface FaceTask { id: string; level: string; kind: "find" | "ask"; title_uk: string; seed: number; size: number }
export interface FaceGame { task: FaceTask; faces: Face[]; target: string; says: FaceSay[] }
export const facesLeft = (faces: readonly Face[], says: readonly FaceSay[]): Face[] => faces.filter(f => says.every(s => hasTrait(f, s.trait) === s.yes));
/** `size` + 1 sentences that fit nobody else, each of them needed; fewer where so many do not exist; `null` where even two do not. The search always ends. */
function describe(faces: readonly Face[], target: Face, next: () => number, size: number): FaceSay[] | null {
  for (let turn = 0; turn < 4000 * Math.max(1, size); turn++) {
    const count = Math.max(2, size + 1 - Math.floor(turn / 4000));
    const ids = mixed(Object.keys(TRAITS), next).filter(id => hasTrait(target, id)).slice(0, count - 1), not = mixed(Object.keys(TRAITS), next).find(id => !hasTrait(target, id) && !(target.hair === null && id.startsWith("hair:")) && !(id === "kalju" && ids.some(x => x.startsWith("hair:"))))!;
    const says = [...ids.map(trait => ({ trait, yes: true })), { trait: not, yes: false }];
    if (facesLeft(faces, says).length === 1 && says.every((_, i) => facesLeft(faces, says.filter((__, k) => k !== i)).length > 1)) return says;
  }
  return null;
}
/** The people, the one who is meant, and — by ear — what is said about them. About one board in a hundred has nobody two sentences describe: the next board is taken. */
export function openFaces(task: FaceTask): FaceGame {
  for (let board = task.seed; ; board++) {
    const faces = makeFaces(board), next = seeded(board * 7 + 3), target = faces[Math.floor(next() * faces.length)]!;
    if (task.kind === "ask") return { task, faces, target: target.name, says: [] };
    const says = describe(faces, target, next, task.size);
    if (says) return { task, faces, target: target.name, says };
  }
}
/** A new task keeps its promise of `size` + 1 sentences, two or three: the first board from the seed on that has them (at most 60 are tried). Four needed sentences exist on about three boards in a hundred, so they are not offered. */
export function makeFaceTask(kind: "find" | "ask", seed: number, wanted: number): FaceTask {
  const size = Math.max(1, Math.min(2, wanted)), at = (k: number): FaceTask => ({ id: `gf-new-${kind}`, level: "A2.1", kind, title_uk: "", seed: seed + k, size });
  if (kind === "find") for (let k = 0; k < 60; k++) if (openFaces(at(k)).says.length === size + 1) return at(k);
  return at(0);
}

/* ---- a question ---- */

export interface FaceQuestion { said: string; trait: string | null; guess: string | null; ask: CommandAsk | null; notes: CommandNote[] }
const say = (reply_fi: string, reply_uk: string, look_uk: string): CommandAsk => ({ reply_fi, reply_uk, look_uk });
const ASK = {
  one: say("Yksi kysymys kerrallaan, kiitos.", "По одному питанню, будь ласка.", "Питай про щось одне: спершу волосся, потім окуляри."),
  unseen: say("Sitä en näe kuvasta.", "Цього на малюнку не видно.", "Питай про те, що намальовано: волосся, одяг, речі, тварина, що людина робить."),
  plain: say("Sitä en näe kuvasta.", "Цього на малюнку не розбираю.", "Яка саме ця річ чи тварина, гра не каже. Питай просто, чи вона є: Onko hänellä hattu?"),
  what: say("Anteeksi, mitä sinä kysyit?", "Перепрошую, про що питання?", "Почни з дієслова: Onko hänellä …? Lukeeko hän …? Hymyileekö hän?"),
  yesno: say("Kysy niin, että voin vastata ”kyllä” tai ”ei”.", "Питай так, щоб можна було відповісти «так» або «ні».", "Не «якого кольору», а «чи світле»: Onko hänellä vaaleat hiukset?"),
  which: say("Millaiset hiukset?", "Яке саме волосся?", "Додай прикметник: vaaleat, tummat, punaiset, harmaat, pitkät чи lyhyet hiukset."),
  shirt: say("Minkävärinen paita?", "Сорочка якого кольору?", "Додай колір: sininen, punainen, vihreä чи keltainen paita."),
  colour: say("Hiukset vai paita?", "Волосся чи сорочка?", "Додай, про що питаєш: punaiset hiukset чи punainen paita."),
  cap: say("Hattu vai pipo?", "Капелюх чи шапка?", "На малюнку є hattu — з крисами — і pipo — в'язана шапка."),
  without: say("Kysytkö, onko hänellä se?", "Питання про те, чи це є?", "Запитай прямо, чи річ є: Onko hänellä hattu? Відповідь «ні» скаже те саме."),
  named: say("En kerro nimistä mitään. Kysy hänestä!", "Про імена нічого не скажу. Питай про загадану людину!", "Щоб дізнатися ознаку: Onko hänellä hattu? Щоб назвати людину: Onko se Vieno?"),
} as const;
type HairSlot = 0 | 1 | 2 | 3;
const HAIR = new Map<string, HairSlot>([["hiukset", 0], ["hiuksensa", 0], ["hiuksia", 1], ["hiuksiaan", 1], ["tukka", 2], ["tukkansa", 2], ["tukkaa", 3], ["tukkaansa", 3]]);
type ShirtForm = "nom" | "par" | "gen" | "ine" | "ill";
const SHIRT_WORDS = new Map<string, ShirtForm>(["paita paitaa paidan paidassa paitaan", "t-paita t-paitaa t-paidan t-paidassa t-paitaan", "teepaita teepaitaa teepaidan teepaidassa teepaitaan", "kauluspaita kauluspaitaa kauluspaidan kauluspaidassa kauluspaitaan", "villapaita villapaitaa villapaidan villapaidassa villapaitaan", "pusero puseroa puseron puserossa puseroon", "neule neuletta neuleen neuleessa neuleeseen"]
  .flatMap(row => row.split(" ").map((w, i) => [w, (["nom", "par", "gen", "ine", "ill"] as const)[i]!] as const)).concat([["paitansa", "nom"]]));
const DARK = "ruskeat ruskeita ruskea ruskeaa|mustat mustia musta mustaa".split("|").map(r => r.split(" "));
const ADJ_AT = new Map<string, { id: string; i: HairSlot; dark?: true }>([...Object.entries(ADJ).flatMap(([id, a]) => ([0, 1, 2, 3] as HairSlot[]).map(i => [a[i] as string, { id, i }] as const)), ...DARK.flatMap(r => r.map((w, i) => [w, { id: "tummat", i: i as HairSlot, dark: true as const }] as const))]);
/** «Onko hän vaaleatukkainen?», «Onko hän parrakas?»: one word says it all. */
const WHOLE = new Map<string, string>([...([["vaalea", "vaaleat"], ["tumma", "tummat"], ["ruskea", "tummat"], ["musta", "tummat"], ["puna", "punaiset"], ["harmaa", "harmaat"], ["pitkä", "pitkät"], ["lyhyt", "lyhyet"]] as const).flatMap(([a, id]) => ["tukkainen", "hiuksinen"].map(x => [`${a}${x}`, `hair:${id}`] as const)),
  ["punapää", "hair:punaiset"], ["blondi", "hair:vaaleat"], ["blondit", "hair:vaaleat"], ["kalju", "kalju"], ["kaljupää", "kalju"], ["kaljuuntunut", "kalju"], ["partainen", "on:parta"], ["parrakas", "on:parta"], ["viiksekäs", "on:viikset"], ["silmälasipäinen", "on:silmälasit"], ["hymy", "does:hymyilee"], ["hymyä", "does:hymyilee"], ["hymyilevä", "does:hymyilee"]]);
const SHIRT_AT = new Map<string, { id: string; c: ShirtForm }>([...Object.entries(SHIRTS).flatMap(([id, a]) => [[a[0], { id, c: "nom" }], [a[1], { id, c: "par" }]] as const), ...(["sininen sinisen sinisessä siniseen", "punainen punaisen punaisessa punaiseen", "vihreä vihreän vihreässä vihreään", "keltainen keltaisen keltaisessa keltaiseen"].flatMap(r => { const [id, gen, ine, ill] = r.split(" ") as [string, string, string, string]; return [[gen, { id, c: "gen" }], [ine, { id, c: "ine" }], [ill, { id, c: "ill" }]] as const; }))]);
const THING_AT = new Map<string, { id: string; c: "nom" | "par" | "gen"; nom: string; par: string }>(Object.entries(THINGS).flatMap(([id, t]) => [[t.nom, t.par, t.gen] as const, ...(t.also ?? [])].flatMap(([nom, par, gen]) => [[nom, { id, c: "nom", nom, par }], [par, { id, c: "par", nom, par }], [gen, { id, c: "gen", nom, par }]] as const)));
THING_AT.set("viiksi", { id: "viikset", c: "nom", nom: "viikset", par: "viiksiä" });
const VERB: Readonly<Record<string, { does: string; asks: string; plain: readonly string[]; now?: string }>> = {
  lukeeko: { does: "lukee", asks: "lukeeko", plain: ["lukee", "lue"], now: "lukemassa" }, juoko: { does: "juo", asks: "juoko", plain: ["juo"], now: "juomassa" }, puhuuko: { does: "puhuu", asks: "puhuuko", plain: ["puhuu", "puhu"], now: "puhumassa" },
  soittaako: { does: "puhuu", asks: "soittaako", plain: ["soittaa"], now: "soittamassa" }, hymyileekö: { does: "hymyilee", asks: "hymyileekö", plain: ["hymyilee", "hymyile"], now: "hymyilemässä" },
};
const VERB_AT = new Map<string, { does: string; asks: string; asked: boolean }>(Object.values(VERB).flatMap(v => [v.asks, ...v.plain, ...(v.now ? [v.now] : [])].map(f => [f, { does: v.does, asks: v.asks, asked: f === v.asks || f === v.now }] as const)));
const OBJECT = new Map<string, string>(Object.entries({ lukee: "kirjaa kirja kirjan lehteä lehti", juo: "kahvia kahvi kahvin kuppi kuppia kupin kahvikuppi kahvikuppia teetä", puhuu: "puhelimessa puhelimeen puhelimella puhelinta puhelin puhelun kännykkä kännykkää kännykässä kännykkään kännykällä kännykkään" }).flatMap(([d, ws]) => ws.split(" ").map(w => [w, d] as const)));
const OBJECT_NOTE: Readonly<Record<string, readonly [string, string]>> = { kirja: ["kirjaa", "дія ще триває, тому partitiivi"], kirjan: ["kirjaa", "дія ще триває, тому partitiivi"], kahvi: ["kahvia", "дія ще триває, тому partitiivi"], kahvin: ["kahvia", "дія ще триває, тому partitiivi"], puhelin: ["puhelimessa", "говорити по телефону — puhua puhelimessa"], puhelinta: ["puhelimessa", "говорити по телефону — puhua puhelimessa"] };
const words = (s: string) => new Set(s.split(" "));
const WEAR = words("pitääkö käyttääkö kantaako pitää käyttää pidä käytä"), HAVER = words("hänellä sillä henkilöllä ihmisellä tyypillä tällä tuolla"), HAVER_NOT = words("hänelle hänessä hänestä häneltä sille"), HE = words("hän se henkilö ihminen tyyppi tämä tuo"), OF = words("hänen sen henkilön ihmisen tyypin");
const BE = words("onko ovatko on ovat eikö eivätkö ei eivät ole olisiko näkyykö näkyy"), WHERE = words("päässä päässään päässänsä päällä päällään yllä yllään kaulassa kaulassaan kaulalla kaulallaan korvissa korvissaan mukana mukanaan vieressä vieressään kanssaan kädessä kädessään sylissä sylissään kasvoissa kasvoillaan");
/** Said on the way to a question; they change nothing in it. */
const AROUND = words("sanoa voisitko voitko kertoa entä entäs joo juu ok okei selvä ahaa aha anteeksi nyt juuri parhaillaan jokin joku yhtään mitään varmaan ehkä luulen että kuvassa siellä pukeutunut värinen väriset vai");
const UNSEEN = words("mies nainen miehellä naisella poika tyttö lapsi aikuinen vanhus rouva herra vanha nuori vanhempi nuorempi iloinen surullinen onnellinen vihainen väsynyt kaunis komea ruma laiha lihava iso suuri pieni hieno kiva söpö mukava kuuma kuuro vuotias suomalainen ukrainalainen naimisissa nauraako nauraa itkeekö kävelekö istuuko seisooko takki takkia takin laukku laukkua reppu reppua housut housuja kello kelloa silmät silmiä kengät kenkiä käsineet solmio aurinkolasit aurinkolaseja valkoinen valkoista valkoiset oranssi oranssia violetti vaaleanpunainen vaaleanpunaista parka");
const ASKWORDS = words("mikä mitä minkä millainen millaiset minkälainen minkälaiset minkävärinen minkäväriset kuka kenellä missä montako kuinka miten miksi milloin väri"), CAPS = words("lakki lakkia lippis lippistä lippalakki lippalakkia"), WITHOUT = words("ilman hatutta parratta parraton viiksetön koiratta silmälaseitta");
const NAMES = new Map(FACE_NAMES.map(n => [n.toLocaleLowerCase("fi-FI"), n]));
const SPOKEN: Readonly<Record<string, string>> = Object.fromEntries(Object.entries({
  onko: "onks onkohan onkos onksen", ovatko: "ovatks", eikö: "eiks eikös", ole: "oo", hänellä: "sil sill hänel häl hänelläkö", lukeeko: "lukeeks", juoko: "juoks", puhuuko: "puhuuks", hymyileekö: "hymyileeks", soittaako: "soittaaks", käyttääkö: "käyttääks", pitääkö: "pitääks",
  vaaleat: "vaaleet", vaalea: "vaalee", ruskeat: "ruskeet", ruskea: "ruskee", vihreä: "vihree", vihreää: "vihreetä", punainen: "punanen", punaiset: "punaset", punaista: "punasta", keltainen: "keltanen", keltaista: "keltasta", sinistä: "sinist", viiksiä: "viiksii", hattua: "hattuu", pipoa: "pipoo", puhelimessa: "puhelimes", hän: "hänkö", tuo: "toi", tällä: "täl täll tol tolla", hattu: "hattunsa", koira: "koiransa", kissa: "kissansa", parta: "partansa", kantaako: "kantaaks",
}).flatMap(([w, xs]) => xs.split(" ").map(x => [x, w] as const)));
const KNOWN = new Set<string>([...HAIR.keys(), ...SHIRT_WORDS.keys(), ...ADJ_AT.keys(), ...WHOLE.keys(), ...SHIRT_AT.keys(), ...THING_AT.keys(), ...VERB_AT.keys(), ...OBJECT.keys(), ...WEAR, ...HAVER, ...HAVER_NOT, ...HE, ...OF, ...BE, ...WHERE, ...AROUND, ...UNSEEN, ...ASKWORDS, ...CAPS, ...WITHOUT, ...NAMES.keys(), ...CALM_WORDS, "ja", "tai", "viiksi", "hiusten", "hiustensa", "nimi", "nimensä"]);
const EXACT = new Set<string>([...NAMES.keys(), ...UNSEEN, ...AROUND, ...ASKWORDS, ...HE, ...OF, "viiksi", "nimi", "ja", "tai"]);
const thingOf = (w: string) => THING_AT.get(w)?.id ?? (HAIR.has(w) ? "hair" : null);
const RULES = {
  alias: (s: string): string | undefined => { const w = Object.hasOwn(SPOKEN, s) ? SPOKEN[s] : undefined; if (w) return w; const bare = s.replace(/k[oö]$/, ""); return bare !== s && (THING_AT.has(bare) || WHOLE.has(bare) || ADJ_AT.has(bare)) ? bare : undefined; },
  exact: EXACT,
  // «hatut», «koirra»: near several forms of one word
  pick: (near: readonly string[]) => { const ids = new Set(near.map(thingOf)); return ids.size === 1 && !ids.has(null) ? near.find(n => THING_AT.get(n)?.c === "nom") ?? null : null; },
};

/** One question → what it asks about, whom it names, or a question back. */
export function readQuestion(text: string): FaceQuestion {
  const { tokens, notes } = readTokens(text, KNOWN, RULES), out: FaceQuestion = { said: text.trim(), trait: null, guess: null, ask: null, notes };
  const odd = tokens.find(t => t.word === null);
  if (odd) return { ...out, ask: unknownWord(odd.said), notes: [] };
  const w = tokens.map(t => t.word!).filter(x => !CALM_WORDS.includes(x)), found = <T,>(m: ReadonlyMap<string, T>) => w.flatMap(x => m.has(x) ? [{ said: x, at: m.get(x)! }] : []), any = (s: ReadonlySet<string>) => w.some(x => s.has(x));
  const note = (said: string, better: string, why_uk: string) => { if (said !== better) notes.push({ said, better, why_uk }); }, ask = (a: CommandAsk): FaceQuestion => ({ ...out, ask: a, notes: [] });
  const names = found(NAMES), things = found(THING_AT), hair = found(HAIR)[0], shirt = found(SHIRT_WORDS)[0], verbs = found(VERB_AT), objects = found(OBJECT), whole = found(WHOLE), wear = any(WEAR), adjectives = found(ADJ_AT), colours = found(SHIRT_AT);
  const negative = w.some(x => x === "eikö" || x === "eivätkö" || x === "ei" || x === "eivät"), asked = tokens.some(t => /(k[oö]|ks|k[oö]han|k[oö]s)$/.test(t.said) && !/^(korvis|lippis)/.test(t.said)), follow = w.includes("entä") || w.includes("entäs");
  if (w.every(x => AROUND.has(x))) return ask(ASK.what);
  if (names.length > 0) return names.length === 1 && !negative && w.every(x => NAMES.has(x) || HE.has(x) || BE.has(x) || AROUND.has(x) || x === "nimi" || x === "nimensä" || OF.has(x)) ? { ...out, guess: names[0]!.at } : ask(names.length > 1 ? ASK.one : ASK.named);
  if (any(CAPS)) return ask(ASK.cap);
  if (any(WITHOUT)) return ask(ASK.without);
  if (any(ASKWORDS)) return ask(ASK.yesno);
  if (any(UNSEEN)) return ask(things.length === 1 || shirt ? shirt ? ASK.unseen : ASK.plain : ASK.unseen);

  const looks = shirt || (things.length > 0 && !hair) ? [] : [...new Set(adjectives.map(a => a.at.id))], does = new Set([...verbs.map(v => v.at.does), ...(verbs.length === 0 ? objects.map(o => o.at) : [])]);
  const about = new Set(things.map(t => t.at.id)).size + (hair || looks.length > 0 ? Math.max(1, looks.length) : 0) + (shirt ? Math.max(1, new Set(colours.map(c => c.at.id)).size) : 0) + does.size + whole.length;
  if (w.includes("vai") || w.includes("tai") || about > 1) return ask(ASK.one);
  // «sininen hattu», «pitkä parta»: the answer would only say that there is a hat or a beard
  if (things.length > 0 && (adjectives.length > 0 || colours.length > 0)) return ask(ASK.plain);
  if (about === 0) return ask(colours.length > 0 ? ASK.colour : ASK.what);

  // the form of the question itself
  const he = w.find(x => HE.has(x)), of = w.find(x => OF.has(x)), haver = any(HAVER), wrongHaver = w.find(x => HAVER_NOT.has(x)), be = w.find(x => BE.has(x) || WEAR.has(x)), place = any(WHERE);
  if (wrongHaver) note(wrongHaver, "hänellä", "«у цієї людини є» — hänellä on");
  const verb = verbs[0];
  if (verb) {
    if (!asked && !verb.at.asked && !follow) negative ? note(w.find(x => x === "ei" || x === "eivät") ?? "ei", "eikö", "питання: заперечне дієслово першим і з -kö") : note(verb.said, verb.at.asks, "питання: дієслово першим і з -ko / -kö");
    const o = objects[0];
    if (o && o.at !== verb.at.does) return ask(ASK.unseen);
    if (o && OBJECT_NOTE[o.said] && !verb.at.asks.startsWith("soitt")) note(o.said, ...OBJECT_NOTE[o.said]!);
    if ((haver || of) && !he) note(w.find(x => HAVER.has(x) || OF.has(x))!, "hän", `хто робить — nominatiivi: ${verb.at.asks} hän`);
    return { ...out, trait: `does:${verb.at.does}` };
  }
  if (!asked && !follow) negative ? note("ei", "eikö", "питання: заперечне дієслово першим і з -kö") : note(be ?? "—", wear ? "käyttääkö" : "onko", "питання: дієслово першим і з -ko / -kö");
  if (objects.length > 0) return { ...out, trait: `does:${objects[0]!.at}` };                                        // «Onko hän puhelimessa?», «Onko hänellä kirja kädessä?»
  if (whole.length > 0) return { ...out, trait: whole[0]!.at };
  // «Ovatko hänen hiuksensa pitkät?», «Onko hän sinisessä paidassa?», «Onko hänen kaulassaan huivi?»: the thing is what the sentence is about
  const itself = !haver && ((!!(hair || shirt) && !he) || shirt?.at === "ine" || shirt?.at === "ill" || place), bareLooks = !hair && looks.length > 0;
  if (!wear && !itself && !haver && !bareLooks && !wrongHaver && !follow && (he || of)) note((he ?? of)!, "hänellä", "«у цієї людини є» — hänellä on");
  const thing = things[0];
  if (thing) {
    if (w.includes("viiksi")) note("viiksi", "viikset", "вуса — завжди множина");
    if (wear || negative ? thing.at.c !== "par" : thing.at.c === "gen") note(thing.said, wear || negative ? thing.at.par : thing.at.nom, wear ? "pitää і käyttää в цьому значенні потребують partitiivi" : negative ? "у запереченні — partitiivi" : "Onko hänellä…? — тут nominatiivi");
    return { ...out, trait: `on:${thing.at.id}` };
  }
  if (shirt) {
    const c = colours[0], s = c ? SHIRTS[c.at.id]! : null;
    if (!c || !s) return ask(adjectives.length > 0 ? ASK.unseen : ASK.shirt);
    if (c.at.c !== shirt.at || shirt.at === "gen" || ((wear || negative) && shirt.at === "nom")) {
      const par = wear || negative || shirt.at === "par", at = [...SHIRT_WORDS.keys()].indexOf(shirt.said), row = [...SHIRT_WORDS.keys()].slice(at - at % 5);
      note(`${c.said} ${shirt.said}`, `${par ? s[1] : s[0]} ${shirt.said === "paitansa" ? "paita" : par ? row[1] : row[0]}`, "колір і сорочка стоять в одній формі");
    }
    return { ...out, trait: `shirt:${c.at.id}` };
  }
  if (looks.length === 0) return ask(ASK.which);
  const a = adjectives[0]!;
  if (!hair) return a.at.id === "pitkät" || a.at.id === "lyhyet" ? ask(a.at.i < 2 ? ASK.colour : ASK.unseen) : ["vaaleat", "tummat"].includes(a.at.id) ? { ...out, trait: `hair:${a.at.id}` } : ask(ASK.colour);
  if (a.at.i !== hair.at && !(itself && a.at.i === (hair.at === 0 ? 0 : 2))) note(a.said, a.at.dark ? DARK.find(r => r.includes(a.said))![hair.at]! : ADJ[a.at.id]![hair.at], `прикметник стоїть у тій самій формі, що й ${hair.said}`);
  return { ...out, trait: `hair:${a.at.id}` };
}
/** A message may hold several questions; they are answered one after another up to the first that is not clear. */
export const readQuestions = (text: string): FaceQuestion[] => {
  const out: FaceQuestion[] = [];
  for (const s of sentencesOf(text)) { const q = readQuestion(s); if (/^\P{L}*$/u.test(s) || (q.ask === ASK.what && s.toLocaleLowerCase("fi-FI").split(/\P{L}+/u).every(x => !x || CALM_WORDS.includes(x) || AROUND.has(x)))) continue; out.push(q); if (q.ask) break; }
  return out.length > 0 ? out : [{ said: text.trim(), trait: null, guess: null, ask: ASK.what, notes: [] }];
};

/* ---- how it goes ---- */

const after = (e: string, name: string): string | null => e.startsWith(`${name}:`) ? e.slice(name.length + 1) : null;
export interface FindRun { read: boolean; text: boolean; taps: string[]; phase: "find" | "again" | "done"; right: boolean }
export function replayFind(g: FaceGame, events: readonly string[]): FindRun {
  const r: FindRun = { read: false, text: false, taps: [], phase: "find", right: false };
  for (const e of events) {
    const tap = after(e, "tap");
    if (e === "text") { r.text = true; if (r.taps.length === 0) r.read = true; }
    else if (tap !== null && r.phase !== "done" && g.faces.some(f => f.name === tap)) {
      r.taps.push(tap);
      if (r.taps.length === 1) r.right = tap === g.target;
      r.text = true;
      r.phase = tap === g.target || r.taps.length === 2 ? "done" : "again";
    }
  }
  return r;
}
export const findEnd = (g: FaceGame, events: readonly string[]): GameEnd | null => {
  const r = replayFind(g, events);
  return r.phase !== "done" ? null : { taskId: g.task.id, answer: { skill: r.read ? "reading" : "listening", correct: r.right, text: r.taps.join(", ") } };
};
export interface AskTurn { text: string; answers: { q: FaceQuestion; yes: boolean | null; gone: number }[] }
export interface AskRun { left: string[]; log: AskTurn[]; questions: number; stops: number; wrong: string[]; done: boolean }
export function replayAsk(g: FaceGame, events: readonly string[]): AskRun {
  const r: AskRun = { left: g.faces.map(f => f.name), log: [], questions: 0, stops: 0, wrong: [], done: false }, target = g.faces.find(f => f.name === g.target)!;
  const name = (n: string): number => { const was = r.left.length; if (n === g.target) { r.done = true; r.left = [n]; } else { r.wrong.push(n); r.left = r.left.filter(x => x !== n); } return was - r.left.length; };
  for (const e of events) {
    if (r.done) break;
    const text = after(e, "say"), tap = after(e, "tap");
    if (tap !== null && r.questions > 0 && r.left.includes(tap)) name(tap);
    else if (text !== null) {
      const turn: AskTurn = { text, answers: [] };
      for (const q of readQuestions(text)) {
        if (r.done) break;
        if (q.ask) { r.stops++; turn.answers.push({ q, yes: null, gone: 0 }); break; }
        r.questions++;
        if (q.guess) { const gone = name(q.guess); turn.answers.push({ q, yes: q.guess === g.target, gone }); continue; }
        const yes = hasTrait(target, q.trait!), was = r.left.length;
        r.left = r.left.filter(n => hasTrait(g.faces.find(f => f.name === n)!, q.trait!) === yes);
        turn.answers.push({ q, yes, gone: was - r.left.length });
      }
      r.log.push(turn);
    }
  }
  return r;
}
export const askEnd = (g: FaceGame, events: readonly string[]): GameEnd | null => {
  const r = replayAsk(g, events);
  return r.done ? { taskId: g.task.id, told: { text: r.log.map(l => l.text).join(" / "), steps: r.questions, stops: r.stops + r.wrong.length } } : null;
};
/** A way of asking that halves the group each time: shown only afterwards. */
export function goodQuestions(g: FaceGame): string[] {
  const target = g.faces.find(f => f.name === g.target)!, out: string[] = [], ids = mixed(Object.keys(TRAITS), seeded(g.task.seed + 1));
  let left = g.faces;
  while (left.length > 1) {
    const best = ids.map(id => ({ id, n: left.filter(f => hasTrait(f, id)).length })).filter(x => x.n > 0 && x.n < left.length).sort((a, b) => Math.abs(a.n - left.length / 2) - Math.abs(b.n - left.length / 2))[0]!;
    left = left.filter(f => hasTrait(f, best.id) === hasTrait(target, best.id));
    out.push(questionFor(best.id));
  }
  return out;
}
/** The plain question about a trait: «Onko hänellä pitkät hiukset?», «Lukeeko hän kirjaa?». */
export function questionFor(id: string): string {
  const fi = TRAITS[id]!.yes_fi.slice(0, -1), does = id.startsWith("does:") ? DOES[id.slice(5)]!.yes.split(" ") : null;
  if (does) { const v = Object.values(VERB).find(x => x.does === id.slice(5))!.asks; return `${v[0]!.toUpperCase()}${v.slice(1)} hän${does.length > 1 ? ` ${does.slice(1).join(" ")}` : ""}?`; }
  return id === "kalju" ? "Onko hän kalju?" : `Onko hänellä ${fi.slice("Hänellä on ".length)}?`;
}
