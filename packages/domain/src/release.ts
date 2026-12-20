/**
 * Release channel (docs/29 stage 1, code queue 2; QL-01, CURATED-01): which content a learner may meet.
 *  - "release": every LEARN item except the ones a language editor withheld for a named defect (owner decision 20.12.2026:
 *    no teacher-review gate — a proofread is the quality bar, and a stored item that has not been proofread yet is shown
 *    with the note «ще не вичитано», not hidden). An empty pool is shown as "nothing here yet".
 *  - "beta": every item, the withheld ones included, so an editor can see them; the same note marks what is not proofread.
 */
export type ReleaseChannel = "beta" | "release";

export const RELEASE_CHANNELS: readonly ReleaseChannel[] = ["beta", "release"];
/** Unknown or missing values fall back to beta: the build only becomes a release build when it says so exactly. */
export const releaseChannelOf = (value: unknown): ReleaseChannel => (value === "release" ? "release" : "beta");

/** True only for an item that carries a review card with status `published`. */
export function isPublishedItem(item: unknown): boolean {
  if (!item || typeof item !== "object") return false;
  const card = (item as { review_card?: unknown }).review_card;
  return Boolean(card && typeof card === "object" && (card as { status?: unknown }).status === "published");
}


/**
 * Editor check (owner decisions 19.12.2026 and 20.12.2026, AGENTS.md rule 5): a language-editor pass over an item —
 * Finnish, keys, Ukrainian — done by an AI editor and accepted by the owner: an item with a valid marker is shown without
 * the «ще не вичитано» note. `scripts/validate_content_publication.py` guarantees that the marker's hash matches the item
 * (edited after the check -> the marker must go or the item be checked again) and that its round exists in
 * learning/editor-checks.json with the role `ai_language_editor`. The marker names no person and no approval.
 */
export const EDITOR_CHECK_SCHEMA = "hospodar-editor-check-v1";
export function isEditorCheckedItem(item: unknown): boolean {
  if (!item || typeof item !== "object") return false;
  const m = (item as { editor_check?: unknown }).editor_check;
  if (!m || typeof m !== "object") return false;
  const { schema, round, content_hash } = m as { schema?: unknown; round?: unknown; content_hash?: unknown };
  return schema === EDITOR_CHECK_SCHEMA && typeof round === "string" && /^\d{4}-\d{2}-\d{2}(-[a-z0-9]+)?$/.test(round)
    && typeof content_hash === "string" && /^sha256:[0-9a-f]{64}$/.test(content_hash);
}
/** Proofread (editor check) or carrying a `published` review card: shown without the «ще не вичитано» note. */
export const isReleasableItem = (item: unknown): boolean => isPublishedItem(item) || isEditorCheckedItem(item);
/** A review card that was withdrawn takes its item out of a release build, like an editor's withhold. */
export function isWithdrawnItem(item: unknown): boolean {
  if (!item || typeof item !== "object") return false;
  const card = (item as { review_card?: unknown }).review_card;
  return Boolean(card && typeof card === "object" && (card as { status?: unknown }).status === "withdrawn");
}
/**
 * The learner pool for a channel. `parts` names the raw stored items a pool entry depends on (an entry built from
 * several items — a dialogue and its partner moves, an exam form and its tasks — is kept only if none of them is
 * withheld). `isWithheld` is the editor's list of items kept away from learners for a named defect (editor-checks.json).
 */
export function releasePool<T>(items: readonly T[], channel: ReleaseChannel, parts: (t: T) => readonly unknown[] = t => [t],
  isWithheld: (item: unknown) => boolean = () => false): T[] {
  if (channel === "beta") return [...items];
  return items.filter(t => { const p = parts(t); return p.length > 0 && p.every(x => x != null && !isWithdrawnItem(x) && !isWithheld(x)); });
}
/**
 * Whether a screen must say «ще не вичитано» for something built from these stored items: yes unless every one of them
 * is proofread (editor check) or published. Nothing to check (no parts) keeps the note — unknown is not proofread.
 */
export function needsDraftNote(parts: readonly unknown[]): boolean {
  return parts.length === 0 || !parts.every(isReleasableItem);
}
