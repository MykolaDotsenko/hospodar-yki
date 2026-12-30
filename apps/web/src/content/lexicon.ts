/**
 * The app's own proofread words, for «Мій словник» (domain ownWords.ts): what the learner types or catches in a text is
 * looked up here, so a word gets its dictionary form, meaning, sentence and photo without typing; and nine life themes
 * give ready sets to choose from. Everything is read from the banks this build already shows (their release and exam
 * filters stay in force): names of things with a photo of the thing, words of the theme (verbs, nouns, adjectives),
 * linking words, set phrases, verbs with their case, the most frequent words of Finnish, words of the photo missions, and the glosses of LEARN texts and dialogues (not of the filmed scenes: their lines are spoken Finnish, no model sentence).
 *
 * A gloss of a text is offered only for a word the learner looks up themselves; the theme sets hold only their own words,
 * things, phrases and photo words, so they never hand over the glosses of a text not read yet.
 */
import { dialogueGlosses, dialogueText, glossEntry, glossSentence, longText, PLACE_IDS, wordKey, type ChunkItem, type CoreWordItem, type OwnWordInput, type PlaceId, type ReadingGloss, type RektioItem } from "@hospodar/domain";
import chunks from "../../../../knowledge/dictionaries/b1/contextual-chunks-v1.json";
import coreBank from "../../../../knowledge/dictionaries/b1/core-words-v1.json";
import objectWords from "../../../../knowledge/dictionaries/b1/object-words-v1.json";
import instructionBank from "../../../../knowledge/dictionaries/b1/instruction-words-v1.json";
import rektio from "../../../../knowledge/dictionaries/b1/rektio-v1.json";
import themeBank from "../../../../knowledge/dictionaries/b1/theme-words-v1.json";
import { dialogues } from "./dialogues.ts";
import { glossesFor, listeningLessons, mediaFor } from "./listening.ts";
import { wordPhotos } from "./media.ts";
import { photoWordItems } from "./photoWords.ts";
import { pictureMissions } from "./pictureMissions.ts";
import { PICTURE_MISSION_PLACE } from "./pictureMissionPlaces.ts";
import { practiceCards } from "./practice.ts";
import { readingItems } from "./reading.ts";
import { longTexts } from "./longTexts.ts";
import { learnerPool } from "./release.ts";

export interface LexiconEntry extends OwnWordInput {
  ref: string; uk: string; sentence_fi: string; sentence_uk: string; photoId: string | null; from: string;
  /** The life theme of a ready set, or null: found only by looking the word up. */
  place: PlaceId | null;
  /** The form that stands in the text, when it differs from `fi`: a word caught as «laskun» finds «lasku». */
  form: string;
}
/**
 * What stands in the example for the phrase, where it cannot be found by comparing words: the words are apart
 * («Tilaukseni on jo viikon myöhässä»), or the case after the verb is the whole point («Odotan bussia»). The learner
 * writes exactly this part, so it is the part worth writing. Every other phrase is found by the domain (guessMark).
 */
export const MARKS: Readonly<Record<string, string>> = {
  "ctx-identity-004": "tutustua uusiin ihmisiin", "ctx-identity-008": "itsenäisesti", "ctx-identity-012": "uusia ystäviä", "ctx-housing-004": "ajoissa",
  "ctx-housing-006": "on vetoa", "ctx-housing-012": "kirjallisen vahvistuksen", "ctx-services-002": "palauttaa tämän tuotteen", "ctx-services-003": "toiseen kokoon",
  "ctx-services-005": "Saisinko kuitin", "ctx-services-006": "myöhässä", "ctx-services-010": "varaus", "ctx-services-011": "eräpäivään mennessä",
  "ctx-culture-001": "tapahtumaan", "ctx-culture-003": "keskusteluryhmään", "ctx-culture-006": "Lainasin", "ctx-culture-008": "vapaita paikkoja",
  "ctx-culture-011": "Ilmoittauduin", "ctx-travel-012": "kestää", "ctx-health-003": "kuumetta", "ctx-health-010": "yhteyttä terveyskeskukseen",
  "ctx-work-006": "Osallistun", "ctx-work-009": "työssä", "ctx-environment-005": "kierrätykseen", "ctx-society-007": "maksuton", "ctx-society-012": "lisätietoja",
  "ctx-travel-019": "Jouduimme perumaan matkan", "ctx-services-016": "Onko teillä", "ctx-housing-015": "on taas rikki", "ctx-housing-018": "Tulemme hyvin toimeen naapurien kanssa", "ctx-housing-019": "Otin melun puheeksi", "ctx-services-013": "Paljonko tämä takki maksaa",
  "ctx-services-017": "Vetosin takuuseen", "ctx-culture-013": "Mennäänkö lauantaina elokuviin", "ctx-culture-017": "herätti vilkasta keskustelua", "ctx-culture-018": "avasi minulle uusia näkökulmia",
  "ctx-travel-013": "Menen töihin bussilla", "ctx-travel-014": "Mistä juna Turkuun lähtee", "ctx-travel-016": "myöhässä", "ctx-health-013": "Olen tänään kipeä",
  "ctx-health-016": "Voin tänään paremmin", "ctx-work-014": "Etsin nyt työtä", "ctx-work-018": "antoi minulle rakentavaa palautetta", "ctx-work-020": "ottamaan enemmän vastuuta",
  "ctx-environment-015": "Menemme sunnuntaina metsään", "ctx-environment-016": "heitä lasia roskiin",
  "rektio-001": "Odotan bussia", "rektio-002": "auttaa minua", "rektio-003": "Tarvitsen uutta tietoa", "rektio-004": "Etsin uutta asuntoa",
  "rektio-005": "Pelkään lentämistä", "rektio-006": "Rakastan suomalaista luontoa", "rektio-007": "Opiskelen suomea", "rektio-008": "Harrastan uintia",
  "rektio-009": "Puhuimme kurssin aikataulusta", "rektio-010": "uudesta työpaikastani", "rektio-011": "Pidän tästä kaupungista",
  "rektio-012": "Tykkään tästä elokuvasta", "rektio-014": "Nautin rauhallisesta viikonlopusta",
  "rektio-015": "Keskustelimme työvuoroista", "rektio-016": "riippuu säästä", "rektio-017": "Huolehdin lasten turvallisuudesta",
  "rektio-018": "Selviydyin vaikeasta tilanteesta", "rektio-019": "Sovimme uudesta tapaamisajasta", "rektio-020": "Maksoin lipusta",
  "rektio-021": "Osallistun kielikurssiin", "rektio-022": "Tutustuin uusiin naapureihini", "rektio-024": "Luotan tähän tietoon",
  "rektio-025": "vaikuttaa matkasuunnitelmiimme", "rektio-026": "suomen opiskeluun", "rektio-027": "Valmistaudun YKI-testiin", "rektio-028": "Vastaa tähän kysymykseen",
  "rektio-029": "Kuulun tähän harrastusryhmään", "rektio-030": "lääkärille", "rektio-031": "Vastaan asiakkaalle", "rektio-032": "esihenkilölle",
  "rektio-033": "uudelle työntekijälle", "rektio-034": "opettajalle", "rektio-035": "kuljettajalle", "rektio-036": "Kysyn neuvoa opettajalta",
  "rektio-037": "asiakaspalvelulta", "rektio-038": "Pystyn tulemaan", "rektio-039": "Opin käyttämään", "rektio-040": "Onnistuin varaamaan",
};
const offered = new Set(practiceCards.map(c => c.id));
const placeOf = (x: unknown): PlaceId | null => PLACE_IDS.find(p => p === x) ?? null;
type Chunk = ChunkItem & { theme: string; context_uk: string };

const phrases = (chunks as unknown as { items: Chunk[] }).items.filter(i => offered.has(i.id)).map((i): LexiconEntry => ({
  ref: i.id, fi: i.expression_fi, uk: i.meaning_uk, sentence_fi: i.context_fi, sentence_uk: i.context_uk, photoId: null, ...(MARKS[i.id] ? { mark: MARKS[i.id]! } : {}),
  from: "Фрази для життя", place: placeOf(i.theme), form: i.expression_fi }));
const verbs = (rektio as unknown as { items: RektioItem[] }).items.filter(i => offered.has(i.id)).map((i): LexiconEntry => ({
  ref: i.id, fi: i.construction_fi, uk: i.meaning_uk, sentence_fi: i.example_fi, sentence_uk: i.example_uk, photoId: null, ...(MARKS[i.id] ? { mark: MARKS[i.id]! } : {}),
  from: "Керування дієслів", place: null, form: i.construction_fi }));

/** Things of everyday life, each with a photo of the thing itself. Without its photo in this build a word is not offered. */
interface ObjectWord { id: string; theme: string; word_fi: string; meaning_uk: string; sentence_fi: string; mark_fi: string; sentence_uk: string; image_id: string }
export const THINGS = "Предмети з фото";
const objects = learnerPool((objectWords as unknown as { items: ObjectWord[] }).items).filter(i => wordPhotos.some(p => p.id === i.image_id)).map((i): LexiconEntry => ({
  ref: i.id, fi: i.word_fi, uk: i.meaning_uk, sentence_fi: i.sentence_fi, sentence_uk: i.sentence_uk, mark: i.mark_fi, photoId: i.image_id,
  from: THINGS, place: placeOf(i.theme), form: i.mark_fi }));

/**
 * The words tasks are worded with (EXAM-05): what to do, what a task consists of, how long and how many times. A ready set
 * of its own, beside the nine themes: a task is lost when «perustele» or «enintään» is not understood. Learning material
 * only: no simulator task is quoted here.
 */
interface InstructionWord { id: string; group: InstructionGroup; word_fi: string; meaning_uk: string; sentence_fi: string; mark_fi: string; sentence_uk: string }
export type InstructionGroup = "answer" | "task" | "conditions" | "day";
const instructionItems = learnerPool((instructionBank as unknown as { items: InstructionWord[] }).items);
const instructionEntry = (i: InstructionWord): LexiconEntry => ({
  ref: i.id, fi: i.word_fi, uk: i.meaning_uk, sentence_fi: i.sentence_fi, sentence_uk: i.sentence_uk, mark: i.mark_fi, photoId: null,
  from: "Слова завдань", place: null, form: i.mark_fi });
export const instructionWords = (group: InstructionGroup): LexiconEntry[] => instructionItems.filter(i => i.group === group).map(instructionEntry);
const instructions = instructionItems.map(instructionEntry);

/**
 * The words a theme is talked about with (R8-16): verbs, abstract nouns, adjectives and adverbs that no photo can show,
 * and the words that link two thoughts. Each carries the forms its stem is seen in and the question its verb asks.
 */
export type ThemePart = "verb" | "noun" | "adjective" | "adverb" | "link";
export type LinkGroup = "because" | "contrast" | "add" | "time" | "attitude";
interface ThemeWord { id: string; theme?: string; group?: LinkGroup; pos: ThemePart; word_fi: string; forms_fi?: string; asks_fi?: string; meaning_uk: string; sentence_fi: string; mark_fi: string; sentence_uk: string }
export const THEME_WORDS = "Слова теми";
const themeItems = learnerPool((themeBank as unknown as { items: ThemeWord[] }).items);
const themeEntry = (i: ThemeWord): LexiconEntry => ({
  ref: i.id, fi: i.word_fi, uk: i.meaning_uk, sentence_fi: i.sentence_fi, sentence_uk: i.sentence_uk, mark: i.mark_fi, photoId: null,
  from: i.group ? "Слова, що зв'язують думки" : THEME_WORDS, place: placeOf(i.theme), form: i.mark_fi });
const themed = themeItems.map(themeEntry);
/** The theme's own words of these parts of speech, in the bank's order. */
export const themeVocabulary = (place: PlaceId, parts: readonly ThemePart[]): LexiconEntry[] => themeItems.filter(i => i.theme === place && parts.includes(i.pos)).map(themeEntry);
export const linkWords = (group: LinkGroup): LexiconEntry[] => themeItems.filter(i => i.group === group).map(themeEntry);

/**
 * «Базові слова»: the most frequent words of Finnish that no set above holds, in twelve groups by frequency. Met in a quick
 * check of their own (domain coreWords.ts, screens/CoreWords.tsx); looked up like every other word.
 */
export const coreItems: readonly CoreWordItem[] = learnerPool((coreBank as unknown as { items: CoreWordItem[] }).items);
export const coreEntry = (i: CoreWordItem): LexiconEntry => ({
  ref: i.id, fi: i.word_fi, uk: i.meaning_uk, sentence_fi: i.sentence_fi, sentence_uk: i.sentence_uk, mark: i.mark_fi, photoId: null,
  from: "Базові слова", place: null, form: i.mark_fi });
const core = coreItems.map(coreEntry);
/** What the daily portion chooses from: the core words, and beside them the words and the things of the themes, the learner's own themes first. */
export const dailyPool = (first: readonly PlaceId[]): { core: LexiconEntry[]; themed: LexiconEntry[] } => {
  const order = [...first, ...PLACE_IDS.filter(p => !first.includes(p))], of = (p: PlaceId) => {
    const words = themed.filter(e => e.place === p), things = objects.filter(e => e.place === p);
    return words.flatMap((w, i) => things[i] ? [w, things[i]!] : [w]).concat(things.slice(words.length));
  };
  const seen = new Set<string>(), once = (e: LexiconEntry) => { const k = wordKey(e.fi); return !seen.has(k) && !!seen.add(k); };
  return { core: core.filter(once), themed: order.flatMap(of).filter(once) };
};

/** Core and theme words with their forms, for the drill of forms (wordLevels.ts). */
export const formItems: readonly { id: string; pos: string; word_fi: string; meaning_uk: string; forms_fi?: string }[] = [...themeItems, ...coreItems];
/** What to learn with a word beside its meaning: its forms (a verb's with the person they belong to) and the question it asks. */
export interface WordGrammar { forms: string; asks: string }
const grammar = new Map([...coreItems, ...themeItems].filter(i => i.forms_fi || i.asks_fi).map(i => [wordKey(i.word_fi), { forms: formsLine(i.pos, i.forms_fi ?? ""), asks: i.asks_fi ?? "" }] as const));
export const wordGrammar = (fi: string): WordGrammar | null => grammar.get(wordKey(fi)) ?? null;
/** «haen, haki, hakenut» → «minä haen · hän haki · on hakenut»; a verb without «minä» (sataa, vuotaa) names no person. Other words: the forms as they are. */
function formsLine(pos: ThemePart | CoreWordItem["pos"], forms: string): string {
  const [now, past, done] = forms.split(", ");
  if (pos !== "verb" || !now || !past || !done) return forms.split(", ").join(" · ");
  return now.endsWith("n") ? `minä ${now} · hän ${past} · on ${done}` : `${now} · ${past} · on ${done}`;
}

const photoPlace = new Map(pictureMissions.map(m => [m.picture.id, PICTURE_MISSION_PLACE[m.lesson.lesson_id] ?? null]));
const photos = photoWordItems.flatMap(p => p.words.map((w): LexiconEntry => {
  const e = glossEntry(w.term_fi, w.gloss_uk, w.base_uk);
  return { ref: `${p.id}:${wordKey(w.term_fi).replace(/[^a-z\d]+/g, "_")}`, ...e, sentence_fi: w.sentence_fi, sentence_uk: "", mark: w.term_fi, photoId: p.image_id,
    from: "Слова з фото", place: photoPlace.get(p.image_id) ?? null, form: w.term_fi };
}));

const glossed = (text: string, id: string, from: string, glosses: readonly ReadingGloss[]): LexiconEntry[] => glosses.flatMap(g => {
  const sentence = glossSentence(text, g.term_fi);
  return sentence ? [{ ref: `${id}:${wordKey(g.term_fi).replace(/[^a-z\d]+/g, "_")}`, ...glossEntry(g.term_fi, g.gloss_uk, g.base_uk), sentence_fi: sentence, sentence_uk: "", mark: g.term_fi,
    photoId: null, from, place: null, form: g.term_fi }] : [];
});
const texts = [
  ...readingItems.flatMap(i => glossed(i.text_fi, i.id, "Читання", i.glosses ?? [])),
  ...longTexts.flatMap(t => glossed(longText(t), t.id, "Довгі тексти", t.glosses)),
  ...listeningLessons.flatMap(l => { const set = glossesFor(l), text = mediaFor(l).transcript; return set && text ? glossed(text, l.id, "Аудіювання", set.glosses) : []; }),
  // both ways of a talk with a decision; a word they share is one entry (the first)
  ...dialogues.flatMap(d => (d.fork ? ["main", "other"] as const : ["main"] as const).flatMap(r => glossed(dialogueText(d, r), d.id, "Діалоги", dialogueGlosses(d, r)))),
];

/** One entry per word: a thing first (its photo shows only it), then the words of the themes, words of photo missions, phrases, verbs, words of tasks, the core words and glosses. */
export const lexicon: readonly LexiconEntry[] = (() => {
  const seen = new Set<string>();
  return [...objects, ...themed, ...photos, ...phrases, ...verbs, ...instructions, ...core, ...texts].filter(e => { const k = wordKey(e.fi); return !seen.has(k) && !!seen.add(k); });
})();
/** Entries whose own sentence is recorded (content/wordAudio.ts); the first entry with a sentence owns its recording. */
export const voicedEntries: readonly LexiconEntry[] = [...themed, ...objects, ...instructions, ...phrases, ...verbs, ...core];

/** Every form the banks show, with its entry. A word in its dictionary form is always itself («tukea» → tukea, not the noun tuki); then the forms of the sentences. */
const byForm = new Map<string, LexiconEntry>(lexicon.map(e => [wordKey(e.fi), e]));
for (const e of [...objects, ...themed, ...photos, ...phrases, ...verbs, ...instructions, ...core, ...texts]) if (!byForm.has(wordKey(e.form))) byForm.set(wordKey(e.form), e);
// The learned forms of a theme or core word lead to it too («varasin» → varata) — except forms that are more often another word.
const OTHER_WORD = new Set(["tilaan", "korvaan", "mittaan", "vastaan", "tuuli", "tanssin", "tuen", "ilman", "kohtaan", "suhteen", "osaan", "osaa", "tapaan", "kannan", "seuraa",
  "eli", "määrään", "alan", "tuon", "varaan", "kuvaan", "suuntaa", "haittaa", "kulua", "juhlia", "kutsun", "kutsua", "selviä", "sopivan", "neuvon", "tarpeen", "vuokraa", "satoja", "valokuvaan"]);
for (const [i, entry] of [...themeItems.map(i => [i, themeEntry(i)] as const), ...coreItems.map(i => [i, coreEntry(i)] as const)])
  for (const f of (i.forms_fi ?? "").split(", ")) if (f && !OTHER_WORD.has(f) && !byForm.has(wordKey(f))) byForm.set(wordKey(f), entry);

/** The entry of exactly this word or form, or null. */
export const lookUp = (fi: string): LexiconEntry | null => byForm.get(wordKey(fi)) ?? null;
/**
 * Forms that in a running text are often another word than the one typed: «voi» is seldom butter, «jää» seldom ice. `to` is that
 * word, `or` the second one when it is not the word itself; `when` and `unless` read the sentence with «¦» in the place of the word. A short list for these forms, not a parser.
 */
const NOT = /(?:^| )(?:en|et|ei|emme|ette|eivät|enkä|etkä|eikä|emmekä|ettekä|eivätkä|ettei|etten|ettet|etteivät|älä|älkää)(?: \p{L}+){0,4} ¦/u;
const IN_TEXT: Readonly<Record<string, { to: string; or?: string; when?: RegExp; unless?: RegExp }>> = {
  voi: { to: "voida", unless: /\p{L} ja ¦ ?$/u },
  "jää": { to: "jäädä", unless: /(?:^| )(?:paksu|ohut|liukas|musta|järven|meren) ¦|^¦ ?$|¦ (?:on|oli|voi|kestää|kantaa|pettää|sulaa|muuttuu|vei|saattavat)(?: |$)/u },
  "jään": { to: "jäädä", unless: /¦ (?:päällä|päälle|alla|alle|läpi|olevan|pinta|paksuus)(?: |$)/u },
  palaa: { to: "palata", unless: /¦ (?:\p{L}+ )?(?:\p{L}*valo|lamppu|kynttilä|tuli|risti)(?: |$)|(?:valo|lamppu|kynttilä|tuli) ¦/u },
  muisti: { to: "muistaa", unless: /(?:^| )(?:on|oli|hyvä|huono|erinomainen|oma) ¦/u },
  muistin: { to: "muistaa" },
  usko: { to: "uskoa", when: NOT },
  halua: { to: "haluta", when: NOT },
  rakasta: { to: "rakastaa", when: NOT },
  "lähde": { to: "lähteä" },
  soitin: { to: "soittaa", unless: /(?:^| )(?:uusi|vanha|hyvä|oma|kallis) ¦/u },
  laskin: { to: "laskea" },
  vaivaa: { to: "vaivata", or: "vaiva", when: /(?:^| )mikä (?:\p{L}+ )*¦|¦ (?:minua|sinua|häntä|meitä|teitä|heitä|monia|kaikkia)(?: |$)/u },
  seuraa: { to: "seurata", unless: /(?:^| )(?:kaip\p{L}+|saan|saat|saa|saada|ilman|pitää|pitämään|etsi\p{L}*) ¦/u },
  haittaa: { to: "haitata", or: "haitta", unless: /(?:^| )(?:on|ole|oli|ollut|olisi|olla|aiheut\p{L}+)(?: \p{L}+)? ¦|(?:^| )(?:mitä|kuin|vai|tai|ja|enemmän|olennaista) ¦/u },
  palkkaa: { to: "palkka", unless: /(?:^| )(?:kaupunki|yritys|firma|koulu|ravintola) ¦/u },
  roskaa: { to: "roska", unless: NOT },
  lihasta: { to: "liha" },
};
const cry = /^(?:(?:no|oi) )?voi *[,!]/iu;
/** The entry of a word met in a text: what is typed on purpose stays the word itself (lookUp), what is tapped is read with its sentence. */
export function lookUpMet(word: string, sentence = ""): LexiconEntry | null {
  const key = wordKey(word), other = IN_TEXT[key];
  if (!other) return lookUp(word);
  if (key === "voi" && cry.test(sentence)) return null;                     // «Voi, ikävä kuulla»: a sigh, no word of the banks
  const words: string[] = sentence.toLocaleLowerCase("fi").match(/\p{L}+/gu) ?? [], at = words.indexOf(key);
  const around = at < 0 ? "" : [...words.slice(0, at), "¦", ...words.slice(at + 1)].join(" ");
  return lookUp(around && (other.when ? !other.when.test(around) : other.unless?.test(around)) ? other.or ?? word : other.to);
}
/** The words of the exam day: a document, the time and the registration are taught in other sets already; the rest is the group «day». */
const DAY_KNOWN = ["henkilöllisyystodistus", "voimassa", "ajoissa", "myöhästyä", "ilmoittautua", "perua"];
export const examDayWords = (): { before: LexiconEntry[]; there: LexiconEntry[] } => ({ before: DAY_KNOWN.map(lookUp).filter(e => e !== null), there: instructionWords("day") });
/** A meaning as it is searched: small letters, no apostrophes or stress marks, no notes in brackets. */
const meaning = (uk: string) => uk.normalize("NFD").replace(/\u0301/g, "").normalize("NFC").toLocaleLowerCase("uk").replace(/['’ʼ]/g, "").replace(/\([^)]*\)/g, " ").trim();
/**
 * The word a learner looked for while speaking or writing, found by its Ukrainian meaning: a whole meaning first, then a
 * meaning that begins with what was typed, then one with a word that does.
 */
export function suggestByMeaning(typed: string, limit = 4): LexiconEntry[] {
  const q = meaning(typed).replace(/\s+/g, " ");
  if (q.length < 3) return [];
  const rank = (e: LexiconEntry) => {
    const senses = meaning(e.uk).split(/\s*[;,/—]\s*/);
    return senses.includes(q) ? 0 : senses.some(x => x.startsWith(q)) ? 1 : senses.some(x => x.split(/[^\p{L}]+/u).some(w => w.startsWith(q))) ? 2 : 3;
  };
  return lexicon.map(e => ({ e, r: rank(e) })).filter(x => x.r < 3)
    .sort((a, b) => a.r - b.r || a.e.uk.length - b.e.uk.length || a.e.fi.localeCompare(b.e.fi, "fi")).map(x => x.e).slice(0, limit);
}
/** Entries whose word (or one of its words) begins with what was typed, the shortest first; typed in Ukrainian, those with that meaning. */
export function suggest(typed: string, limit = 4): LexiconEntry[] {
  if (/\p{Script=Cyrillic}/u.test(typed)) return suggestByMeaning(typed, limit);
  const q = wordKey(typed);
  if (q.length < 2) return [];
  const starts = (e: LexiconEntry) => { const k = wordKey(e.fi); return k.startsWith(q) ? 0 : k.split(/[\s/]+/).some(w => w.startsWith(q)) ? 1 : 2; };
  const exact = lookUp(typed);
  const found = lexicon.map(e => ({ e, rank: starts(e) })).filter(x => x.rank < 2)
    .sort((a, b) => a.rank - b.rank || a.e.fi.length - b.e.fi.length || a.e.fi.localeCompare(b.e.fi, "fi")).map(x => x.e);
  return [...new Set([...(exact ? [exact] : []), ...found])].slice(0, limit);
}
/** The ready set of a theme: its things and words, then its photo words and phrases. */
export const themeWords = (place: PlaceId): LexiconEntry[] => lexicon.filter(e => e.place === place);
/** What is stored of an entry: the learner's copy, theirs to change. */
export const entryInput = ({ place: _place, form: _form, ...input }: LexiconEntry): OwnWordInput => input;
