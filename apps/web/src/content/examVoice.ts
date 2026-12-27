/**
 * The recordings of the voice that reads the simulation's instructions and leads its listening and speaking parts
 * (EXAM-05, EXAM-PILLAR-04; domain examVoice.ts). A recording is found by the sentence on the screen, so a changed sentence
 * never sounds with the old words: it has no recording until it is read again, and examVoice.test.ts fails. One synthetic
 * voice (scripts/render_brief_audio.py); the instructions screen says so.
 */
import { partSizeSaid, RUN_CUES, type ExamInstructions, type InstructionPart, type RunCue } from "@hospodar/domain";
import manifest from "../../../../assets/audio/exam-voice/manifest.json";
import bank from "../../../../learning/exercises/b1/exam-patterns/exam-voice-v1.json";

export interface VoiceClip { src: string; seconds: number }
export interface VoiceLine { id: string; shown_fi: string; text_fi: string }
export const voiceLines: readonly VoiceLine[] = (bank as unknown as { items: VoiceLine[] }).items;
const files = import.meta.glob("../../../../assets/audio/exam-voice/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const rows = new Map((manifest as unknown as { items: { id: string; path: string; duration_seconds: number }[] }).items.map(r => [r.id, r]));
const clips = new Map(voiceLines.flatMap(l => {
  const row = rows.get(l.id), src = row && files[`../../../../${row.path}`];
  return src ? [[l.shown_fi, { src, seconds: row.duration_seconds }] as const] : [];
}));
export const voiceOf = (shownFi: string): VoiceClip | null => clips.get(shownFi) ?? null;
/** «Ohjeet» before the start, in the order of the screen: how the attempt works, then each part. */
export const instructionsSaid = (data: ExamInstructions, partName: (p: InstructionPart) => string): string[] =>
  [...data.general.map(l => l.fi), ...data.parts.flatMap(p => [partName(p), ...partSizeSaid(p), ...p.lines.map(l => l.fi)])];
/** The screen before one part of a run. */
export const partSaid = (p: InstructionPart, begins: string | null): string[] => [...partSizeSaid(p), ...p.lines.map(l => l.fi), ...(begins ? [begins] : [])];
export const cueClip = (cue: RunCue): VoiceClip | null => voiceOf(RUN_CUES[cue]);
