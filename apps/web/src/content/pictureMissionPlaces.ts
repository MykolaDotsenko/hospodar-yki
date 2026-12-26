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
  // search round 19.12.2026: open-licensed Commons photos of Finnish everyday places
  "a2-picture-tram-stop": "travel",       // raitiovaunu- ja bussipysäkki
  "a2-picture-tram-winter": "travel",     // raitiovaunu talvella
  "a1-picture-tram-13": "travel",         // raitiovaunu 13
  "a2-picture-pharmacy": "health",        // apteekki
  "a2-picture-bottle-return": "environment", // pullonpalautus
  "b1-picture-kela-centre": "services",   // Kela, perhekeskus
  "b1-picture-emergency": "health",       // päivystys
  "a2-picture-waste-yard": "housing",     // taloyhtiön jätepiste
  "a2-picture-recycling-bins": "environment", // lajittelupiste
  "a2-picture-ecopoint": "environment",   // ekopiste
  "b1-picture-airport-recycling": "environment", // ekopiste lentoasemalla
  "b1-picture-police": "society",         // poliisi
  "b1-picture-polling-station": "society", // äänestyspaikka
  "a2-picture-school": "work",            // koulu: opiskelu ja työ

  "a1-picture-pharmacy": "health",
  "a2-picture-kela": "society",
  "b1-picture-local-services": "services",
  "b2-picture-shared-outdoor-spaces": "environment",
  // search round 22.12.2026
  "a2-picture-water-pump": "environment",
  "a2-picture-closed-bench": "services",
  "b1-picture-sauna-sign": "culture",
  "a2-picture-hospital-signpost": "health",
  "a2-picture-parcel-locker": "services",
  "b1-picture-yard-path": "housing",
  "b1-picture-street-works": "travel",
  "a1-picture-classroom": "work",
  "a2-picture-mail-carrier": "work",
  "a2-picture-health-centre-doors": "health",
  "a2-picture-reading-hall": "culture",
  "a2-picture-park-flea-market": "services",
  "b1-picture-neighbourhood-event": "society",
  "a2-picture-construction-site": "work",
  "a2-picture-library-reservations": "culture",
  "b1-picture-woodturning": "work",
  "b1-picture-old-drying-rack": "housing",
  // search round 22.12.2026
  "a1-picture-market-food": "services",
  "a2-picture-no-winter-care": "travel",
  "b1-picture-closed-underpass": "travel",
  "b1-picture-move-your-car": "housing",
  // search round 26.12.2026
  "b1-picture-thin-ice": "environment",
  "b1-picture-internet-bus": "society",
  "b1-picture-private-parking": "travel",
  "b1-picture-snow-work": "work",
  "b1-picture-dog-notice": "environment",
  "b1-picture-closed-ski-tracks": "health",
  "a2-picture-vocational-school": "identity",
  "a2-picture-playground-sign": "housing",
  "a2-picture-train-pictograms": "travel",
  "a2-picture-cinema": "culture",
  "a2-picture-health-door-button": "health",
  "b1-picture-delivery-robot": "services",
  "a2-picture-station-platform": "travel",
  "a2-picture-tramline-works": "travel",
  "a2-picture-book-cart": "culture",
  "b1-picture-recycling-truck": "environment",
  "b2-picture-rule-to-the-letter": "society",
  "a1-picture-flea-market-shop": "services",
  "a2-picture-bus-signs": "travel",
  "a1-picture-magazine-room": "identity",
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
  "av-a21-koirasuomea-1": "environment",
  "av-a22-koirasuomea-2": "environment",
  "av-b11-koirasuomea-3": "environment",
  "a2-picture-library-machine": "culture",
  "a1-picture-checkout": "services",
  "b1-picture-laundry-reservation": "housing",
  "b2-picture-heritage-reuse": "culture",
  "av-a13-checkout-price": "services",
  "av-a13-library-directions": "culture",
  "av-a13-neighbour-smalltalk": "housing",
  "av-a21-cafe-food": "services",
});
