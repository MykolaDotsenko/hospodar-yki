/**
 * The lesson the learner left in the middle, for «Твій наступний крок» on Home (COG-11 pause and resume, AC-19). Every
 * mission keeps its own unfinished run on this device; this only finds the latest one and says where it opens. It reads
 * ids and times, never the learner's text, and stores nothing.
 */
import { leftOpen, WARM_UP_ID } from "@hospodar/domain";
import { taskById } from "../content/course.ts";
import { exercises } from "../content/cloze.ts";
import { dialogues } from "../content/dialogues.ts";
import { externalMissions } from "../content/externalMissions.ts";
import { listeningLessons } from "../content/listening.ts";
import { masterclasses } from "../content/masterclasses.ts";
import { photoSituations } from "../content/photoSituations.ts";
import { missionTitle, pictureMissions } from "../content/pictureMissions.ts";
import { ruleNames } from "../content/grammarRules.ts";
import { nearNames } from "../content/nearSets.ts";
import { sentenceSetNames } from "../content/sentenceSets.ts";
import { gameTitle } from "../content/gameNames.ts";
import { learnerR08Tasks } from "../content/r08.ts";
import { SERIES_ID } from "../content/reactionSeries.ts";
import { libraryTexts, readingItems } from "../content/reading.ts";
import { soundSets } from "../content/soundLength.ts";
import { videoScenes } from "../content/videoScenes.ts";
import { clinicItems } from "../content/writingClinic.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { baseDrafts, gameDrafts, sentenceDrafts, callDrafts, dealDrafts, matterDrafts, briefDrafts, discoveryDrafts, externalDrafts, fastDrafts, generalDrafts, inputDrafts, letterDrafts, linkDrafts, listenerDrafts, timedDrafts, longDrafts, masterclassDrafts, packDrafts, partsDrafts, pathDrafts,
  pictureRecallDrafts, r08Drafts, readPracticeDrafts, recallDrafts, sceneDrafts, SERIES_DRAFT_ID, seriesDrafts, situationDrafts, soundDrafts, stanceDrafts, stemDrafts, taskDrafts, thoughtDrafts, realDrafts, toldDrafts, twiceDrafts, viewDrafts, voiceDrafts } from "../storage/practiceDrafts.ts";
import type { HomeTarget } from "./HomeScreen.tsx";
import type { PlanTarget } from "./SessionPlanPanel.tsx";

export interface Unfinished { id: string | null; view: PlanTarget | Extract<HomeTarget, "library" | "masterclass" | "diagnostic">; title: string; lang: "fi" | "uk"; savedAt: string }
type Found = Omit<Unfinished, "savedAt">;

const fi = (view: Found["view"], id: string, title: string | undefined): Found | null => title ? { id, view, title, lang: "fi" } : null;
const uk = (view: Found["view"], id: string | null, title: string | undefined): Found | null => title ? { id, view, title, lang: "uk" } : null;
const task = (id: string): Found | null => { const t = taskById(id); return t && { id, view: t.view, title: t.title, lang: t.lang }; };
const later = (id: string) => id + "-later";
const photo = (id: string) => { const m = pictureMissions.find(x => x.lesson.lesson_id === id); return m && missionTitle(m); };
const outside = (id: string): [string, "fi" | "uk"] | null => { const m = externalMissions.find(x => x.id === id); return m ? (m.title_uk ? [m.title_uk, "uk"] : [m.title_fi, "fi"]) : null; };
const external = (id: string, start: string): Found | null => { const t = outside(id); return t && { id: start, view: "external", title: t[0], lang: t[1] }; };

/** Every store of unfinished lessons in localStorage, with how an entry of it opens. unfinished.test.ts: none is missing. */
export const KEPT: readonly { read: () => Record<string, { savedAt: string }>; open: (id: string) => Found | null }[] = [
  ...[{ read: readPracticeDrafts }, inputDrafts, stemDrafts, linkDrafts, partsDrafts, discoveryDrafts, briefDrafts, toldDrafts, callDrafts, dealDrafts, matterDrafts, taskDrafts, letterDrafts, generalDrafts, twiceDrafts, packDrafts, viewDrafts,
    thoughtDrafts, realDrafts, fastDrafts, stanceDrafts, listenerDrafts, timedDrafts, voiceDrafts, longDrafts].map(s => ({ read: s.read, open: task })),
  { read: pathDrafts.read, open: id => uk("rules", id, id === WARM_UP_ID ? "Граматика впереміш" : id.startsWith("gs-probe-") ? "Що вже знаєш із граматики" : ruleNames.find(r => r.id === id)?.title_uk ?? nearNames.find(s => s.id === id)?.title_uk) },
  { read: sentenceDrafts.read, open: id => uk("sentences", id, sentenceSetNames.find(s => s.id === id)?.title_uk) },
  { read: gameDrafts.read, open: id => uk("games", id, gameTitle(id.replace(/-back$/, "")) ?? undefined) },
  { read: baseDrafts.read, open: id => uk("sentences", id, "Чи тримається основа") },
  { read: seriesDrafts.read, open: id => id === SERIES_DRAFT_ID ? uk("practice", SERIES_ID, "П'ять ситуацій поспіль") : null },
  { read: masterclassDrafts.read, open: id => uk("masterclass", null, masterclasses.find(m => m.id === id) && "Майстер-клас") },   // its list marks which one
  { read: r08Drafts.read, open: id => uk("meaning", id, learnerR08Tasks.find(t => t.id === id) && "Значення → форма") },
  { read: soundDrafts.read, open: id => uk("sounds", id, soundSets.find(s => s.id === id)?.title_uk) },
  { read: sceneDrafts.read, open: id => uk("scenes", id, videoScenes.find(s => s.id === id)?.title_uk) },
  { read: situationDrafts.read, open: id => uk("pictures", id, photoSituations.find(s => s.item.id === id) && "Ситуація з фото") },
  { read: externalDrafts.read, open: id => external(id, id) },
  { read: recallDrafts.read, open: id => external(id, later(id)) },
  { read: pictureRecallDrafts.read, open: id => uk("pictures", later(id), photo(id)) },
];

type Rows = Pick<LearnerRepository, "readMissionDraft" | "readClinicDraft" | "readReadingDraft" | "readListeningDraft" | "readDialogueDraft" | "readPictureDraft" | "readDiagnosticDraft">;
/** The latest unfinished lesson of the last days, or null. A store that cannot be read is passed over: Home stays usable. */
export async function unfinishedLesson(repository: Rows, now: Date = new Date()): Promise<Unfinished | null> {
  const found: Unfinished[] = [], add = (savedAt: string, f: Found | null | undefined) => { if (f && typeof savedAt === "string") found.push({ ...f, savedAt }); };
  for (const s of KEPT) for (const [id, d] of Object.entries(s.read())) add(d?.savedAt, s.open(id));
  const row = async <T extends { savedAt: string }>(read: () => Promise<T | null>, open: (d: T) => Found | null) => {
    try { const d = await read(); if (d) add(d.savedAt, open(d)); } catch { /* the mission's own screen reports it */ }
  };
  await Promise.all([
    row(() => repository.readMissionDraft(), d => uk("mission", d.mission.taskId, exercises.find(e => e.id === d.mission.taskId) && "Граматика в контексті")),
    row(() => repository.readClinicDraft(), d => fi("writing", d.session.itemId, clinicItems.find(i => i.id === d.session.itemId)?.title_fi)),
    row(() => repository.readReadingDraft(), d => fi(libraryTexts.some(t => t.id === d.session.itemId) ? "library" : "reading", d.session.itemId,
      (libraryTexts.find(t => t.id === d.session.itemId) ?? readingItems.find(t => t.id === d.session.itemId))?.title_fi)),
    row(() => repository.readListeningDraft(), d => fi("listening", d.session.lessonId, listeningLessons.find(l => l.id === d.session.lessonId)?.title_fi)),
    row(() => repository.readDialogueDraft(), d => fi("dialogue", d.session.itemId, dialogues.find(x => x.id === d.session.itemId)?.title_fi)),
    row(() => repository.readPictureDraft(), d => uk("pictures", d.session.lessonId, photo(d.session.lessonId))),
    row(() => repository.readDiagnosticDraft(), () => uk("diagnostic", null, "Коротке знайомство")),
  ]);
  return leftOpen(found, now);
}
