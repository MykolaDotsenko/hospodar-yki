import type { SoundMode, SoundSet } from "@hospodar/domain";
import recordings from "../../../../assets/audio/human/fleurs-fi/manifest.json";

/**
 * The recordings: phrases cut at the speaker's own pauses out of Google FLEURS (CC BY 4.0), up to three speakers per
 * phrase. `voice` tells speakers apart — a machine comparison of voices, the corpus names none; `word` is where the
 * asked word sounds, by automatic alignment. scripts/import_fleurs_human_audio.py --check fails CI when a phrase changes
 * without a new recording.
 */
export interface SoundClip { path: string; voice: string; word: [number, number]; seconds: number; sentence_id: number }
interface Row { key: string; text_fi: string; clips: SoundClip[] }
export const soundRows = (recordings as unknown as { items: Row[] }).items;
const files = import.meta.glob("../../../../assets/audio/human/fleurs-fi/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
export interface Voice { src: string; voice: string; word: [number, number] }
/** The voices of a phrase, the one heard before the answer first. `at`: its place, or "w" for the phrase that is written. */
export function soundVoices(setId: string, mode: SoundMode, at: number | "w"): Voice[] {
  const row = soundRows.find(r => r.key === `${setId}:${mode === "check" ? "d7:" : ""}${at}`);
  return (row?.clips ?? []).map(c => ({ src: Object.entries(files).find(([k]) => k.endsWith("/" + c.path.split("/").pop()))![1], voice: c.voice, word: c.word }));
}
/** How many different speakers are heard before an answer in one run. */
export function soundVoiceCount(set: SoundSet, mode: SoundMode): number {
  const n = mode === "check" ? set.delayed_check.items.length : set.items.length;
  return new Set(Array.from({ length: n }, (_, i) => soundVoices(set.id, mode, i)[0]?.voice).filter(Boolean)).size;
}
export const SOUND_CREDIT = { credit: "Google FLEURS (Conneau та ін., 2022), читають носії мови; фрази вирізано з речень FLORES-200, CC BY-SA 4.0", licence: "CC BY 4.0",
  licenceUrl: "https://creativecommons.org/licenses/by/4.0/", source: "https://huggingface.co/datasets/google/fleurs" };
