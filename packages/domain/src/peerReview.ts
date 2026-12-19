/**
 * Peer review of an own text (method `peer-writing-with-prompts`, P0 93; research/pedagogy/08: peer tutoring of L2
 * writing with metacognitive questions — peerwrite25; content and form together — surface-deep24).
 *
 * The product is single-user and local-first, so the partner is a person the learner chooses: another learner or a
 * teacher. The app builds a plain-text sheet — the task, the learner's own frozen text and the partner's questions —
 * and the learner sends it themselves (share sheet, clipboard). Nothing is sent by the app, nothing comes back into it:
 * the partner marks places and asks, never corrects or grades, and the author revises the text on their own.
 * The sheet never carries the model, the key or the learner's name, and the first attempt is frozen before it exists.
 */

export type PeerLayer = "content" | "form" | "strength";
export interface PeerQuestion { id: string; layer: PeerLayer; question_uk: string; question_fi: string }
export interface PeerPrompts {
  sheet_uk: { title_uk: string; intro_uk: string; task_label_uk: string; required_label_uk: string; text_label_uk: string; questions_intro_uk: string };
  sheet_fi: { title_fi: string; intro_fi: string; task_label_fi: string; required_label_fi: string; text_label_fi: string; questions_intro_fi: string };
  questions: PeerQuestion[];
}

const LAYERS: readonly PeerLayer[] = ["content", "form", "strength"];
const filled = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const allFilled = (o: unknown, keys: string[]) => Boolean(o && typeof o === "object") && keys.every(k => filled((o as Record<string, unknown>)[k]));

export function validatePeerPrompts(x: unknown): x is PeerPrompts {
  if (!x || typeof x !== "object") return false;
  const p = x as Record<string, unknown>;
  if (!allFilled(p.sheet_uk, ["title_uk", "intro_uk", "task_label_uk", "required_label_uk", "text_label_uk", "questions_intro_uk"])) return false;
  if (!allFilled(p.sheet_fi, ["title_fi", "intro_fi", "task_label_fi", "required_label_fi", "text_label_fi", "questions_intro_fi"])) return false;
  const qs = p.questions;
  if (!Array.isArray(qs) || qs.length < 3 || qs.length > 8) return false;
  const ids = new Set<string>();
  for (const q of qs as Record<string, unknown>[]) {
    if (!q || !filled(q.id) || ids.has(q.id) || !LAYERS.includes(q.layer as PeerLayer) || !filled(q.question_uk) || !filled(q.question_fi)) return false;
    ids.add(q.id);
  }
  // Content first, then form: a partner who only circles endings misses a message that asks for nothing (surface-deep24).
  return (qs as PeerQuestion[]).some(q => q.layer === "content") && (qs as PeerQuestion[]).some(q => q.layer === "form");
}

export interface PeerSheetInput { taskFi: string; requiredFi: readonly string[]; ownTextFi: string; prompts: PeerPrompts; draft: boolean }

/** The sheet the learner sends: both languages, so a Ukrainian-speaking peer and a Finnish teacher can both answer. */
export function peerReviewSheet({ taskFi, requiredFi, ownTextFi, prompts, draft }: PeerSheetInput): string {
  if (!filled(ownTextFi)) throw new Error("No own text to show");
  const { sheet_uk: uk, sheet_fi: fi } = prompts;
  const lines = [
    `${uk.title_uk}`, `${fi.title_fi}`, "",
    `${uk.intro_uk}`, `${fi.intro_fi}`, "",
    `${uk.task_label_uk} / ${fi.task_label_fi}:`, taskFi.trim(), "",
    ...(requiredFi.length ? [`${uk.required_label_uk} / ${fi.required_label_fi}: ${requiredFi.join(" · ")}`, ""] : []),
    `${uk.text_label_uk} / ${fi.text_label_fi}:`, ownTextFi.trim(), "",
    `${uk.questions_intro_uk}`, `${fi.questions_intro_fi}`,
    ...prompts.questions.flatMap((q, i) => ["", `${i + 1}. ${q.question_uk}`, `   ${q.question_fi}`]),
  ];
  if (draft) lines.push("", "Питання — редакторська чернетка, ще не перевірена викладачем фінської (S2).");
  return lines.join("\n") + "\n";
}
