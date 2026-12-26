/**
 * «Чи тримається основа» (unseen-diagnostics; R8-06, R8-16, GL-05): one look, before the preparation for the exam, at whether
 * the language of a stage comes without help: whole sentences never seen before, words in a sentence, words by ear. Every
 * key comes after the last answer. It says which of the three holds and what to return to. It is no level, no score of the
 * exam and no prediction, and it opens or locks nothing (research/pedagogy/37). A month later the other form is asked.
 * Pure and framework independent.
 */
import { completeMission, localDate, plusLocalDays, type LearnerState, type LocalDate } from "./learner.ts";
import { checkSpelling, writeTarget, type SpellingVerdict, type StudyWord } from "./ownWords.ts";
import { lookAtSentence, validWholeSentence, type WholeSentence } from "./wholeSentences.ts";

export const BASE_SENTENCES = 8, BASE_WORDS = 5, BASE_HEARD = 5, BASE_RETURN_DAYS = 30;
/** Right answers from which a part is said to hold. */
export const BASE_HOLDS = { sentence: 6, word: 4, hear: 4 } as const;
export type BasePart = keyof typeof BASE_HOLDS;
export const BASE_PARTS: readonly BasePart[] = ["sentence", "word", "hear"];
export interface BaseStage { id: string; title_uk: string; forms: WholeSentence[][] }
export const validBaseStage = (s: BaseStage, known: ReadonlySet<string>): boolean =>
  !!s && /^gb-[a-z]$/.test(s.id ?? "") && !!s.title_uk?.trim() && s.forms?.length === 2 && s.forms.every(f => f.length === BASE_SENTENCES && f.every(x => validWholeSentence(x, known)));

export type BaseWord = Pick<StudyWord, "key" | "fi" | "uk" | "sentence_fi" | "mark"> & { sentence_uk?: string };
export type BaseItem = { part: "sentence"; sentence: WholeSentence } | { part: "word" | "hear"; word: BaseWord };
export interface BaseAnswer { answer: string; right: boolean; own: boolean }
export interface BaseSession { id: string; form: number; words: string[]; phase: "ask" | "keys" | "done"; answers: BaseAnswer[] }
export type BaseEvent = { type: "ANSWER"; answer: string } | { type: "SKIP" } | { type: "COUNT"; at: number; on: boolean } | { type: "CONTINUE" };

/** A seeded draw: the same stage and turn give the same words, so a reload changes nothing. */
function draw<T>(xs: readonly T[], n: number, seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const left = [...xs], out: T[] = [];
  while (out.length < n && left.length) { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; out.push(left.splice((h >>> 0) % left.length, 1)[0]!); }
  return out;
}
/** Five words to write and five to hear, none twice; `hearable` says whose recording can be asked. */
export function baseWords(pool: readonly BaseWord[], hearable: (w: BaseWord) => boolean, id: string, turn: number): string[] {
  const heard = draw(pool.filter(hearable), BASE_HEARD, `${id}:${turn}:hear`), taken = new Set(heard.map(w => w.key));
  return [...draw(pool.filter(w => !taken.has(w.key)), BASE_WORDS, `${id}:${turn}:word`), ...heard].map(w => w.key);
}
export const createBase = (id: string, turn: number, words: readonly string[]): BaseSession => ({ id, form: turn % 2, words: [...words], phase: "ask", answers: [] });
export const BASE_SIZE = BASE_SENTENCES + BASE_WORDS + BASE_HEARD;
export function baseItem(stage: BaseStage, s: BaseSession, at: number, word: (key: string) => BaseWord | undefined): BaseItem {
  const sentence = stage.forms[s.form]?.[at];
  if (sentence) return { part: "sentence", sentence };
  const w = word(s.words[at - BASE_SENTENCES] ?? "");
  if (!w) throw new TypeError(`No item ${stage.id} ${at}`);
  return { part: at < BASE_SENTENCES + BASE_WORDS ? "word" : "hear", word: w };
}
/** A word counts only in the form this sentence needs; `base` says the word was known and its form was not. */
export const wordVerdict = (w: BaseWord, answer: string): SpellingVerdict => checkSpelling(answer, w);
export const baseKey = (i: BaseItem): string => i.part === "sentence" ? i.sentence.fi : writeTarget(i.word);
const rightAnswer = (i: BaseItem, answer: string) => i.part === "sentence" ? lookAtSentence(i.sentence, answer).right : wordVerdict(i.word, answer) === "exact";

export function advanceBase(s: BaseSession, item: (at: number) => BaseItem, e: BaseEvent): BaseSession {
  const add = (a: BaseAnswer): BaseSession => { const answers = [...s.answers, a]; return { ...s, answers, phase: answers.length < BASE_SIZE ? "ask" : "keys" }; };
  switch (`${s.phase}:${e.type}`) {
    case "ask:ANSWER": {
      const answer = String((e as { answer: string }).answer ?? "").slice(0, 240).trim();
      if (!answer) throw new Error("Empty answer");
      return add({ answer, right: rightAnswer(item(s.answers.length), answer), own: false });
    }
    case "ask:SKIP": return add({ answer: "", right: false, own: false });
    case "keys:COUNT": {
      const { at, on } = e as { at: number; on: boolean }, a = s.answers[at];
      if (!a || a.right || !a.answer || at >= BASE_SENTENCES) throw new Error("Nothing to count here");
      return { ...s, answers: s.answers.map((x, i) => i === at ? { ...x, own: on === true } : x) };
    }
    case "keys:CONTINUE": return { ...s, phase: "done" };
    default: throw new Error(`Event ${e.type} does not belong to phase ${s.phase}`);
  }
}
const partOf = (at: number): BasePart => at < BASE_SENTENCES ? "sentence" : at < BASE_SENTENCES + BASE_WORDS ? "word" : "hear";
export function baseResult(s: BaseSession): Record<BasePart, { right: number; of: number; holds: boolean }> {
  const one = (p: BasePart) => { const xs = s.answers.filter((_, at) => partOf(at) === p), right = xs.filter(a => a.right || a.own).length; return { right, of: xs.length, holds: right >= BASE_HOLDS[p] }; };
  return { sentence: one("sentence"), word: one("word"), hear: one("hear") };
}
/** The rules of the sentences that did not come, the most often missed first, and the words that did not. */
export function baseMissed(stage: BaseStage, s: BaseSession): { rules: string[]; words: string[] } {
  const n = new Map<string, number>(), miss = s.answers.flatMap((a, at) => a.right || a.own ? [] : [at]);
  for (const at of miss) for (const r of stage.forms[s.form]?.[at]?.rules ?? []) n.set(r, (n.get(r) ?? 0) + 1);
  return { rules: [...n].sort((a, b) => b[1] - a[1]).map(([r]) => r), words: miss.filter(at => at >= BASE_SENTENCES).map(at => s.words[at - BASE_SENTENCES]!) };
}
/** The stage opens again after a month, with its other form. */
export function baseStatus(stage: Pick<BaseStage, "id">, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()): { state: "new" } | { state: "open" | "waiting"; opens: LocalDate; last: LocalDate | null; held: boolean } {
  const c = state.cards[stage.id];
  return c?.reviews ? { state: c.due <= today ? "open" : "waiting", opens: c.due, last: c.lastReviewed ?? null, held: c.lastCorrect === true } : { state: "new" };
}
export function completeBase(state: LearnerState, s: BaseSession, now: Date = new Date()): LearnerState {
  if (s.phase !== "done") throw new TypeError("The check is not finished");
  const r = baseResult(s), holds = BASE_PARTS.every(p => r[p].holds);
  const next = completeMission(state, { taskId: s.id, grammarTag: `gb s:${r.sentence.right} w:${r.word.right} h:${r.hear.right}`, firstAnswer: s.answers.map(a => a.answer || "–").join(" · "),
    firstCorrect: holds, secondAnswer: "", repairCorrect: null, transferText: BASE_PARTS.map(p => `${r[p].right}/${r[p].of}`).join(" ") }, now);
  next.cards[s.id] = { ...next.cards[s.id]!, due: plusLocalDays(now, BASE_RETURN_DAYS) };
  return next;
}

export interface BaseDraft { id: string; turn: number; words: string[]; events: BaseEvent[]; value: string; savedAt: string }
export const baseDraft = (s: BaseSession, turn: number, events: readonly BaseEvent[], value: string, now: Date = new Date()): BaseDraft | null =>
  s.phase === "done" || (events.length === 0 && !value.trim()) ? null : { id: s.id, turn, words: [...s.words], events: events.map(e => ({ ...e })), value: value.slice(0, 240), savedAt: now.toISOString() };
export function restoreBase(raw: unknown, stage: BaseStage, turn: number, word: (key: string) => BaseWord | undefined): { draft: BaseDraft; session: BaseSession } | null {
  const d = raw as BaseDraft | null;
  if (!d || typeof d !== "object" || d.id !== stage.id || d.turn !== turn || typeof d.value !== "string" || !Array.isArray(d.words) || d.words.length !== BASE_WORDS + BASE_HEARD ||
    new Set(d.words).size !== d.words.length || !Array.isArray(d.events) || d.events.length > 100 || typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  try {
    const start = createBase(stage.id, turn, d.words), item = (at: number) => baseItem(stage, start, at, word);
    d.words.forEach((_, i) => item(BASE_SENTENCES + i));
    const session = d.events.reduce((s, e) => advanceBase(s, item, e), start);
    return session.phase === "done" ? null : { draft: d, session };
  } catch { return null; }
}
