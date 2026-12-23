/** «Живі сцени» (comprehensible-input, kirja-puhe, pragmatic-speech-acts): scenes of three filmed restaurant dialogues by Omnia; the videos stay on YouTube. */
import { validateSceneVideo, validateVideoScene, type SceneVideo, type VideoScene } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/listening/video-scenes-v1.json";
import type { Credit } from "./media.ts";
import { learnerPool } from "./release.ts";

const bank = data as unknown as { source: { publisher: string; license: string; license_url: string; page: string }; videos: SceneVideo[]; scenes: VideoScene[] };
export const sceneVideos: readonly SceneVideo[] = bank.videos;
export const videoScenesAll: readonly VideoScene[] = bank.scenes;
if (!sceneVideos.every(validateSceneVideo) || !videoScenesAll.every(s => validateVideoScene(s) && sceneVideos.some(v => v.id === s.video))) throw new Error("video-scenes-v1.json has an invalid scene");
export const videoScenes: readonly VideoScene[] = learnerPool(videoScenesAll);
export const videoOf = (s: Pick<VideoScene, "video">): SceneVideo => sceneVideos.find(v => v.id === s.video)!;
/** The printed scripts: their authors, licence and page (the whole list of authors stands in the bank). */
export const SCENE_CREDIT: Credit = { credit: `Тексти розмов: Johanna Olkku та ін., ${bank.source.publisher}`, licence: bank.source.license, licenceUrl: bank.source.license_url, source: bank.source.page };
