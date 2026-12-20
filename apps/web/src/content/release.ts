/**
 * The build's release channel (docs/29 stage 1, code queue 2). `VITE_HOSPODAR_CHANNEL=release` at build time makes a
 * release build: every learner pool keeps every item except the ones a language editor withheld for a named defect
 * (owner decision 20.12.2026: no teacher-review gate), the reviewer workspace is not reachable, and an empty pool is shown
 * as "nothing here yet". Any other value (or none) is the beta build: every item, the withheld ones included. In both, a
 * stored unit that has not been proofread yet carries the note «ще не вичитано мовним редактором».
 */
import { isPublishedItem, isReleasableItem, isWithdrawnItem, needsDraftNote, releaseChannelOf, releasePool, type ReleaseChannel } from "@hospodar/domain";
import editorChecks from "../../../../learning/editor-checks.json";

export const CHANNEL: ReleaseChannel = releaseChannelOf(import.meta.env.VITE_HOSPODAR_CHANNEL);
export const IN_RELEASE = CHANNEL === "release";

/** Units the language editor keeps away from learners, each with its reason (learning/editor-checks.json `withheld`). */
export const WITHHELD: ReadonlyMap<string, string> = new Map(
  ((editorChecks as { withheld?: { id: string; reason_uk: string }[] }).withheld ?? []).map(w => [w.id, w.reason_uk]));

/**
 * Which stored units still need the «ще не вичитано» note (packages/domain/src/release.ts): a unit that carries neither
 * an editor check nor a published card. Kept by unit id — the id a learner entry carries over from its
 * stored unit (`id`, `lesson_id` or `task_id`, as in reviewBanks.ts) — and filled by `learnerPool`, which every bank
 * passes through. Two units sharing an id need the note if either does; an id nobody registered needs it too, so a
 * bank that is not wired keeps its label instead of losing it.
 */
const draftById = new Map<string, boolean>();
const builtOf = new WeakMap<object, readonly unknown[]>();
const unitIdOf = (x: object): string | null => {
  const o = x as { id?: unknown; lesson_id?: unknown; task_id?: unknown };
  for (const v of [o.id, o.lesson_id, o.task_id]) if (typeof v === "string" && v) return v;
  return null;
};
function remember<T>(items: readonly T[], parts?: (t: T) => readonly unknown[]): void {
  for (const it of items) {
    if (!it || typeof it !== "object") continue;
    const id = unitIdOf(it);
    if (id) draftById.set(id, (draftById.get(id) ?? false) || needsDraftNote(parts ? [it, ...parts(it)] : [it]));
  }
}
/** Withheld by the editor (by unit id) or by a withdrawn card: never in a release build. */
export const isWithheldUnit = (x: unknown): boolean => {
  if (!x || typeof x !== "object") return false;
  const id = unitIdOf(x);
  return isWithdrawnItem(x) || (id !== null && WITHHELD.has(id));
};
/** May this stored unit (a whole file such as the partner moves) reach a learner in this build? */
export const isOffered = (x: unknown): boolean => !IN_RELEASE || !isWithheldUnit(x);
/** The learner pool of a bank in this build (see packages/domain/src/release.ts). */
export const learnerPool = <T,>(items: readonly T[], parts?: (t: T) => readonly unknown[]): T[] => {
  remember(items, parts);
  return releasePool(items, CHANNEL, parts, isWithheldUnit);
};
/** A pool of containers (an EXAM form, the diagnostic): kept unless a part is withheld; the container itself is not a
 *  content unit and is not registered for the «ще не вичитано» note — its parts are. */
export const containerPool = <T,>(items: readonly T[], parts: (t: T) => readonly unknown[]): T[] => releasePool(items, CHANNEL, parts, isWithheldUnit);
/** Register stored units that reach learners without a pool (a whole-file unit, a set looked up by key). */
export const knownUnits = (...stored: unknown[]): void => remember(stored);
/**
 * Tie a learner entry to everything it shows that its own id does not name (a lesson's explanation beside its exercise,
 * a second bank's task): the entry then needs the draft note when any of these does. List the entry's own unit too.
 */
export function builtFrom<T extends object>(entry: T, ...stored: unknown[]): T { builtOf.set(entry, stored); return entry; }
/**
 * Does this — a stored unit, an entry built from units, or a unit id — still need the «ще не вичитано» note?
 * Anything that cannot be traced to a stored unit does.
 */
export function showsDraft(x: unknown, depth = 0): boolean {
  if (typeof x === "string") return draftById.get(x) ?? true;
  if (!x || typeof x !== "object") return true;
  const built = builtOf.get(x);
  if (built) return depth > 3 || built.length === 0 || built.some(s => showsDraft(s, depth + 1));
  if (!needsDraftNote([x])) return false;
  const id = unitIdOf(x);
  return id ? draftById.get(id) ?? true : true;
}
/** Test hook: can this entry be traced to stored units at all (whatever their state)? */
export function tracesToUnits(x: unknown, depth = 0): boolean {
  if (typeof x === "string") return draftById.has(x);
  if (!x || typeof x !== "object") return false;
  const built = builtOf.get(x);
  if (built) return depth <= 3 && built.length > 0 && built.every(s => tracesToUnits(s, depth + 1));
  const o = x as { review_card?: unknown; editor_check?: unknown };
  if (o.review_card !== undefined || o.editor_check !== undefined) return true;
  const id = unitIdOf(x);
  return id !== null && draftById.has(id);
}
/** For the one sentence on Home about who has checked the content: units this build knows, and how many still need the note. */
export function contentCheckSummary(): { units: number; drafts: number } {
  let drafts = 0;
  for (const [id, d] of draftById) if (d && !WITHHELD.has(id)) drafts++;     // a withheld unit is counted by the sentence about withholding
  return { units: draftById.size, drafts };
}
/**
 * The one sentence about who has checked the exercises (Home). The owner-accepted language-editor rounds are named for
 * what they are: an AI language editor proofread and corrected the Finnish, keys and translations (owner decisions
 * 19.12.2026 and 20.12.2026) — never presented as a person's review.
 */
export function contentStatusUk(): string {
  const { units, drafts } = contentCheckSummary();
  if (units === 0) return "У цій збірці ще немає вправ.";
  if (drafts === units) return "Вправи ще не вичитав мовний редактор.";
  return "Фінську мову, ключі й переклади у вправах вичитав і виправив мовний редактор-ШІ."
    + (drafts > 0 ? " Завдання, які ще не вичитано, позначено." : "")
    + (IN_RELEASE && WITHHELD.size > 0 ? " Кілька завдань із невиправленою помилкою в цій збірці не показано." : "");
}
/** Test hook: the registered unit ids that still need the note and are not withheld (only explicitly pending new tasks after the 20.12.2026 round). */
export const unproofreadIds = (): string[] => [...draftById].filter(([id, d]) => d && !WITHHELD.has(id)).map(([id]) => id);
/** How many of the things shown still need the draft note. */
export const draftCount = (shown: readonly unknown[]): number => shown.filter(x => showsDraft(x)).length;
export { isPublishedItem, isReleasableItem };
