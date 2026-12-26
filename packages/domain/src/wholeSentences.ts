/**
 * «Цілі речення» (methods explicit-context-grammar, spaced-retrieval, contrast-uk-fi, prompted-self-repair, unseen-diagnostics;
 * R8-06, GL-08, COG-01, FEED-01): the step between one form in a gap and the learner's own text. A Ukrainian sentence is said as a
 * whole Finnish one, from memory. Evidence and its limits: research/pedagogy/37.
 *
 * One session (`train`): twelve sentences of three neighbouring rules. The first answer is frozen; the words to look at are
 * named without the key; one own repair; then the key. What did not come out right returns at the end of the session until
 * it does. The same twelve return the next day, and again, until two sessions in a row went almost without a miss: the
 * study behind this found that this, and not the number of sessions, told who still produced new sentences two weeks later.
 *
 * Two weeks after that (`check`): eight sentences never seen before on the same rules, every key after the last answer. If
 * they did not hold, the set returns to its practice days.
 *
 * Finnish often allows several orders and always allows a personal ending without its pronoun, so both are accepted. An
 * answer this comparison does not know may still be right: the learner can count it, and that is kept as their own word.
 * No level, no grade; no learning effect of this app is claimed or measured. Pure and framework independent.
 */
import { completeMission, localDate, plusLocalDays, type LearnerState, type LocalDate } from "./learner.ts";
import { RULE_LEVELS, type RuleLevel } from "./grammarPath.ts";

export const SENTENCE_TRAIN = 12, SENTENCE_FRESH = 8;
/** A session is «clean» with at most this many missed first answers (the study allowed two for slips of the finger). */
export const SENTENCE_SLIPS = 2;
/** Clean sessions in a row before the new sentences are asked. */
export const SENTENCE_CLEAN_RUNS = 2;
export const SENTENCE_CHECK_DAYS = 14;
/** New sentences right in the check for the set to hold. */
export const SENTENCE_HOLDS = 6;
/** How many times one sentence returns within a session. */
export const SENTENCE_RETURNS = 3;
const MAX_ANSWER = 240, MAX_EVENTS = 250;

export interface WholeSentence {
  uk: string; fi: string; accept_fi: string[]; rules: string[];
  /** Dictionary form and meaning of every content word: which word to take is no secret, its form is the task. */
  words: [string, string][];
  /** Another order of the same words would be wrong or mean something else. */
  fixed: boolean;
  /** Words that stay side by side in this order when the rest may move: naapurin lapset, sateen jälkeen, kolme lasta. */
  tied?: string[]; why_uk: string;
}
export interface SentenceSet { id: string; level: RuleLevel; title_uk: string; can_uk: string; rules: string[]; train: WholeSentence[]; fresh: WholeSentence[] }

const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
export function validWholeSentence(s: WholeSentence, known: ReadonlySet<string>): boolean {
  return !!s && filled(s.uk) && filled(s.fi) && s.fi.length <= MAX_ANSWER && filled(s.why_uk) && typeof s.fixed === "boolean" && Array.isArray(s.accept_fi) && s.accept_fi.every(filled) &&
    s.rules?.length > 0 && s.rules.every(r => known.has(r)) && s.words?.length > 0 && s.words.every(w => w.length === 2 && w.every(filled)) &&
    (s.tied === undefined || (!s.fixed && s.tied.length > 0 && s.tied.every(t => filled(t) && together(wordsOf(s.fi), t))));
}
export function validSentenceSet(s: SentenceSet, known: ReadonlySet<string>): boolean {
  if (!s || !/^gw-[a-z-]+$/.test(s.id ?? "") || !RULE_LEVELS.includes(s.level) || !filled(s.title_uk) || !filled(s.can_uk)) return false;
  if (s.train?.length !== SENTENCE_TRAIN || s.fresh?.length !== SENTENCE_FRESH) return false;
  const all = [...s.train, ...s.fresh];
  return all.every(x => validWholeSentence(x, known) && x.rules.every(r => s.rules.includes(r))) && s.rules.every(r => s.fresh.some(x => x.rules.includes(r))) &&
    new Set(all.map(x => wordsOf(x.fi).join(" "))).size === all.length;
}

/* ---- comparing a whole sentence ---- */

/**
 * Finnish leaves these out freely: the ending of the verb already says who. So one may stand or be missing, but only the one
 * the verb agrees with: «Sinä asun» is the very mistake the first set is about. Who acts is said by the Ukrainian sentence;
 * where it is not («Не знаю»), by a Finnish form that can be nothing else.
 */
const SUBJECTS: Readonly<Record<string, { uk: string; ends: RegExp; sure: RegExp }>> = {
  minä: { uk: "я", ends: /n(ko|kö)?$/, sure: /^(ol)?en(ko|kö)?$/ }, sinä: { uk: "ти", ends: /t(ko|kö)?$/, sure: /^(ol)?et(ko|kö)?$/ },
  me: { uk: "ми", ends: /mme(ko|kö)?$/, sure: /mme(ko|kö)?$/ }, te: { uk: "ви", ends: /tte(ko|kö)?$/, sure: /tte(ko|kö)?$/ },
};
const isSubject = (w: string) => Object.hasOwn(SUBJECTS, w);
/** Ends like a verb of the first or second person and is none. */
const NO_PERSON = /^(on|onko|kun|kuin|niin|hän|ennen|eilen|sitten|hyvin|nyt|minun|sinun|hänen)$|v[aä]t(ko|kö)?$/;
/** «paremmin kuin minä»: there the pronoun is not left out. */
const compared = (ws: readonly string[], i: number) => isSubject(ws[i]!) && ws[i - 1] === "kuin";
/** How many times each pronoun may stand beside the words of this key. */
function freeSubjects(uk: string, want: readonly string[]): Map<string, number> {
  const said = wordsOf(uk);
  return new Map(Object.entries(SUBJECTS).map(([p, x]) => {
    const own = want.filter((w, i) => w === p && !compared(want, i)).length, verbs = want.filter(w => !NO_PERSON.test(w) && x.ends.test(w)).length;
    const named = said.includes(x.uk) && !want.some((w, i) => w === p && compared(want, i));
    return [p, Math.max(own, named ? verbs : want.filter(w => x.sure.test(w)).length)];
  }));
}
export const wordsOf = (text: unknown): string[] =>
  String(text ?? "").normalize("NFC").toLocaleLowerCase("fi-FI").replace(/[’´`]/g, "'").match(/[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/gu) ?? [];

/**
 * What can be said about one written word without the key: it stands in the sentence; only the dots; only a long or short
 * sound; the right word in another form; two parts of one word; two words written as one; not a word of this sentence.
 */
export type WordMark = "ok" | "dots" | "length" | "form" | "split" | "joined" | "other";
export interface SentenceLook {
  right: boolean;
  /** Every word is right and only the order differs from the usual one. */
  order: boolean;
  /** The accepted sentence nearest to the answer. */
  key: string; words: { w: string; mark: WordMark }[]; missing: number;
}
const noDots = (w: string) => w.replace(/[äå]/g, "a").replace(/ö/g, "o");
const noLength = (w: string) => w.replace(/(\p{L})\1+/gu, "$1");
function sameStart(a: string, b: string): number { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; }
const near = (a: string, b: string) => { const n = sameStart(noDots(a), noDots(b)); return n >= 2 && n * 2 >= Math.min(a.length, b.length); };

/** Do the words of the phrase stand side by side in the answer? A phrase the answer has in another form says nothing. */
function together(answer: readonly string[], phrase: string): boolean {
  const p = wordsOf(phrase);
  return p.some(w => !answer.includes(w)) || answer.some((_, i) => p.every((w, k) => answer[i + k] === w));
}
function lookAgainst(uk: string, answer: readonly string[], key: string, fixed: boolean, tied: readonly string[] = []): SentenceLook {
  const want = wordsOf(key), wantBare = want.filter((w, i) => !isSubject(w) || compared(want, i)), free = freeSubjects(uk, want), extra = new Set<number>();
  const marks: (WordMark | null)[] = answer.map(() => null), left = [...wantBare];
  const take = (w: string) => { const i = left.indexOf(w); if (i < 0) return false; left.splice(i, 1); return true; };
  answer.forEach((w, i) => { if (compared(answer, i) && take(w)) marks[i] = "ok"; });
  answer.forEach((w, i) => { const n = marks[i] || answer[i - 1] === w ? 0 : free.get(w) ?? 0; if (n > 0) { free.set(w, n - 1); extra.add(i); marks[i] = "ok"; } });
  answer.forEach((w, i) => { if (!marks[i] && take(w)) marks[i] = "ok"; });
  for (let i = 0; i + 1 < answer.length; i++) if (!marks[i] && !marks[i + 1] && take(answer[i]! + answer[i + 1]!)) marks[i] = marks[i + 1] = "split";
  answer.forEach((w, i) => {
    const k = marks[i] ? -1 : left.findIndex((x, n) => n + 1 < left.length && x + left[n + 1]! === w);
    if (k >= 0) { left.splice(k, 2); marks[i] = "joined"; }
  });
  const pair = (mark: WordMark, same: (a: string, b: string) => boolean) => answer.forEach((w, i) => {
    const k = marks[i] ? -1 : left.findIndex(x => same(w, x));
    if (k >= 0) { left.splice(k, 1); marks[i] = mark; }
  });
  pair("dots", (a, b) => noDots(a) === noDots(b));
  pair("length", (a, b) => noLength(noDots(a)) === noLength(noDots(b)));
  pair("form", near);
  const words = answer.map((w, i) => ({ w, mark: marks[i] ?? "other" as const }));
  const all = left.length === 0 && words.every(x => x.mark === "ok"), said = answer.filter((_, i) => !extra.has(i)), straight = said.length === wantBare.length && said.every((w, i) => w === wantBare[i]);
  return { right: straight || (all && !fixed && tied.every(t => together(answer, t))), order: all && !straight, key, words, missing: left.length };
}
/** «Kun A, B» and «B, kun A» say the same: both are accepted, unless the clause that would come first says only «hän» or «he». For comparing, never for showing. */
export function clausesTurned(fi: string): string | null {
  const parts = fi.replace(/[.!]$/, "").split(", "), link = /^(kun|jos|vaikka|koska)(?=\s)/i;
  if (parts.length !== 2 || /\?$/.test(fi)) return null;
  const [a, b] = parts as [string, string];
  return link.test(a) !== link.test(b) && !wordsOf(b).some(w => ["hän", "he", "hänen", "heidän"].includes(w)) ? `${b}, ${a}.` : null;
}
/** Compares with every accepted sentence and keeps the nearest one. */
export function lookAtSentence(s: Pick<WholeSentence, "uk" | "fi" | "accept_fi" | "fixed" | "tied">, answer: unknown): SentenceLook {
  const said = wordsOf(answer), whole = [s.fi, ...s.accept_fi];
  const looks = whole.flatMap(k => { const turned = clausesTurned(k); return [lookAgainst(s.uk, said, k, s.fixed, s.tied), ...(turned ? [{ ...lookAgainst(s.uk, said, turned, s.fixed, s.tied), key: k }] : [])]; });
  const cost = (l: SentenceLook) => l.right ? l.order ? 0.5 : 0 : 1 + l.missing + l.words.filter(w => w.mark !== "ok").length;
  return looks.reduce((a, b) => cost(b) < cost(a) ? b : a);
}

/* ---- where a set stands ---- */

export type SentenceRun = "train" | "check";
export type SentenceStatus = { state: "new"; run: "train"; clean: 0 } | { state: "due" | "waiting"; run: SentenceRun; clean: number; opens: LocalDate } | { state: "done"; clean: number };
export function sentenceStatus(set: Pick<SentenceSet, "id">, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): SentenceStatus {
  const card = state.cards[set.id];
  if (!card?.reviews) return { state: "new", run: "train", clean: 0 };
  if (card.stage > SENTENCE_CLEAN_RUNS) return { state: "done", clean: card.stage };
  return { state: card.due <= today ? "due" : "waiting", run: card.stage === SENTENCE_CLEAN_RUNS ? "check" : "train", clean: card.stage, opens: card.due };
}
/**
 * The set to take now: one whose day has come (the new sentences first, they lose nothing by waiting a day but show most);
 * else, when nothing is under way, the first new set whose rules were all met.
 */
export function nextSentenceSet<T extends Pick<SentenceSet, "id" | "rules">>(sets: readonly T[], state: Pick<LearnerState, "cards">, met: (rule: string) => boolean, today: LocalDate = localDate()): T | null {
  const st = (s: T) => sentenceStatus(s, state, today), due = sets.filter(s => st(s).state === "due");
  return due.find(s => (st(s) as { run: SentenceRun }).run === "check") ?? due[0] ?? sets.find(s => st(s).state === "new" && s.rules.every(met)) ?? null;
}

/* ---- one session ---- */

export type SentencePhase = "ask" | "repair" | "key" | "again" | "again_key" | "keys" | "done";
export type SentenceEvent =
  | { type: "ANSWER"; answer: string }
  /** «Не знаю»: the key is shown and the sentence returns at the end. */
  | { type: "GIVE_UP" }
  | { type: "REPAIR"; answer: string }
  | { type: "SKIP_REPAIR" }
  /** The learner's own word: a slip of the finger, or another sentence that is right too. */
  | { type: "COUNT"; at: number; on: boolean }
  | { type: "AGAIN"; answer: string }
  | { type: "CONTINUE" };
export interface SentenceAnswer { answer: string; right: boolean; own: boolean; repair: { answer: string; right: boolean } | "skipped" | null }
export interface SentenceSession { id: string; run: SentenceRun; order: number[]; phase: SentencePhase; answers: SentenceAnswer[]; again: { at: number; answer: string; right: boolean }[] }

/** The sentence at a place of the session. */
export const sentenceAt = (set: SentenceSet, s: Pick<SentenceSession, "run" | "order">, at: number): WholeSentence => {
  const x = (s.run === "train" ? set.train : set.fresh)[s.order[at] ?? -1];
  if (!x) throw new TypeError(`No sentence ${set.id} ${s.run} ${at}`);
  return x;
};
/** First time in the authored order, then another one every session: the sentence is remembered, not its place. */
export function sentenceOrder(run: SentenceRun, reviews: number, id: string): number[] {
  const out = Array.from({ length: run === "train" ? SENTENCE_TRAIN : SENTENCE_FRESH }, (_, i) => i);
  if (reviews === 0) return out;
  let h = 2166136261;
  for (const c of `${id}:${run}:${reviews}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const next = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}
export const createSentences = (id: string, run: SentenceRun, order: readonly number[]): SentenceSession => ({ id, run, order: [...order], phase: "ask", answers: [], again: [] });
export const counted = (a: SentenceAnswer): boolean => a.right || a.own;
const repaired = (a: SentenceAnswer) => typeof a.repair === "object" && !!a.repair?.right;
/** Places whose sentence never came out right and may still return, those asked fewest times first. */
export function sentencesLeft(s: SentenceSession): number[] {
  const tries = (at: number) => s.again.filter(a => a.at === at).length;
  return s.answers.flatMap((a, at) => counted(a) || s.again.some(x => x.at === at && x.right) || tries(at) >= SENTENCE_RETURNS ? [] : [at]).sort((a, b) => tries(a) - tries(b) || a - b);
}
export const sentencePlace = (s: SentenceSession): number =>
  s.phase === "ask" ? s.answers.length : s.phase === "again" ? sentencesLeft(s)[0]! : s.phase === "again_key" ? s.again[s.again.length - 1]!.at : s.answers.length - 1;

export function advanceSentences(s: SentenceSession, set: SentenceSet, e: SentenceEvent): SentenceSession {
  const text = () => {
    const t = String((e as { answer?: unknown }).answer ?? "").slice(0, MAX_ANSWER).trim();
    if (wordsOf(t).length === 0) throw new Error("Empty answer");
    return t;
  };
  const last = s.answers.length - 1, here = () => sentenceAt(set, s, sentencePlace(s));
  const patch = (at: number, p: Partial<SentenceAnswer>) => s.answers.map((a, i) => i === at ? { ...a, ...p } : a);
  const first = (a: SentenceAnswer): SentenceSession => {
    const answers = [...s.answers, a];
    return { ...s, answers, phase: s.run === "check" ? answers.length < s.order.length ? "ask" : "keys" : a.right || a.repair === "skipped" ? "key" : "repair" };
  };
  const rest = (x: SentenceSession): SentencePhase => sentencesLeft(x).length > 0 ? "again" : "done";
  switch (`${s.phase}:${e.type}`) {
    case "ask:ANSWER": { const answer = text(); return first({ answer, right: lookAtSentence(here(), answer).right, own: false, repair: null }); }
    case "ask:GIVE_UP": return first({ answer: "", right: false, own: false, repair: "skipped" });
    case "repair:REPAIR": { const answer = text(); return { ...s, phase: "key", answers: patch(last, { repair: { answer, right: lookAtSentence(here(), answer).right } }) }; }
    case "repair:SKIP_REPAIR": return { ...s, phase: "key", answers: patch(last, { repair: "skipped" }) };
    case "key:COUNT": case "keys:COUNT": {
      const { at, on } = e as { at: number; on: boolean }, a = s.answers[at];
      if (!a || a.right || !a.answer || (s.phase === "key" && at !== last)) throw new Error("Nothing to count here");
      return { ...s, answers: patch(at, { own: on === true }) };
    }
    case "key:CONTINUE": return { ...s, phase: s.answers.length < s.order.length ? "ask" : rest(s) };
    case "again:AGAIN": {
      const answer = text(), at = sentencesLeft(s)[0]!;
      return { ...s, phase: "again_key", again: [...s.again, { at, answer, right: lookAtSentence(sentenceAt(set, s, at), answer).right }] };
    }
    case "again:GIVE_UP": return { ...s, phase: "again_key", again: [...s.again, { at: sentencesLeft(s)[0]!, answer: "", right: false }] };
    case "again_key:CONTINUE": return { ...s, phase: rest(s) };
    case "keys:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${e.type} does not belong to phase ${s.phase}`);
  }
}
/** Right first answers, those the learner counted themselves, and whether the session holds. */
export function sentenceResult(s: SentenceSession): { right: number; own: number; of: number; holds: boolean } {
  const ok = s.answers.filter(counted).length;
  return { right: s.answers.filter(a => a.right).length, own: s.answers.filter(a => a.own).length, of: s.answers.length, holds: s.run === "train" ? s.answers.length - ok <= SENTENCE_SLIPS : ok >= SENTENCE_HOLDS };
}
/** Rules of the sentences whose first answer missed, the most often missed first. */
export function missedRules(set: SentenceSet, s: SentenceSession): string[] {
  const n = new Map<string, number>();
  s.answers.forEach((a, at) => { if (!counted(a)) for (const r of sentenceAt(set, s, at).rules) n.set(r, (n.get(r) ?? 0) + 1); });
  return [...n].sort((a, b) => b[1] - a[1]).map(([r]) => r);
}
/** Came out right by the learner's own repair or in a return, so it is not a first answer. */
export const cameRight = (s: SentenceSession, at: number): boolean => counted(s.answers[at]!) || repaired(s.answers[at]!) || s.again.some(x => x.at === at && x.right);

/**
 * Saves a finished session. Only first answers decide. A clean session adds one to the row, any other starts it again; the
 * next practice is tomorrow, and after two clean ones the new sentences come in two weeks.
 */
export function completeSentences(state: LearnerState, s: SentenceSession, now: Date = new Date()): LearnerState {
  if (s.phase !== "done") throw new TypeError("The session is not finished");
  const r = sentenceResult(s);
  const next = completeMission(state, { taskId: s.id, grammarTag: `gw ${s.run} w:${r.right + r.own}/${r.of}${r.own ? ` o:${r.own}` : ""}`,
    firstAnswer: s.answers.map(a => a.answer || "–").join(" · "), firstCorrect: r.holds, secondAnswer: "", repairCorrect: null, transferText: `${r.right + r.own}/${r.of}` }, now);
  const card = next.cards[s.id]!;
  const days = card.stage === SENTENCE_CLEAN_RUNS ? SENTENCE_CHECK_DAYS : card.stage > SENTENCE_CLEAN_RUNS ? 30 : 1;
  next.cards[s.id] = { ...card, due: plusLocalDays(now, days) };
  return next;
}

/* ---- an unfinished session, replayed on restore ---- */

export interface SentenceDraft { id: string; run: SentenceRun; reviews: number; order: number[]; events: SentenceEvent[]; value: string; savedAt: string }
export function sentenceDraft(s: SentenceSession, reviews: number, events: readonly SentenceEvent[], value: string, now: Date = new Date()): SentenceDraft | null {
  if (s.phase === "done" || (events.length === 0 && !value.trim())) return null;
  return { id: s.id, run: s.run, reviews, order: [...s.order], events: events.map(e => ({ ...e })), value: value.slice(0, MAX_ANSWER), savedAt: now.toISOString() };
}
/** The draft continues only the session it was started in: another run, or one already saved, is refused. */
export function restoreSentences(raw: unknown, set: SentenceSet, run: SentenceRun, reviews: number): { draft: SentenceDraft; session: SentenceSession } | null {
  const d = raw as SentenceDraft | null;
  if (!d || typeof d !== "object" || d.id !== set.id || d.run !== run || d.reviews !== reviews || typeof d.value !== "string" || d.value.length > MAX_ANSWER ||
    !Array.isArray(d.order) || !Array.isArray(d.events) || d.events.length > MAX_EVENTS || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const size = run === "train" ? SENTENCE_TRAIN : SENTENCE_FRESH;
  if (d.order.length !== size || [...d.order].sort((a, b) => a - b).some((x, i) => x !== i)) return null;
  try {
    const session = d.events.reduce((s, e) => advanceSentences(s, set, e), createSentences(set.id, run, d.order));
    return session.phase === "done" ? null : { draft: d, session };
  } catch { return null; }
}
