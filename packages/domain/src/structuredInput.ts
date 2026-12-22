/**
 * «Що вирішує закінчення» (method structured-input-grammar, P0 in the canonical 70-method registry; research #25 §2, R08):
 * form → meaning. The learner reads or hears a Finnish sentence whose meaning only one ending decides (juna Turkuun /
 * juna Turusta) and answers what it means; the first answer is frozen. After two sentences comes the rule, then three
 * more sentences, then the learner writes the form in a new sentence, then an own text (ungraded). Seven days later:
 * new sentences and a new form BEFORE the rule and before any key — the method's measurement, with understanding and
 * production kept as two separate results, never one score.
 *
 * Evidence limits: Processing Instruction studies are mostly English and show gains in understanding more reliably than
 * in free production; there is no Finnish trial. No learning effect of this app is claimed or measured here.
 *
 * Storage: the ordinary grammar mission record under the set id. The record's own answer is the written form; the
 * meaning answers go to its grammar tag as counts (`si run c:4/5 ear:0`). The set's card counts the runs, exactly as for
 * guided discovery (discoveryStatus): 1 — first run done, the check opens after 7 days; 2 — checked.
 */
import { DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus } from "./corpusDiscovery.ts";
import { completeMission, localDate, normalizeFinnish, plusLocalDays, type LearnerState, type LocalDate, type MissionResult } from "./learner.ts";

const MAX_TEXT = 1600;
/**
 * The words of a contrast line that decide its meaning. First the forms of one word that differ between the lines
 * («juna **Turkuun**» beside «juna **Turusta**»; a word met in one line only, like «soitti», decides nothing); where no
 * such pair shares a beginning («on» beside «ovat»), the words the other lines do not repeat.
 */
export function contrastWords(contrast: InputSet["contrast"], at: number): Array<{ text: string; cue: boolean }> {
  const words = (fi: string) => normalizeFinnish(fi).split(/[^\p{L}-]+/u).filter(Boolean);
  const others = new Set(contrast.flatMap((c, i) => i === at ? [] : words(c.fi)));
  const own = words(contrast[at]!.fi).filter(w => !others.has(w));
  const paired = own.filter(w => w.length > 3 && [...others].some(o => o.slice(0, 3) === w.slice(0, 3)));
  const cues = new Set(paired.length > 0 ? paired : own);
  return (contrast[at]!.fi.match(/[\p{L}-]+|[^\p{L}-]+/gu) ?? []).map(text => ({ text, cue: cues.has(normalizeFinnish(text)) }));
}
/** The rule is shown with the key of this sentence (0-based): the first two answers are given without it. */
export const INPUT_RULE_AFTER = 1;

export interface InputItem { text_fi: string; cue_fi: string; question_uk: string; options_uk: string[]; correct_index: number; why_uk: string }
export interface InputForm { situation_uk: string; prompt_fi: string; lemma_fi: string; answer_fi: string; accepted_alternatives_fi: string[]; translation_uk: string }
export interface InputPart { items: InputItem[]; form: InputForm; transfer_prompt_uk: string }
export interface InputSet extends InputPart {
  id: string; level: string; title_uk: string; focus_uk: string;
  contrast: Array<{ fi: string; uk: string }>; rule_uk: string; delayed_check: InputPart;
}

export type InputMode = "discover" | "check";
/** How the sentence was met before the answer: «ear» only when its text was not shown. */
export type InputChannel = "text" | "ear";
export type InputPhase = "meaning" | "key" | "form" | "repair" | "feedback" | "transfer" | "done";
export type InputEvent =
  | { type: "CHOOSE"; index: number; by: InputChannel }
  | { type: "CONTINUE" }
  | { type: "SUBMIT_FORM"; answer: string }
  | { type: "SUBMIT_REPAIR"; answer: string }
  | { type: "SKIP_REPAIR" }
  | { type: "SUBMIT_TRANSFER"; answer: string };
export interface InputSession {
  setId: string; mode: InputMode; phase: InputPhase; preview: boolean;
  /** One frozen first answer per sentence, in order. */
  answers: Array<{ index: number; correct: boolean; by: InputChannel }>;
  first: { answer: string; correct: boolean } | null;
  repair: { answer: string; correct: boolean } | { skipped: true } | null;
  transfer: { answer: string } | null;
}

const clip = (v: unknown) => String(v ?? "").slice(0, MAX_TEXT);
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
export const inputPart = (set: InputSet, mode: InputMode): InputPart => mode === "check" ? set.delayed_check : set;
export function checkInputForm(form: InputForm, answer: unknown): boolean {
  const typed = normalizeFinnish(answer);
  return !!typed && [form.answer_fi, ...form.accepted_alternatives_fi].some(k => normalizeFinnish(k) === typed);
}
function validPart(p: InputPart | undefined, sentences: number): boolean {
  return !!p && Array.isArray(p.items) && p.items.length === sentences && filled(p.transfer_prompt_uk) &&
    p.items.every(i => filled(i.text_fi) && filled(i.cue_fi) && i.text_fi.includes(i.cue_fi) && filled(i.question_uk) && filled(i.why_uk) &&
      Array.isArray(i.options_uk) && i.options_uk.length >= 2 && i.options_uk.every(filled) && new Set(i.options_uk).size === i.options_uk.length &&
      Number.isInteger(i.correct_index) && i.correct_index >= 0 && i.correct_index < i.options_uk.length) &&
    !!p.form && filled(p.form.situation_uk) && filled(p.form.lemma_fi) && filled(p.form.answer_fi) && filled(p.form.translation_uk) &&
    p.form.prompt_fi?.split("___").length === 2 && Array.isArray(p.form.accepted_alternatives_fi) && p.form.accepted_alternatives_fi.every(filled);
}
export function validateInputSet(s: InputSet): boolean {
  return !!s && /^si-[a-z-]+$/.test(s.id ?? "") && filled(s.title_uk) && filled(s.focus_uk) && filled(s.rule_uk) &&
    Array.isArray(s.contrast) && s.contrast.length >= 2 && s.contrast.every(c => filled(c.fi) && filled(c.uk)) &&
    validPart(s, 5) && validPart(s.delayed_check, 2);
}

export function createInput(set: InputSet, mode: InputMode, opts: { reviewerPreview?: boolean } = {}): InputSession {
  if (!validateInputSet(set)) throw new TypeError("Invalid form → meaning set");
  return { setId: set.id, mode, phase: "meaning", preview: !!opts.reviewerPreview, answers: [], first: null, repair: null, transfer: null };
}
/** The sentence on screen: the one being answered, or (phase «key») the one just answered. */
export const inputAt = (s: InputSession): number => s.phase === "key" ? s.answers.length - 1 : s.answers.length;

/** One step. Throws on an empty answer or an event that does not belong to the phase (first answers never change). */
export function advanceInput(s: InputSession, set: InputSet, ev: InputEvent): InputSession {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  const { items, form } = inputPart(set, s.mode);
  const own = () => {
    const answer = clip((ev as { answer: string }).answer).trim();
    if (!answer) throw new Error("Empty answer");
    return answer;
  };
  switch (`${s.phase}:${ev.type}`) {
    case "meaning:CHOOSE": {
      const { index, by } = ev as { index: number; by: InputChannel };
      const item = items[s.answers.length]!;
      if (!(Number.isInteger(index) && index >= 0 && index < item.options_uk.length)) throw new RangeError("No such option");
      if (by !== "text" && by !== "ear") throw new TypeError("Unknown channel");
      const answers = [...s.answers, { index, correct: index === item.correct_index, by }];
      // The check shows no key before the form is written: the first sentence's key would teach the second and the form.
      return { ...s, answers, phase: s.mode === "discover" ? "key" : answers.length < items.length ? "meaning" : "form" };
    }
    case "key:CONTINUE": return { ...s, phase: s.answers.length < items.length ? "meaning" : "form" };
    case "form:SUBMIT_FORM": {
      const answer = own(), correct = checkInputForm(form, answer);
      return { ...s, phase: correct ? "feedback" : "repair", first: { answer, correct } };
    }
    case "repair:SUBMIT_REPAIR": { const answer = own(); return { ...s, phase: "feedback", repair: { answer, correct: checkInputForm(form, answer) } }; }
    case "repair:SKIP_REPAIR": return { ...s, phase: "feedback", repair: { skipped: true } };
    case "feedback:CONTINUE": return { ...s, phase: "transfer" };
    case "transfer:SUBMIT_TRANSFER": return { ...s, phase: "done", transfer: { answer: own() } };
    default: throw new Error(`Event ${ev.type} does not belong to phase ${s.phase}`);
  }
}

/** Understanding of a run: right first answers out of all, and how many of the sentences were answered by ear. */
export interface InputMeaning { right: number; of: number; byEar: number }
export const inputMeaning = (s: Pick<InputSession, "answers">): InputMeaning =>
  ({ right: s.answers.filter(a => a.correct).length, of: s.answers.length, byEar: s.answers.filter(a => a.by === "ear").length });

/** The mission record of a finished learner run: the written form is its answer, the meaning answers stay apart in the tag. */
export function inputMissionResult(s: InputSession, set: InputSet): MissionResult {
  if (s.setId !== set.id) throw new TypeError("Session belongs to another set");
  if (s.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (s.phase !== "done" || !s.first || !s.transfer) throw new TypeError("The run is not finished");
  const m = inputMeaning(s), repair = s.repair && "answer" in s.repair ? s.repair : null;
  return { taskId: set.id, grammarTag: `si ${s.mode === "check" ? "d7" : "run"} c:${m.right}/${m.of} ear:${m.byEar}`,
    firstAnswer: s.first.answer, firstCorrect: s.first.correct, secondAnswer: repair?.answer ?? "", repairCorrect: repair ? repair.correct : null,
    transferText: s.transfer.answer };
}
/** Saves a finished run; the first run brings the set back for its check after 7 days. */
export function completeInput(state: LearnerState, s: InputSession, set: InputSet, now: Date = new Date()): LearnerState {
  const next = completeMission(state, inputMissionResult(s, set), now);
  if (s.mode === "discover") next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(now, DISCOVERY_CHECK_DAYS) };
  return next;
}

export interface InputOutcome { meaning: InputMeaning; form: boolean }
/** The two runs still in the recent history, understanding and form apart (null: not answered, or the record has left it). */
export function inputOutcomes(setId: string, attempts: LearnerState["attempts"]): { run: InputOutcome | null; check: InputOutcome | null } {
  const find = (kind: "run" | "d7"): InputOutcome | null => {
    for (const a of attempts) {
      const m = a.taskId === setId ? /^si (run|d7) c:(\d+)\/(\d+) ear:(\d+)$/.exec(a.grammarTag) : null;
      if (m && m[1] === kind) return { meaning: { right: Number(m[2]), of: Number(m[3]), byEar: Number(m[4]) }, form: a.firstCorrect === true };
    }
    return null;
  };
  return { run: find("run"), check: find("d7") };
}

/** An unfinished learner run kept on this device: the learner's own events, replayed on restore (as in guided discovery). */
export interface InputDraft { setId: string; mode: InputMode; reviews: number; events: InputEvent[]; value: string; savedAt: string }
const EVENTS = ["CHOOSE", "CONTINUE", "SUBMIT_FORM", "SUBMIT_REPAIR", "SKIP_REPAIR", "SUBMIT_TRANSFER"];
export function replayInput(set: InputSet, mode: InputMode, events: unknown): InputSession | null {
  if (!Array.isArray(events) || events.length > 14) return null;
  try {
    let s = createInput(set, mode);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as InputEvent).type))) return null;
      s = advanceInput(s, set, e as InputEvent);
    }
    return s;
  } catch { return null; }
}
export function inputDraft(set: InputSet, mode: InputMode, reviews: number, events: InputEvent[], value: string, now: Date = new Date()): InputDraft | null {
  const s = replayInput(set, mode, events);
  if (!s || s.phase === "done" || events.length === 0) return null;
  return { setId: set.id, mode, reviews, events: events.map(e => ({ ...e })), value: clip(value), savedAt: now.toISOString() };
}
export function restoreInputDraft(raw: unknown, set: InputSet, state: Pick<LearnerState, "cards">, today: LocalDate = localDate()):
  { draft: InputDraft; session: InputSession } | null {
  const d = raw as InputDraft | null;
  if (!d || typeof d !== "object" || d.setId !== set.id || typeof d.value !== "string" || d.value.length > MAX_TEXT ||
      typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const mode = discoveryModeNow(discoveryStatus(set, state, today));
  // `reviews` belongs to the run the draft was started in: a draft left behind by a run already saved is refused.
  if (!mode || d.mode !== mode || d.reviews !== (state.cards[set.id]?.reviews ?? 0)) return null;
  const session = replayInput(set, mode, d.events);
  if (!session || session.phase === "done" || d.events.length === 0) return null;
  return { draft: { ...d, events: d.events.map(e => ({ ...e })) }, session };
}
