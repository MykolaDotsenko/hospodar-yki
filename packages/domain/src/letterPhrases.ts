/**
 * «Фрази для листа» (LEARN-11; methods chunk-learning, yki-constructive-alignment, digital-task-literacy, spaced-retrieval,
 * prompted-self-repair; research/yki №26 §4): the same thought to a friend and to an office, typed from memory.
 *
 * Why: the exam asks for texts to different readers, and in the digital pilot some people typed Finnish very slowly. Phrases
 * that come at once leave time for the content. One run:
 *
 *  1. own    — the situation in the learner's own words, once for each reader. Frozen.
 *  2. sort   — six phrases of the set, mixed: who is each one for? The first choice counts.
 *  3. sorted — the three thoughts side by side, the words that carry the tone marked, and beside them the own first words.
 *  4. recall — each phrase from its Ukrainian cue and its reader, typed. A right one leads straight on; after another answer
 *              one more try, then the key.
 *  5. again  — the phrases that never came out, once more.
 *  6. letter — a new task in Finnish; no phrase in view.
 *  7. compare — the own letter, which phrases of the set stand in it, and one possible letter.
 *
 * Seven days later the six phrases without any key in between, then another task, for the other reader.
 *
 * What the app can say (M3-05): a phrase matches a listed variant or it does not. One that is not listed is never called wrong
 * Finnish: here a phrase of the set is asked for. The letter is not judged; phrases found in it are named, not counted.
 *
 * Evidence limits (research №26 §4): copying phrases did not help learners recall them, so nothing is copied here; teaching
 * phrases did not by itself make free texts better, so the run ends in one. No effect of this app is claimed or measured.
 *
 * Storage: the ordinary mission record under the set id, tag `lp run s:5/6 w:4/6`; the letter is also kept as ungraded writing.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus, checkReturn, missTag } from "./corpusDiscovery.ts";
import { addDiagnostic, completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

export const LETTER_POINTS = 3;
export const LETTER_PHRASES = LETTER_POINTS * 2;
const MAX_TEXT = 4000, MAX_PHRASE = 240, MAX_VARIANTS = 400;

/** 0: the first reader of the set (a friend); 1: the other one (an office, a paper, all the neighbours). */
export type LetterSide = 0 | 1;
export interface LetterPhrase {
  /** What to say, with its tone; the cue of the recall. */ uk: string;
  fi: string; /** The words that carry the tone; marked in the phrase and looked for in the own letter. */ key_fi: string;
  /** Other right wordings; «(a|b)» stands for either, an empty choice for nothing. */ accepted_fi: string[];
}
export interface LetterPoint { uk: string; phrases: [LetterPhrase, LetterPhrase] }
export interface LetterTask { to: LetterSide; task_fi: string; task_uk: string; model_fi: string; checks_uk: string[] }
export interface LetterPhraseSet {
  id: string; level: string; title_uk: string; /** Whom one writes to: «другу чи подрузі», «в установу». */ sides_uk: [string, string];
  start: { uk: string; to_uk: [string, string] };
  points: LetterPoint[]; rule_uk: string; letter: LetterTask; delayed_check: { letter: LetterTask; /** Only in a check that came back (letterReturn): the phrases to recall, by number. */ places?: readonly number[] };
}
export type LetterMode = "discover" | "check";
export type LetterPhase = "own" | "sort" | "sorted" | "recall" | "repair" | "key" | "again" | "again_key" | "keys" | "letter" | "compare" | "done";
export type LetterEvent =
  | { type: "OWN"; texts: [string, string] }
  | { type: "SORT"; sides: LetterSide[] }
  | { type: "CONTINUE" }
  | { type: "RECALL"; answer: string }
  | { type: "REPAIR"; answer: string }
  | { type: "SKIP" }
  | { type: "AGAIN"; answer: string }
  | { type: "LETTER"; text: string };
/**
 * match — a listed wording; dots — the same letters, only ä / ö differ; tone — the same thought to the other reader;
 * other — another phrase of the set; near — a listed wording with a word or two apart; open — nothing the app knows.
 */
export type PhraseVerdict = "match" | "dots" | "tone" | "other" | "near" | "open";
export interface PhraseLook { verdict: PhraseVerdict; /** near, dots: typed words that the nearest wording does not have. */ words?: string[]; /** near: how many of its words are missing. */ missing?: number }
export interface PhraseAnswer { answer: string; verdict: PhraseVerdict; repair: { answer: string; verdict: PhraseVerdict } | { skipped: true } | null }
export interface LetterSession {
  setId: string; mode: LetterMode; phase: LetterPhase; preview: boolean;
  own: [string, string] | null;
  /** The side chosen for each phrase of `sortOrder`. */ sorted: LetterSide[] | null;
  /** One frozen first answer per phrase of `recallOrder`. */ answers: PhraseAnswer[];
  again: Array<{ at: number; answer: string; verdict: PhraseVerdict }>;
  letter: string | null;
}

/* ---------- comparing a phrase ---------- */
const wordsOf = (text: unknown): string[] => normalizeFinnish(text).match(/[\p{L}\p{N}]+(?:[-:’'][\p{L}\p{N}]+)*/gu) ?? [];
const plain = (text: unknown): string => wordsOf(text).join(" ");
const fold = (s: string) => s.replace(/[äå]/g, "a").replace(/ö/g, "o");
/** «(Olen|Oon) (ihan|) väsynyt» → each wording it stands for. Throws on a pattern that is not closed or stands for too many. */
export function phraseVariants(pattern: string): string[] {
  let out = [""];
  for (const part of pattern.split(/(\([^()]*\))/)) {
    if (/[()|]/.test(part) && !/^\([^()]*\)$/.test(part)) throw new TypeError("Unclosed choice in a phrase");
    const choices = part.startsWith("(") ? part.slice(1, -1).split("|") : [part];
    out = out.flatMap(x => choices.map(c => x + c));
    if (out.length > MAX_VARIANTS) throw new TypeError("Too many wordings in one phrase");
  }
  return out;
}
const cache = new WeakMap<LetterPhrase, string[]>();
/** Every right wording as it is compared, the key first. */
export function phraseWordings(p: LetterPhrase): string[] {
  let all = cache.get(p);
  if (!all) cache.set(p, all = [...new Set([p.fi, ...p.accepted_fi.flatMap(phraseVariants)].map(plain))]);
  return all;
}
/** What of `a` stands in `b` in the same order (longest common subsequence): the rest is what sets them apart. */
function common(a: string[], b: string[]): { left: string[]; missing: number } {
  const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i]![j] = a[i] === b[j] ? t[i + 1]![j + 1]! + 1 : Math.max(t[i + 1]![j]!, t[i]![j + 1]!);
  const left: string[] = [];
  let i = 0, j = 0, same = 0;
  while (i < a.length) { if (j < b.length && a[i] === b[j]) { i++; j++; same++; } else if (j < b.length && t[i]![j + 1]! > t[i + 1]![j]!) j++; else left.push(a[i++]!); }
  return { left, missing: b.length - same };
}

/** Phrases by one number: 0–2 to the first reader, 3–5 to the other, in the order of the points. */
export const phraseSide = (n: number): LetterSide => (n < LETTER_POINTS ? 0 : 1);
export const phrasePoint = (n: number): number => n % LETTER_POINTS;
export const phraseAt = (set: LetterPhraseSet, n: number): LetterPhrase => set.points[phrasePoint(n)]!.phrases[phraseSide(n)];
const ORDERS = [
  { sort: [3, 5, 1, 2, 4, 0], recall: [1, 3, 5, 0, 4, 2], check: [4, 0, 5, 1, 3, 2] },
  { sort: [2, 1, 5, 0, 4, 3], recall: [4, 3, 1, 5, 0, 2], check: [0, 4, 2, 3, 1, 5] },
  { sort: [4, 2, 0, 5, 3, 1], recall: [5, 1, 0, 4, 2, 3], check: [1, 5, 3, 2, 4, 0] },
] as const;
const turn = (set: Pick<LetterPhraseSet, "id">) => ORDERS[[...set.id].reduce((n, c) => n + c.charCodeAt(0), 0) % ORDERS.length]!;
/** The order the phrases are sorted in, and the order they are recalled in: a pair never stands side by side. */
export const sortOrder = (set: Pick<LetterPhraseSet, "id">): readonly number[] => turn(set).sort;
export const recallOrder = (set: Pick<LetterPhraseSet, "id"> & { delayed_check?: { places?: readonly number[] } }, mode: LetterMode): readonly number[] => {
  const back = set.delayed_check?.places;
  return mode !== "check" ? turn(set).recall : back ? turn(set).check.filter(n => back.includes(n)) : turn(set).check;
};
/** The set as it stands today: a check that came back asks only the phrases that were missed. */
export function letterReturn(set: LetterPhraseSet, state: Pick<LearnerState, "cards" | "attempts">): LetterPhraseSet {
  const back = checkReturn(set.id, LETTER_PHRASES, state);
  return back ? { ...set, delayed_check: { ...set.delayed_check, places: back.places } } : set;
}

/** What can be told about a typed phrase without guessing. Throws on an empty one. */
export function lookAtPhrase(set: LetterPhraseSet, n: number, answer: unknown): PhraseLook {
  const typed = plain(answer), mine = wordsOf(answer);
  if (!typed) throw new Error("Empty answer");
  const listed = phraseWordings(phraseAt(set, n));
  if (listed.includes(typed)) return { verdict: "match" };
  const undotted = listed.find(k => fold(k) === fold(typed));
  if (undotted) { const right = undotted.split(" "); return { verdict: "dots", words: mine.filter((w, i) => w !== right[i]) }; }
  if (phraseWordings(phraseAt(set, (n + LETTER_POINTS) % LETTER_PHRASES)).includes(typed)) return { verdict: "tone" };
  if (Array.from({ length: LETTER_PHRASES }, (_, i) => i).some(i => phraseWordings(phraseAt(set, i)).includes(typed))) return { verdict: "other" };
  // The nearest wording: the fewest words apart, and among those the one listed first.
  let best: { left: string[]; missing: number; of: number } | null = null;
  for (const k of listed) {
    const words = k.split(" "), c = common(mine, words);
    if (!best || c.left.length + c.missing < best.left.length + best.missing) best = { ...c, of: words.length };
  }
  const shared = best!.of - best!.missing;
  return shared >= Math.max(1, best!.of / 2) && best!.left.length <= 2 && best!.missing <= 2
    ? { verdict: "near", ...(best!.left.length > 0 ? { words: best!.left } : {}), missing: Math.max(0, best!.missing - best!.left.length) } : { verdict: "open" };
}
/** Phrases of the set whose marked words stand in a text, in the order of the points. */
export function phrasesIn(set: LetterPhraseSet, text: string): number[] {
  const mine = ` ${plain(text)} `;
  return Array.from({ length: LETTER_PHRASES }, (_, n) => n).filter(n => mine.includes(` ${plain(phraseAt(set, n).key_fi)} `));
}

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const cyrillic = /[а-яіїєґ]/i;
const fi = (x: unknown): x is string => filled(x) && !cyrillic.test(x);
const two = (x: unknown): boolean => Array.isArray(x) && x.length === 2 && x.every(filled) && x[0] !== x[1];
const validPhrase = (p: LetterPhrase): boolean => {
  if (!p || !filled(p.uk) || !fi(p.fi) || !fi(p.key_fi) || p.fi.length > MAX_PHRASE || !Array.isArray(p.accepted_fi) || !p.accepted_fi.every(fi) || !` ${plain(p.fi)} `.includes(` ${plain(p.key_fi)} `)) return false;
  try { return phraseWordings(p).every(filled); } catch { return false; }
};
const validTask = (set: LetterPhraseSet, t: LetterTask): boolean => !!t && (t.to === 0 || t.to === 1) && fi(t.task_fi) && filled(t.task_uk) && fi(t.model_fi) &&
  Array.isArray(t.checks_uk) && t.checks_uk.length >= 2 && t.checks_uk.length <= 3 && t.checks_uk.every(filled) &&
  // the possible letter shows phrases of its own reader, and none of the other one
  phrasesIn(set, t.model_fi).some(n => phraseSide(n) === t.to) && phrasesIn(set, t.model_fi).every(n => phraseSide(n) === t.to);
export function validateLetterSet(s: LetterPhraseSet): boolean {
  if (!s || !/^lp-[a-z-]+$/.test(s.id ?? "") || ![s.level, s.title_uk, s.rule_uk, s.start?.uk].every(filled) || !two(s.sides_uk) || !two(s.start?.to_uk)) return false;
  if (s.points?.length !== LETTER_POINTS || !s.points.every(p => filled(p.uk) && p.phrases?.length === 2 && p.phrases.every(validPhrase))) return false;
  // a key belongs to one phrase alone, and no wording fits both readers of the same thought except where the bank lists it for both
  const keys = Array.from({ length: LETTER_PHRASES }, (_, n) => plain(phraseAt(s, n).fi));
  if (new Set(keys).size !== LETTER_PHRASES || keys.some((k, n) => keys.some((_, m) => m !== n && phraseWordings(phraseAt(s, m)).includes(k)))) return false;
  if (new Set(Array.from({ length: LETTER_PHRASES }, (_, n) => phraseAt(s, n).uk)).size !== LETTER_PHRASES) return false;
  return validTask(s, s.letter) && validTask(s, s.delayed_check?.letter) && s.letter.to !== s.delayed_check.letter.to && s.letter.task_fi !== s.delayed_check.letter.task_fi;
}
export const letterOf = (set: LetterPhraseSet, mode: LetterMode): LetterTask => mode === "check" ? set.delayed_check.letter : set.letter;

/* ---------- one run ---------- */
export function createLetter(set: LetterPhraseSet, mode: LetterMode, opts: { reviewerPreview?: boolean } = {}): LetterSession {
  if (!validateLetterSet(set)) throw new TypeError("Invalid letter phrase set");
  return { setId: set.id, mode, phase: mode === "check" ? "recall" : "own", preview: !!opts.reviewerPreview, own: null, sorted: null, answers: [], again: [], letter: null };
}
const settled = (a: PhraseAnswer) => a.verdict === "match" || (!!a.repair && "verdict" in a.repair && a.repair.verdict === "match");
/** Turns of a first run whose phrase never came out, still to be asked once more. */
export const letterLeft = (s: LetterSession): number[] => s.answers.flatMap((a, i) => !settled(a) && !s.again.some(x => x.at === i) ? [i] : []);
/** The turn on screen: being answered, or (after a key) just answered. */
export const letterAt = (s: LetterSession): number =>
  s.phase === "recall" ? s.answers.length : s.phase === "again" ? letterLeft(s)[0]! : s.phase === "again_key" ? s.again[s.again.length - 1]!.at : s.answers.length - 1;

/** Where a first run goes after a turn: the next phrase, those that never came out, or the letter. */
const onward = (s: LetterSession): LetterSession => ({ ...s, phase: s.answers.length < LETTER_PHRASES ? "recall" : letterLeft(s).length > 0 ? "again" : "letter" });

/** One step. Throws on an empty answer or an event that does not belong to the phase (first answers never change). */
export function advanceLetter(s: LetterSession, set: LetterPhraseSet, ev: LetterEvent): LetterSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const order = recallOrder(set, s.mode);
  const own = (x: unknown, max: number) => {
    const text = String(x ?? "").slice(0, max).trim();
    if (!plain(text)) throw new Error("Empty answer");
    return text;
  };
  const patchLast = (repair: PhraseAnswer["repair"]): PhraseAnswer[] => s.answers.map((a, i) => i === s.answers.length - 1 ? { ...a, repair } : a);
  switch (`${s.phase}:${ev.type}`) {
    case "own:OWN": {
      const { texts } = ev as Extract<LetterEvent, { type: "OWN" }>;
      if (!Array.isArray(texts) || texts.length !== 2) throw new TypeError("One text for each reader");
      return { ...s, own: [own(texts[0], MAX_TEXT / 4), own(texts[1], MAX_TEXT / 4)], phase: "sort" };
    }
    case "sort:SORT": {
      const { sides } = ev as Extract<LetterEvent, { type: "SORT" }>;
      if (!Array.isArray(sides) || sides.length !== LETTER_PHRASES || !sides.every(x => x === 0 || x === 1)) throw new TypeError("One reader for each phrase");
      return { ...s, sorted: [...sides], phase: "sorted" };
    }
    case "sorted:CONTINUE": return { ...s, phase: "recall" };
    case "recall:RECALL": {
      const answer = own((ev as { answer: string }).answer, MAX_PHRASE), { verdict } = lookAtPhrase(set, order[s.answers.length]!, answer);
      const answers: PhraseAnswer[] = [...s.answers, { answer, verdict, repair: null }];
      // The check keeps every key back until the last phrase is typed: one key would teach the others.
      if (s.mode === "check") return { ...s, answers, phase: answers.length < order.length ? "recall" : "keys" };
      return verdict === "match" ? onward({ ...s, answers }) : { ...s, answers, phase: "repair" };
    }
    case "repair:REPAIR": {
      const answer = own((ev as { answer: string }).answer, MAX_PHRASE);
      return { ...s, phase: "key", answers: patchLast({ answer, verdict: lookAtPhrase(set, order[s.answers.length - 1]!, answer).verdict }) };
    }
    case "repair:SKIP": return { ...s, phase: "key", answers: patchLast({ skipped: true }) };
    case "key:CONTINUE": case "again_key:CONTINUE": return onward(s);
    case "again:AGAIN": {
      const answer = own((ev as { answer: string }).answer, MAX_PHRASE), at = letterLeft(s)[0]!, { verdict } = lookAtPhrase(set, order[at]!, answer);
      const next: LetterSession = { ...s, phase: "again_key", again: [...s.again, { at, answer, verdict }] };
      return verdict === "match" ? onward(next) : next;
    }
    case "keys:CONTINUE": return { ...s, phase: "letter" };
    case "letter:LETTER": return { ...s, letter: own((ev as { text: string }).text, MAX_TEXT), phase: "compare" };
    case "compare:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** Two first answers with a key, told apart: whose phrase it is, and the phrase from memory. Never one score. */
export interface LetterResult { sorted: { right: number; of: number } | null; recalled: { right: number; of: number } }
export const letterResult = (s: Pick<LetterSession, "sorted" | "answers">, set: LetterPhraseSet): LetterResult => ({
  sorted: s.sorted ? { right: s.sorted.filter((x, i) => x === phraseSide(sortOrder(set)[i]!)).length, of: s.sorted.length } : null,
  recalled: { right: s.answers.filter(a => a.verdict === "match").length, of: s.answers.length } });

/** The mission record of a finished learner run. Only first answers count; second tries and the last round stay out of it. */
export function letterMissionResult(s: LetterSession, set: LetterPhraseSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.letter) throw new TypeError("The run is not finished");
  const r = letterResult(s, set), order = recallOrder(set, s.mode), lost = s.mode === "check" ? s.answers.flatMap((a, i) => a.verdict === "match" ? [] : [order[i]!]).sort() : [];
  return { taskId: set.id, grammarTag: `lp ${s.mode === "check" ? "d7" : "run"} s:${r.sorted?.right ?? 0}/${r.sorted?.of ?? 0} w:${r.recalled.right}/${r.recalled.of}${missTag(lost)}`,
    firstAnswer: s.answers.map(a => a.answer).join(" · "), firstCorrect: r.recalled.right === r.recalled.of, secondAnswer: "", repairCorrect: null, transferText: s.letter };
}
/** Saves a finished run: the mission record, and the own letter as writing that nobody has judged. */
export function completeLetter(state: LearnerState, s: LetterSession, set: LetterPhraseSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, letterMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return addDiagnostic(next, { skill: "writing", taskId: `${set.id}-${s.mode === "check" ? 2 : 1}`, status: "ungraded", response: s.letter! }, now);
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function letterOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: LetterResult | null; check: LetterResult | null } {
  const find = (kind: "run" | "d7"): LetterResult | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^lp (run|d7) s:(\d+)\/(\d+) w:(\d+)\/(\d+)(?: m:[\d,]+)?$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { sorted: m[3] === "0" ? null : { right: Number(m[2]), of: Number(m[3]) }, recalled: { right: Number(m[4]), of: Number(m[5]) } };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/* ---------- an unfinished run ---------- */
/** What stands in the open fields: the two first texts, the readers chosen, the phrase or the letter being typed. */
export interface LetterInput { own: [string, string]; sides: (LetterSide | null)[]; text: string }
export interface LetterDraft { setId: string; mode: LetterMode; reviews: number; events: LetterEvent[]; input: LetterInput; savedAt: string }
const EVENTS = ["OWN", "SORT", "CONTINUE", "RECALL", "REPAIR", "SKIP", "AGAIN", "LETTER"];
const MAX_EVENTS = 3 + LETTER_PHRASES * 5 + 2;
const goodInput = (x: LetterInput | undefined): x is LetterInput => !!x && typeof x === "object" && Array.isArray(x.own) && x.own.length === 2 && x.own.every(t => typeof t === "string" && t.length <= MAX_TEXT) &&
  Array.isArray(x.sides) && x.sides.length <= LETTER_PHRASES && x.sides.every(v => v === null || v === 0 || v === 1) && typeof x.text === "string" && x.text.length <= MAX_TEXT;
export function replayLetter(set: LetterPhraseSet, mode: LetterMode, events: unknown): LetterSession | null {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) return null;
  try {
    let s = createLetter(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as LetterEvent).type))) return null;
      s = advanceLetter(s, set, e as LetterEvent);
    }
    return s;
  } catch { return null; }
}
/** A run worth keeping: past the first step, or with something typed in it. */
export function letterDraft(set: LetterPhraseSet, mode: LetterMode, reviews: number, events: LetterEvent[], input: LetterInput, now: Date = new Date()): LetterDraft | null {
  const s = replayLetter(set, mode, events);
  if (!s || s.phase === "done" || (events.length === 0 && !input.own.some(t => t.trim()) && !input.text.trim())) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), savedAt: now.toISOString(),
    input: { own: [input.own[0].slice(0, MAX_TEXT), input.own[1].slice(0, MAX_TEXT)], sides: [...input.sides], text: input.text.slice(0, MAX_TEXT) } };
}
export function restoreLetterDraft(raw: unknown, set: LetterPhraseSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: LetterDraft; session: LetterSession } | null {
  const d = raw as LetterDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || !goodInput(d.input) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayLetter(set, mode, d.events);
  return session && session.phase !== "done"
    ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: { own: [...d.input.own], sides: [...d.input.sides], text: d.input.text } }, session } : null;
}
