/** «Що вирішує закінчення» (structured-input-grammar): original sentences whose meaning only one ending decides. */
import { validateInputSet, type InputMode, type InputSet } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/grammar/structured-input-v1.json";
import recordings from "../../../../assets/audio/structured-input/manifest.json";
import { learnerPool } from "./release.ts";
import { readerSrc } from "./readers.ts";

export const inputAll: readonly InputSet[] = (data as unknown as { sets: InputSet[] }).sets;
if (!inputAll.every(validateInputSet)) throw new Error("structured-input-v1.json has an invalid set");
export const inputSets: readonly InputSet[] = learnerPool(inputAll);

/**
 * The sentences read aloud (one synthetic voice, not checked by ear — the screen says so). Only the sentences to be
 * understood have a recording; the ones the learner completes have none. scripts/render_input_audio.py --check fails CI
 * when a sentence changes without a new recording.
 */
const files = import.meta.glob("../../../../assets/audio/structured-input/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const rows = (recordings as unknown as { items: { key: string; path: string }[] }).items;
export function inputAudio(setId: string, mode: InputMode, at: number): string | null {
  const row = rows.find(r => r.key === `${setId}:${mode === "check" ? "d7:" : ""}${at}`);
  return (row && (readerSrc(row.path) ?? Object.entries(files).find(([k]) => k.endsWith("/" + row.path))?.[1])) ?? null;
}
/** «На слух» is offered only when every sentence of the set has its recording. */
export const inputByEar = (s: InputSet): boolean =>
  s.items.every((_, i) => inputAudio(s.id, "discover", i) !== null) && s.delayed_check.items.every((_, i) => inputAudio(s.id, "check", i) !== null);
