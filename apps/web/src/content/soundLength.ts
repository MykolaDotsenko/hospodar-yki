/** «Довгі й короткі звуки» (high-variability-phonetics, finnish-quantity-dual-track): phrases read by native speakers. */
import { validateSoundSet, type SoundSet } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/listening/sound-length-v1.json";
import { learnerPool } from "./release.ts";

export const soundAll: readonly SoundSet[] = (data as unknown as { sets: SoundSet[] }).sets;
if (!soundAll.every(validateSoundSet)) throw new Error("sound-length-v1.json has an invalid set");
export const soundSets: readonly SoundSet[] = learnerPool(soundAll);
