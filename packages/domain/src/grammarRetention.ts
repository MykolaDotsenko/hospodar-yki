/**
 * Delayed grammar checks on WITHHELD sentences, 14 and 30 days after a family of forms was first practised
 * (QL-04, R8-09; methods holdout-item-bank-and-calibration, spaced-retrieval). Pure, deterministic.
 *
 *   anchor   the day the learner had answered three different tasks of the family: one lone mission is no practice to test
 *   due      day 14 / day 30: six new sentences with the family's forms mixed, the same forms on both days. A missed
 *            window is reported as missed and never passed retroactively (the semantics of retention.ts)
 *   answers  first answers only, frozen one by one; no key, colour or count before all six are durably saved
 *   result   «5 of 6 first answers», with the date. Never a level, a percentage or «mastered»: six sentences show
 *            whether the forms are still there without help, and the two days use different sentences.
 *
 * The sentences live in a file that no LEARN screen loads. Storage uses the existing V1 shape: one `retention` entry per
 * check, taskId `grammar-<family>`, the six answers in its response. History is bounded (120 missions), so a very active
 * learner's oldest missions may be gone; the check then comes later, never earlier.
 */
import { checkCloze, isSpokenForm, normalizeFinnish, onlyDotsDiffer, type ClozeTask, type LearnerState, type LocalDate, type RetentionEntry } from "./learner.ts";
import type { GrammarFamily, WorkshopItem } from "./bottleneck.ts";

export const GRAMMAR_CHECK_DAYS = [14, 30] as const;
export type GrammarCheckDay = (typeof GRAMMAR_CHECK_DAYS)[number];
/** How many different tasks of a family count as having practised it. */
export const GRAMMAR_CHECK_MIN_PRACTISED = 3;
export const GRAMMAR_CHECK_SIZE = 6;

export interface GrammarCheckItem extends ClozeTask {
  id: string; family: string; day: GrammarCheckDay; grammar_tag: string; prompt_fi: string; explanation_uk: string;
}
export interface GrammarCheckBank { version: string; items: readonly GrammarCheckItem[] }
export interface GrammarRetentionStatus {
  family: string; anchorDate: LocalDate | null; ageDays: number;
  due: { day: GrammarCheckDay; items: GrammarCheckItem[] } | null;
  completed: GrammarCheckDay[]; missed: GrammarCheckDay[]; nextDay: GrammarCheckDay | null;
}

export const grammarCheckTaskId = (family: string) => `grammar-${family}`;
const p2 = (v: number) => String(v).padStart(2, "0");
const localDay = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const ordinal = (v: string) => { const [y, m, d] = v.split("-").map(Number) as [number, number, number]; return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000); };
const fromOrdinal = (n: number): LocalDate => new Date(n * 86_400_000).toISOString().slice(0, 10);
const setOf = (bank: GrammarCheckBank, family: string, day: GrammarCheckDay) => bank.items.filter(i => i.family === family && i.day === day);

/** Every family has six sentences for each day, with the same forms on both days, each with one gap and its own key. */
export function validateGrammarCheckBank(bank: GrammarCheckBank, families: readonly GrammarFamily[]): string[] {
  const errors: string[] = [], tagsOf = new Map(families.map(f => [f.id, new Set(f.tags)]));
  if (!bank.version) errors.push("no version");
  if (new Set(bank.items.map(i => i.id)).size !== bank.items.length) errors.push("duplicate id");
  for (const i of bank.items) {
    if (!tagsOf.get(i.family)?.has(i.grammar_tag)) errors.push(`${i.id}: ${i.grammar_tag} is not a form of ${i.family}`);
    if (i.prompt_fi.split("___").length !== 2) errors.push(`${i.id}: needs exactly one gap`);
    if (!i.answer_fi || !i.explanation_uk) errors.push(`${i.id}: no key or explanation`);
    const accepted = [i.answer_fi, ...(i.accepted_alternatives_fi ?? [])].map(normalizeFinnish);
    if (new Set(accepted).size !== accepted.length || (i.spoken_forms_fi ?? []).some(f => accepted.includes(normalizeFinnish(f))))
      errors.push(`${i.id}: the same form stands twice`);
  }
  for (const f of families) {
    const [a, b] = GRAMMAR_CHECK_DAYS.map(d => setOf(bank, f.id, d).map(i => i.grammar_tag)) as [string[], string[]];
    if (a.length !== GRAMMAR_CHECK_SIZE || b.length !== GRAMMAR_CHECK_SIZE) errors.push(`${f.id}: needs ${GRAMMAR_CHECK_SIZE} sentences for each day`);
    else if ([...a].sort().join() !== [...b].sort().join()) errors.push(`${f.id}: the two days ask for different forms`);
  }
  return errors;
}

/** The day the third different task of the family was answered, or the day a finished check proves. */
function anchorOf(state: Pick<LearnerState, "attempts" | "retention">, family: GrammarFamily, tagOf: ReadonlyMap<string, string>): LocalDate | null {
  const first = new Map<string, number>();
  for (const a of state.attempts ?? []) {
    const tag = tagOf.get(a.taskId), at = new Date(a.completedAt);
    if (!tag || !family.tags.includes(tag) || Number.isNaN(at.getTime())) continue;
    const day = ordinal(localDay(at));
    first.set(a.taskId, Math.min(first.get(a.taskId) ?? day, day));
  }
  const days = [...first.values()].sort((a, b) => a - b), third = days[GRAMMAR_CHECK_MIN_PRACTISED - 1];
  const known = third === undefined ? [] : [third];
  for (const r of records(state, family.id)) {
    const at = new Date(r.submittedAt);
    if (typeof r.actualAgeDays === "number" && !Number.isNaN(at.getTime())) known.push(ordinal(localDay(at)) - r.actualAgeDays);
  }
  return known.length ? fromOrdinal(Math.min(...known)) : null;
}
const records = (state: Pick<LearnerState, "retention">, family: string) =>
  (state.retention ?? []).filter(r => r.taskId === grammarCheckTaskId(family) && r.independent === true);

export function grammarRetentionQueue(state: Pick<LearnerState, "attempts" | "retention">, bank: GrammarCheckBank, families: readonly GrammarFamily[],
  practice: readonly WorkshopItem[], now: Date = new Date()): GrammarRetentionStatus[] {
  const today = ordinal(localDay(now)), tagOf = new Map(practice.map(i => [i.id, i.tag]));
  return families.map(f => {
    const anchorDate = anchorOf(state, f, tagOf);
    if (!anchorDate || today < ordinal(anchorDate)) return { family: f.id, anchorDate, ageDays: 0, due: null, completed: [], missed: [], nextDay: null };
    const age = today - ordinal(anchorDate), done = records(state, f.id);
    const completed = GRAMMAR_CHECK_DAYS.filter(d => done.some(r => r.day === d));
    const last = [...GRAMMAR_CHECK_DAYS].reverse().find(d => d <= age);
    const open = last && !completed.includes(last) && !completed.some(d => d > last) ? last : null;
    const items = open ? setOf(bank, f.id, open) : [];
    return { family: f.id, anchorDate, ageDays: age, due: open && items.length ? { day: open, items } : null, completed,
      missed: GRAMMAR_CHECK_DAYS.filter(d => d < (last ?? 0) && !completed.includes(d)), nextDay: GRAMMAR_CHECK_DAYS.find(d => d > age) ?? null };
  });
}

/* ---------- one check: six first answers ---------- */

export interface GrammarCheckSession { family: string; day: GrammarCheckDay; answers: Record<string, string>; index: number; phase: "answer" | "ready" }
export type GrammarCheckEvent = { type: "ANSWER"; itemId: string; value: string } | { type: "DONT_KNOW"; itemId: string };
export class GrammarCheckError extends Error {
  constructor(public readonly code: "NOT_ALLOWED" | "EMPTY", m: string) { super(m); this.name = "GrammarCheckError"; }
}
export const GRAMMAR_ANSWER_MAX = 80;

export const startGrammarCheck = (family: string, day: GrammarCheckDay): GrammarCheckSession => ({ family, day, answers: {}, index: 0, phase: "answer" });

/** Each sentence is answered once. «I don't know» is an honest answer and is kept as an empty one. */
export function grammarCheckReducer(s: GrammarCheckSession, items: readonly GrammarCheckItem[], e: GrammarCheckEvent): GrammarCheckSession {
  const item = items[s.index];
  if (s.phase !== "answer" || !item || item.id !== e.itemId) throw new GrammarCheckError("NOT_ALLOWED", `${e.type} not allowed`);
  // «|» parts the stored answers and is no part of a Finnish word.
  const value = e.type === "ANSWER" ? e.value.replace(/[|=\s]+/gu, " ").trim().slice(0, GRAMMAR_ANSWER_MAX) : "";
  if (e.type === "ANSWER" && !value) throw new GrammarCheckError("EMPTY", "Answer first");
  const index = s.index + 1;
  return { ...s, answers: { ...s.answers, [item.id]: value }, index, phase: index >= items.length ? "ready" : "answer" };
}

/** `correct`: an accepted written form. `spoken`: what people say, not what the sentence asks to write. `dots`: only ä/ö differ. */
export type GrammarOutcome = "correct" | "spoken" | "dots" | "other" | "unknown";
export function grammarOutcome(item: GrammarCheckItem, answer: string): GrammarOutcome {
  if (!answer) return "unknown";
  if (checkCloze(item, answer).correct) return "correct";
  return isSpokenForm(item, answer) ? "spoken" : onlyDotsDiffer(item, answer) ? "dots" : "other";
}

const countRight = (items: readonly GrammarCheckItem[], answers: Record<string, string>) =>
  items.filter(i => grammarOutcome(i, answers[i.id] ?? "") === "correct").length;

/** Persistable result. Throws unless this very check is due now (no early, repeated or half-finished one). */
export function recordGrammarCheck(state: LearnerState, bank: GrammarCheckBank, families: readonly GrammarFamily[], practice: readonly WorkshopItem[],
  s: GrammarCheckSession, now: Date = new Date()): LearnerState {
  const status = grammarRetentionQueue(state, bank, families, practice, now).find(q => q.family === s.family);
  if (!status?.due || status.due.day !== s.day) throw new Error("Check not due or already submitted");
  const items = status.due.items;
  if (s.phase !== "ready" || items.some(i => !(i.id in s.answers))) throw new GrammarCheckError("NOT_ALLOWED", "Not finished");
  const entry: RetentionEntry = { taskId: grammarCheckTaskId(s.family), day: s.day, status: "ungraded", independent: true,
    actualAgeDays: status.ageDays, lateByDays: status.ageDays - s.day, promptVersion: bank.version, submittedAt: now.toISOString(),
    response: `${countRight(items, s.answers)}/${items.length} first answers correct | ${items.map(i => `${i.id}=${s.answers[i.id]}`).join(" | ")}`.slice(0, 1600) };
  return { ...state, retention: [...state.retention, entry].slice(-120) };
}

export interface GrammarCheckResult { family: string; day: GrammarCheckDay; correct: number; of: number; submittedAt: string; ageDays: number | null }
/** Saved checks as they were counted on their day (a later change of a key does not rewrite them), oldest first. */
export function grammarCheckResults(state: Pick<LearnerState, "retention">, families: readonly GrammarFamily[]): GrammarCheckResult[] {
  return families.flatMap(f => records(state, f.id).flatMap(r => {
    const m = /^(\d+)\/(\d+) /u.exec(r.response), day = GRAMMAR_CHECK_DAYS.find(d => d === r.day);
    return m && day ? [{ family: f.id, day, correct: Number(m[1]), of: Number(m[2]), submittedAt: r.submittedAt, ageDays: r.actualAgeDays ?? null }] : [];
  })).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
}
