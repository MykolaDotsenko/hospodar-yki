/**
 * «Швидка розмовна фінська» (evidence-guided-listening, yki-constructive-alignment, kirja-puhe, prompted-self-repair,
 * spaced-retrieval; research/yki №26 §7): short passages of real conversations that no lesson uses, cut out of recordings
 * with an open licence (assets/audio/human/nopea-puhe). The manifest says whose voice it is, where each passage was cut and
 * where the text comes from; scripts/validate_fast_speech.py checks files, credits and places.
 */
import { admitMedia, validateFastSet, type FastClip, type FastSet, type LearnerState, type LocalDate } from "@hospodar/domain";
import manifest from "../../../../assets/audio/human/nopea-puhe/manifest.json";
import data from "../../../../learning/exercises/b1/exam-prep/fast-speech-v1.json";
import type { Credit } from "./media.ts";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

interface Source { id: string; speakers: string; license: string; license_url: string; source_page: string; credit_uk: string }
interface Row { id: string; source: string; path: string; duration_seconds: number }
const { sources, items } = manifest as unknown as { sources: Source[]; items: Row[] };
const files = import.meta.glob("../../../../assets/audio/human/nopea-puhe/*.mp3", { query: "?url", import: "default", eager: true }) as Record<string, string>;
/** The text of a passage is not a person's transcript: the learner is told so beside every one. */
export const FAST_NOTE_UK: string = manifest.captions_note_uk;

export interface FastRecording { src: string; credit: Credit }
const recordings = new Map(items.flatMap(x => {
  const from = sources.find(s => s.id === x.source), src = files[`../../../../${x.path}`];
  const gate = from ? admitMedia({ id: x.id, path: x.path, author: from.speakers, license: from.license, source_page: from.source_page }) : null;
  return src && gate?.ok ? [[x.path, { src, credit: { credit: from!.credit_uk, licence: gate.licence, licenceUrl: from!.license_url, source: gate.source } }] as const] : [];
}));
export const fastRecording = (c: Pick<FastClip, "audio">): FastRecording => recordings.get(c.audio)!;

export const fastAll: readonly FastSet[] = (data as unknown as { sets: FastSet[] }).sets;
if (!fastAll.every(validateFastSet)) throw new Error("fast-speech-v1.json has an invalid set");
/** A set needs all of its recordings with their licence. */
export const fastSets: readonly FastSet[] = learnerPool(fastAll).filter(s => [s.main, s.place, s.delayed_check.clip].every(c => recordings.has(c.audio)));
/** The set to offer beside other listening: a check due today, else the next one not met yet. */
export const fastNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(fastSets, state, today);
