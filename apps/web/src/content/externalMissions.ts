/**
 * Missions with an external source (CURATED-09): the saved mission catalogs in sources/. Original task drafts around a
 * publisher's recording, text or YouTube video (OPH, Kielibuusti, aoe.fi, sources/youtube), link only. S2-pending: a release build keeps S2-published or owner-accepted editor-checked units.
 */
import { toExternalMission, type ExternalMission, type ExternalSourceItem } from "@hospodar/domain";
import oph from "../../../../sources/audio/oph-adult-spoken-finnish-2026-10.json";
import verified from "../../../../sources/learning/a2-b1-verified-source-missions-2026-10.json";
import dialogues from "../../../../sources/audio/authentic-dialogues-2026-10.json";
import videos from "../../../../sources/youtube/youtube-video-missions-2026-12.json";
import { learnerPool } from "./release.ts";

const rows = (x: unknown) => learnerPool((x as { items: ExternalSourceItem[] }).items);
export const externalMissionGroups: { id: string; title_uk: string; missions: ExternalMission[] }[] = [
  { id: "oph-paivaa", title_uk: "OPH: розмовна фінська для дорослих (Päivää!)", missions: rows(oph).map(toExternalMission).filter((m): m is ExternalMission => !!m) },
  { id: "verified", title_uk: "OPH Helppoa suomea, VIERKO та інші відкриті джерела", missions: rows(verified).map(toExternalMission).filter((m): m is ExternalMission => !!m) },
  { id: "dialogues", title_uk: "Діалоги видавця Kielibuusti", missions: rows(dialogues).map(toExternalMission).filter((m): m is ExternalMission => !!m) },
  { id: "videos", title_uk: "Відео на YouTube: суть, нова ситуація, пізніше з пам'яті", missions: rows(videos).map(toExternalMission).filter((m): m is ExternalMission => !!m) },
];
export const externalMissions = externalMissionGroups.flatMap(g => g.missions);
