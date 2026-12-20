/**
 * Photo as a YKI situation (domain photoSituation.ts; methods information-gap-decisions, task-based,
 * yki-constructive-alignment): a fact only the photo holds → a message for a real task → the situation changes. Only
 * photos admitted in this build (rights-checked, media.ts) and items the editor did not withhold reach a learner.
 */
import { validatePhotoSituation, type PhotoSituation } from "@hospodar/domain";
import data from "../../../../learning/exercises/a1/image-led/photo-situations-v1.json";
import { pictures } from "./media.ts";
import { learnerPool } from "./release.ts";

const items = learnerPool((data as unknown as { items: PhotoSituation[] }).items);
if (items.some(i => !validatePhotoSituation(i))) throw new Error("a photo situation is invalid");

const LEVELS = ["A1.3", "A2.1", "A2.2", "B1.1", "B1.2", "B2.1"];
/** Each situation with its admitted photo, easier levels first. */
export const photoSituations = items.flatMap(item => {
  const picture = pictures.find(p => p.id === item.image_id);
  return picture ? [{ item, picture }] : [];
}).sort((a, b) => LEVELS.indexOf(a.item.level) - LEVELS.indexOf(b.item.level));
export type PhotoSituationEntry = (typeof photoSituations)[number];
