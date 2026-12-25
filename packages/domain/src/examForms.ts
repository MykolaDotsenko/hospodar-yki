/**
 * EXAM practice forms v2 (TZ-EXAM-06/15, EXAM-PILLAR-02): forms built from an EXAM-ONLY item bank, so that together they
 * can cover all 13 task families of research/yki/yki-official-patterns-v2.json and the nine topics T01–T09.
 *
 *  - the bank is its own file (learning/exercises/b1/exam-patterns/practice-forms-v2.json); no LEARN module may load it,
 *    so an exam item can never meet the learner in LEARN (apps/web/src/content/examForms.test.ts guards the imports);
 *  - a form may have several blocks per skill (three writing tasks, four speaking parts); blocks are ordered by skill, so
 *    the parts of the attempt stay contiguous: reading → listening → writing → speaking;
 *  - a task family is DERIVED from what the item is (skill + question type, or the stored kind of a writing / speaking
 *    task) — a form never declares the families it covers;
 *  - listening may ask true/false and open questions; an open answer is never scored (as in reading);
 *  - a speaking dialogue or a set of situations is several turns, each its own item under one shared source;
 *  - an opinion task (to write or to speak) may offer a second topic: the task then asks to choose one of the two, as the
 *    practice tests of the Finnish National Agency for Education do; both possible answers stand in the results.
 *
 * Practice only: original items, synthetic audio named as such, no official timing, no YKI grade.
 */
import type { ExamItem, ExamSkill } from "./exam.ts";
import type { FamilyMappingRow } from "./examCoverage.ts";

export type BankQuestionType = "single_choice" | "true_false" | "open";
export interface BankQuestion {
  id: string; type: BankQuestionType; prompt_fi?: string; statement_fi?: string; options_fi?: string[]; correct_index?: number;
  answer?: boolean; model_answer_fi?: string;
  /** Full sets keep the review note with its question; the older bank has its own file (answer-review-v1.json). */
  evidence_fi?: string; why_uk?: string;
}
/** `aimed_at`: the level the author wrote for. It is not a measured difficulty and is never shown as one. */
export interface BankReading { id: string; title_fi: string; text_fi: string; questions: BankQuestion[]; aimed_at?: "B1" | "B2"; genre?: string }
export interface BankListening {
  id: string; title_fi: string; path: string; synthetic_audio: boolean; duration_seconds?: number; segments_fi: string[];
  questions: BankQuestion[]; aimed_at?: "B1" | "B2"; genre?: string;
  /** Who says each segment, when two people talk. */
  speakers?: ("A" | "B")[];
}
export const WRITING_KINDS = ["message", "formal", "opinion"] as const;
export const SPEAKING_KINDS = ["narrative", "dialogue", "situations", "opinion"] as const;
/** `model_answer_fi`: one possible answer, shown after the attempt beside the learner's own; never a key. */
export interface BankTopic { title_fi?: string; prompt_fi: string; model_answer_fi?: string }
export interface BankWriting { id: string; kind: typeof WRITING_KINDS[number]; prompt_fi: string; required_points_fi: string[]; model_answer_fi?: string;
  /** Topic B of an opinion task; `prompt_fi` is then topic A and the required points fit both. */
  alternative?: BankTopic }
/**
 * One speaking part. `turns` (dialogue, situations): each turn is recorded on its own; without turns the part is one answer.
 * A dialogue turn with `line_fi` is heard, not read: `prompt_fi` then says only what the learner has to do.
 * A situation with a `path` and no `line_fi` is read on the screen and then heard: the recording says `prompt_fi` itself.
 * `answer_seconds`: how long this answer may be in a run like the test day.
 */
export interface BankSpeakingTurn {
  id: string; prompt_fi: string; model_answer_fi?: string;
  line_fi?: string; path?: string; duration_seconds?: number; synthetic_audio?: boolean; answer_seconds?: number;
}
export interface BankSpeaking {
  id: string; kind: typeof SPEAKING_KINDS[number]; title_fi: string; prompt_fi: string; required_points_fi?: string[];
  turns?: BankSpeakingTurn[]; model_answer_fi?: string;
  /** Topic B of an opinion task; `prompt_fi` is then topic A and the required points fit both. */
  alternative?: BankTopic;
  /** Which of the two voice variants of the bank's recordings speaks the partner's lines (for the renderer). */
  partner_voice?: "A" | "B";
}
export interface ExamBank { reading: BankReading[]; listening: BankListening[]; writing: BankWriting[]; speaking: BankSpeaking[] }
export interface ExamFormBlock { skill: ExamSkill; item_id: string; question_ids?: string[] }
export interface ExamForm { id: string; title_uk: string; skill_blocks: ExamFormBlock[]; topic_ids?: string[]; function_ids?: string[] }

const SKILL_ORDER: readonly ExamSkill[] = ["reading", "listening", "writing", "speaking"];
const QUESTION_FAMILY: Record<"reading" | "listening", Record<BankQuestionType, string>> = {
  reading: { single_choice: "READING_MCQ", true_false: "READING_TF", open: "READING_OPEN" },
  listening: { single_choice: "LISTENING_MCQ", true_false: "LISTENING_TF", open: "LISTENING_OPEN" },
};
const WRITING_FAMILY: Record<BankWriting["kind"], string> = { message: "WRITING_MESSAGE", formal: "WRITING_FORMAL", opinion: "WRITING_OPINION" };
const SPEAKING_FAMILY: Record<BankSpeaking["kind"], string> = {
  narrative: "SPEAKING_NARRATIVE", dialogue: "SPEAKING_DIALOGUE", situations: "SPEAKING_SITUATIONS", opinion: "SPEAKING_OPINION",
};

/** The line above two topics, in the language of the attempt. */
export const TOPIC_CHOICE_FI = Object.freeze({ writing: "Valitse toinen aiheista (A tai B) ja kirjoita siitä.", speaking: "Valitse toinen aiheista (A tai B) ja kerro siitä mielipiteesi." });
/** The task as the learner reads it: one topic as it is, two topics under the line that asks to choose. */
export const topicPrompt = (skill: "writing" | "speaking", unit: { prompt_fi: string; alternative?: BankTopic }): string =>
  unit.alternative ? `${TOPIC_CHOICE_FI[skill]}\n\nA. ${unit.prompt_fi}\n\nB. ${unit.alternative.prompt_fi}` : unit.prompt_fi;
const soundOf = (t: BankSpeakingTurn) => ({ path: t.path!, seconds: t.duration_seconds ?? 0, origin: t.synthetic_audio === false ? "human" as const : "synthetic" as const });

function questionItem(skill: "reading" | "listening", unit: BankReading | BankListening, q: BankQuestion): ExamItem {
  const kind = q.type === "single_choice" ? "choice" : q.type === "true_false" ? "boolean" : "text";
  const prompt = q.type === "true_false" ? q.statement_fi : q.prompt_fi;
  if (typeof prompt !== "string" || !prompt.trim()) throw new Error(`Question ${q.id} has no prompt`);
  const base: ExamItem = { id: q.id, skill, kind, sourceId: unit.id, heading: unit.title_fi, prompt };
  if (skill === "reading") base.passage = (unit as BankReading).text_fi;
  else { base.audioPath = (unit as BankListening).path; base.audioOrigin = (unit as BankListening).synthetic_audio ? "synthetic" : "human"; }
  if (kind === "choice") {
    if (!Array.isArray(q.options_fi) || typeof q.correct_index !== "number") throw new Error(`Choice ${q.id} has no options or key`);
    base.options = q.options_fi; base.correct = q.correct_index;
  }
  if (kind === "boolean") { base.options = ["Oikein", "Väärin"]; base.correct = q.answer === true ? "true" : "false"; }
  return base;
}

/** The attempt's items of a v2 form, in exam order. Throws on anything the bank does not hold: a broken form is not offered. */
export function buildFormItems(form: ExamForm, bank: ExamBank): ExamItem[] {
  if (!form || !Array.isArray(form.skill_blocks) || form.skill_blocks.length === 0) throw new Error("A form needs skill blocks");
  for (const s of SKILL_ORDER) if (!form.skill_blocks.some(b => b.skill === s)) throw new Error(`Form ${form.id} has no ${s} block`);
  const items: ExamItem[] = [];
  for (const skill of SKILL_ORDER) for (const block of form.skill_blocks.filter(b => b.skill === skill)) {
    if (skill === "reading" || skill === "listening") {
      const unit = (bank[skill] as (BankReading | BankListening)[]).find(u => u.id === block.item_id);
      if (!unit) throw new Error(`Missing ${skill} source ${block.item_id}`);
      const ids = block.question_ids ?? unit.questions.map(q => q.id);
      if (ids.length === 0) throw new Error(`Block ${block.item_id} asks nothing`);
      for (const qid of ids) {
        const q = unit.questions.find(x => x.id === qid);
        if (!q) throw new Error(`Missing question ${qid}`);
        items.push(questionItem(skill, unit, q));
      }
    } else if (skill === "writing") {
      const w = bank.writing.find(x => x.id === block.item_id);
      if (!w) throw new Error(`Missing writing task ${block.item_id}`);
      items.push({ id: w.id, skill, kind: "text", sourceId: w.id, prompt: topicPrompt("writing", w), requiredPoints: w.required_points_fi ?? [], textKind: w.kind, ...(w.alternative ? { twoTopics: true } : {}) });
    } else {
      const s = bank.speaking.find(x => x.id === block.item_id);
      if (!s) throw new Error(`Missing speaking task ${block.item_id}`);
      if (s.turns?.length) for (const t of s.turns)
        items.push({ id: t.id, skill, kind: "text", sourceId: s.id, heading: s.title_fi, passage: s.prompt_fi, prompt: t.prompt_fi, requiredPoints: [], taskKind: s.kind,
          ...(t.line_fi && t.path ? { line: { text_fi: t.line_fi, ...soundOf(t) } } : t.path ? { said: soundOf(t) } : {}),
          ...(t.answer_seconds ? { answerSeconds: t.answer_seconds } : {}) });
      else items.push({ id: s.id, skill, kind: "text", sourceId: s.id, prompt: topicPrompt("speaking", s), requiredPoints: s.required_points_fi ?? [], taskKind: s.kind, ...(s.alternative ? { twoTopics: true } : {}) });
    }
  }
  if (new Set(items.map(x => x.id)).size !== items.length) throw new Error(`Duplicate item ID in form ${form.id}`);
  return items;
}

/** Family rows for `formCoverage`, derived from the bank's own structure (question type / stored kind), never declared. */
export function bankFamilyRows(bank: ExamBank): FamilyMappingRow[] {
  const rows = new Map<string, string[]>();
  const add = (family: string | undefined, id: string) => { if (family) rows.set(family, [...(rows.get(family) ?? []), id]); };
  for (const skill of ["reading", "listening"] as const) for (const u of bank[skill]) for (const q of u.questions) add(QUESTION_FAMILY[skill][q.type], q.id);
  for (const w of bank.writing) add(WRITING_FAMILY[w.kind], w.id);
  for (const s of bank.speaking) add(SPEAKING_FAMILY[s.kind], s.id);
  return [...rows].map(([pattern_id, example_internal_ids]) => ({ pattern_id, example_internal_ids }));
}

/** The ids a form's coverage is computed from: its blocks' units plus the questions it really asks (all, when none are named). */
export function formCoverageBlocks(form: ExamForm, bank: ExamBank): { item_id: string; question_ids: string[] }[] {
  return form.skill_blocks.map(b => {
    if (b.skill !== "reading" && b.skill !== "listening") return { item_id: b.item_id, question_ids: [] };
    const unit = (bank[b.skill] as (BankReading | BankListening)[]).find(u => u.id === b.item_id);
    return { item_id: b.item_id, question_ids: b.question_ids ?? unit?.questions.map(q => q.id) ?? [] };
  });
}

/** The authored example answer of an open reading / listening question of the bank (never a grade), or null. */
export function bankExampleAnswer(bank: ExamBank, itemId: string): string | null {
  for (const u of [...bank.reading, ...bank.listening]) {
    const q = u.questions.find(x => x.id === itemId);
    if (q) return q.type === "open" && typeof q.model_answer_fi === "string" && q.model_answer_fi.trim() ? q.model_answer_fi.trim() : null;
  }
  return null;
}

/** One possible answer to a writing or speaking task (a turn has its own), or null. For the time after the attempt. */
export function bankModelAnswer(bank: ExamBank, itemId: string): string | null {
  const found = bank.writing.find(w => w.id === itemId) ?? bank.speaking.find(s => s.id === itemId && !s.turns?.length)
    ?? bank.speaking.flatMap(s => s.turns ?? []).find(t => t.id === itemId);
  return found?.model_answer_fi?.trim() || null;
}

/** Every possible answer of a task: one, or one for each of its two topics (A, then B). */
export function bankModelAnswers(bank: ExamBank, itemId: string): string[] {
  const unit = bank.writing.find(w => w.id === itemId) ?? bank.speaking.find(s => s.id === itemId && !s.turns?.length);
  const all = unit ? [unit.model_answer_fi, unit.alternative?.model_answer_fi] : [bank.speaking.flatMap(s => s.turns ?? []).find(t => t.id === itemId)?.model_answer_fi];
  return all.map(a => a?.trim() ?? "").filter(Boolean);
}

const AUDIO_PATH = /^assets\/audio\/[a-z0-9/_-]+\.ogg$/;
const text = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
/**
 * Structural defects of a bank and its forms (empty = usable). It cannot judge the Finnish; it catches what would mislead
 * or break an attempt: a key outside its options, a keyed option repeated, an open question with no example answer,
 * a recording without a script, an id used twice, a form block that points nowhere.
 */
export function inspectExamBank(bank: ExamBank, forms: readonly ExamForm[], taxonomy: { topics: readonly string[]; functions: readonly string[] }): string[] {
  const errors: string[] = [];
  const ids: string[] = [];
  const questions = (skill: "reading" | "listening", u: BankReading | BankListening) => {
    if (!Array.isArray(u.questions) || u.questions.length === 0) errors.push(`${u.id}: no questions`);
    for (const q of u.questions ?? []) {
      ids.push(q.id);
      if (!(q.type in QUESTION_FAMILY[skill])) { errors.push(`${q.id}: unknown question type`); continue; }
      if (q.type === "single_choice") {
        if (!text(q.prompt_fi)) errors.push(`${q.id}: no prompt`);
        const o = q.options_fi;
        if (!Array.isArray(o) || o.length !== 3 || !o.every(text)) errors.push(`${q.id}: a choice needs exactly three options`);
        else if (new Set(o.map(x => x.trim().toLowerCase())).size !== 3) errors.push(`${q.id}: repeated option`);
        if (!Number.isInteger(q.correct_index) || (q.correct_index as number) < 0 || (q.correct_index as number) > 2) errors.push(`${q.id}: key outside the options`);
      } else if (q.type === "true_false") {
        if (!text(q.statement_fi)) errors.push(`${q.id}: no statement`);
        if (typeof q.answer !== "boolean") errors.push(`${q.id}: true/false needs a boolean key`);
      } else {
        if (!text(q.prompt_fi)) errors.push(`${q.id}: no prompt`);
        if (!text(q.model_answer_fi)) errors.push(`${q.id}: an open question needs an example answer for the results`);
      }
    }
  };
  for (const r of bank.reading) { ids.push(r.id); if (!text(r.title_fi) || !text(r.text_fi)) errors.push(`${r.id}: no title or text`); questions("reading", r); }
  for (const l of bank.listening) {
    ids.push(l.id);
    if (!text(l.title_fi)) errors.push(`${l.id}: no title`);
    if (!text(l.path) || !AUDIO_PATH.test(l.path)) errors.push(`${l.id}: recording path is not a repository OGG`);
    if (typeof l.synthetic_audio !== "boolean") errors.push(`${l.id}: must say whether the voice is synthetic`);
    if (!Array.isArray(l.segments_fi) || l.segments_fi.length === 0 || !l.segments_fi.every(text)) errors.push(`${l.id}: no script`);
    if (l.speakers && l.speakers.length !== l.segments_fi?.length) errors.push(`${l.id}: every segment needs its speaker`);
    questions("listening", l);
  }
  for (const w of bank.writing) {
    ids.push(w.id);
    if (!(WRITING_KINDS as readonly string[]).includes(w.kind)) errors.push(`${w.id}: unknown writing kind`);
    if (!text(w.prompt_fi)) errors.push(`${w.id}: no prompt`);
    if (!Array.isArray(w.required_points_fi) || w.required_points_fi.length < 2 || !w.required_points_fi.every(text)) errors.push(`${w.id}: a writing task names at least two required points`);
    if (w.alternative && (w.kind !== "opinion" || !text(w.alternative.prompt_fi) || w.alternative.prompt_fi.trim() === w.prompt_fi.trim())) errors.push(`${w.id}: a second topic belongs to an opinion task and differs from the first`);
  }
  for (const s of bank.speaking) {
    ids.push(s.id);
    if (!(SPEAKING_KINDS as readonly string[]).includes(s.kind)) errors.push(`${s.id}: unknown speaking kind`);
    if (!text(s.title_fi) || !text(s.prompt_fi)) errors.push(`${s.id}: no title or prompt`);
    const multi = s.kind === "dialogue" || s.kind === "situations";
    if (multi && (!Array.isArray(s.turns) || s.turns.length < 3)) errors.push(`${s.id}: a ${s.kind} part needs at least three turns`);
    if (!multi && s.turns?.length) errors.push(`${s.id}: a ${s.kind} part is one answer, not turns`);
    if (s.alternative && (s.kind !== "opinion" || !text(s.alternative.prompt_fi) || s.alternative.prompt_fi.trim() === s.prompt_fi.trim())) errors.push(`${s.id}: a second topic belongs to an opinion task and differs from the first`);
    const heard = (s.turns ?? []).filter(t => t.line_fi !== undefined || t.path !== undefined);
    if (heard.length > 0 && (!multi || heard.length !== s.turns!.length)) errors.push(`${s.id}: every turn of a conversation or of a set of situations is heard, or none`);
    if (heard.some(t => (t.line_fi !== undefined) !== (s.kind === "dialogue"))) errors.push(`${s.id}: a partner's line belongs to a conversation; a situation is heard in its own words`);
    for (const t of s.turns ?? []) if (t.answer_seconds !== undefined && !(Number.isInteger(t.answer_seconds) && t.answer_seconds >= 5 && t.answer_seconds <= 60)) errors.push(`${t.id}: answer time out of range`);
    for (const t of heard) {
      if ((s.kind === "dialogue" && !text(t.line_fi)) || !text(t.path) || !AUDIO_PATH.test(t.path)) errors.push(`${t.id}: a heard line needs its words and its recording`);
      if (typeof t.synthetic_audio !== "boolean") errors.push(`${t.id}: must say whether the voice is synthetic`);
      if (!(typeof t.duration_seconds === "number" && t.duration_seconds > 0)) errors.push(`${t.id}: no measured length`);
    }
    for (const t of s.turns ?? []) { ids.push(t.id); if (!text(t.prompt_fi)) errors.push(`${t.id}: no prompt`); }
  }
  const seen = new Set<string>();
  for (const id of ids) { if (!text(id)) errors.push("empty id"); else if (seen.has(id)) errors.push(`${id}: id used twice`); seen.add(id); }

  const formIds = new Set<string>();
  const used = new Map<string, string>();
  for (const f of forms) {
    if (formIds.has(f.id)) errors.push(`${f.id}: form id used twice`);
    formIds.add(f.id);
    if (!text(f.title_uk)) errors.push(`${f.id}: no title`);
    try { buildFormItems(f, bank); } catch (e) { errors.push(`${f.id}: ${(e as Error).message}`); }
    if (!f.topic_ids?.length || !f.topic_ids.every(t => taxonomy.topics.includes(t))) errors.push(`${f.id}: topics missing or unknown`);
    if (!f.function_ids?.length || !f.function_ids.every(x => taxonomy.functions.includes(x))) errors.push(`${f.id}: functions missing or unknown`);
    // An item belongs to one form: seeing it in a second form would make that attempt a repeat, not a fresh rehearsal.
    for (const b of f.skill_blocks ?? []) {
      const other = used.get(b.item_id);
      if (other && other !== f.id) errors.push(`${b.item_id}: used by ${other} and ${f.id}`);
      used.set(b.item_id, f.id);
    }
  }
  for (const u of [...bank.reading, ...bank.listening, ...bank.writing, ...bank.speaking]) if (!used.has(u.id)) errors.push(`${u.id}: in the bank but in no form`);
  return errors;
}
