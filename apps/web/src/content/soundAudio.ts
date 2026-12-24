import { voiceItems, type SoundMode, type SoundSet, type VoiceMode, type VoiceSet } from "@hospodar/domain";
import recordings from "../../../../assets/audio/human/fleurs-fi/manifest.json";

/**
 * The recordings: phrases cut at the speaker's own pauses out of Google FLEURS (CC BY 4.0), up to three speakers per
 * phrase, and whole sentences read by two (their silent ends cut; no `word`). `voice` tells speakers apart — a machine comparison of voices, the corpus names none; `word` is where the
 * asked word sounds, by automatic alignment. scripts/import_fleurs_human_audio.py --check fails CI when a phrase changes
 * without a new recording.
 */
export interface SoundClip { path: string; voice: string; word?: [number, number]; seconds: number; sentence_id: number }
interface Row { key: string; text_fi: string; clips: SoundClip[] }
export const soundRows = (recordings as unknown as { items: Row[] }).items;
const files = import.meta.glob("../../../../assets/audio/human/fleurs-fi/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
export interface Voice { src: string; voice: string; word?: [number, number] }
/** The voices of a phrase, the one heard before the answer first. `at`: its place, or "w" for the phrase that is written. */
export function soundVoices(setId: string, mode: SoundMode, at: number | "w"): Voice[] {
  return voicesOf(`${setId}:${mode === "check" ? "d7:" : ""}${at}`);
}
/** The recordings of one row of the cut list. */
export function voicesOf(key: string): Voice[] {
  return (soundRows.find(r => r.key === key)?.clips ?? []).map(c => ({ src: Object.entries(files).find(([k]) => k.endsWith("/" + c.path.split("/").pop()))![1], voice: c.voice, ...(c.word ? { word: c.word } : {}) }));
}
/** How many different speakers are heard before an answer in one run. */
export function soundVoiceCount(set: SoundSet, mode: SoundMode): number {
  const n = mode === "check" ? set.delayed_check.items.length : set.items.length;
  return new Set(Array.from({ length: n }, (_, i) => soundVoices(set.id, mode, i)[0]?.voice).filter(Boolean)).size;
}
/** How many different speakers read the sentences of one «Речення двома голосами» run (the first two are heard before the answers). */
export function sentenceVoiceCount(set: VoiceSet, mode: VoiceMode): number {
  return new Set(voiceItems(set, mode).flatMap((_, i) => soundVoices(set.id, mode, i).slice(0, 2).map(v => v.voice))).size;
}
export const SOUND_CREDIT = { credit: "Google FLEURS (Conneau та ін., 2022), читають носії мови; фрази вирізано з речень FLORES-200, CC BY-SA 4.0", licence: "CC BY 4.0",
  licenceUrl: "https://creativecommons.org/licenses/by/4.0/", source: "https://huggingface.co/datasets/google/fleurs" };
/** Whole sentences, not cut phrases: the credit says what was changed. */
export const VOICE_CREDIT = { ...SOUND_CREDIT, credit: "Google FLEURS (Conneau та ін., 2022), читають носії мови; речення FLORES-200, CC BY-SA 4.0" };
