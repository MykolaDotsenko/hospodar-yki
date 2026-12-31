/**
 * «Основа слова» (methods finnish-morph-contrast and explicit-context-grammar, P0 in the canonical 70-method registry;
 * research #30, M02 stem change, M05 consonant gradation, M06 plural): the ending is given, the learner builds the stem
 * in front of it (kauppa → kaupassa, vesi → vedessä, tavata → tapaan). Three short examples, six words in sentences,
 * and among them words that look the same but do not change, so the pattern is decided each time, not copied. The rule
 * comes only with the key of the first word. A wrong first answer is frozen, named as far as it can be told, and gets
 * one own repair before the key; a word that never came out right returns once at the end. Then an own text (ungraded).
 * Seven days later: four NEW words of the same type, all answered before any key or rule (M3-04, M3-09).
 *
 * The case is named on purpose: choosing it from the meaning is another skill, trained apart («Значення → форма»), so a
 * wrong form here is about the stem, never counted as a wrong case (M3-02).
 *
 * «Дієслово вирішує відмінок» (part `government`; chunk-learning, explicit-context-grammar, contrast-uk-fi; #30 M04, M3-06)
 * runs on the same steps with one difference: the ending is NOT given – the learner recalls which form the verb asks for
 * (pitää mistä?, auttaa ketä?). Government belongs to the single verb and cannot be worked out for a new one, so a week
 * later the SAME six verbs come back with new words in new sentences. The list of the set's verbs is shown only after the
 * last word; a right word in another case is told apart from a wrong stem, and a colloquial form from both.
 *
 * «Весь предмет чи частина» (part `object`; explicit-context-grammar, contrast-uk-fi; #30 M03, M3-05): the form of the
 * object is decided by the sentence – negation, an amount, an action still going on, a whole thing done, a request or a
 * passive. The rule is about meaning and names none of the words to come, so it stands with the first key as in the stem
 * sets, and the check asks new words. Every sentence quotes what decides its form (`decided_by`): one that leaves two
 * forms open is refused (M3-05), and a wrong answer meets the set's question (`cue_uk`), not the reason. One set turns
 * this round (`both_forms`): the same sentence twice, right with either form, and the Ukrainian meaning alone decides
 * which one says it (luin romaania – читав, luin romaanin – прочитав).
 *
 * «Де, звідки, куди» (part `place`; contrast-uk-fi, explicit-context-grammar; #30 M01; research/ux №20 IV2-04, IV2-AC-08):
 * a place form is two decisions – which question the verb asks (missä? mistä? mihin?) and whether the place is an inside
 * or a surface. For the first `PLACE_CARDS` words the learner makes both on cards, and the picture is drawn from those
 * choices; the cards then fall away, and the check has none. A wrong form is answered with what it SAYS (its own place
 * and direction), never with the key. Before the rule stands the learner's own explanation, next to a model (`explain`).
 * The choice of the case, the type of place and the stem stay three separate findings (M3-02).
 *
 * Evidence limits: the one controlled study with adult beginners of Finnish that trained word forms (#30, R03-E01) was
 * short (three weeks), analysed 71 of 173 enrolled people and says nothing about writing or speaking at B1; it had no
 * Ukrainian group.
 * No learning effect of this app is claimed or measured here.
 *
 * Storage: the ordinary grammar mission record under the set id, tag `st run w:4/6 s:1` (right first answers; first
 * answers whose ending was right and stem was not). The card counts the runs exactly as for guided discovery.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus, checkReturn, missTag } from "./corpusDiscovery.ts";
import type { LocationRelation, LocationSeries } from "./locationCases.ts";
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

const MAX_TEXT = 1600, MAX_WORD = 60;
export const STEM_WORDS = 6;
export const STEM_CHECK_WORDS = 4;

/** Place sets: so many words of the first run come with the cards; the rest, and the whole check, without. */
export const PLACE_CARDS = 4;

/** The same six verbs return in the check of a government set. */
export const GOVERNMENT_CHECK_WORDS = 6;

/** Why the object has its form. The first three ask for the partitive; `no_n` is the dictionary form after a request, a must and in the passive. */
export type ObjectReason = "negation" | "quantity" | "ongoing" | "whole" | "whole_plural" | "no_n";
export const PARTITIVE_REASONS: readonly ObjectReason[] = Object.freeze(["negation", "quantity", "ongoing"]);

/** A place form as its two decisions: the verb's question and the type of place. */
export interface PlaceChoice { relation: LocationRelation; series: LocationSeries }

export interface StemExample { lemma_fi: string; form_fi: string; text_fi: string; gloss_uk: string; verb_fi?: string; governs_fi?: string }
export interface StemWord {
  lemma_fi: string; meaning_uk: string;
  /** Which form is asked, with its ending: «де? -ssa / -ssä». The stem is what the learner builds. */
  ask_uk: string;
  prompt_fi: string; stem_fi: string; ending_fi: string; answer_fi: string; accepted_alternatives_fi: string[];
  translation_uk: string; why_uk: string;
  /** Government sets: the verb (or «olla» + adjective) and the question it asks: pitää, mistä?. */
  verb_fi?: string; governs_fi?: string;
  /** The same word in other forms, each with its question – to name what was written, never to guess (M3-02, M3-07). */
  other_forms?: Array<{ form_fi: string; case_uk: string } & Partial<PlaceChoice>>;
  /** Heard in everyday speech after this verb; told apart from an error, not taken for the written form (M3-06). */
  spoken_forms_fi?: string[];
  /** Object sets: why this form, and the words of the sentence (fi) or of its translation (uk) that decide it (M3-05). */
  reason?: ObjectReason; decided_by?: { fi?: string; uk?: string };
  /** Place sets: the two decisions behind the key. */
  relation?: LocationRelation; series?: LocationSeries;
}
export interface StemPart { words: StemWord[]; transfer_prompt_uk: string; /** Only in a check that came back (stemReturn): the place of each word in the set's own check. */ places?: readonly number[] }
export interface StemSet extends StemPart {
  id: string; level: string; part: "nominal" | "verb" | "government" | "object" | "place";
  /** Several types together (interleaving): offered after the sets of one type, never locked. */
  mixed?: boolean;
  /** Object sets: the question a learner asks the sentence; shown after a wrong first answer. */
  cue_uk?: string;
  /** Object sets: every sentence comes twice and takes either form; only what is meant decides (M3-05: written both ways). */
  both_forms?: boolean;
  /** Place sets: after the words the learner explains one of the forms; the model stands beside the own words, not before. */
  explain?: { prompt_uk: string; model_uk: string };
  title_uk: string; focus_uk: string; examples: StemExample[]; rule_uk: string; delayed_check: StemPart;
}

export type StemMode = "discover" | "check";
export type StemPhase = "word" | "repair" | "key" | "again" | "again_key" | "keys" | "explain" | "transfer" | "done";
export type StemEvent =
  | { type: "SUBMIT_WORD"; answer: string; place?: PlaceChoice }
  | { type: "SUBMIT_REPAIR"; answer: string }
  | { type: "SKIP_REPAIR" }
  | { type: "SUBMIT_AGAIN"; answer: string }
  | { type: "CONTINUE" }
  | { type: "SUBMIT_EXPLAIN"; answer: string }
  | { type: "SUBMIT_TRANSFER"; answer: string };
export type StemRepair = { answer: string; correct: boolean } | { skipped: true };
/** `place`: what was chosen on the cards, frozen with the form. */
export interface StemAnswer { answer: string; correct: boolean; repair: StemRepair | null; place?: PlaceChoice }
export interface StemSession {
  setId: string; mode: StemMode; phase: StemPhase; preview: boolean;
  /** One frozen first answer per word, in order; its repair beside it. */
  answers: StemAnswer[];
  /** The words that came back at the end of the first run (a guided try, never the first answer). */
  again: Array<{ at: number; answer: string; correct: boolean }>;
  /** Place sets: the learner's own explanation (never judged). */
  explain?: string;
  transfer: { answer: string } | null;
}

const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const fold = (s: string) => normalizeFinnish(s).replace(/[äå]/g, "a").replace(/ö/g, "o");
const keysOf = (w: StemWord) => [w.answer_fi, ...w.accepted_alternatives_fi].map(k => normalizeFinnish(k));
export const isGovernment = (set: Pick<StemSet, "part">): boolean => set.part === "government";
/** The ending is the learner's to choose, so a right word in another form is a finding of its own. */
export const choosesForm = (set: Pick<StemSet, "part">): boolean => set.part === "government" || set.part === "object" || set.part === "place";
export const isPlace = (set: Pick<StemSet, "part">): boolean => set.part === "place";
/** Does this word come with the cards? Only in the first run, and only its first words. */
export const placeCards = (set: Pick<StemSet, "part">, mode: StemMode, at: number): boolean => isPlace(set) && mode === "discover" && at < PLACE_CARDS;
export const samePlace = (a: Partial<PlaceChoice> | undefined, b: Partial<PlaceChoice> | undefined): boolean => !!a && !!b && a.relation === b.relation && a.series === b.series;
export const stemPart = (set: StemSet, mode: StemMode): StemPart => mode === "check" ? set.delayed_check : set;
export function checkStemWord(w: StemWord, answer: unknown): boolean {
  const typed = normalizeFinnish(answer);
  return !!typed && keysOf(w).includes(typed);
}

/**
 * What can be told about a wrong form without guessing (M3-07: anything else stays «other»):
 *  dots    — the letters are right, the dots of ä / ö are not;
 *  lemma   — the dictionary form as it is;
 *  glued   — the ending was added to the dictionary form (or, for a verb, to it without its last letter);
 *  stem    — the ending is right, another stem stands before it;
 *  ending  — the stem is right, the ending is not.
 * Only where the learner chooses the form (`choosesForm`):
 *  case    — the word is built correctly, but in another form (`stemOtherForm` names it);
 *  spoken  — people say it so; the written form is another one.
 */
export type StemSlip = "dots" | "lemma" | "glued" | "stem" | "ending" | "other" | "case" | "spoken";
/** The listed other form of the word the learner wrote, if it is one. */
export const stemOtherForm = (w: StemWord, answer: unknown) => { const typed = normalizeFinnish(answer); return w.other_forms?.find(o => normalizeFinnish(o.form_fi) === typed); };
/** Where either form is right: the learner wrote the sentence's other form – good Finnish that says something else. */
export const stemTwin = (set: StemSet, w: StemWord, answer: unknown): boolean => !!set.both_forms &&
  [...set.words, ...set.delayed_check.words].some(x => x.prompt_fi === w.prompt_fi && x.translation_uk !== w.translation_uk && checkStemWord(x, answer));
/** Does the typed form really carry the key's ending? A short ending also closes other cases: auton ~ -n, kahvissa ~ -a. */
function carriesEnding(typed: string, ending: string, stem: string): boolean {
  if (!ending || !typed.endsWith(ending) || typed.length <= ending.length) return false;
  if (ending === "n") return !/([aeiouyäö])\1n$/.test(typed) || /([aeiouyäö])\1$/.test(stem);   // asuntoon is «куди?», huoneen is not
  if (/^[aeiouyäö]n$/.test(ending)) return typed.at(-3) === ending[0];               // «куди?» = the same vowel twice + n
  return !/^t?[aä]$/.test(ending) || !/(?:s[st]|l[lt])[aä]$/.test(typed);            // the partitive is not -ssa, -sta, -lla, -lta
}
export function stemSlip(w: StemWord, answer: unknown, part: StemSet["part"]): StemSlip | null {
  const typed = normalizeFinnish(answer);
  if (!typed || keysOf(w).includes(typed)) return null;
  const lemma = normalizeFinnish(w.lemma_fi), stem = normalizeFinnish(w.stem_fi), ending = normalizeFinnish(w.ending_fi);
  const chosen = choosesForm({ part });
  if (chosen) {
    if (w.spoken_forms_fi?.some(f => normalizeFinnish(f) === typed)) return "spoken";
    if (stemOtherForm(w, answer)) return "case";
  }
  if (keysOf(w).some(k => fold(k) === fold(typed))) return "dots";
  if (typed === lemma) return "lemma";
  if (chosen ? carriesEnding(typed, ending, stem) : typed.length > ending.length && typed.endsWith(ending)) {
    const before = typed.slice(0, -ending.length);
    return before === lemma || (part === "verb" && before === lemma.slice(0, -1)) ? "glued" : "stem";
  }
  return ending && typed.startsWith(stem) ? "ending" : "other";                // a key without an ending: «right so far» would be the key itself
}

const validOthers = (w: StemWord) => Array.isArray(w.other_forms) && w.other_forms.length >= 2 &&
  w.other_forms.every(o => filled(o.form_fi) && filled(o.case_uk) && !keysOf(w).includes(normalizeFinnish(o.form_fi))) &&
  (w.spoken_forms_fi ?? []).every(f => filled(f) && !keysOf(w).includes(normalizeFinnish(f)));
const REASONS: readonly ObjectReason[] = [...PARTITIVE_REASONS, "whole", "whole_plural", "no_n"];
/** The form follows from the sentence: the deciding words really stand in it or in its translation, and the key has the ending its reason asks for. */
const validObject = (w: StemWord) => validOthers(w) && !!w.reason && REASONS.includes(w.reason) &&
  (filled(w.decided_by?.fi) ? w.prompt_fi.includes(w.decided_by!.fi!) : filled(w.decided_by?.uk) && w.translation_uk.includes(w.decided_by!.uk!)) &&
  (w.reason === "no_n" ? w.ending_fi === "" && w.answer_fi === w.lemma_fi : w.reason === "whole" ? w.ending_fi === "n" : w.reason === "whole_plural" ? w.ending_fi === "t" : /[aä]$/.test(w.ending_fi));
const RELATIONS: readonly unknown[] = ["in", "from", "into"], SERIES: readonly unknown[] = ["inner", "outer"];
const isPlaceChoice = (p: unknown): p is PlaceChoice => !!p && RELATIONS.includes((p as PlaceChoice).relation) && SERIES.includes((p as PlaceChoice).series);
const PLACE_END: Record<string, RegExp> = { "in:inner": /ss[aä]$/, "from:inner": /st[aä]$/, "into:inner": /[aeiouyäö]n$/, "in:outer": /ll[aä]$/, "from:outer": /lt[aä]$/, "into:outer": /lle$/ };
const endsAsPlace = (form: string, p: PlaceChoice) => PLACE_END[`${p.relation}:${p.series}`]!.test(form);
/** Every listed other form knows its own place and direction, so that a wrong one can be answered with what it says. */
const validPlace = (w: StemWord) => validOthers(w) && filled(w.verb_fi) && isPlaceChoice(w) && endsAsPlace(w.answer_fi, w) &&
  w.other_forms!.every(o => isPlaceChoice(o) && !samePlace(o, w) && endsAsPlace(o.form_fi, o));
const VALID_WORD: Record<StemSet["part"], (w: StemWord) => boolean> = {
  nominal: w => normalizeFinnish(w.answer_fi) !== normalizeFinnish(w.lemma_fi), verb: w => normalizeFinnish(w.answer_fi) !== normalizeFinnish(w.lemma_fi),
  government: w => filled(w.verb_fi) && filled(w.governs_fi) && validOthers(w), object: validObject, place: validPlace,
};
const ID: Record<StemSet["part"], RegExp> = { nominal: /^st-[a-z-]+$/, verb: /^st-[a-z-]+$/, government: /^rk-[a-z-]+$/, object: /^ob-[a-z-]+$/, place: /^pa-[a-z-]+$/ };
function validPart(p: StemPart | undefined, count: number, part: StemSet["part"]): boolean {
  return !!p && Array.isArray(p.words) && p.words.length === count && filled(p.transfer_prompt_uk) &&
    p.words.every(w => filled(w.lemma_fi) && filled(w.meaning_uk) && filled(w.ask_uk) && filled(w.stem_fi) && (part === "object" ? typeof w.ending_fi === "string" : filled(w.ending_fi)) &&
      w.answer_fi === w.stem_fi + w.ending_fi && w.answer_fi.length <= MAX_WORD &&
      w.prompt_fi?.split("___").length === 2 && Array.isArray(w.accepted_alternatives_fi) && w.accepted_alternatives_fi.every(filled) &&
      filled(w.translation_uk) && filled(w.why_uk) && VALID_WORD[part](w));
}
/** Each sentence stands twice, never side by side, once with the partitive and once without; the translation, not the Finnish, decides. */
function pairedForms(words: readonly StemWord[]): boolean {
  return words.every((w, i) => {
    const twin = words.findIndex((x, j) => j !== i && x.prompt_fi === w.prompt_fi), other = words[twin];
    return !!other && Math.abs(twin - i) > 1 && words.filter(x => x.prompt_fi === w.prompt_fi).length === 2 && other.lemma_fi === w.lemma_fi &&
      PARTITIVE_REASONS.includes(w.reason!) !== PARTITIVE_REASONS.includes(other.reason!) && other.translation_uk !== w.translation_uk && !filled(w.decided_by?.fi) &&
      !!w.other_forms?.some(o => normalizeFinnish(o.form_fi) === normalizeFinnish(other.answer_fi));
  });
}
export function validateStemSet(s: StemSet): boolean {
  if (!s || !ID[s.part]?.test(s.id ?? "") || !filled(s.level) || !filled(s.title_uk) || !filled(s.focus_uk) || !filled(s.rule_uk)) return false;
  if (!Array.isArray(s.examples) || s.examples.length !== 3 || !s.examples.every(e => filled(e.lemma_fi) && filled(e.form_fi) && filled(e.gloss_uk) &&
    normalizeFinnish(e.text_fi).includes(normalizeFinnish(e.form_fi)))) return false;
  const government = isGovernment(s), back = s.delayed_check?.places, runs = back ? [s.words] : [s.words, s.delayed_check?.words ?? []];   // a return holds only what was missed: no list to balance
  if (!validPart(s, STEM_WORDS, s.part) || !validPart(s.delayed_check, back ? back.length : government ? GOVERNMENT_CHECK_WORDS : STEM_CHECK_WORDS, s.part)) return false;
  if (government) {                                                            // the check asks exactly the practised verbs; the examples show others
    const verbs = s.words.map(w => w.verb_fi!), again = s.delayed_check.words.map(w => w.verb_fi!), shown = s.examples.map(e => e.verb_fi);
    if (!s.examples.every(e => filled(e.verb_fi) && filled(e.governs_fi)) || new Set([...verbs, ...shown]).size !== verbs.length + shown.length ||
      (back ? !again.every(v => verbs.includes(v)) : [...verbs].sort().join("|") !== [...again].sort().join("|") || verbs.join("|") === again.join("|"))) return false;
  }
  if (s.part === "object" && (!filled(s.cue_uk) || !runs.every(list => {       // a decision in every run: partitive and not, never three alike in a row
    const partitive = list.map(w => PARTITIVE_REASONS.includes(w.reason!));
    return partitive.filter(Boolean).length >= 2 && partitive.filter(x => !x).length >= 2 && !partitive.some((x, i) => i > 1 && x === partitive[i - 1] && x === partitive[i - 2]);
  }))) return false;
  if (isPlace(s) && (!filled(s.cue_uk) || !filled(s.explain?.prompt_uk) || !filled(s.explain?.model_uk) || !runs.every(list =>   // both decisions stay open in every run, never the same one three times in a row
    new Set(list.map(w => w.relation)).size > 1 && new Set(list.map(w => w.series)).size > 1 && !list.some((w, i) => i > 1 && samePlace(w, list[i - 1]) && samePlace(w, list[i - 2]))))) return false;
  if (s.both_forms && (s.part !== "object" || !runs.every(pairedForms))) return false;
  // the words of the check are new: never an example or a practised word of the same set (M3-04, M3-09)
  const lemmas = (list: ReadonlyArray<{ lemma_fi: string }>) => { const l = list.map(w => normalizeFinnish(w.lemma_fi)); return s.both_forms ? [...new Set(l)] : l; };
  const all = [s.examples, s.words, s.delayed_check.words].flatMap(lemmas);
  return new Set(all).size === all.length;
}

export function createStem(set: StemSet, mode: StemMode, opts: { reviewerPreview?: boolean } = {}): StemSession {
  if (!validateStemSet(set)) throw new TypeError("Invalid stem set");
  return { setId: set.id, mode, phase: "word", preview: !!opts.reviewerPreview, answers: [], again: [], transfer: null };
}
const missed = (a: StemAnswer) => !a.correct && !(a.repair && "correct" in a.repair && a.repair.correct);
/** The words of a first run that never came out right, still to be asked once more. */
export const stemLeft = (s: StemSession): number[] =>
  s.answers.flatMap((a, i) => missed(a) && !s.again.some(x => x.at === i) ? [i] : []);
/** The word on screen: being answered, or (after a key) just answered. */
export const stemAt = (s: StemSession): number =>
  s.phase === "word" ? s.answers.length : s.phase === "again" ? stemLeft(s)[0]! : s.phase === "again_key" ? s.again[s.again.length - 1]!.at : s.answers.length - 1;

/**
 * The set as it stands today. A check that came back asks only the words that were missed: the first time each of them in a
 * new sentence for the same rule (`fresh`, one for every word of the check, the same verb, reason or place), so the rule is
 * recalled and not the sentence; the second time in the sentence of the first check, two weeks old by then.
 */
export function stemReturn(set: StemSet, state: Pick<LearnerState, "cards" | "attempts">, fresh: readonly StemWord[] = []): StemSet {
  const own = set.delayed_check.words, back = checkReturn(set.id, own.length, state);
  return back ? { ...set, delayed_check: { ...set.delayed_check, places: back.places, words: back.places.map(p => (back.round === 1 && fresh[p]) || own[p]!) } } : set;
}

/** One step. Throws on an empty answer or an event that does not belong to the phase (first answers never change). */
export function advanceStem(s: StemSession, set: StemSet, ev: StemEvent): StemSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const { words } = stemPart(set, s.mode);
  const own = (max: number) => {
    const answer = String((ev as { answer?: unknown }).answer ?? "").slice(0, max).trim();
    if (!answer) throw new Error("Empty answer");
    return answer;
  };
  const afterWords: StemPhase = isPlace(set) ? "explain" : "transfer";
  const patchLast = (repair: StemRepair): StemAnswer[] => s.answers.map((a, i) => i === s.answers.length - 1 ? { ...a, repair } : a);
  switch (`${s.phase}:${ev.type}`) {
    case "word:SUBMIT_WORD": {
      const answer = own(MAX_WORD), correct = checkStemWord(words[s.answers.length]!, answer);
      const place = placeCards(set, s.mode, s.answers.length) ? ev.type === "SUBMIT_WORD" ? ev.place : undefined : null;
      if (place !== null && !isPlaceChoice(place)) throw new Error("Choose the question and the place");
      const answers: StemAnswer[] = [...s.answers, { answer, correct, repair: null, ...(place ? { place: { relation: place.relation, series: place.series } } : {}) }];
      // The check keeps every key back until the last word is written: the first key would teach the others.
      const phase: StemPhase = s.mode === "check" ? (answers.length < words.length ? "word" : "keys") : correct ? "key" : "repair";
      return { ...s, answers, phase };
    }
    case "repair:SUBMIT_REPAIR": {
      const answer = own(MAX_WORD);
      return { ...s, phase: "key", answers: patchLast({ answer, correct: checkStemWord(words[s.answers.length - 1]!, answer) }) };
    }
    case "repair:SKIP_REPAIR": return { ...s, phase: "key", answers: patchLast({ skipped: true }) };
    case "key:CONTINUE":
      return { ...s, phase: s.answers.length < words.length ? "word" : stemLeft(s).length > 0 ? "again" : afterWords };
    case "again:SUBMIT_AGAIN": {
      const answer = own(MAX_WORD), at = stemLeft(s)[0]!;
      return { ...s, phase: "again_key", again: [...s.again, { at, answer, correct: checkStemWord(words[at]!, answer) }] };
    }
    case "again_key:CONTINUE": return { ...s, phase: stemLeft(s).length > 0 ? "again" : afterWords };
    case "explain:SUBMIT_EXPLAIN": return { ...s, phase: "transfer", explain: own(MAX_TEXT) };
    case "keys:CONTINUE": return { ...s, phase: "transfer" };
    case "transfer:SUBMIT_TRANSFER": return { ...s, phase: "done", transfer: { answer: own(MAX_TEXT) } };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** Right FIRST answers of a run, how many had the right ending on a wrong stem and – where the learner chooses the form – how many were the right word in another form. */
export interface StemResult { right: number; of: number; stem: number; case?: number; /** Place sets, first run: cards laid right, out of the words that had them. */ cards?: number; cardsOf?: number }
export function stemResult(s: Pick<StemSession, "answers" | "mode">, set: StemSet): StemResult {
  const { words } = stemPart(set, s.mode);
  const slips = s.answers.map((a, i) => a.correct ? null : stemSlip(words[i]!, a.answer, set.part));
  return { right: s.answers.filter(a => a.correct).length, of: s.answers.length, stem: slips.filter(x => x === "stem" || x === "glued").length,
    ...(choosesForm(set) ? { case: slips.filter(x => x === "case").length } : {}),
    ...(isPlace(set) && s.mode === "discover" ? { cards: s.answers.filter((a, i) => a.place && samePlace(a.place, words[i]!)).length, cardsOf: s.answers.filter(a => a.place).length } : {}) };
}

/** The mission record of a finished learner run. Only first answers count; repairs and the last round stay out of it. */
export function stemMissionResult(s: StemSession, set: StemSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.transfer) throw new TypeError("The run is not finished");
  const r = stemResult(s, set);
  const { places } = stemPart(set, s.mode), lost = s.mode === "check" ? s.answers.flatMap((a, i) => a.correct ? [] : [places?.[i] ?? i]) : [];
  return { taskId: set.id, grammarTag: `st ${s.mode === "check" ? "d7" : "run"} w:${r.right}/${r.of} s:${r.stem}${r.case === undefined ? "" : ` c:${r.case}`}${r.cards === undefined ? "" : ` b:${r.cards}/${r.cardsOf}`}${missTag(lost)}`,
    firstAnswer: s.answers.map(a => a.answer).join(" · "), firstCorrect: r.right === r.of, secondAnswer: "", repairCorrect: null, transferText: s.transfer.answer };
}
/** Saves a finished run; the first run brings the set back for its check after 7 days. */
export function completeStem(state: LearnerState, s: StemSession, set: StemSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, stemMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function stemOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: StemResult | null; check: StemResult | null } {
  const find = (kind: "run" | "d7"): StemResult | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^st (run|d7) w:(\d+)\/(\d+) s:(\d+)(?: c:(\d+))?(?: b:(\d+)\/(\d+))?(?: m:[\d,]+)?$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { right: Number(m[2]), of: Number(m[3]), stem: Number(m[4]), ...(m[5] === undefined ? {} : { case: Number(m[5]) }), ...(m[6] === undefined ? {} : { cards: Number(m[6]), cardsOf: Number(m[7]) }) };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/** An unfinished learner run kept on this device: the learner's own events, replayed on restore (as in guided discovery). */
export interface StemDraft { setId: string; mode: StemMode; reviews: number; events: StemEvent[]; value: string; savedAt: string }
const EVENTS = ["SUBMIT_WORD", "SUBMIT_REPAIR", "SKIP_REPAIR", "SUBMIT_AGAIN", "CONTINUE", "SUBMIT_EXPLAIN", "SUBMIT_TRANSFER"];
const MAX_EVENTS = STEM_WORDS * 5 + 2;                                         // every word: first, repair, on, again, on; then the explanation (place sets) and the text
export function replayStem(set: StemSet, mode: StemMode, events: unknown): StemSession | null {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) return null;
  try {
    let s = createStem(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as StemEvent).type))) return null;
      s = advanceStem(s, set, e as StemEvent);
    }
    return s;
  } catch { return null; }
}
export function stemDraft(set: StemSet, mode: StemMode, reviews: number, events: StemEvent[], value: string, now: Date = new Date()): StemDraft | null {
  const s = replayStem(set, mode, events);
  if (!s || s.phase === "done" || events.length === 0) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), value: value.slice(0, MAX_TEXT), savedAt: now.toISOString() };
}
export function restoreStemDraft(raw: unknown, set: StemSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()):
  { draft: StemDraft; session: StemSession } | null {
  const d = raw as StemDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || typeof d.value !== "string" || d.value.length > MAX_TEXT ||
      typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayStem(set, mode, d.events);
  if (!session || session.phase === "done" || d.events.length === 0) return null;
  return { draft: { ...d, events: d.events.map(e => ({ ...e })) }, session };
}
