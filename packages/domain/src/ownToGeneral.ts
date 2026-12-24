/**
 * «Від свого до загального» (methods yki-constructive-alignment, writing-revision, productive-paraphrasing,
 * explicit-context-grammar, contrast-uk-fi in the canonical 70-method registry; research/yki/26 §7). The published
 * criteria expect more variation, more abstraction and a developed argument at level 4 than at level 3; in the pilot of
 * the digital test a general statement was made with the zero person and the passive (Reiman & Seilonen 2022).
 *
 * The first run: an own short answer to a question → two texts by one author, a personal one and a developed one, and what
 * was added to it → four personal sentences, each said for everybody → the own answer once more, wider → a possible text
 * beside it. Seven days later three new sentences with every key kept back, and a new question (M3-04).
 *
 * What the app says about a sentence (M3-05, M3-07):
 *  match — a listed sentence;     order — its words in another order: the learner compares, nothing is called wrong;
 *  first — its words, but the verb stands first;      mine — it still speaks of «me»;
 *  dots  — only dots over ä / ö are missing;          near — a word or two apart from a listed sentence;
 *  open  — not listed: the learner compares, the app does not call it wrong.
 * The own texts are never judged and no level is named.
 *
 * Storage: the ordinary mission record under the set id, tag `ge run w:3/4 o:1 n:2/3` (sentences right at the first try;
 * those left to the learner's comparison; what was added to the text), and the own text as an ungraded writing sample.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { phraseVariants } from "./letterPhrases.ts";
import { addDiagnostic, completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

export const GENERAL_ITEMS = 4;
export const GENERAL_CHECK_ITEMS = 3;
export const GENERAL_NOTICE = 5;
/** How many of the five are true; the learner picks as many. */
export const GENERAL_ADDED = 3;
const MAX_TEXT = 2000, MAX_SENTENCE = 240;

export interface GeneralItem {
  /** The personal sentence, and what has to be said for everybody. */
  from_fi: string; say_uk: string;
  answer_fi: string;
  /** Other good ways, shown beside the key. */
  also_fi: string[];
  /** Also right, taken silently; `(a|b)` stands for either. */
  accepted_fi: string[];
  /** Words of the personal sentence that would keep it personal. */
  mine_fi: string[];
  /** The words of the key that carry the general meaning, in their order. */
  verbs_fi: string[];
  why_uk: string;
}
/** One thing said about the developed text: true of it, with the sentence that shows it, or not true, with the reason. */
export interface GeneralNotice { uk: string; right: boolean; fi?: string; why_uk?: string }
export interface GeneralTask { task_fi: string; task_uk: string; model_fi: string; checks_uk: string[] }
export interface GeneralSet {
  id: string; level: string; title_uk: string;
  /** Several ways together: offered after the sets of one way, never locked. */
  mixed?: boolean;
  pair: { question_fi: string; question_uk: string; own_fi: string; wider_fi: string; notice: GeneralNotice[] };
  rule_uk: string; items: GeneralItem[]; own: GeneralTask;
  delayed_check: { items: GeneralItem[]; own: GeneralTask };
}

export type GeneralMode = "discover" | "check";
export type GeneralPhase = "own" | "notice" | "noticed" | "item" | "repair" | "key" | "again" | "again_key" | "keys" | "text" | "compare" | "done";
export type GeneralEvent =
  | { type: "OWN"; text: string }
  | { type: "NOTICE"; picked: number[] }
  | { type: "ITEM" | "REPAIR" | "AGAIN"; answer: string }
  | { type: "SKIP" }
  | { type: "CONTINUE" }
  | { type: "TEXT"; text: string };
export type GeneralVerdict = "match" | "order" | "first" | "mine" | "dots" | "near" | "open";
export interface GeneralLook {
  verdict: GeneralVerdict;
  /** mine, dots, near: the learner's own words in question. */
  words?: string[];
  /** near: how many words of the listed sentence are missing beyond those. */
  missing?: number;
}
export type GeneralRepair = { answer: string; verdict: GeneralVerdict } | { skipped: true };
export interface GeneralAnswer { answer: string; verdict: GeneralVerdict; repair: GeneralRepair | null }
export interface GeneralSession {
  setId: string; mode: GeneralMode; phase: GeneralPhase; preview: boolean;
  own: string | null; picked: number[] | null;
  /** One frozen first answer per sentence, in order; its repair beside it. */
  answers: GeneralAnswer[];
  /** Sentences that did not come out, asked once more at the end of the first run. */
  again: Array<{ at: number; answer: string; verdict: GeneralVerdict }>;
  text: string | null;
}

const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const wordsOf = (text: unknown): string[] => normalizeFinnish(text).match(/[\p{L}\p{N}]+(?:[-:’'][\p{L}\p{N}]+)*/gu) ?? [];
const plain = (text: unknown): string => wordsOf(text).join(" ");
const fold = (s: string) => s.replace(/[äå]/g, "a").replace(/ö/g, "o");
const sorted = (words: readonly string[]) => [...words].sort().join(" ");
/** Every listed right sentence as plain words, the key first. */
export const generalKeys = (i: GeneralItem): string[] => [...new Set([i.answer_fi, ...i.also_fi, ...i.accepted_fi.flatMap(phraseVariants)].map(plain))];
/** Words that speak of the learner wherever they stand; «minusta» and «mielestäni» only say whose opinion it is. */
const ME = new Set(["minä", "minun", "minulla", "minulle", "minua", "mä", "mun", "mulla", "mulle", "mua", "me", "meidän", "meillä", "meille", "meitä"]);

/** What can be told about a sentence without guessing. Throws on an empty one. */
export function lookAtGeneral(i: GeneralItem, answer: unknown): GeneralLook {
  const mine = wordsOf(answer), typed = mine.join(" "), listed = generalKeys(i);
  if (!typed) throw new Error("Empty answer");
  if (listed.includes(typed)) return { verdict: "match" };
  const undotted = listed.find(k => fold(k) === fold(typed));
  if (undotted) { const right = undotted.split(" "); return { verdict: "dots", words: mine.filter((w, n) => w !== right[n]) }; }
  const own = mine.filter(w => ME.has(w) || i.mine_fi.includes(w));
  if (own.length > 0 && !listed.some(k => own.every(w => k.split(" ").includes(w)))) return { verdict: "mine", words: [...new Set(own)] };
  if (listed.some(k => sorted(k.split(" ")) === sorted(mine))) return { verdict: mine[0] === plain(i.verbs_fi[0]) ? "first" : "order" };
  // The nearest listed sentence: the fewest words apart, and among those the one listed first.
  let best: { left: string[]; missing: number; of: number } | null = null;
  for (const k of listed) {
    const rest = k.split(" "), of = rest.length, left = mine.filter(w => { const at = rest.indexOf(w); if (at < 0) return true; rest.splice(at, 1); return false; });
    if (!best || left.length + rest.length < best.left.length + best.missing) best = { left, missing: rest.length, of };
  }
  const near = best!.left.length <= 2 && best!.missing <= 2 && best!.of - best!.missing >= best!.of / 2;
  return near ? { verdict: "near", ...(best!.left.length > 0 ? { words: best!.left } : {}), missing: Math.max(0, best!.missing - best!.left.length) } : { verdict: "open" };
}
/** Nothing in it is known to be off: right, or for the learner to compare. */
const fine = (v: GeneralVerdict) => v === "match" || v === "order" || v === "open";

const sentences = (text: string): string[] => text.split(/(?<=[.!?])\s+/);
const validItem = (i: GeneralItem): boolean => {
  if (!i || ![i.from_fi, i.say_uk, i.answer_fi, i.why_uk].every(filled) || ![i.also_fi, i.accepted_fi, i.mine_fi, i.verbs_fi].every(l => Array.isArray(l) && l.every(filled)) || i.also_fi.length > 2 || i.mine_fi.length === 0 || i.verbs_fi.length === 0) return false;
  let keys: string[];
  try { keys = generalKeys(i); } catch { return false; }
  const shown = [i.answer_fi, ...i.also_fi].map(plain), from = wordsOf(i.from_fi);
  return new Set(shown).size === shown.length && keys.every(k => k.length <= MAX_SENTENCE) && !keys.includes(plain(i.from_fi)) &&
    i.verbs_fi.every(v => wordsOf(i.answer_fi).includes(plain(v))) && i.mine_fi.every(w => from.includes(plain(w)) && !keys.some(k => k.split(" ").includes(plain(w))));
};
const validTask = (t: GeneralTask): boolean => !!t && [t.task_fi, t.task_uk, t.model_fi].every(filled) && t.model_fi.length <= MAX_TEXT && Array.isArray(t.checks_uk) && t.checks_uk.length >= 2 && t.checks_uk.length <= 3 && t.checks_uk.every(filled);
/** A shown sentence of the item stands in the text. */
const holds = (text: string, i: GeneralItem) => generalKeys(i).some(k => ` ${plain(text)} `.includes(` ${k} `));
export function validateGeneralSet(s: GeneralSet): boolean {
  if (!s || !/^ge-[a-z-]+$/.test(s.id ?? "") || ![s.level, s.title_uk, s.rule_uk].every(filled)) return false;
  const p = s.pair;
  if (!p || ![p.question_fi, p.question_uk, p.own_fi, p.wider_fi].every(filled) || p.notice?.length !== GENERAL_NOTICE) return false;
  const shown = sentences(p.wider_fi);
  // what is true of the developed text is shown by a sentence of it that the personal text does not have
  if (!p.notice.every(n => filled(n.uk) && (n.right ? filled(n.fi) && shown.includes(n.fi) && !p.own_fi.includes(n.fi) : filled(n.why_uk) && n.fi === undefined))) return false;
  if (p.notice.filter(n => n.right).length !== GENERAL_ADDED || new Set(p.notice.map(n => n.fi ?? n.uk)).size !== GENERAL_NOTICE) return false;
  if (s.items?.length !== GENERAL_ITEMS || s.delayed_check?.items?.length !== GENERAL_CHECK_ITEMS || !validTask(s.own) || !validTask(s.delayed_check.own)) return false;
  const all = [...s.items, ...s.delayed_check.items];
  // new sentences in the check, new questions for the own texts, and no key standing in a text already read (M3-04)
  return all.every(validItem) && new Set(all.map(i => plain(i.answer_fi))).size === all.length && new Set([p.question_fi, s.own.task_fi, s.delayed_check.own.task_fi].map(plain)).size === 3 &&
    !all.some(i => holds(p.wider_fi, i)) && !s.delayed_check.items.some(i => holds(s.own.model_fi, i));
}

export const generalItems = (set: GeneralSet, mode: GeneralMode): readonly GeneralItem[] => mode === "check" ? set.delayed_check.items : set.items;
export const generalTask = (set: GeneralSet, mode: GeneralMode): GeneralTask => mode === "check" ? set.delayed_check.own : set.own;
export function createGeneral(set: GeneralSet, mode: GeneralMode, opts: { reviewerPreview?: boolean } = {}): GeneralSession {
  if (!validateGeneralSet(set)) throw new TypeError("Invalid set");
  return { setId: set.id, mode, phase: mode === "check" ? "item" : "own", preview: !!opts.reviewerPreview, own: null, picked: null, answers: [], again: [], text: null };
}
const settled = (a: GeneralAnswer) => fine(a.verdict) || (!!a.repair && "verdict" in a.repair && fine(a.repair.verdict));
/** Sentences of a first run that did not come out, still to be asked once more. */
export const generalLeft = (s: GeneralSession): number[] => s.answers.flatMap((a, i) => !settled(a) && !s.again.some(x => x.at === i) ? [i] : []);
/** The sentence on screen: being answered, or (after a key) just answered. */
export const generalAt = (s: GeneralSession): number =>
  s.phase === "item" ? s.answers.length : s.phase === "again" ? generalLeft(s)[0]! : s.phase === "again_key" ? s.again[s.again.length - 1]!.at : s.answers.length - 1;

/** One step. Throws on an empty answer, an unchanged own text or an event that does not belong to the phase (first answers never change). */
export function advanceGeneral(s: GeneralSession, set: GeneralSet, ev: GeneralEvent): GeneralSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const items = generalItems(set, s.mode);
  const own = (value: unknown, max: number) => {
    const text = String(value ?? "").slice(0, max).trim();
    if (!plain(text)) throw new Error("Empty answer");
    return text;
  };
  const after = (x: GeneralSession): GeneralPhase => x.answers.length < items.length ? "item" : generalLeft(x).length > 0 ? "again" : "text";
  const repaired = (repair: GeneralRepair): GeneralAnswer[] => s.answers.map((a, i) => i === s.answers.length - 1 ? { ...a, repair } : a);
  switch (`${s.phase}:${ev.type}`) {
    case "own:OWN": return { ...s, phase: "notice", own: own((ev as { text: unknown }).text, MAX_TEXT) };
    case "notice:NOTICE": {
      const { picked } = ev as { picked: unknown };
      if (!Array.isArray(picked) || picked.length !== GENERAL_ADDED || !picked.every(n => Number.isInteger(n) && n >= 0 && n < GENERAL_NOTICE) || new Set(picked).size !== picked.length) throw new TypeError("Pick three");
      return { ...s, phase: "noticed", picked: [...picked as number[]].sort((a, b) => a - b) };
    }
    case "noticed:CONTINUE": return { ...s, phase: "item" };
    case "item:ITEM": {
      const answer = own((ev as { answer: unknown }).answer, MAX_SENTENCE), { verdict } = lookAtGeneral(items[s.answers.length]!, answer);
      const next: GeneralSession = { ...s, answers: [...s.answers, { answer, verdict, repair: null }] };
      // The check keeps every key back until the last sentence: the first key would teach the others.
      if (s.mode === "check") return { ...next, phase: next.answers.length < items.length ? "item" : "keys" };
      // Right leads straight on; what is only for the learner to compare shows its key; the rest gets a cue and one more try.
      return { ...next, phase: verdict === "match" ? after(next) : verdict === "order" ? "key" : "repair" };
    }
    case "repair:REPAIR": {
      const answer = own((ev as { answer: unknown }).answer, MAX_SENTENCE);
      return { ...s, phase: "key", answers: repaired({ answer, verdict: lookAtGeneral(items[s.answers.length - 1]!, answer).verdict }) };
    }
    case "repair:SKIP": return { ...s, phase: "key", answers: repaired({ skipped: true }) };
    case "key:CONTINUE": return { ...s, phase: after(s) };
    case "again:AGAIN": {
      const answer = own((ev as { answer: unknown }).answer, MAX_SENTENCE), at = generalLeft(s)[0]!, { verdict } = lookAtGeneral(items[at]!, answer);
      const next: GeneralSession = { ...s, again: [...s.again, { at, answer, verdict }] };
      return { ...next, phase: verdict === "match" ? after(next) : "again_key" };
    }
    case "again_key:CONTINUE": return { ...s, phase: after(s) };
    case "keys:CONTINUE": return { ...s, phase: "text" };
    case "text:TEXT": {
      const text = own((ev as { text: unknown }).text, MAX_TEXT);
      if (s.own !== null && plain(text) === plain(s.own)) throw new Error("Unchanged text");
      return { ...s, phase: "compare", text };
    }
    case "compare:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

export interface GeneralResult {
  /** Sentences that were right at the first try, and those the app leaves to the learner. */
  said: { right: number; of: number; open: number };
  /** Of the three picked, those that were added; null in the check. */
  noticed: { right: number; of: number } | null;
}
export const generalResult = (s: Pick<GeneralSession, "answers" | "picked">, set: GeneralSet): GeneralResult => ({
  said: { right: s.answers.filter(a => a.verdict === "match").length, of: s.answers.length, open: s.answers.filter(a => a.verdict === "open" || a.verdict === "order").length },
  noticed: s.picked && { right: s.picked.filter(n => set.pair.notice[n]!.right).length, of: GENERAL_ADDED } });

/** The mission record of a finished learner run. Only first answers count; repairs and the last round stay out of it. */
export function generalMissionResult(s: GeneralSession, set: GeneralSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.text) throw new TypeError("The run is not finished");
  const { said, noticed } = generalResult(s, set);
  return { taskId: set.id, grammarTag: `ge ${s.mode === "check" ? "d7" : "run"} w:${said.right}/${said.of} o:${said.open} n:${noticed?.right ?? 0}/${noticed?.of ?? 0}`,
    firstAnswer: s.answers.map(a => a.answer).join(" · "), firstCorrect: said.right === said.of, secondAnswer: "", repairCorrect: null, transferText: s.text };
}
/** Saves a finished run: the record, the own text as an ungraded writing sample, and the return after 7 days. */
export function completeGeneral(state: LearnerState, s: GeneralSession, set: GeneralSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, generalMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return addDiagnostic(next, { skill: "writing", taskId: `${set.id}-${s.mode === "check" ? 2 : 1}`, status: "ungraded", response: s.text! }, now);
}
/** The two runs still in the recent history (null: not done, or the record has left it). */
export function generalOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: GeneralResult | null; check: GeneralResult | null } {
  const find = (kind: "run" | "d7"): GeneralResult | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^ge (run|d7) w:(\d+)\/(\d+) o:(\d+) n:(\d+)\/(\d+)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { said: { right: Number(m[2]), of: Number(m[3]), open: Number(m[4]) }, noticed: Number(m[6]) > 0 ? { right: Number(m[5]), of: Number(m[6]) } : null };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/** An unfinished learner run kept on this device: the learner's own events, replayed on restore, and what the open field holds. */
export interface GeneralInput { text: string; picked: number[] }
export interface GeneralDraft { setId: string; mode: GeneralMode; reviews: number; events: GeneralEvent[]; input: GeneralInput; savedAt: string }
const EVENTS = ["OWN", "NOTICE", "ITEM", "REPAIR", "AGAIN", "SKIP", "CONTINUE", "TEXT"];
const MAX_EVENTS = 3 + GENERAL_ITEMS * 5 + 2;                                  // the own text, the two texts, on; every sentence: first, repair, on, again, on; the text, on
const goodInput = (x: GeneralInput | undefined): x is GeneralInput => !!x && typeof x === "object" && typeof x.text === "string" && x.text.length <= MAX_TEXT &&
  Array.isArray(x.picked) && x.picked.length <= GENERAL_NOTICE && x.picked.every(n => Number.isInteger(n) && n >= 0 && n < GENERAL_NOTICE);
export function replayGeneral(set: GeneralSet, mode: GeneralMode, events: unknown): GeneralSession | null {
  if (!Array.isArray(events) || events.length > MAX_EVENTS) return null;
  try {
    let s = createGeneral(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as GeneralEvent).type))) return null;
      s = advanceGeneral(s, set, e as GeneralEvent);
    }
    return s;
  } catch { return null; }
}
/** A run worth keeping: past the first step, or with something typed in it. */
export function generalDraft(set: GeneralSet, mode: GeneralMode, reviews: number, events: GeneralEvent[], input: GeneralInput, now: Date = new Date()): GeneralDraft | null {
  const s = replayGeneral(set, mode, events);
  if (!s || s.phase === "done" || (events.length === 0 && !input.text.trim())) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), input: { text: input.text.slice(0, MAX_TEXT), picked: [...input.picked] }, savedAt: now.toISOString() };
}
export function restoreGeneralDraft(raw: unknown, set: GeneralSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { draft: GeneralDraft; session: GeneralSession } | null {
  const d = raw as GeneralDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || !goodInput(d.input) || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayGeneral(set, mode, d.events);
  return session && session.phase !== "done" ? { draft: { ...d, events: d.events.map(e => ({ ...e })), input: { text: d.input.text, picked: [...d.input.picked] } }, session } : null;
}
