/**
 * «Форми слова» (spaced-retrieval, finnish-morph-contrast; R8-16, GL-05): the forms a known word is used in, one at a time
 * and from memory. A word whose meaning is known is still not usable while «hakea» does not bring «haen, haki, hakenut».
 *
 * A form is asked in a short frame that calls for it («Eilen hän ___»). The own first answer is kept before the key is
 * shown and moves only this form's schedule (1/3/7/14/30), never the word's own one: knowing the meaning and knowing a form
 * are two kinds of evidence. A miss gets the whole help — every form of the word and its sentence — and the form is asked
 * once more in the same session. The next form of a word opens when the one before it was once right.
 *
 * Finnish often has two correct forms (papereita / papereja): both are accepted, and a form the app does not know may be
 * kept by the learner's own word. No score, no level. Pure.
 */
import { localDate, updateCard, type Card, type LocalDate } from "./learner.ts";
import { isStoredDate, wordKey } from "./ownWords.ts";

export type FormPart = "verb" | "noun" | "adjective";
export const FORM_SLOTS = Object.freeze({ verb: ["now", "past", "done"], noun: ["part", "gen", "plural"], adjective: ["part", "gen", "plural"] } as const);
export type FormSlot = "now" | "past" | "done" | "part" | "gen" | "plural";
/** `forms` as the bank lists them: a verb's now, past, done; a noun's genitive, partitive and, when it has one, plural partitive. */
export interface DrillWord { id: string; fi: string; uk: string; part: FormPart; forms: readonly string[]; other?: Readonly<Partial<Record<FormSlot, readonly string[]>>> }

const LISTED: Record<FormPart, readonly FormSlot[]> = { verb: ["now", "past", "done"], noun: ["gen", "part", "plural"], adjective: ["gen", "part", "plural"] };
export const formOf = (w: DrillWord, slot: FormSlot): string | null => w.forms[LISTED[w.part].indexOf(slot)] ?? null;
/** The forms of a word in the order they are learned. */
export const slotsOf = (w: DrillWord): FormSlot[] => FORM_SLOTS[w.part].filter(s => formOf(w, s));
/** A verb with a form for «minä», or one that only something does (tapahtuu, kiinnostaa). */
export const hasPerson = (w: DrillWord): boolean => w.part === "verb" && /n$/u.test(w.forms[0] ?? "");
/** The frame that calls for the form; ___ is its place. A verb without «minä» may have no subject at all (sataa, täytyy), so its frame names none. */
export function formFrame(w: DrillWord, slot: FormSlot): string {
  if (w.part === "verb") { const who = hasPerson(w); return slot === "now" ? who ? "Nyt minä ___." : "… ___ nyt." : slot === "past" ? who ? "Eilen hän ___." : "… ___ eilen." : who ? "Hän on jo ___." : "… on jo ___."; }
  if (w.part === "adjective") return { gen: "Minkälaisen? — ___", part: "Minkälaista? — ___", plural: "Minkälaisia? — ___" }[slot as "gen"];
  return { gen: "___ takia", part: "Ei ole ___.", plural: "Paljon ___." }[slot as "gen"];
}
export const formRight = (w: DrillWord, slot: FormSlot, answer: string): boolean => {
  const said = wordKey(answer);
  return !!said && [formOf(w, slot)!, ...(w.other?.[slot] ?? [])].some(f => wordKey(f) === said);
};

export interface FormRecord { version: 1; forms: Readonly<Record<string, Card>> }
export const NO_FORMS: FormRecord = Object.freeze({ version: 1, forms: Object.freeze({}) });
export const formKey = (id: string, slot: FormSlot): string => `${id}/${slot}`;
const KEY = /^[a-z][a-z\d]*(?:-[a-z\d]+)+\/(?:now|past|done|part|gen|plural)$/u;
const whole = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
/** What was stored, entry by entry: a damaged one is dropped, the rest stays. */
export function parseFormRecord(raw: unknown): FormRecord | null {
  if (!raw || typeof raw !== "object" || (raw as { version?: unknown }).version !== 1) return null;
  const all = (raw as { forms?: unknown }).forms;
  if (!all || typeof all !== "object" || Array.isArray(all)) return null;
  return { version: 1, forms: Object.fromEntries(Object.entries(all as Record<string, Card>).filter(([k, c]) => KEY.test(k) && !!c && typeof c === "object" &&
    whole(c.stage) && c.stage <= 5 && whole(c.reviews) && whole(c.failures) && typeof c.lastCorrect === "boolean" && isStoredDate(c.due) && isStoredDate(c.lastReviewed))
    .map(([k, c]) => [k, { stage: c.stage, due: c.due, reviews: c.reviews, failures: c.failures, lastCorrect: c.lastCorrect, lastReviewed: c.lastReviewed }])) };
}
export const withForm = (r: FormRecord, key: string, right: boolean, now: Date = new Date()): FormRecord => ({ version: 1, forms: { ...r.forms, [key]: updateCard(r.forms[key], right, now) } });

export interface FormTask { word: DrillWord; slot: FormSlot }
export const FORM_SESSION = 10;
const held = (r: FormRecord, w: DrillWord, s: FormSlot) => (r.forms[formKey(w.id, s)]?.stage ?? 0) > 0;
/** The forms whose day has come. */
export const formsDue = (words: readonly DrillWord[], r: FormRecord, today: LocalDate = localDate()): FormTask[] =>
  words.flatMap(word => slotsOf(word).filter(slot => { const c = r.forms[formKey(word.id, slot)]; return !!c && c.due <= today; }).map(slot => ({ word, slot })))
    .sort((a, b) => r.forms[formKey(a.word.id, a.slot)]!.due.localeCompare(r.forms[formKey(b.word.id, b.slot)]!.due));
/** The next form of each word that has never been asked, once every earlier one was right. */
export const formsNew = (words: readonly DrillWord[], r: FormRecord): FormTask[] =>
  words.flatMap(word => { const slots = slotsOf(word), i = slots.findIndex(s => !r.forms[formKey(word.id, s)]); return i >= 0 && slots.slice(0, i).every(s => held(r, word, s)) ? [{ word, slot: slots[i]! }] : []; });
/**
 * One session: first what came back, then new forms; each word once, and two forms of the same kind not side by side while
 * there is another kind to put between them.
 */
export function formSession(words: readonly DrillWord[], r: FormRecord, today: LocalDate = localDate(), size = FORM_SESSION): FormTask[] {
  const seen = new Set<string>(), left = [...formsDue(words, r, today), ...formsNew(words, r)].filter(t => !seen.has(t.word.id) && !!seen.add(t.word.id)).slice(0, size), out: FormTask[] = [];
  while (left.length) { const last = out.at(-1), i = left.findIndex(t => !last || t.slot !== last.slot); out.push(...left.splice(Math.max(0, i), 1)); }
  return out;
}
/** What is known about the forms of these words. */
export function formLook(words: readonly DrillWord[], r: FormRecord): { held: number; of: number } {
  const all = words.flatMap(w => slotsOf(w).map(s => held(r, w, s)));
  return { held: all.filter(Boolean).length, of: all.length };
}

export interface FormRun { tasks: readonly FormTask[]; queue: readonly { at: number; again: boolean }[]; phase: "ask" | "key" | "done"; answer: string; right: boolean; first: Readonly<Record<number, boolean>> }
export type FormEvent = { type: "ANSWER"; text: string } | { type: "SKIP" } | { type: "MINE" } | { type: "NEXT" };
export const startForms = (tasks: readonly FormTask[]): FormRun => ({ tasks, queue: tasks.map((_, at) => ({ at, again: false })), phase: tasks.length ? "ask" : "done", answer: "", right: false, first: {} });
/** `MINE`: «my form is correct too» — the learner's own judgement over a form the app does not list. */
export function formReducer(s: FormRun, e: FormEvent): FormRun {
  const now = s.queue[0];
  if (!now) return s;
  const first = (right: boolean) => now.again ? s.first : { ...s.first, [now.at]: right };
  if (e.type === "ANSWER" || e.type === "SKIP") {
    if (s.phase !== "ask" || e.type === "ANSWER" && !wordKey(e.text)) return s;
    const t = s.tasks[now.at]!, right = e.type === "ANSWER" && formRight(t.word, t.slot, e.text);
    return { ...s, phase: "key", answer: e.type === "ANSWER" ? e.text.trim() : "", right, first: first(right) };
  }
  if (s.phase !== "key") return s;
  if (e.type === "MINE") return s.right || !s.answer ? s : { ...s, right: true, first: first(true) };
  const rest = s.queue.slice(1), queue = s.right || now.again ? rest : [...rest, { at: now.at, again: true }];
  return { ...s, queue, phase: queue.length ? "ask" : "done", answer: "", right: false };
}
