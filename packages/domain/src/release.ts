/**
 * Release channel (docs/29 stage 1, code queue 2; QL-01, CURATED-01): which content a learner may meet.
 *  - "release": only items whose review_card says `published` (scripts/validate_content_publication.py guarantees such a
 *    card is complete and its hash matches the item). Everything else is withheld — an empty pool is shown as
 *    "not reviewed yet", never filled with drafts.
 *  - "beta": every item, and the screens label unpublished ones as drafts (TrustNote) — except items that carry an
 *    editor check (below), which the owner accepted on 19.12.2026 as enough to drop the per-task draft note in beta.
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
 * The learner pool for a channel. `parts` names the raw stored items a pool entry depends on (an entry built from
 * several items — a dialogue and its partner moves, an exam form and its tasks — is releasable only if all are published).
 */
export function releasePool<T>(items: readonly T[], channel: ReleaseChannel, parts: (t: T) => readonly unknown[] = t => [t]): T[] {
  if (channel === "beta") return [...items];
  return items.filter(t => { const p = parts(t); return p.length > 0 && p.every(isPublishedItem); });
}

/**
 * Editor check (owner decision 19.12.2026, AGENTS.md rule 5): a language-editor pass over an item — Finnish, keys,
 * Ukrainian — done by an AI editor and accepted by the owner. It is NOT an S2 teacher's review: the item's review_card
 * (if any) stays what it was, the item never enters a release pool because of it, and nothing here may be read as
 * `s2_reviewed` or `published`. Its only effect is in beta screens: an item with a valid marker is shown without the
 * «Чернетка: ще не перевірено S2-викладачем» note. `scripts/validate_content_publication.py` guarantees that the marker's
 * hash matches the item (edited after the check -> the marker must go or the item be checked again) and that its round
 * exists in learning/editor-checks.json with the role `ai_language_editor`.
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
/**
 * Whether a beta screen must say «Чернетка: ще не перевірено…» for something built from these stored items: yes unless
 * every one of them is S2-published or editor-checked. Nothing to check (no parts) keeps the note — unknown is a draft.
 */
export function needsDraftNote(parts: readonly unknown[]): boolean {
  return parts.length === 0 || !parts.every(p => isPublishedItem(p) || isEditorCheckedItem(p));
}
