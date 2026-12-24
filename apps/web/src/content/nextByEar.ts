/** IV2-02, the last step of the caption ladder: which story read aloud by a person comes after a video or a filmed conversation. */
import { hasDiagnosticEvidence, nextByEar, placeOfTheme, type LearnerState, type ListeningLesson, type PlaceId } from "@hospodar/domain";
import { heardTwice } from "./listenTwice.ts";
import { novellaLessons, type NovellaListening } from "./listening.ts";

const themeOf = (l: ListeningLesson): PlaceId | null => placeOfTheme((l as unknown as { topic?: string }).topic);
/** Only the stories: a real voice again, and the other recordings stay unheard for the delayed listening checks. */
const recordings = novellaLessons.map(l => ({ id: l.id, place: themeOf(l), level: l.level_target, seconds: l.duration_seconds }));

export interface EarOffer { lesson: NovellaListening; /** The shared theme; null when only another theme has something new. */ place: PlaceId | null }
export function earOffer(watched: { topic?: string; level: string }, state: LearnerState): EarOffer | null {
  const heard = new Set(novellaLessons.filter(l => heardTwice(state, l.id) || l.questions.some(q => hasDiagnosticEvidence(state, q.id))).map(l => l.id));
  const place = placeOfTheme(watched.topic), next = nextByEar({ place, level: watched.level }, recordings, heard);
  return next ? { lesson: novellaLessons.find(l => l.id === next.id)!, place: next.samePlace ? place : null } : null;
}
