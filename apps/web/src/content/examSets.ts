/**
 * The sets of the simulation as a list: ids, names, sizes and which units they hold — no task text (EXAM-PILLAR-02). Home,
 * «Підготовка до YKI», the progress screen and the data screen need only this, so the tasks themselves load with the
 * simulation (content/exam.ts), not with the first screen.
 */
import type { ExamForm } from "@hospodar/domain";
import mini from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import sets from "../../../../learning/exercises/b1/exam-patterns/exam-sets-v1.json";
import { IN_RELEASE, WITHHELD } from "./release.ts";

export type StoredForm = ExamForm & { audience: string };
export type SetSize = "full" | "large" | "mini";
/** A set is offered whole: a release build leaves out a set that holds a unit the editor withheld. */
const offered = (f: StoredForm) => !IN_RELEASE || f.skill_blocks.every(b => !WITHHELD.has(b.item_id));
export const miniForms = (mini as unknown as { blueprints: StoredForm[] }).blueprints.filter(offered);
/** The forms of the EXAM-only banks: short sets C–E, the middle sets and the full ones. */
export const bankForms = (sets as unknown as { blueprints: StoredForm[] }).blueprints.filter(offered);
export const examBlueprints: readonly StoredForm[] = [...miniForms, ...bankForms];

const texts = (id: string) => examBlueprints.find(b => b.id === id)?.skill_blocks.filter(s => s.skill === "reading").length ?? 0;
/** "full": as much to read and hear as the ten full sets hold; "large": the middle size; "mini": one of each. The re-check after a simulation is offered on a set of the same size. */
export const setSizeOf = (blueprintId: string): SetSize => texts(blueprintId) >= 5 ? "full" : texts(blueprintId) > 1 ? "large" : "mini";
export const setTitleOf = (id: string | null | undefined): string => examBlueprints.find(b => b.id === id)?.title_uk ?? "";
/** Recorded with every finished attempt, so the history says which version of the sets was used. */
export const examContentVersion = `mini-rehearsals ${(mini as { schema_version?: string }).schema_version ?? "?"} · ${(mini as { created_at?: string }).created_at ?? "?"}`
  + ` · ${(sets as { schema_version: string }).schema_version} · ${(sets as { created_at: string }).created_at}`;
