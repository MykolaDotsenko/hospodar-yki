/**
 * Words of a photo (domain photoWords.ts; methods multimedia-dual-code, glosses, spaced-retrieval): a few things really
 * visible on the photo, each in a sentence about it, shown with a photo mission's models after the own description. Only
 * photos admitted in this build (rights-checked, media.ts) and items the editor did not withhold reach a learner. A word
 * card is served only once the learner has marked its word.
 */
import { photoWordCards, validatePhotoWords, type PhotoWords, type PracticeCard } from "@hospodar/domain";
import data from "../../../../learning/exercises/a1/image-led/photo-words-v1.json";
import { pictures } from "./media.ts";
import { builtFrom, learnerPool } from "./release.ts";

const items = learnerPool((data as unknown as { items: PhotoWords[] }).items);
if (items.some(i => !validatePhotoWords(i))) throw new Error("a photo-words item is invalid");

/** The words of each admitted photo, by photo id. */
const byImage = new Map(items.filter(i => pictures.some(p => p.id === i.image_id)).map(i => [i.image_id, i]));
export const photoWordsFor = (imageId: string): PhotoWords | null => byImage.get(imageId) ?? null;
/** Every photo-words item this build shows. */
export const photoWordItems: readonly PhotoWords[] = [...byImage.values()];

/** Review cards of every photo word in this build; each carries its item's proofreading state. */
export const photoWordCardsAll: PracticeCard[] = photoWordItems.flatMap(i =>
  photoWordCards(i).map(c => builtFrom(c, i)));
