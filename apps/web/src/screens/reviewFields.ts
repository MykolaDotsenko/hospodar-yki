/**
 * How the reviewer workspace (ReviewerScreen, docs/29 stage 1, QL-01) reads a stored item. Pure, so it is tested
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

const OPTION_LISTS = ["options_fi", "choices_fi", "options", "choices", "options_uk"] as const;
export type ResolvedKey = { option: string; uk?: true } | { problem: string } | null;
/**
 * The option a key points at. A stored `correct_index: 1` counts from 0, so a teacher counting the options from 1 reads
 * the wrong one — and approves a wrong key or returns a right one. The workspace shows «Ei tarvitse» beside the number;
 * a key that points at no option, or an answer that is not among the choices, is named instead of passed.
 */
export function resolveKey(record: Record<string, unknown>, name: string): ResolvedKey {
  const list = OPTION_LISTS.find(k => { const v = record[k]; return Array.isArray(v) && v.length > 0 && v.every(x => typeof x === "string"); });
  if (!list) return null;
  const options = record[list] as string[];
  const value = record[name];
  // `options_uk` (a hypothesis in corpus discovery) are Ukrainian: the workspace must not mark them lang="fi"
  if (name === "correct_index" && typeof value === "number")
    return Number.isInteger(value) && value >= 0 && value < options.length ? { option: options[value]!, ...(list === "options_uk" ? { uk: true as const } : {}) } : { problem: "у списку варіантів немає такого номера" };
  if (name === "answer" && typeof value === "string" && !options.includes(value)) return { problem: "ключа немає серед варіантів" };
  return null;
}

/** The text a unit's questions are about: a reading text, a transcript held in the item, or a lesson's input. */
const STIMULUS_FIELDS = ["text_fi", "transcript_fi", "input_fi", "teaching_input_fi"] as const;
export function stimulusOf(item: Record<string, unknown>): string | null {
  for (const field of STIMULUS_FIELDS) if (typeof item[field] === "string" && (item[field] as string).trim()) return item[field] as string;
  return null;
}
const words = (s: string) => ` ${s.toLowerCase().replace(/[.,!?;:«»"()]/g, " ").replace(/\s+/g, " ").trim()} `;
/**
 * Item-writing cues (Haladyna, Downing & Rodriguez 2002, multiple-choice item-writing guidelines): ways a test-wise
 * learner picks the key without understanding the text, so «correct first time» says less than it seems. Shown beside
 * a key for the reviewer — a cue, not an error: the reviewer decides, nothing is changed or blocked.
 *  - the key is clearly the longest option (at least a quarter and 5 characters longer than every other option);
 *  - the key's words stand in the text as they are and no other option's do (found by scanning, not by reading).
 */
export function keyCues(record: Record<string, unknown>, name: string, stimulus: string | null): string[] {
  if (name !== "correct_index") return [];
  const options = OPTION_LISTS.map(k => record[k])
    .find((v): v is string[] => Array.isArray(v) && v.length >= 3 && v.every(x => typeof x === "string"));
  const k = record[name];
  if (!options || typeof k !== "number" || !Number.isInteger(k) || k < 0 || k >= options.length) return [];
  const key = options[k]!, others = options.filter((_, i) => i !== k);
  const cues: string[] = [];
  if (others.every(o => key.length >= 1.25 * o.length && key.length - o.length >= 5))
    cues.push("ключ помітно найдовший із варіантів — уважний учень може вгадати за довжиною");
  if (stimulus) {
    const text = words(stimulus), inText = (o: string) => o.trim() !== "" && text.includes(words(o));
    if (inText(key) && !others.some(inText)) cues.push("ключ дослівно є в тексті, а інших варіантів там немає — його можна знайти пошуком слова, не розуміючи");
  }
  return cues;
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
