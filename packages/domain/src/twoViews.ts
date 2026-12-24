/**
 * «Дві думки про одне» (methods yki-constructive-alignment, graduated-task-sequencing,
 * explicit-context-grammar, spaced-retrieval in the canonical 70-method registry; research/yki/26 §7). The published
 * criteria say that a reader at level 4 connects the things said in a text and draws conclusions from it, while some of its
 * tones may stay unclear. So two people write about one question, and the learner reads what each of them really thinks.
 *
 *   read     both texts and six statements in other words: who thinks so — one, the other, both, or neither
 *   look     the missed ones once more, now with the sentences in which each writer touches the matter; no key yet
 *   keys     every statement with its key and reason
 *   tone     three sentences with a small word that carries the writer's attitude (muka, sentään, -han …): what is meant
 *   toned    the key of that sentence, and the word explained once with another example
 *   own      an own answer in Finnish: with whom do you agree, and why — ungraded
 *   compare  a possible answer beside it
 *
 * Seven days later two other writers on another question, with the same three small words in new sentences; every key is kept
 * back until the last answer. The words are for understanding: the learner is never asked to produce them.
 *
 * Only first answers count; the second look is a guided repair. No level is named.
 * Storage: the ordinary mission record under the set id, tag `kk run w:4>6/6 t:2/3` (statements right at first and after
 * the second look; tones right), and the own answer as an ungraded writing sample.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { addDiagnostic, completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";
import { longText, type LongText } from "./longReading.ts";
import { shownChoices } from "./media.ts";
import { validWordGlosses, type ReadingGloss } from "./reading.ts";

export const VIEW_WHO = ["a", "b", "both", "neither"] as const;
export type ViewWho = typeof VIEW_WHO[number];
export const VIEW_STATEMENTS = 6, VIEW_CHECK_STATEMENTS = 4, VIEW_WORDS = 3;
const MAX_TEXT = 2000;

/** One writer: the name the statements are answered with, and the text. */
export interface ViewText { name_fi: string; who_fi: string; title_fi: string; paragraphs_fi: string[][]; glosses: ReadingGloss[] }
export interface ViewStatement {
  /** The thought in other words than the text has. */
  fi: string; answer: ViewWho;
  /** The sentence in which each writer touches the matter; absent: this writer says nothing about it. */
  a_fi?: string; b_fi?: string;
  why_uk: string;
}
/** What a small word does to a sentence, with an example that stands in no text. */
export interface ViewWord { word_fi: string; rule_uk: string; example_fi: string; example_uk: string }
/** The first option is the right one; they are shown in another order. */
export interface ViewTone { sentence_fi: string; /** The word as it stands in the sentence. */ mark_fi: string; options_uk: string[]; why_uk: string }
export interface ViewTask { task_fi: string; task_uk: string; model_fi: string }
export interface ViewPart { question_fi: string; question_uk: string; a: ViewText; b: ViewText; statements: ViewStatement[]; /** One for each word, in the order of `words`. */ tones: ViewTone[]; own: ViewTask }
export interface ViewSet { id: string; skill: "reading"; level: string; title_uk: string; words: ViewWord[]; first: ViewPart; delayed_check: ViewPart }

export type ViewMode = "discover" | "check";
export type ViewPhase = "read" | "look" | "keys" | "tone" | "toned" | "own" | "compare" | "done";
export type ViewEvent =
  | { type: "READ"; answers: ViewWho[] }
  | { type: "LOOK"; answers: ViewWho[] }
  | { type: "TONE"; option: number }
  | { type: "OWN"; text: string }
  | { type: "CONTINUE" };
export interface ViewSession {
  setId: string; mode: ViewMode; phase: ViewPhase; preview: boolean;
  first: ViewWho[] | null;
  /** The answers after the second look; the statements that were right at first stay as they were. */
  second: ViewWho[] | null;
  /** The option chosen for each sentence, by its place in the bank. */
  tones: number[];
  text: string | null;
}

/* ---------- the bank ---------- */
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const cyrillic = /[а-яіїєґ]/i;
const finnish = (x: unknown): x is string => filled(x) && !cyrillic.test(x);
const wordsOf = (text: string): string[] => normalizeFinnish(text).match(/[\p{L}\p{N}]+(?:[-:’'][\p{L}\p{N}]+)*/gu) ?? [];
const sentencesOf = (t: ViewText) => t.paragraphs_fi.flat();
/** The text in the form the long texts are printed in. */
export const viewText = (t: ViewText): Pick<LongText, "title_fi" | "from_fi" | "blocks"> =>
  ({ title_fi: t.title_fi, from_fi: `${t.name_fi}, ${t.who_fi}`, blocks: t.paragraphs_fi.map(sentences_fi => ({ kind: "paragraph", sentences_fi })) });
export const viewWords = (p: ViewPart): number => [p.a, p.b].reduce((n, t) => n + wordsOf(longText(viewText(t))).length, 0);
export const viewPart = (set: ViewSet, mode: ViewMode): ViewPart => mode === "check" ? set.delayed_check : set.first;
/** Whose text a quoted sentence stands in. */
export const viewWriter = (p: ViewPart, sentence: string): ViewText | null => [p.a, p.b].find(t => sentencesOf(t).includes(sentence)) ?? null;
/** The longest run of words two sentences share. */
function shared(a: string, b: string): number {
  const x = wordsOf(a), y = wordsOf(b);
  let most = 0;
  for (let i = 0; i < x.length; i++) for (let j = 0; j < y.length; j++) { let n = 0; while (x[i + n] !== undefined && x[i + n] === y[j + n]) n++; most = Math.max(most, n); }
  return most;
}
const textProblems = (t: ViewText): string[] => {
  if (!t || ![t.name_fi, t.who_fi, t.title_fi].every(finnish) || !Array.isArray(t.paragraphs_fi) || t.paragraphs_fi.length < 2 || !t.paragraphs_fi.every(p => Array.isArray(p) && p.length > 0 && p.every(finnish))) return ["text"];
  const all = sentencesOf(t), bad: string[] = [];
  if (new Set(all).size !== all.length) bad.push("a sentence stands twice");
  if (!Array.isArray(t.glosses) || t.glosses.length === 0 || !validWordGlosses(t.glosses, longText(viewText(t)))) bad.push("glosses");
  return bad;
};
export function viewPartProblems(p: ViewPart, words: readonly ViewWord[], statements: number): string[] {
  if (!p || !finnish(p.question_fi) || !filled(p.question_uk)) return ["question"];
  const bad = [...textProblems(p.a).map(x => `a: ${x}`), ...textProblems(p.b).map(x => `b: ${x}`)];
  if (bad.length) return bad;
  if (p.a.name_fi === p.b.name_fi) bad.push("names");
  if (p.statements?.length !== statements || new Set(p.statements.map(s => s.fi)).size !== statements) return [...bad, "statements"];
  p.statements.forEach((s, i) => {
    const at = (x: string) => bad.push(`statement ${i + 1}: ${x}`);
    if (!finnish(s.fi) || !VIEW_WHO.includes(s.answer) || !filled(s.why_uk)) return at("fields");
    // Who thinks so is shown by a sentence of theirs; the quotes come from the right text.
    if ((s.answer === "a" || s.answer === "both") && !s.a_fi || (s.answer === "b" || s.answer === "both") && !s.b_fi) at("the writer's own sentence is missing");
    if (s.a_fi !== undefined && !sentencesOf(p.a).includes(s.a_fi) || s.b_fi !== undefined && !sentencesOf(p.b).includes(s.b_fi)) at("the quote is not in the text");
    // The thought, not the words of the text: matching words must not be enough.
    if ([...sentencesOf(p.a), ...sentencesOf(p.b)].some(x => shared(s.fi, x) >= 4)) at("copied from the text");
  });
  const met = new Set(p.statements.map(s => s.answer));
  // In the check there are as many statements as answers: with one of each, the last would follow without reading.
  if (!(statements === VIEW_STATEMENTS ? VIEW_WHO : ["a", "b", "both"] as const).every(w => met.has(w))) bad.push("an answer that is never right");
  if (p.tones?.length !== words.length) return [...bad, "tones"];
  p.tones.forEach((t, i) => {
    if (!viewWriter(p, t.sentence_fi)) bad.push(`tone ${i + 1}: the sentence is not in the text`);
    if (!finnish(t.mark_fi) || !wordsOf(t.sentence_fi).join(" ").includes(wordsOf(t.mark_fi).join(" ")) || t.sentence_fi.split(t.mark_fi).length !== 2) bad.push(`tone ${i + 1}: the word is not in the sentence once`);
    if (t.options_uk?.length !== 3 || !t.options_uk.every(filled) || new Set(t.options_uk).size !== 3 || !filled(t.why_uk)) bad.push(`tone ${i + 1}: options`);
  });
  if (!p.own || !finnish(p.own.task_fi) || !filled(p.own.task_uk) || !finnish(p.own.model_fi) || p.own.model_fi.length > MAX_TEXT) bad.push("own task");
  return bad;
}
export function viewSetProblems(s: ViewSet): string[] {
  if (!s || !/^kk-[a-z-]+$/.test(s.id ?? "") || s.skill !== "reading" || !filled(s.level) || !filled(s.title_uk)) return ["fields"];
  if (s.words?.length !== VIEW_WORDS || !s.words.every(w => finnish(w.word_fi) && filled(w.rule_uk) && finnish(w.example_fi) && filled(w.example_uk)) || new Set(s.words.map(w => w.word_fi)).size !== VIEW_WORDS) return ["words"];
  const bad = [...viewPartProblems(s.first, s.words, VIEW_STATEMENTS), ...viewPartProblems(s.delayed_check, s.words, VIEW_CHECK_STATEMENTS).map(x => `check: ${x}`)];
  if (bad.length) return bad;
  // M3-04: the check is another question, other writers and other sentences.
  const [x, y] = [s.first, s.delayed_check];
  if (x.question_fi === y.question_fi || [x.a, x.b].some(t => [y.a.name_fi, y.b.name_fi].includes(t.name_fi)) || x.tones.some((t, i) => t.sentence_fi === y.tones[i]!.sentence_fi)) bad.push("the check repeats the first run");
  if (s.words.some(w => [...sentencesOf(x.a), ...sentencesOf(x.b), ...sentencesOf(y.a), ...sentencesOf(y.b)].includes(w.example_fi))) bad.push("an example stands in a text");
  return bad;
}
export const validateViewSet = (s: ViewSet): boolean => viewSetProblems(s).length === 0;
/** The three meanings in the order they are shown; `index` is the place in the bank (0: the right one). */
export const viewOptions = (set: ViewSet, mode: ViewMode, at: number): { index: number; text_uk: string }[] =>
  shownChoices(`${set.id}-${mode}-${at}`, viewPart(set, mode).tones[at]!.options_uk).map(o => ({ index: o.index, text_uk: o.text_fi }));

/* ---------- one run ---------- */
export function createViews(set: ViewSet, mode: ViewMode, opts: { reviewerPreview?: boolean } = {}): ViewSession {
  if (!validateViewSet(set)) throw new TypeError("Invalid set of views");
  return { setId: set.id, mode, phase: "read", preview: !!opts.reviewerPreview, first: null, second: null, tones: [], text: null };
}
/** The statements answered wrong at first. */
export const viewMissed = (s: Pick<ViewSession, "first" | "mode">, set: ViewSet): number[] => viewPart(set, s.mode).statements.flatMap((x, i) => s.first && s.first[i] !== x.answer ? [i] : []);
/** The sentence on screen: being answered (tone), or just answered (toned). */
export const viewToneAt = (s: Pick<ViewSession, "phase" | "tones">): number => s.phase === "toned" ? s.tones.length - 1 : s.tones.length;
function readWho(answers: unknown, of: number): ViewWho[] {
  if (!Array.isArray(answers) || answers.length !== of || !answers.every(a => VIEW_WHO.includes(a as ViewWho))) throw new TypeError("One answer for each statement");
  return [...answers as ViewWho[]];
}
/** One step. Throws when an answer is missing or an event does not belong to the phase (given answers never change). */
export function advanceViews(s: ViewSession, set: ViewSet, ev: ViewEvent): ViewSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const part = viewPart(set, s.mode), check = s.mode === "check";
  switch (`${s.phase}:${ev.type}`) {
    case "read:READ": {
      const first = readWho((ev as { answers: unknown }).answers, part.statements.length);
      // In the check nothing is said until the last answer: no second look, no key.
      return { ...s, first, phase: check ? "tone" : viewMissed({ first, mode: s.mode }, set).length > 0 ? "look" : "keys" };
    }
    case "look:LOOK": {
      const second = readWho((ev as { answers: unknown }).answers, part.statements.length), missed = viewMissed(s, set);
      return { ...s, second: second.map((a, i) => missed.includes(i) ? a : s.first![i]!), phase: "keys" };
    }
    case "keys:CONTINUE": return { ...s, phase: check ? "own" : "tone" };
    case "tone:TONE": {
      const { option } = ev as { option: unknown };
      if (!Number.isInteger(option) || (option as number) < 0 || (option as number) > 2) throw new TypeError("Choose one meaning");
      const tones = [...s.tones, option as number];
      return { ...s, tones, phase: !check ? "toned" : tones.length < part.tones.length ? "tone" : "keys" };
    }
    case "toned:CONTINUE": return { ...s, phase: s.tones.length < part.tones.length ? "tone" : "own" };
    case "own:OWN": {
      const text = String((ev as { text: unknown }).text ?? "").slice(0, MAX_TEXT).trim();
      if (wordsOf(text).length === 0) throw new Error("Empty answer");
      return { ...s, text, phase: "compare" };
    }
    case "compare:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

export interface ViewResult { who: { first: number; second: number; of: number }; tone: { right: number; of: number } }
export function viewResult(s: Pick<ViewSession, "mode" | "first" | "second" | "tones">, set: ViewSet): ViewResult {
  const { statements, tones } = viewPart(set, s.mode), right = (a: ViewWho[] | null) => statements.filter((x, i) => a?.[i] === x.answer).length;
  return { who: { first: right(s.first), second: right(s.second ?? s.first), of: statements.length }, tone: { right: s.tones.filter(o => o === 0).length, of: tones.length } };
}
/** How the first misses came about: shown to the learner as a count of this run, not as a diagnosis. */
export interface ViewFindings {
  /** One writer's thought was taken for the other's. */ swapped: number;
  /** Both think so, but only one was seen. */ half: number;
  /** Nobody says so, or somebody does and it was not found. */ unsaid: number; unseen: number;
}
export function viewFindings(s: Pick<ViewSession, "mode" | "first">, set: ViewSet): ViewFindings {
  const out: ViewFindings = { swapped: 0, half: 0, unsaid: 0, unseen: 0 };
  for (const i of viewMissed(s, set)) {
    const right = viewPart(set, s.mode).statements[i]!.answer, own = s.first![i]!;
    if (right === "neither") out.unsaid++; else if (own === "neither") out.unseen++; else if (right === "both") out.half++; else out.swapped++;
  }
  return out;
}
const written = (p: ViewPart, answers: readonly ViewWho[]): string => p.statements.map((x, i) => `${x.fi} — ${{ a: p.a.name_fi, b: p.b.name_fi, both: "molemmat", neither: "ei kumpikaan" }[answers[i]!]}`).join(" · ").slice(0, 900);
export function viewMissionResult(s: ViewSession, set: ViewSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.first || !s.text) throw new TypeError("The run is not finished");
  const { who, tone } = viewResult(s, set), part = viewPart(set, s.mode), firstCorrect = who.first === who.of && tone.right === tone.of;
  return { taskId: set.id, grammarTag: `kk ${s.mode === "check" ? "d7" : "run"} w:${who.first}>${who.second}/${who.of} t:${tone.right}/${tone.of}`,
    firstAnswer: written(part, s.first), firstCorrect, secondAnswer: s.second ? written(part, s.second) : "", repairCorrect: s.second ? who.second === who.of : null, transferText: s.text };
}
/** Saves a finished run: the record, the own answer as an ungraded writing sample, and the return after 7 days. */
export function completeViews(state: LearnerState, s: ViewSession, set: ViewSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, viewMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return addDiagnostic(next, { skill: "writing", taskId: `${set.id}-${s.mode === "check" ? 2 : 1}`, status: "ungraded", response: s.text! }, now);
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function viewOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: ViewResult | null; check: ViewResult | null } {
  const find = (kind: "run" | "d7"): ViewResult | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^kk (run|d7) w:(\d+)>(\d+)\/(\d+) t:(\d+)\/(\d+)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) { const n = m.slice(2).map(Number); return { who: { first: n[0]!, second: n[1]!, of: n[2]! }, tone: { right: n[3]!, of: n[4]! } }; }
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/* ---------- an unfinished run ---------- */
/** What stands in the open fields. */
export interface ViewInput { who: (ViewWho | null)[]; option: number | null; text: string }
export const emptyViewInput = (p: ViewPart): ViewInput => ({ who: p.statements.map(() => null), option: null, text: "" });
export interface ViewDraft { setId: string; mode: ViewMode; reviews: number; events: ViewEvent[]; input: ViewInput; savedAt: string }
const EVENTS = ["READ", "LOOK", "TONE", "OWN", "CONTINUE"], MAX_EVENTS = 4 + VIEW_WORDS * 2 + 1;
const goodInput = (x: ViewInput | undefined, p: ViewPart): x is ViewInput => !!x && typeof x === "object" && typeof x.text === "string" && x.text.length <= MAX_TEXT &&
  (x.option === null || (Number.isInteger(x.option) && x.option >= 0 && x.option <= 2)) && Array.isArray(x.who) && x.who.length === p.statements.length && x.who.every(a => a === null || VIEW_WHO.includes(a));
export function replayViews(set: ViewSet, mode: ViewMode, events: unknown): ViewSession | null {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) return null;
  try {
    let s = createViews(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as ViewEvent).type))) return null;
      s = advanceViews(s, set, e as ViewEvent);
    }
    return s;
  } catch { return null; }
}
/** A run worth keeping: past the first step, or with something answered in it. */
export function viewDraft(set: ViewSet, mode: ViewMode, reviews: number, events: ViewEvent[], input: ViewInput, now: Date = new Date()): ViewDraft | null {
  const s = replayViews(set, mode, events);
  if (!s || s.phase === "done" || (events.length === 0 && input.who.every(a => a === null))) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), input: { who: [...input.who], option: input.option, text: input.text.slice(0, MAX_TEXT) }, savedAt: now.toISOString() };
}
export function restoreViewDraft(raw: unknown, set: ViewSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: ViewDraft; session: ViewSession } | null {
  const d = raw as ViewDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0) || !goodInput(d.input, viewPart(set, mode))) return null;
  const session = replayViews(set, mode, d.events);
  return session && session.phase !== "done" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: { ...d.input, who: [...d.input.who] } }, session } : null;
}
