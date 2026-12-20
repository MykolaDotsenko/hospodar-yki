/**
 * Unfinished LEARN Picture Mission is a device-local checkpoint, not a grade.
 * Reconstruct the phase by passing a frozen first attempt through the original
 * domain reducer before exposing any models, gloss or independent transfer.
 */
import {
  pictureReducer, startPicture, PICTURE_MAX_CHARS,
  type PictureLesson, type PictureSession,
} from "@hospodar/domain";

export interface PictureDraftMaterial {
  lesson: PictureLesson;
  picture: { id: string; url: string; alt_fi: string; alt_uk: string; credit: unknown };
  /** The live-voice recording of a voice mission; none for a photo mission. */
  audio?: { id: string; url: string; credit: unknown } | null;
  /** The words of this photo the learner may mark for review (photoWords.ts); none → nothing may be marked. */
  words?: { words: readonly { term_fi: string }[] } | null;
}

export interface PictureDraftPayload {
  session: PictureSession;
  input: string;
  contentFingerprint: string;
}

export function pictureFingerprint(material: PictureDraftMaterial): string {
  // Detect changes in the editorial content, picture, recording or provenance. Not an authenticity signature.
  // A photo mission hashes exactly what it always did, so its kept drafts stay valid.
  const text = JSON.stringify(material.audio
    ? [material.lesson, material.picture, { id: material.audio.id, url: material.audio.url, credit: material.audio.credit }]
    : [material.lesson, material.picture]);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export const picturePayload = (session: PictureSession, input: string, material: PictureDraftMaterial): PictureDraftPayload => ({
  session, input, contentFingerprint: pictureFingerprint(material),
});

/** Fail closed on a forged stage, changed material or unearned access to model answers. */
export function validPictureDraft(value: unknown, material: PictureDraftMaterial): value is PictureDraftPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as Record<string, unknown>;
  if (Object.keys(p).sort().join("|") !== "contentFingerprint|input|session" ||
      typeof p.input !== "string" || p.input.length > PICTURE_MAX_CHARS ||
      p.contentFingerprint !== pictureFingerprint(material) ||
      !p.session || typeof p.session !== "object" || Array.isArray(p.session)) return false;

  const s = p.session as PictureSession;
  // `slower` (a slower live voice before the first answer, on record as help) exists only on a voice mission;
  // `review` (marked words of the photo) only once the words were shown, and only words this photo has.
  const keys = Object.keys(s).filter(k => k !== "slower" && k !== "review").sort().join("|");
  const terms = material.words?.words.map(w => w.term_fi) ?? [];
  if (keys !== "first|lessonId|phase|transfer" ||
      ("slower" in s && !(s.slower === true && material.lesson.audio_id)) ||
      ("review" in s && !(Array.isArray(s.review) && s.review.length > 0 && s.phase !== "look" &&
        new Set(s.review).size === s.review.length && s.review.every(t => typeof t === "string" && terms.includes(t)))) ||
      s.lessonId !== material.lesson.lesson_id ||
      (s.phase !== "look" && s.phase !== "support" && s.phase !== "transfer") ||
      typeof s.first !== "string" || typeof s.transfer !== "string" ||
      s.first.length > PICTURE_MAX_CHARS || s.transfer !== "" ||
      (s.phase === "support" && p.input !== "")) return false;
  try {
    let replay = startPicture(material.lesson);
    if (s.slower) replay = pictureReducer(replay, material.lesson, { type: "SLOWER" });
    if (s.phase === "support" || s.phase === "transfer") {
      if (!s.first || s.first !== s.first.trim()) return false;
      replay = pictureReducer(replay, material.lesson, { type: "SUBMIT_FIRST", text: s.first });
      for (const term of s.review ?? []) replay = pictureReducer(replay, material.lesson, { type: "MARK_WORD", term });
    }
    if (s.phase === "transfer")
      replay = pictureReducer(replay, material.lesson, { type: "CONTINUE" });
    return JSON.stringify(replay) === JSON.stringify(s);
  } catch { return false; }
}
