/**
 * «Ставлення й натяк» (evidence-guided-listening, yki-constructive-alignment, graduated-task-sequencing, spaced-retrieval;
 * research/yki №26 §7): one to two minutes of unscripted talk, cut out of recordings with an open licence
 * (assets/audio/human/asenne). The manifest says whose voice it is, where each passage was cut and where the text comes
 * from; scripts/validate_stance.py checks files, credits and places.
 */
import { admitMedia, validateStanceSet, type LearnerState, type LocalDate, type StanceClip, type StanceSet } from "@hospodar/domain";
import manifest from "../../../../assets/audio/human/asenne/manifest.json";
import data from "../../../../learning/exercises/b1/exam-prep/stance-v1.json";
import type { Credit } from "./media.ts";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

interface Source { id: string; speakers: string; license: string; license_url: string; source_page: string; credit_uk: string }
interface Row { id: string; source: string; path: string }
const { sources, items } = manifest as unknown as { sources: Source[]; items: Row[] };
const files = import.meta.glob("../../../../assets/audio/human/asenne/*.mp3", { query: "?url", import: "default", eager: true }) as Record<string, string>;
/** The text of a passage is not a person's transcript: the learner is told so beside every one. */
export const STANCE_NOTE_UK: string = manifest.captions_note_uk;

export interface StanceRecording { src: string; credit: Credit }
const recordings = new Map(items.flatMap(x => {
  const from = sources.find(s => s.id === x.source), src = files[`../../../../${x.path}`];
  const gate = from ? admitMedia({ id: x.id, path: x.path, author: from.speakers, license: from.license, source_page: from.source_page }) : null;
  return src && gate?.ok ? [[x.path, { src, credit: { credit: from!.credit_uk, licence: gate.licence, licenceUrl: from!.license_url, source: gate.source } }] as const] : [];
}));
export const stanceRecording = (c: Pick<StanceClip, "audio">): StanceRecording => recordings.get(c.audio)!;

export const stanceAll: readonly StanceSet[] = (data as unknown as { sets: StanceSet[] }).sets;
if (!stanceAll.every(validateStanceSet)) throw new Error("stance-v1.json has an invalid set");
/** A set needs both of its recordings with their licence. */
export const stanceSets: readonly StanceSet[] = learnerPool(stanceAll).filter(s => [s.main, s.delayed_check.clip].every(c => recordings.has(c.audio)));
/** The set to offer beside other listening: a check due today, else the next one not met yet. */
export const stanceNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(stanceSets, state, today);
