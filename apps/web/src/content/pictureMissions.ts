/**
 * Image-led missions (learning/exercises/a1/image-led) and live-voice missions (learning/exercises/a1/audio-visual,
 * A1.3–B1.1), joined with rights-admitted local photos and human recordings. No admitted photo or recording → the
 * mission is not offered. Both run the same flow: own first answer (frozen) → models → a new situation without them.
 */
import { knownTaskIds, situationDone, validatePictureLesson, type LearnerState, type PictureBank, type PictureLesson } from "@hospodar/domain";
import data from "../../../../learning/exercises/a1/image-led/lessons.json";
import voiced from "../../../../learning/exercises/a1/audio-visual/lessons.json";
import { illustrations, openRecordings, pictures } from "./media.ts";
import { builtFrom, learnerPool } from "./release.ts";
import { photoWordsFor } from "./photoWords.ts";
import { PICTURE_MISSION_PLACE } from "./pictureMissionPlaces.ts";
import { photoSituations } from "./photoSituations.ts";

interface VoiceLesson {
  lesson_id: string; level: string; title_uk: string; image_id: string; audio_id: string; audio_relation_uk: string;
  listen_fi: string; first_task_fi: string; first_task_uk: string; repair_task_fi: string; model_after_attempt_fi: string[];
  transfer_task_fi: string; transfer_task_uk: string; delayed_prompt_fi: string; scaffold_illustration_id: string | null; response_status: string;
}

/** An audio-visual lesson in the picture-mission shape (the content file keeps its own field names). */
export const voiceAsPicture = (v: VoiceLesson): PictureLesson => ({
  lesson_id: v.lesson_id, image_id: v.image_id, level: v.level, topic: "live-voice", skills: ["listening", "writing"],
  initial_prompt_fi: v.first_task_fi, scaffold_after_attempt_fi: v.model_after_attempt_fi, transfer_prompt_fi: v.transfer_task_fi,
  response_status: v.response_status, audio_id: v.audio_id, listen_fi: v.listen_fi, audio_relation_uk: v.audio_relation_uk,
  task_uk: v.first_task_uk, transfer_uk: v.transfer_task_uk, repair_fi: v.repair_task_fi, later_fi: v.delayed_prompt_fi,
  scaffold_illustration_id: v.scaffold_illustration_id, title_uk: v.title_uk,
});

const photoMissions = learnerPool((data as unknown as { items: PictureLesson[] }).items).flatMap(l => {
  const picture = pictures.find(p => p.id === l.image_id);
  return validatePictureLesson(l) && picture ? [builtFrom({ lesson: l, picture, audio: null, illustration: null, words: photoWordsFor(picture.id) }, l)] : [];
});

/** Live voice first heard by the learner's own play; an illustration that shows a solution comes only after the first answer. */
const voiceMissions = learnerPool((voiced as unknown as { items: VoiceLesson[] }).items).flatMap(v => {
  const lesson = voiceAsPicture(v);
  const picture = pictures.find(p => p.id === lesson.image_id);
  const audio = openRecordings.find(r => r.id === lesson.audio_id);
  const illustration = lesson.scaffold_illustration_id ? illustrations.find(i => i.id === lesson.scaffold_illustration_id) ?? null : null;
  return validatePictureLesson(lesson) && picture && audio ? [builtFrom({ lesson, picture, audio, illustration, words: photoWordsFor(picture.id) }, v)] : [];
});

/** Photo missions in order of level (A1.3 first), so a learner finds the easy ones at the top of a growing list. */
const byLevel = <T extends { lesson: PictureLesson }>(xs: T[]) => [...xs].sort((x, y) => x.lesson.level.localeCompare(y.lesson.level));

export const pictureMissions = [...byLevel(photoMissions), ...voiceMissions];

/**
 * The row title of a mission: the lesson's own short Ukrainian title, or the first sentence of the photo's Ukrainian description
 * — the place it shows. The rest of that description says what to look for («Тут можна робити покупки»), so it waits for
 * the step after the learner's own first answer, as the mission's intro promises.
 */
export const missionTitle = (m: { lesson: PictureLesson; picture: { alt_uk: string } }) =>
  m.lesson.title_uk || m.picture.alt_uk.split(/\.\s/)[0]!.replace(/\.\s*$/, "");

/**
 * What the return with another photo works on (domain pictureRepeat.ts): the missions, their life places and the photos
 * this learner already met in «Фото → ситуація YKI», which shows many of the same photos.
 */
export function pictureBank(state: Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">): PictureBank {
  const known = knownTaskIds(state);
  return { lessons: pictureMissions.map(m => m.lesson), placeOf: id => PICTURE_MISSION_PLACE[id] ?? null,
    metImages: new Set(photoSituations.filter(x => situationDone(x.item, known)).map(x => x.item.image_id)) };
}
