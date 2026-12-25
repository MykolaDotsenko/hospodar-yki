/**
 * Genre, purpose and difficulty of every LEARN task (E03-G02): learning/plans/task-labels-v1.json by the id of a unit, or of
 * one text inside a set. The words were assigned by an editor to our own texts; the level is what the author aimed at.
 * The labels of the simulation stay in their own exam-only file and are never loaded here (EXAM-02).
 */
import { readLabel, type Genre, type LevelBand, type Purpose, type TaskLabel } from "@hospodar/domain";
import register from "../../../../learning/plans/task-labels-v1.json";

const { genres, purposes, banks } = register as unknown as { genres: Record<Genre, { uk: string }>; purposes: Record<Purpose, { uk: string }>; banks: { bank: string; units: Record<string, string> }[] };
const labels = new Map<string, TaskLabel>();
for (const b of banks) for (const [id, raw] of Object.entries(b.units)) {
  const label = readLabel(raw);
  if (!label || labels.has(id)) throw new Error(`task-labels-v1.json: ${id} has a wrong or a second label`);
  labels.set(id, label);
}
export const labelOf = (id: string): TaskLabel | null => labels.get(id) ?? null;
/** Every labelled unit, for counts over the whole bank. */
export const labelledUnits: readonly { id: string; label: TaskLabel }[] = [...labels].map(([id, label]) => ({ id, label }));
export const genreUk = (g: Genre): string => genres[g].uk;
export const purposeUk = (p: Purpose): string => purposes[p].uk;
export const BAND_UK: Record<LevelBand, string> = { A: "до B1", B1: "B1", "B1+": "B1+", B2: "B2" };

/** «Новина або стаття, оголошення»: every genre of a set once, in the order its texts come. */
export function genresUk(ids: readonly string[]): string {
  const names = [...new Set(ids.flatMap(id => labels.get(id)?.genre ?? []))].map(genreUk);
  return names.map((n, i) => i ? n[0]!.toLowerCase() + n.slice(1) : n).join(", ");
}
/**
 * One line for a list row or the head of a task. A question of a reading or listening task may ask why the text was
 * written, so there the purpose is said only once the task has been answered (`answered`); an own task says it at once.
 */
export function labelLine(id: string, answered = false): string {
  const l = labels.get(id);
  if (!l) return "";
  const own = l.skill === "writing" || l.skill === "speaking";
  return [genreUk(l.genre), ...(own || answered ? [`мета: ${purposeUk(l.purpose)}`] : []), l.level].join(" · ");
}
/** For a row of a list: «Оголошення · B1». */
export const rowLabel = (id: string): string => { const l = labels.get(id); return l ? `${genreUk(l.genre)} · ${l.level}` : ""; };
export const levelOf = (id: string): string => labels.get(id)?.level ?? "";
