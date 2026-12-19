/**
 * LEARN picture mission (IV-REQ-06, SENS-02, method of learning/exercises/a1/image-led/lessons.json):
 *
 *   look      photo + Finnish prompt; learner answers unassisted first (no models, no Ukrainian gloss)
 *   support   only now: model sentences + Ukrainian gloss of the scene (learning phase only)
 *   transfer  new situation WITHOUT the photo, models or translation → independent production
 *   done      both answers saved ungraded (no automatic grade for open production)
 *
 * The photo's Finnish alt text stays on the image for screen-reader users; it is a description, not a model answer.
 *
 * A lesson may also carry a live human voice (learning/exercises/a1/audio-visual, A1.3–A2.2): the learner starts the
 * recording in `look` and may replay it in `support`; it is gone in `transfer` with the photo. A Ukrainian line says
 * what the task asks (an instruction, never a model); a self-check question and an explanatory illustration that shows
 * a solution come only with the models; an idea for trying again on a later day comes only when done — nothing is
 * scheduled or reminded.
 */
export interface PictureLesson {
  lesson_id: string; image_id: string; level: string; topic: string; skills: string[];
  initial_prompt_fi: string; scaffold_after_attempt_fi: string[]; transfer_prompt_fi: string; response_status: string;
  /** Live voice: id of an admitted human recording + what to listen for (Finnish). Both or neither. */
  audio_id?: string; listen_fi?: string;
  /** Ukrainian: how the recording relates to the photo (e.g. a phrase, not the conversation on the photo). */
  audio_relation_uk?: string;
  /** Ukrainian explanation of the first task / of the new situation (instructions, not models). */
  task_uk?: string; transfer_uk?: string;
  /** Finnish self-check question shown with the models, after the first attempt only. */
  repair_fi?: string;
  /** Finnish idea for another day, shown only when done; nothing is scheduled. */
  later_fi?: string;
  /** Illustration that shows a solution: after the first attempt only. */
  scaffold_illustration_id?: string | null;
  title_uk?: string;
}
export type PicturePhase = "look" | "support" | "transfer" | "done";
/**
 * `slower`: before the first answer the learner chose a slower speed for the live voice — help (media rules, learn-task),
 * on record before the recording slows down and named in the evidence. Absent otherwise, so a photo mission keeps its shape.
 */
export interface PictureSession { lessonId: string; phase: PicturePhase; first: string; transfer: string; slower?: true }
export type PictureEvent = { type: "SUBMIT_FIRST"; text: string } | { type: "CONTINUE" } | { type: "SUBMIT_TRANSFER"; text: string }
  | { type: "SLOWER" };
export const PICTURE_MAX_CHARS = 800;

export class PictureError extends Error {
  constructor(public readonly code: "NOT_ALLOWED" | "EMPTY", m: string) { super(m); this.name = "PictureError"; }
}

export function validatePictureLesson(x: unknown): x is PictureLesson {
  const l = x as PictureLesson;
  return Boolean(l && /^[a-z\d_-]{1,90}$/i.test(String(l.lesson_id)) && typeof l.image_id === "string" && l.image_id &&
    typeof l.initial_prompt_fi === "string" && l.initial_prompt_fi && typeof l.transfer_prompt_fi === "string" && l.transfer_prompt_fi &&
    Array.isArray(l.scaffold_after_attempt_fi) && l.scaffold_after_attempt_fi.length >= 1 && l.response_status === "ungraded" &&
    (l.audio_id === undefined) === (l.listen_fi === undefined) &&
    (["audio_id", "listen_fi", "audio_relation_uk", "task_uk", "transfer_uk", "repair_fi", "later_fi", "title_uk"] as const)
      .every(k => l[k] === undefined || (typeof l[k] === "string" && l[k]!.trim() !== "")) &&
    (l.audio_relation_uk === undefined || l.audio_id !== undefined) &&
    (l.scaffold_illustration_id == null || (typeof l.scaffold_illustration_id === "string" && l.scaffold_illustration_id !== "")));
}

export function startPicture(l: PictureLesson): PictureSession {
  if (!validatePictureLesson(l)) throw new TypeError("Invalid picture lesson");
  return { lessonId: l.lesson_id, phase: "look", first: "", transfer: "" };
}

const clean = (t: string) => {
  const v = t.trim();
  if (!v) throw new PictureError("EMPTY", "Write something first");
  return v.slice(0, PICTURE_MAX_CHARS);
};

export function pictureReducer(s: PictureSession, l: PictureLesson, e: PictureEvent): PictureSession {
  if (l.lesson_id !== s.lessonId) throw new TypeError("Lesson mismatch");
  if (e.type === "SLOWER" && s.phase === "look" && l.audio_id) return s.slower ? s : { ...s, slower: true };
  if (e.type === "SUBMIT_FIRST" && s.phase === "look") return { ...s, first: clean(e.text), phase: "support" };
  if (e.type === "CONTINUE" && s.phase === "support") return { ...s, phase: "transfer" };
  if (e.type === "SUBMIT_TRANSFER" && s.phase === "transfer") return { ...s, transfer: clean(e.text), phase: "done" };
  throw new PictureError("NOT_ALLOWED", `${e.type} not allowed in ${s.phase}`);
}

/**
 * Visibility rules: models + gloss + self-check + solution illustration only in `support`; the photo and the voice never
 * in `transfer`; the idea for another day only when `done`.
 */
export function pictureView(s: PictureSession, l: PictureLesson) {
  const withSource = s.phase === "look" || s.phase === "support";
  return {
    phase: s.phase,
    showPicture: withSource,
    /** The recording is offered (learner-started) while the photo is: first answer and models; never in the new situation. */
    audio_id: withSource ? l.audio_id ?? null : null,
    listen_fi: withSource ? l.listen_fi ?? null : null,
    prompt_fi: s.phase === "transfer" ? l.transfer_prompt_fi : l.initial_prompt_fi,
    task_uk: s.phase === "look" ? l.task_uk ?? null : s.phase === "transfer" ? l.transfer_uk ?? null : null,
    models_fi: s.phase === "support" ? l.scaffold_after_attempt_fi : null,
    repair_fi: s.phase === "support" ? l.repair_fi ?? null : null,
    illustration_id: s.phase === "support" ? l.scaffold_illustration_id ?? null : null,
    showGloss: s.phase === "support",
    later_fi: s.phase === "done" ? l.later_fi ?? null : null,
    first: s.phase === "look" ? null : s.first,
  };
}

export function pictureEvidence(s: PictureSession, l: PictureLesson) {
  if (s.phase !== "done") throw new PictureError("NOT_ALLOWED", "Not finished");
  const skill = l.skills.includes("writing") ? "writing" as const : "speaking" as const;
  return [
    { skill, taskId: l.lesson_id, status: "ungraded" as const,
      response: l.audio_id
        ? `[voice${s.slower ? " at a slower speed (help)" : ""} + picture, first attempt before any model] ${s.first}`
        : `[picture, unassisted first attempt] ${s.first}` },
    { skill, taskId: `${l.lesson_id}-transfer`, status: "ungraded" as const, response: `[new situation, no picture${l.audio_id ? ", recording" : ""} or translation] ${s.transfer}` },
  ];
}
