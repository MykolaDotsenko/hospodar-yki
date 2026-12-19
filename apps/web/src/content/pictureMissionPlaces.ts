/**
 * Which life place of «Моє господарство» each photo or live-voice mission belongs to, by the situation in its photo
 * (the market and the shop are services, the bus stop and the train travel, the library culture). An editorial
 * classification kept here, like EXTERNAL_MISSION_PLACE, so the lesson files' review hashes stay unchanged. Every lesson
 * of both content files must be listed (pictureMissionPlaces.test.ts); `null` = a mission that belongs to no one place.
 */
import type { PlaceId } from "@hospodar/domain";

export const PICTURE_MISSION_PLACE: Readonly<Record<string, PlaceId | null>> = Object.freeze({
  // learning/exercises/a1/image-led/lessons.json — describe the photo
  "a1-picture-market": "services",        // kauppatori
  "a1-picture-shop": "services",          // kaupassa
  "a1-picture-housing": "housing",        // kerrostalo
  "a1-picture-bus": "travel",             // bussipysäkki
  "a2-picture-library": "culture",        // kirjasto
  "a2-picture-train": "travel",           // junamatka
  "a2-picture-health-centre": "health",   // terveysasema
  "a1-picture-cafe": "services",          // «Mitä itse tilaisit?» — ordering
  "a1-picture-pharmacy": "health",
  "a2-picture-kela": "society",
  "b1-picture-local-services": "services",
  // learning/exercises/a1/audio-visual/lessons.json — live voice and photo
  "av-a13-market-numbers": "services",
  "av-a13-shop-repair": "services",
  "av-a21-bus-metro-transfer": "travel",
  "av-a21-library-clarify": "culture",
  "av-a22-train-new-plan": "travel",
  "av-a22-julkiset-1": "travel",
  "av-a21-julkiset-2": "travel",
  "av-a21-julkiset-3": "travel",
  "av-a21-julkiset-4": "travel",
  "av-a21-julkiset-5": "travel",
  "av-a22-julkiset-6": "travel",
});
