/**
 * Which life place of «Моє господарство» each external-source mission belongs to (docs/29 code queue 10: «місії в
 * місцях»). An editorial classification by the mission's situation, written here rather than in the sources/ catalogs
 * so the catalogs' review hashes stay unchanged. `null` = a general mission that belongs to no single place (it stays
 * in the missions list only). Every mission the app loads must be listed (externalMissionPlaces.test.ts).
 */
import type { PlaceId } from "@hospodar/domain";

export const EXTERNAL_MISSION_PLACE: Readonly<Record<string, PlaceId | null>> = Object.freeze({
  "oph-everyday-course-booking": "society",
  "oph-everyday-health-center": "health",
  "oph-bus-route-guide": "travel",
  "oph-bus-ask-driver": "travel",
  "oph-neighbor-first-meeting": "housing",
  "oph-neighbor-repair-water": "housing",
  "oph-messages-phone-plan": "services",
  "oph-messages-write-contact": "services",
  "oph-shopping-payments": "services",
  "oph-shopping-delivery": "services",
  "oph-health-sleep": "health",
  "oph-health-doctor": "health",
  "helppoa-listen-main": null,                         // any everyday recording: no single place
  "helppoa-simple-question": null,
  "vierko2-interaction-fix": null,
  "vierko2-write-email": "society",
  "health-need-verbs": "health",
  "health-transitivity": "health",
  "civic-service-question": "society",
  "civic-consumer-return": "services",
  "kielibuusti-public-transport-2024": "travel",
  "kielibuusti-dentist-dialogues-2023": "health",
  "kielibuusti-hotel-reception-2026": "travel",
  "kielibuusti-puhutsa-2026": null,                    // spoken Finnish in general
  "kielibuusti-fiilis-2025": null,
  "kielibuusti-care-dialogues-2026": "work",
  "kielibuusti-literature-podcast-2026": "culture",
  // YouTube video missions (sources/youtube/youtube-video-missions-2026-12.json)
  "ytm-asumiskustannukset": "housing",
  "ytm-palkasta-palkkaan": "work",
  "ytm-hotellihuoneen-varaus": "travel",
  "ytm-hotellin-pyykinpesu": "travel",
  "ytm-kahvihuoneen-fraasit": "work",
  "ytm-sairaana": "health",
  "ytm-veeran-tyohaastattelu": "work",
  "ytm-lauran-paiva": "identity",
  "ytm-tapaamisen-sopiminen": "services",
  "ytm-kerro-itsestasi": "identity",
  "ytm-janetin-flunssa": "health",
  "ytm-tyovuoron-vaihtaminen": "work",
  "ytm-toista-myohastyminen": "work",
  "ytm-hammashuolto": "health",
  "ytm-selkosanomat": "society",
  "ytm-miten-se-kirjoitetaan": "services",
  // media round 3 (20.12.2026): videos for the places that had few or none (culture, environment, society, identity)
  "ytm-mokkiviikonloppu": "culture",       // mökkiviikonloppu: Finnish leisure tradition
  "ytm-paiva-turussa": "culture",          // a day of sights in Turku
  "ytm-elama-jyvaskylassa": "culture",     // life in a Finnish city
  "ytm-yhteisollisyys": "society",         // community, countryside vs city
  "ytm-kela-selkokieli": "society",        // Kela and plain language
  "ytm-uutinen-lupiinit": "environment",   // news: an invasive plant
  "ytm-lauran-paiva-2": "identity",        // one person's day
  "ytm-aamutoimet": "identity",            // own morning routines
  "ytm-kuka-sa-oot": "identity",           // who are you — introducing oneself
  "ytm-ensimmainen-paiva-suomessa": "travel",
  "ytm-hotellin-sisaankirjautuminen": "travel",
  "ytm-erikoissairaanhoito": "health",
  "ytm-veera-kertoo-tyostaan": "work",
  "ytm-etatyopaiva": "work",
  "ytm-ensimmainen-paiva-yliopistossa": "work", // study belongs with work, like the school photo
  "ytm-aleksei-suomeksi-toissa": "work",
  "ytm-arjen-tilanteet": "services",       // shopping, ticket check, phone call
  // web search 20.12.2026 for the places with fewest missions (title and channel confirmed by oEmbed)
  "ytm-kierratys-selkokieli": "environment",
  "ytm-lajittelu-kotona": "environment",
  "ytm-muovin-matka": "environment",
  "ytm-suomeksi-asuminen": "housing",
  "ytm-ensimmainen-oma-koti": "housing",
  "ytm-omaan-kotiin-muuttaminen": "housing",
  "ytm-juhannus": "culture",
  "ytm-ystavanpaiva": "culture",
  "ytm-joulu-suomessa": "culture",
  "ytm-keliakia-laakarissa": "health",
  "ytm-kela-kuntoutus": "society",
  "ytm-luontosuhde": "environment",
  "ytm-koti-ja-naapurit": "housing",
  // media round 4 (20.12.2026): housing, family, elections, everyman's rights + four catalog videos that had no mission
  "ytm-vuokralla-asuminen": "housing",      // Takuusäätiö: renting a flat, lease, rent arrears
  "ytm-neuvola-4-vuotias": "health",        // child health clinic check-up
  "ytm-ruokapaiva-paivakodissa": "identity", // family life: meals in daycare
  "ytm-aanestys-vaalipaivana": "society",   // voting on election day (plain language)
  "ytm-ennakkoaanestys": "society",         // advance voting (plain language)
  "ytm-jokamiehenoikeudet": "environment",  // everyman's rights in the forest
  "ytm-kuuntelu-behm": "culture",           // B1 listening: a story about a person
  "ytm-tyokaverit-tasavertaisesti": "work", // workplace culture
  "ytm-selkokieli-sairaalassa": "health",   // a hospital professional on plain language
  "ytm-puhumisen-oppiminen": null,          // learning to speak and listen: no single place
  // PR #215 (20.12.2026): everyday video missions
  "ytm-kirjastokortti": "culture",
  "ytm-opiskelijan-arki": "housing",
  "ytm-tyopaikan-etasaannot": "work",
  "ytm-ruokakaupan-keskustelut": "services",
  // 23.12.2026: dialogues of the VIERKO project whose script the publisher prints (aoe.fi 4276)
  "ytm-maria-soittaa-tyopaikalle": "work",
  "ytm-marian-tyohaastattelu": "work",
  "ytm-kahvipoytakeskustelu": "work",
  // 23.12.2026: videos of the Omnia course (aoe.fi 2525)
  "ytm-haastattelun-loppuosa": "work",
  "ytm-miksi-opiskella-suomea": "identity",
  // 27.12.2026: people about their own work and life (aoe.fi 6134, 405, 355, 5514, 2284, 2410, 4387) and two short advice videos
  "ytm-yrittaja-seikkailu": "work",            // an entrepreneur's story
  "ytm-yrittaja-langat": "culture",            // handicraft as a hobby and a business
  "ytm-yrittaja-majatalo": "travel",           // a bed and breakfast
  "ytm-uusi-elama-tavaroille": "environment",  // handicraft from recycled things
  "ytm-alanvaihtaja": "work",                  // a new profession as an adult
  "ytm-puhelin-tyopaikalla": "work",           // phone calls at work
  "ytm-yhteiso-ja-kieli": "society",           // a community supports language learning
  "ytm-helsinki-tyopaikkana": "work",          // a city as an employer
  "ytm-kotona-hoivakodissa": "health",         // life in a care home
  "ytm-tyo-paivakodissa": "identity",          // family life: the youngest group of a daycare
  "ytm-metsan-antimet": "environment",         // what a forest gives besides wood
  "ytm-lehmat-laitumella": "environment",      // grazing: animals, food, landscape
  "ytm-ateriarytmi": "health",                 // when and how often to eat
  "ytm-nosta-viisaasti": "work",               // lifting at work
  // Round of 29.12.2026: videos from the same search as the live talk of that day (aoe.fi materials that link to YouTube, and the channels behind them).
  "ytm-hatatilanteessa": "health",
  "ytm-sydaniskuri": "health",
  "ytm-ateria-ikaantyneelle": "health",
  "ytm-muistioireinen": "identity",
  "ytm-liikkumaan-innostaminen": "health",
  "ytm-esteeton-ymparisto": "housing",
  "ytm-suomi-ja-nato": "society",
  "ytm-suomi-ja-eu": "society",
  "ytm-mita-on-diplomatia": "society",
  "ytm-turvallinen-kirjautuminen": "services",
  "ytm-voiko-tahan-luottaa": "society",
  "ytm-pensasaidan-leikkuu": "housing",
  "ytm-retki-navettaan": "travel",
  "ytm-yhteinen-kieli-tyossa": "work",
  "ytm-mita-tasot-tarkoittavat": "identity",
  "ytm-mittojen-otto": "services",
  "ytm-katsomukset-tyossa": "culture",
  "ytm-raha-ja-laskut": "services",
  // Round of 31.12.2026: videos behind aoe.fi materials found together with the live talk of that day.
  "ytm-tuulivoiman-tyontekija": "work",
  "ytm-leikit-ulkona": "identity",
  "ytm-luonnonlaidun": "environment",
  "ytm-ole-rehellinen": "society",
  "ytm-elamaa-viljapellolla": "environment",
  "ytm-mika-on-kieliprofiili": "identity",
  "ytm-apua-verkossa": "services",
  "ytm-kompostin-perustaminen": "housing",
  "ytm-numerot-arjessa": "housing",
  "ytm-metsa-ja-hiili": "environment",
  "ytm-rehtori-kertoo": "work",
  "ytm-laakkeet-turvallisesti": "health",
});
