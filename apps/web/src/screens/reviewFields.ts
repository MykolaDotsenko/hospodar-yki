/**
 * How the S2 reviewer workspace (ReviewerScreen, docs/29 stage 1, QL-01) reads a stored item. Pure, so it is tested
 * against every bank: what is marked as a key, which option a key points at, and which level the author wrote down.
 */

/** Keys, accepted variants, models, scaffolds and the feedback a learner is shown: what a reviewer must check. */
const KEY_NAME = /answer|correct|accept|key|model|variant|solution|expected|scaffold|explanation|feedback/i;
/**
 * Names that look like a key but hold a setting: when a model is shown, the reveal policy, a synthetic voice, a playback
 * speed, rubric dimension names, an illustration id. Marked as «ключ / зразок», 276 `model_visibility` rows and 20 TTS
 * voice names diluted the one mark a reviewer scans a long unit for.
 */
const SETTING_NAME = /visibility|reveal|exposure|speaker_model|illustration_id|^variant$|dimensions/i;
/** A flag about keys (hidden until the attempt, reviewed, official) is a setting; `answer: false` is the key itself. */
const BOOLEAN_KEY_NAME = /^(answer|correct)$/i;

export function isKeyField(name: string, value: unknown): boolean {
  if (!KEY_NAME.test(name) || SETTING_NAME.test(name)) return false;
  return typeof value !== "boolean" || BOOLEAN_KEY_NAME.test(name);
}

const OPTION_LISTS = ["options_fi", "choices_fi", "options", "choices"] as const;
export type ResolvedKey = { option: string } | { problem: string } | null;
/**
 * The option a key points at. A stored `correct_index: 1` counts from 0, so a teacher counting the options from 1 reads
 * the wrong one — and approves a wrong key or returns a right one. The workspace shows «Ei tarvitse» beside the number;
 * a key that points at no option, or an answer that is not among the choices, is named instead of passed.
 */
export function resolveKey(record: Record<string, unknown>, name: string): ResolvedKey {
  const options = OPTION_LISTS.map(k => record[k])
    .find((v): v is string[] => Array.isArray(v) && v.length > 0 && v.every(x => typeof x === "string"));
  if (!options) return null;
  const value = record[name];
  if (name === "correct_index" && typeof value === "number")
    return Number.isInteger(value) && value >= 0 && value < options.length ? { option: options[value]! } : { problem: "у списку варіантів немає такого номера" };
  if (name === "answer" && typeof value === "string" && !options.includes(value)) return { problem: "ключа немає серед варіантів" };
  return null;
}

const LEVEL_FIELDS = ["level", "level_hint", "level_target", "level_estimate", "cefr_suggested"] as const;
/** The level the author wrote into the file, shown beside the reviewer's own choice — never chosen for them. */
export function declaredLevel(item: Record<string, unknown>): { field: string; value: string } | null {
  for (const field of LEVEL_FIELDS) {
    const value = item[field];
    if (typeof value === "string" && value.trim()) return { field, value };
  }
  return null;
}
