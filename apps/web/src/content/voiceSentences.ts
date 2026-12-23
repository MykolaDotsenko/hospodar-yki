/** «Речення двома голосами» (high-variability-phonetics, shadowing): whole sentences, each read by two native speakers. */
import { validateVoiceSet, type VoiceSet } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/listening/voice-sentences-v1.json";
import { learnerPool } from "./release.ts";

export const voiceAll: readonly VoiceSet[] = (data as unknown as { sets: VoiceSet[] }).sets;
if (!voiceAll.every(validateVoiceSet)) throw new Error("voice-sentences-v1.json has an invalid set");
export const voiceSets: readonly VoiceSet[] = learnerPool(voiceAll);
