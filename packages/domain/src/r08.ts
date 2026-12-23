/**
 * R03/R08 meaning → form mission (TS port of app/r08-grammar-core.mjs, parity-tested).
 * research/pedagogy/30 (M01…M09) and /34: a wrong Finnish form can hide different mechanisms —
 * case meaning (M01), stem change (M02), object case (M03), valency/rektio (M04). The learner
 * first decides the MEANING, then produces the FORM; both first answers are kept separately.
 * Wrong forms get a cause ONLY when an editor listed that exact form (never regex guessing).
 *
 * Phase order (DEC-02, 03.11.2026 — canonical, same as cloze MVP-04/COLOR-02): a form that does
 * not match the key goes to `repair` FIRST (cause shown, key hidden); the key appears only in
 * `feedback` afterwards. This intentionally differs from the order in app/r08-grammar-core.mjs;
 * first-attempt evidence (meaning, form, error family) stays identical to the reference.
 *
 * Learner use requires an item cleared for learners: `approved_S2` in the stored schema or a valid language-editor check
 * (owner decision 20.12.2026). `reviewerPreview` lets a reviewer walk any draft
 * in the real UI; such sessions are marked and are never learner evidence.
 */
import { isEditorCheckedItem } from "./release.ts";

export const R08_CHOICES = ["location", "toward", "from", "negated_object", "completed_object", "valency", "change_state"] as const;
export type R08Choice = typeof R08_CHOICES[number];
export type R08ErrorFamily = "case_selection" | "stem_allomorphy" | "valency" | "object_boundedness";
export type R08Focus = "case_choice" | "stem_change" | "valency" | "object_case";

export interface R08Task {
  id: string; mode: "LEARN"; examOnly?: boolean; heldOut?: boolean; origin: "original_draft";
  review_status: "editorial_draft_pending_S2_review" | "approved_S2"; answerKeyReviewed: boolean;
  prompt_fi: string; lemma_fi: string; semantic_question_uk: string;
  semantic_relation: R08Choice; semantic_options: R08Choice[];
  answer_fi: string; accepted_alternatives_fi: string[]; transfer_prompt_fi: string; explanation_uk: string;
  learning_focus: R08Focus; stem_transparency: "transparent" | "semitransparent";
  known_wrong_forms?: Array<{ form: string; error_family: R08ErrorFamily }>;
  meaning_hint_uk?: string; form_hint_uk?: string; stem_visual_after_answer?: string; level?: string;
  /** Only on a later new sentence of the task (r08Returns.ts): its number, the word's meaning and the whole sentence in Ukrainian. */
  sentence_n?: number; lemma_uk?: string; translation_uk?: string;
}
export type R08Phase = "meaning" | "form" | "repair" | "feedback" | "transfer" | "done";
export interface R08Session {
  version: 1; taskId: string; phase: R08Phase; preview: boolean;
  supportUsed: Array<"meaning" | "form">;
  firstMeaning: { choice: R08Choice; independent: boolean; correct: boolean | null } | null;
  firstForm: { answer: string; independent: boolean; correct: boolean | null } | null;
  formEvidence: "formative_independent_objective_only" | "supported_ungraded" | null;
  feedback: { meaningCorrect: boolean | null; formCorrect: boolean | null; editorialErrorFamily: R08ErrorFamily | "unclassified" | null } | null;
  repair: { answer: string; matchesKey: boolean; status: "guided_ungraded" } | { skipped: true; status: "guided_ungraded" } | null;
  transfer: { answer: string; status: "ungraded_new_context"; independent: true } | null;
}
export type R08Event =
  | { type: "REQUEST_HELP"; kind: "meaning" | "form" }
  | { type: "CHOOSE_MEANING"; choice: R08Choice }
  | { type: "SUBMIT_FORM"; answer: string }
  | { type: "SUBMIT_REPAIR"; answer: string }
  | { type: "SKIP_REPAIR" }
  | { type: "CONTINUE" }
  | { type: "SUBMIT_TRANSFER"; answer: string };

const MAX_TEXT = 1600;
const EVIDENCE = "formative_independent_objective_only" as const;
const str = (x: unknown) => String(x ?? "").normalize("NFC").trim();
const norm = (x: unknown) => str(x).replace(/\s+/gu, " ").toLocaleLowerCase("fi-FI");
const safe = (x: unknown) => str(x).slice(0, MAX_TEXT);
const FOCI = ["case_choice", "stem_change", "valency", "object_case"];
const FAMILIES = ["case_selection", "stem_allomorphy", "valency", "object_boundedness"];

export function validateR08Task(task: unknown, { requireApproved = false } = {}): task is R08Task {
  const t = task as R08Task;
  if (!t || typeof t !== "object" || !/^r08-g-\d{3}$/.test(t.id || "") ||
    t.mode !== "LEARN" || t.examOnly === true || t.heldOut === true ||
    t.origin !== "original_draft" || !["editorial_draft_pending_S2_review", "approved_S2"].includes(t.review_status) ||
    (requireApproved && t.review_status !== "approved_S2" && !isEditorCheckedItem(t)) ||
    t.answerKeyReviewed !== (t.review_status === "approved_S2") ||
    typeof t.prompt_fi !== "string" || !t.prompt_fi.includes("___") ||
    typeof t.lemma_fi !== "string" || !str(t.lemma_fi) ||
    typeof t.semantic_question_uk !== "string" || !str(t.semantic_question_uk) ||
    !R08_CHOICES.includes(t.semantic_relation) || !Array.isArray(t.semantic_options) ||
    t.semantic_options.length < 2 || new Set(t.semantic_options).size !== t.semantic_options.length ||
    !t.semantic_options.every(x => R08_CHOICES.includes(x)) || !t.semantic_options.includes(t.semantic_relation) ||
    typeof t.answer_fi !== "string" || !str(t.answer_fi) || !Array.isArray(t.accepted_alternatives_fi) ||
    !t.accepted_alternatives_fi.every(x => typeof x === "string" && !!str(x) && norm(x) !== norm(t.answer_fi)) ||
    new Set(t.accepted_alternatives_fi.map(norm)).size !== t.accepted_alternatives_fi.length ||
    typeof t.transfer_prompt_fi !== "string" || !str(t.transfer_prompt_fi) || t.transfer_prompt_fi === t.prompt_fi ||
    typeof t.explanation_uk !== "string" || !str(t.explanation_uk) ||
    !FOCI.includes(t.learning_focus) || !["transparent", "semitransparent"].includes(t.stem_transparency) ||
    (t.known_wrong_forms !== undefined && (!Array.isArray(t.known_wrong_forms) ||
      !t.known_wrong_forms.every(x => x && typeof x.form === "string" && x.form.trim() && x.form !== t.answer_fi &&
        FAMILIES.includes(x.error_family))))) return false;
  return true;
}

export function createR08Trial(task: R08Task, { reviewerPreview = false }: { reviewerPreview?: boolean } = {}): R08Session {
  if (!validateR08Task(task, { requireApproved: !reviewerPreview }))
    throw new TypeError(reviewerPreview ? "Invalid R08 task" : "R08 requires a checked, original, LEARN-only task");
  return Object.freeze({ version: 1, taskId: task.id, phase: "meaning", preview: reviewerPreview, supportUsed: [],
    firstMeaning: null, firstForm: null, formEvidence: null, feedback: null, repair: null, transfer: null });
}
function ensure(s: R08Session, task: R08Task) {
  if (!s || s.version !== 1 || s.taskId !== task?.id || !validateR08Task(task, { requireApproved: !s.preview }))
    throw new TypeError("Invalid R08 trial/task");
}
const frozen = (s: R08Session): R08Session => Object.freeze({ ...s, supportUsed: [...s.supportUsed] });

export function advanceR08(session: R08Session, task: R08Task, event: R08Event): R08Session {
  ensure(session, task);
  const s: R08Session = { ...session, supportUsed: [...session.supportUsed] };
  if (event.type === "REQUEST_HELP" && (s.phase === "meaning" || s.phase === "form")) {
    if (!["meaning", "form"].includes(event.kind)) throw new TypeError("Unknown help");
    if (!s.supportUsed.includes(event.kind)) s.supportUsed.push(event.kind);
    return frozen(s);
  }
  if (event.type === "CHOOSE_MEANING" && s.phase === "meaning") {
    if (!task.semantic_options.includes(event.choice)) throw new TypeError("Semantic option not available");
    const independent = s.supportUsed.length === 0;
    s.firstMeaning = { choice: event.choice, independent, correct: independent ? event.choice === task.semantic_relation : null };
    s.phase = "form"; return frozen(s);
  }
  if (event.type === "SUBMIT_FORM" && s.phase === "form") {
    const answer = safe(event.answer);
    if (!answer) throw new TypeError("R08 needs a Finnish first answer");
    const independent = s.supportUsed.length === 0;
    const accepted = [task.answer_fi, ...(task.accepted_alternatives_fi || [])];
    const correct = independent ? accepted.some(x => norm(x) === norm(answer)) : null;
    let family: R08ErrorFamily | "unclassified" | null = null;
    if (independent && correct === false)
      family = task.known_wrong_forms?.find(x => norm(x.form) === norm(answer))?.error_family || "unclassified";
    s.firstForm = { answer, independent, correct };
    s.formEvidence = independent ? EVIDENCE : "supported_ungraded";
    s.feedback = { meaningCorrect: s.firstMeaning!.correct, formCorrect: correct, editorialErrorFamily: family };
    const matches = accepted.some(x => norm(x) === norm(answer));
    s.phase = matches ? "feedback" : "repair"; return frozen(s);
  }
  if (event.type === "SUBMIT_REPAIR" && s.phase === "repair") {
    const answer = safe(event.answer);
    if (!answer) throw new TypeError("R08 needs nonempty repair");
    const matchesKey = [task.answer_fi, ...(task.accepted_alternatives_fi || [])].some(x => norm(x) === norm(answer));
    s.repair = { answer, matchesKey, status: "guided_ungraded" };
    s.phase = "feedback"; return frozen(s);
  }
  if (event.type === "SKIP_REPAIR" && s.phase === "repair") { s.repair = { skipped: true, status: "guided_ungraded" }; s.phase = "feedback"; return frozen(s); }
  if (event.type === "CONTINUE" && s.phase === "feedback") { s.phase = "transfer"; return frozen(s); }
  if (event.type === "SUBMIT_TRANSFER" && s.phase === "transfer") {
    const answer = safe(event.answer);
    if (!answer) throw new TypeError("R08 needs independent new context response");
    s.transfer = { answer, status: "ungraded_new_context", independent: true };
    s.phase = "done"; return frozen(s);
  }
  throw new TypeError("R08 event not permitted in this phase");
}

/** Only what the learner may see in each phase — keys appear in `feedback` only. */
export function r08View(session: R08Session, task: R08Task) {
  ensure(session, task);
  const phase = session.phase;
  if (phase === "meaning") return { phase, semanticQuestionUk: task.semantic_question_uk, options: [...task.semantic_options],
    contextFi: task.prompt_fi, supportVisible: session.supportUsed.includes("meaning") ? (task.meaning_hint_uk || null) : null, noAudioAutoplay: true } as const;
  if (phase === "form") return { phase, promptFi: task.prompt_fi, lemmaFi: task.lemma_fi,
    supportVisible: session.supportUsed.includes("form") ? (task.form_hint_uk || null) : null, noAudioAutoplay: true } as const;
  if (phase === "repair") return { phase, promptFi: task.prompt_fi, lemmaFi: task.lemma_fi, meaningRelation: task.semantic_relation,
    meaningCorrect: session.firstMeaning?.correct ?? null, errorFamily: session.feedback?.editorialErrorFamily || null, noKey: true } as const;
  if (phase === "feedback") return { phase, repair: session.repair, meaningRelation: task.semantic_relation, answerFi: task.answer_fi,
    explanationUk: task.explanation_uk, meaningCorrect: session.firstMeaning?.correct ?? null,
    formCorrect: session.firstForm?.correct ?? null, errorFamily: session.feedback?.editorialErrorFamily || null,
    evidence: session.formEvidence, stemCue: task.stem_transparency === "semitransparent" ? (task.stem_visual_after_answer || null) : null } as const;
  if (phase === "transfer") return { phase, transferPromptFi: task.transfer_prompt_fi, evidence: "ungraded_new_context", noHints: true } as const;
  return { phase, complete: true, independentForm: session.formEvidence === EVIDENCE, transferUngraded: true, noOfficialYkiGrade: true } as const;
}

/** Ukrainian labels for meaning options and editor-tagged error families (UI copy, not diagnosis). */
export const R08_CHOICE_UK: Record<R08Choice, string> = {
  location: "де? — перебування (missä?)", toward: "куди? — рух до (mihin?)", from: "звідки? — рух від (mistä?)",
  negated_object: "заперечення: «не …» (партитив)", completed_object: "дію завершено повністю (тотальний об'єкт)",
  valency: "цього вимагає дієслово (рекція)", change_state: "зміна стану: ким/чим стати",
};
export const R08_FAMILY_UK: Record<R08ErrorFamily | "unclassified", string> = {
  case_selection: "Обрано не той відмінок для цього значення (M01).",
  stem_allomorphy: "Відмінок правильний, але основа слова тут інша (M02).",
  valency: "Це дієслово вимагає іншого відмінка — рекція (M04).",
  object_boundedness: "Форма об'єкта залежить від заперечення чи завершеності дії (M03).",
  unclassified: "Цю помилку не класифіковано: порівняй свою форму з правильною.",
};

/**
 * A finished learner run as a grammar mission record (explicit-context-grammar, structured-input-grammar). The form is the
 * first answer (scored only when given without support); the MEANING decision is separate first-attempt evidence and is
 * kept in the record's form tag — `r08 <relation> m:<ok|other|help>` — so the stored V1 attempt schema does not change.
 * Self-repair stays guided and the new sentence stays ungraded. A reviewer preview or an unfinished run has no record.
 */
export function r08MissionResult(session: R08Session, task: R08Task): { taskId: string; grammarTag: string; firstAnswer: string;
  firstCorrect: boolean; secondAnswer: string; repairCorrect: boolean | null; transferText: string } {
  ensure(session, task);
  if (session.preview) throw new TypeError("A reviewer preview is never learner evidence");
  if (session.phase !== "done" || !session.firstMeaning || !session.firstForm || !session.transfer) throw new TypeError("R08 run is not finished");
  const m = session.firstMeaning.correct === null ? "help" : session.firstMeaning.correct ? "ok" : "other";
  const repair = session.repair && "answer" in session.repair ? session.repair : null;
  return {
    taskId: task.id, grammarTag: `r08 ${task.semantic_relation} m:${m}${task.sentence_n ? ` n:${task.sentence_n}` : ""}`,
    firstAnswer: session.firstForm.answer, firstCorrect: session.firstForm.correct === true,
    secondAnswer: repair?.answer ?? "", repairCorrect: repair ? repair.matchesKey : null,
    transferText: session.transfer.answer,
  };
}
const R08_TAG = /^r08 ([a-z_]+) m:(ok|other|help)(?: n:([1-9]))?$/;
/** Which sentence of the task the record is about: 0 is the task's own, 1… its later new ones (r08Returns.ts). */
export const r08SentenceOf = (grammarTag: string): number => Number(R08_TAG.exec(grammarTag)?.[3] ?? 0);
/** The meaning decision a stored R08 record carries (null: not an R08 record). */
export function r08MeaningOf(grammarTag: string): { relation: R08Choice; meaning: "ok" | "other" | "help" } | null {
  const m = R08_TAG.exec(grammarTag);
  return m && (R08_CHOICES as readonly string[]).includes(m[1]!) ? { relation: m[1] as R08Choice, meaning: m[2] as "ok" | "other" | "help" } : null;
}

/**
 * An unfinished learner run kept on this device (COG-11 pause/resume): the learner's own events, replayed through the
 * same machine on restore, so a reload continues at the same step with the first answers unchanged — it can never
 * reopen a frozen answer or skip a step. A reviewer preview, an untouched run and a finished run have no draft.
 */
export interface R08Draft { taskId: string; events: R08Event[]; value: string; savedAt: string; /** the new sentence it was written for */ n?: number }
const LEARNER_EVENTS = ["CHOOSE_MEANING", "SUBMIT_FORM", "SUBMIT_REPAIR", "SKIP_REPAIR", "CONTINUE", "SUBMIT_TRANSFER"];
export function r08Draft(task: R08Task, events: R08Event[], value: string, now: Date = new Date()): R08Draft | null {
  const s = replayR08(task, events);
  if (!s || s.preview || s.phase === "meaning" || s.phase === "done") return null;
  return { taskId: task.id, events: events.map(e => ({ ...e })), value: String(value ?? "").slice(0, MAX_TEXT), savedAt: now.toISOString(), ...(task.sentence_n ? { n: task.sentence_n } : {}) };
}
/** The session the events lead to, or null when any event is not a learner step allowed at that point. */
export function replayR08(task: R08Task, events: unknown): R08Session | null {
  if (!Array.isArray(events) || events.length > 8) return null;
  try {
    let s = createR08Trial(task);
    for (const e of events) {
      if (!e || typeof e !== "object" || !LEARNER_EVENTS.includes(String((e as R08Event).type))) return null;
      s = advanceR08(s, task, e as R08Event);
    }
    return s;
  } catch { return null; }
}
/**
 * `saved` are the learner's stored mission records: a draft written before a saved record of the same task belongs to a
 * run that was already saved (its clean-up failed) — restoring it would record the same answers twice and move the
 * review schedule without a new own attempt, so it is refused.
 */
export function restoreR08Draft(raw: unknown, task: R08Task, saved: ReadonlyArray<{ taskId: string; completedAt: string }> = []): { draft: R08Draft; session: R08Session } | null {
  const d = raw as R08Draft | null;
  if (!d || typeof d !== "object" || d.taskId !== task.id || (d.n ?? 0) !== (task.sentence_n ?? 0) || typeof d.value !== "string" || d.value.length > MAX_TEXT ||
      typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const draftAt = Date.parse(d.savedAt);
  if (saved.some(a => a.taskId === task.id && Date.parse(a.completedAt) >= draftAt)) return null;
  const session = replayR08(task, d.events);
  if (!session || session.phase === "meaning" || session.phase === "done") return null;
  return { draft: { taskId: d.taskId, events: d.events.map(e => ({ ...e })), value: d.value, savedAt: d.savedAt, ...(d.n ? { n: d.n } : {}) }, session };
}

/**
 * finnish-morph-contrast: after the key, the same word in its other meanings — only from tasks the learner has already
 * finished, so no key of an untried task is shown (answer first). `waiting` counts the untried ones, without their forms.
 */
export function r08ContrastSet(task: R08Task, tasks: readonly R08Task[], finishedIds: ReadonlySet<string>):
  { shown: Array<{ taskId: string; relation: R08Choice; promptFi: string; formFi: string }>; waiting: number } {
  const siblings = tasks.filter(t => t.id !== task.id && t.lemma_fi === task.lemma_fi && t.semantic_relation !== task.semantic_relation);
  const done = siblings.filter(t => finishedIds.has(t.id));
  return { shown: done.map(t => ({ taskId: t.id, relation: t.semantic_relation, promptFi: t.prompt_fi, formFi: t.answer_fi })), waiting: siblings.length - done.length };
}
