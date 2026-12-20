/**
 * Photo as a YKI situation (methods information-gap-decisions, task-based, yki-constructive-alignment; research #27
 * COG-01; UX #20 UIO-02 answer first). A real photo holds a fact the learner needs for a decision — a sign, a number, a
 * note on a machine — and the task text does not say it:
 *
 *   notice       role + photo + a Finnish question only the photo answers (three options) → first answer frozen, scored
 *   evidence     where on the photo the answer is (Finnish + Ukrainian), only after the answer
 *   task         a YKI-style message with three content points; the photo stays in view; own text → ungraded
 *   check        the learner ticks which of the three points the own text covers (a self-report, no score)
 *   model        a model message, only now, beside the own text
 *   consequence  the situation changes (a reply, a new condition); no photo, no model → own short reply, ungraded
 *   done
 *
 * The photo's facts are real; the people and the replies are invented and the screen says it is a practice situation.
 * Nothing here is an EXAM item or a YKI grade. Content: learning/exercises/a1/image-led/photo-situations-v1.json.
 */
import { addDiagnostic, keepFirstAttempts, type DiagnosticEvidence, type LearnerState } from "./learner.ts";

export interface PhotoSituation {
  id: string; image_id: string; level: string; title_uk: string; role_uk: string;
  /** The text a sighted learner reads on the photo, as text (screen readers; WCAG 1.1.1): every sign the question needs,
   *  transcribed without picking the answer. */
  photo_text_fi: string;
  notice: { question_fi: string; options_fi: string[]; correct_index: number; evidence_fi: string; evidence_uk: string };
  task: { prompt_fi: string; points_uk: string[]; model_fi: string };
  consequence: { change_fi: string; change_uk: string; prompt_fi: string };
  quality_status: string; is_official_exam: boolean;
}
const PHASES = ["notice", "evidence", "task", "check", "model", "consequence", "done"] as const;
export type SituationPhase = typeof PHASES[number];
export interface SituationSession {
  id: string; phase: SituationPhase;
  /** The first answer to the photo question (index into options_fi); frozen once given. */
  choice: number | null;
  text: string; covered: number[]; reply: string;
}
export type SituationEvent =
  | { type: "CHOOSE"; index: number } | { type: "CONTINUE" } | { type: "SUBMIT_TASK"; text: string }
  | { type: "CHECK"; covered: number[] } | { type: "SUBMIT_REPLY"; text: string };

export const SITUATION_MIN_CHARS = 20;
export const SITUATION_MAX_CHARS = 1600;
export class SituationError extends Error {
  constructor(public readonly code: "NOT_ALLOWED" | "TOO_SHORT", m: string) { super(m); this.name = "SituationError"; }
}

const cyrillic = /\p{Script=Cyrillic}/u;
const fi = (v: unknown) => typeof v === "string" && v.trim() === v && v !== "" && !cyrillic.test(v);
const uk = (v: unknown) => typeof v === "string" && v.trim() === v && cyrillic.test(v);

/** Fail closed: three distinct options with one key, three points, a model, a change; Finnish fields hold no Cyrillic. */
export function validatePhotoSituation(x: unknown): x is PhotoSituation {
  const s = x as PhotoSituation;
  if (!s || typeof s !== "object" || !/^ps-[a-z\d-]{1,80}$/.test(String(s.id)) || `ps-${s.image_id}` !== s.id ||
      s.is_official_exam !== false || typeof s.quality_status !== "string" || !/^(A1\.3|A2\.[12]|B1\.[12]|B2\.1)$/.test(String(s.level)) ||
      !uk(s.title_uk) || !uk(s.role_uk) || !s.notice || !s.task || !s.consequence) return false;
  const n = s.notice, t = s.task, c = s.consequence;
  return fi(s.photo_text_fi) && photoTextAnswers(s) && fi(n.question_fi) && Array.isArray(n.options_fi) && n.options_fi.length === 3 && n.options_fi.every(fi) &&
    new Set(n.options_fi).size === 3 && Number.isInteger(n.correct_index) && n.correct_index >= 0 && n.correct_index < 3 &&
    fi(n.evidence_fi) && uk(n.evidence_uk) &&
    fi(t.prompt_fi) && Array.isArray(t.points_uk) && t.points_uk.length === 3 && t.points_uk.every(uk) &&
    fi(t.model_fi) && t.model_fi.length >= 120 && t.model_fi !== t.prompt_fi &&
    fi(c.change_fi) && uk(c.change_uk) && fi(c.prompt_fi);
}

const QUOTE = /«([^«»]+)»/gu;
const hasWord = (text: string, w: string) => new RegExp(`(?<![\\p{L}\\d])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\d])`, "iu").test(text);
/**
 * The question can be answered from the photo's text alone (a learner who cannot see the photo must not guess a frozen
 * first answer): a question with «EI» names the two options on the photo and not the key; any other one has its key in
 * the text, or every sign its evidence quotes.
 */
export function photoTextAnswers(s: Pick<PhotoSituation, "photo_text_fi" | "notice">): boolean {
  const n = s.notice, key = n.options_fi[n.correct_index], text = s.photo_text_fi;
  if (typeof key !== "string" || typeof text !== "string") return false;
  if (/\bEI\b/.test(n.question_fi)) return !hasWord(text, key) && n.options_fi.every((o, i) => i === n.correct_index || hasWord(text, o));
  const quotes = [...n.evidence_fi.matchAll(QUOTE)].map(m => m[1]!);
  return hasWord(text, key) || (quotes.length > 0 && quotes.every(q => text.includes(q)));
}

export function startSituation(s: PhotoSituation): SituationSession {
  if (!validatePhotoSituation(s)) throw new TypeError("Invalid photo situation");
  return { id: s.id, phase: "notice", choice: null, text: "", covered: [], reply: "" };
}

const own = (t: string, min: number) => {
  const v = t.trim();
  if (v.length < min) throw new SituationError("TOO_SHORT", `At least ${min} characters`);
  return v.slice(0, SITUATION_MAX_CHARS);
};

export function advanceSituation(s: SituationSession, item: PhotoSituation, e: SituationEvent): SituationSession {
  if (item.id !== s.id) throw new TypeError("Situation mismatch");
  const no = (): never => { throw new SituationError("NOT_ALLOWED", `${e.type} not allowed in ${s.phase}`); };
  switch (e.type) {
    case "CHOOSE":
      return s.phase === "notice" && Number.isInteger(e.index) && e.index >= 0 && e.index < 3 ? { ...s, choice: e.index, phase: "evidence" } : no();
    case "CONTINUE":
      return s.phase === "evidence" ? { ...s, phase: "task" } : s.phase === "model" ? { ...s, phase: "consequence" } : no();
    case "SUBMIT_TASK":
      return s.phase === "task" ? { ...s, text: own(e.text, SITUATION_MIN_CHARS), phase: "check" } : no();
    case "CHECK": {
      if (s.phase !== "check" || !Array.isArray(e.covered)) return no();
      const covered = [...new Set(e.covered)].filter(i => Number.isInteger(i) && i >= 0 && i < item.task.points_uk.length).sort((a, b) => a - b);
      return { ...s, covered, phase: "model" };
    }
    case "SUBMIT_REPLY":
      return s.phase === "consequence" ? { ...s, reply: own(e.text, 2), phase: "done" } : no();
  }
}

/**
 * What the screen may show in each phase: the photo until the situation changes; the evidence after the first answer;
 * the model only after the own text and its self-check; the changed situation without photo or model.
 */
export function situationView(s: SituationSession, item: PhotoSituation) {
  return {
    showPhoto: PHASES.indexOf(s.phase) <= PHASES.indexOf("model"),
    question: s.phase === "notice" || s.phase === "evidence" ? item.notice : null,
    evidence: s.phase === "evidence" ? { fi: item.notice.evidence_fi, uk: item.notice.evidence_uk, correct: s.choice === item.notice.correct_index } : null,
    task: s.phase === "task" || s.phase === "check" || s.phase === "model" ? item.task.prompt_fi : null,
    points: s.phase === "check" || s.phase === "model" ? item.task.points_uk : null,
    model: s.phase === "model" ? item.task.model_fi : null,
    change: s.phase === "consequence" ? item.consequence : null,
  };
}

/** The evidence of a finished situation: the photo answer scored once (a repeat is practice), both texts ungraded. */
export function situationEvidence(s: SituationSession, item: PhotoSituation): DiagnosticEvidence[] {
  if (s.phase !== "done" || s.choice === null) throw new SituationError("NOT_ALLOWED", "Not finished");
  const n = item.task.points_uk.length;
  return [
    { skill: "reading", taskId: `${item.id}-notice`, status: "scored", correct: s.choice === item.notice.correct_index,
      response: item.notice.options_fi[s.choice]! },
    { skill: "writing", taskId: `${item.id}-task`, status: "ungraded",
      response: `[photo situation, own message before any model; points covered by own check: ${s.covered.length}/${n}] ${s.text}` },
    { skill: "writing", taskId: `${item.id}-transfer`, status: "ungraded", response: `[changed situation, no photo or model] ${s.reply}` },
  ];
}

/** The evidence as it is saved: a photo question answered before counts as practice, not a second first attempt. */
export const situationEvidenceToSave = (state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">, s: SituationSession, item: PhotoSituation) =>
  keepFirstAttempts(state, situationEvidence(s, item));

/** The learner state after a finished situation: its evidence added (state before the save decides first vs repeat). */
export function completeSituation(state: LearnerState, s: SituationSession, item: PhotoSituation, now: Date = new Date()): LearnerState {
  let next = state;
  for (const ev of situationEvidenceToSave(state, s, item)) next = addDiagnostic(next, ev, now);
  return next;
}

/** An unfinished run kept on this device: its steps, replayed on restore (the first answer stays as it was). */
export interface SituationDraft { id: string; events: SituationEvent[]; value: string; savedAt: string }
const EVENTS = ["CHOOSE", "CONTINUE", "SUBMIT_TASK", "CHECK"];
export function replaySituation(item: PhotoSituation, events: unknown): SituationSession | null {
  if (!Array.isArray(events) || events.length > 6) return null;
  try {
    let s = startSituation(item);
    for (const e of events) {
      if (!e || typeof e !== "object" || !EVENTS.includes(String((e as SituationEvent).type))) return null;
      s = advanceSituation(s, item, e as SituationEvent);
    }
    return s;
  } catch { return null; }
}
export function situationDraft(item: PhotoSituation, events: SituationEvent[], value: string, now: Date = new Date()): SituationDraft | null {
  const s = replaySituation(item, events);
  if (!s || s.phase === "done" || (events.length === 0 && !value.trim())) return null;
  return { id: item.id, events: events.map(e => ({ ...e })), value: value.slice(0, SITUATION_MAX_CHARS), savedAt: now.toISOString() };
}
/**
 * Restore a kept run; refused when malformed, or when this situation was finished after the draft was kept (a save
 * whose draft could not be cleared must not be finished a second time).
 */
export function restoreSituationDraft(raw: unknown, item: PhotoSituation, state: Pick<LearnerState, "diagnostics">):
  { draft: SituationDraft; session: SituationSession } | null {
  const d = raw as SituationDraft | null;
  if (!d || typeof d !== "object" || d.id !== item.id || typeof d.value !== "string" || d.value.length > SITUATION_MAX_CHARS ||
      typeof d.savedAt !== "string" || !Number.isFinite(Date.parse(d.savedAt))) return null;
  const finished = (state.diagnostics ?? []).some(x => x.taskId === `${item.id}-transfer` && Date.parse(x.completedAt) >= Date.parse(d.savedAt));
  if (finished) return null;
  const session = replaySituation(item, d.events);
  if (!session || session.phase === "done") return null;
  return { draft: { ...d, events: d.events.map(e => ({ ...e })) }, session };
}

/** Situations the learner has finished at least once (their changed-situation reply is known). */
export const situationDone = (item: Pick<PhotoSituation, "id">, known: ReadonlySet<string>) => known.has(`${item.id}-transfer`);
