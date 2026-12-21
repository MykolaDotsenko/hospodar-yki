/**
 * Words of this photo (methods multimedia-dual-code, glosses, spaced-retrieval; research #27 COG-01 retrieval, COG-08
 * spacing; registry «isolated-word-lists-only»: never a bare list — every word stands in a sentence about the photo).
 *
 * A photo mission's support step (after the learner's own frozen description) shows a few things that are really visible
 * on THAT photo, each in a short Finnish sentence about it, with the Ukrainian meaning of the word as it stands there and
 * its dictionary form. The photo stays in view (dual coding: picture + word + meaning). The learner may mark a word
 * «Повторити згодом» (pictureReducer MARK_WORD, support step only); the final save of the mission schedules each marked
 * word for the next day (words.ts scheduleMarkedWords). In «Практика» the word comes back WITHOUT the photo and without
 * the meaning: its sentence about the photo → own meaning → the key and the dictionary form → an own new sentence
 * (ungraded). That is the method's own measure: delayed recall without the image.
 *
 * Content: learning/exercises/a1/image-led/photo-words-v1.json, one item per photo (`image_id`), proofread like every
 * other LEARN unit. The card finds a word at its first whole-word occurrence in the item's sentences joined in order, so
 * a word must first appear in its own sentence (validatePhotoWords checks it).
 */
import type { PracticeCard } from "./practice.ts";
import { glossMarks } from "./reading.ts";
import { glossBaseParts, MARKED_WORDS_MAX, wordCard } from "./words.ts";

export interface PhotoWord { term_fi: string; sentence_fi: string; gloss_uk: string; base_uk: string }
export interface PhotoWords {
  id: string; image_id: string;
  /** A short Finnish name of the photo: how a review card names where its word was met («Kerrostalo Keravalla»). */
  title_fi: string;
  words: PhotoWord[]; quality_status: string; is_official_exam: boolean;
}

/** At least this many words per photo (fewer is not worth a section), at most MARKED_WORDS_MAX (anti-overload). */
export const PHOTO_WORDS_MIN = 3;

/** The item's sentences as one text, in order (what a word card cuts its sentence from). */
export const photoWordsText = (p: Pick<PhotoWords, "words">): string => p.words.map(w => w.sentence_fi.trim()).join(" ");

const cyrillic = /\p{Script=Cyrillic}/u;

/**
 * Fail closed: every word is a whole word of its own sentence and appears there first; meanings are Ukrainian, with no
 * Finnish word in brackets (a screen reader would read it in a Ukrainian voice).
 */
export function validatePhotoWords(x: unknown): x is PhotoWords {
  const p = x as PhotoWords;
  if (!p || typeof p !== "object" || !/^pw-[a-z\d-]{1,80}$/.test(String(p.id)) || typeof p.image_id !== "string" || !p.image_id ||
      `pw-${p.image_id}` !== p.id || typeof p.title_fi !== "string" || !/^\S.{0,58}\S$/.test(p.title_fi) || cyrillic.test(p.title_fi) ||
      p.is_official_exam !== false || typeof p.quality_status !== "string" ||
      !Array.isArray(p.words) || p.words.length < PHOTO_WORDS_MIN || p.words.length > MARKED_WORDS_MAX) return false;
  const terms = p.words.map(w => w?.term_fi);
  if (new Set(terms).size !== terms.length) return false;
  if (!p.words.every(w => typeof w.term_fi === "string" && w.term_fi.trim() === w.term_fi && w.term_fi &&
      typeof w.sentence_fi === "string" && /^\S.*[.!?]$/.test(w.sentence_fi) && !/[.!?]\s/.test(w.sentence_fi) && !cyrillic.test(w.sentence_fi) &&
      typeof w.gloss_uk === "string" && cyrillic.test(w.gloss_uk) && !/\([^)]*[A-Za-zÅÄÖåäö]/.test(w.gloss_uk) &&
      glossBaseParts(w.base_uk) !== null)) return false;
  // Each word's first whole-word occurrence in the joined text lies inside its own sentence.
  const text = photoWordsText(p);
  const marks = glossMarks(text, p.words.map(w => ({ term_fi: w.term_fi, gloss_uk: w.gloss_uk })));
  if (!marks) return false;
  let start = 0;
  return p.words.every(w => {
    const m = marks.find(k => k.term === w.term_fi)!;
    const inside = m.start >= start && m.end <= start + w.sentence_fi.length;
    start += w.sentence_fi.length + 1;
    return inside;
  });
}

/** The review card of each word of a photo (served only once the learner has marked it). */
export function photoWordCards(p: PhotoWords): PracticeCard[] {
  const text = photoWordsText(p);
  return p.words.map(w => {
    const card = wordCard({ id: p.id, title_fi: p.title_fi, text, kind: "photo" }, w, p.quality_status);
    if (!card) throw new TypeError(`photo word ${w.term_fi} is not a whole word of its sentence`);
    return card;
  });
}
