/**
 * «Послухати двічі» (yki-constructive-alignment, evidence-guided-listening, unseen-diagnostics, spaced-retrieval; QL-07):
 * passages of the human recordings the app already has (stories read aloud and real conversations, learning/exercises/b1/
 * audio-long), with new statements and short questions of the kind the listening part asks (research/yki №26). The recording,
 * its text, its credit and its explained words stay with their lesson; this bank owns only the questions and the place.
 */
import { hasDiagnosticEvidence, twiceOf, validateTwiceSet, type LearnerState, type ListeningLesson, type LocalDate, type ReadingGloss, type TwiceKind, type TwiceListen, type TwiceSet } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/exam-prep/listen-twice-v1.json";
import { creditFor, cuesFor, glossesFor, liveVoiceOf, mediaFor, novellaLessons, talkLessons, type LessonCredit } from "./listening.ts";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

const lessons: readonly ListeningLesson[] = [...novellaLessons, ...talkLessons];
export const twiceLesson = (l: Pick<TwiceListen, "lesson">): ListeningLesson | null => lessons.find(x => x.id === l.lesson) ?? null;
export interface TwiceRecording {
  src: string; /** Where the passage sounds in its file, in seconds. */ span: readonly [number, number]; whole: boolean;
  text: string; /** Where every line of the text begins and ends, with its place in the text. */ lines: readonly { at: number; end: number; from: number; to: number }[];
  glosses: ReadingGloss[] | null; credit: LessonCredit | null; voice_uk: string; note_uk: string;
}
const built = new Map<string, TwiceRecording>();
/** The passage as it is heard: its lines, its text and the words explained in it. */
export function twiceRecording(l: TwiceListen): TwiceRecording {
  const ready = built.get(l.id);
  if (ready) return ready;
  const lesson = twiceLesson(l), src = lesson && mediaFor(lesson).audio, live = lesson && liveVoiceOf(lesson);
  if (!lesson || !src || !live) throw new Error(`${l.id}: no recording ${l.lesson}`);
  const cues = cuesFor(lesson).filter(c => !l.span || (c.start >= l.span[0] - .01 && c.end <= l.span[1] + .01));
  let text = "";
  const lines = cues.map(c => { const said = c.text.replace(/\s+/g, " ").trim(), at = text ? text.length + 1 : 0; text = text ? `${text} ${said}` : said; return { at, end: at + said.length, from: c.start, to: c.end }; });
  const glosses = glossesFor(lesson)?.glosses.filter(g => new RegExp(`(?<![\\p{L}])${g.term_fi.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u").test(text)) ?? [];
  const out: TwiceRecording = { src, span: l.span ?? [0, lesson.duration_seconds], whole: !l.span, text, lines, glosses: glosses.length ? glosses : null, credit: creditFor(lesson), voice_uk: live.voice_uk, note_uk: live.captions_note_uk };
  built.set(l.id, out);
  return out;
}
/** Where the words that answer a question sound: the lines of the recording they stand in. */
export function twicePlace(l: TwiceListen, evidence: string): [number, number] | null {
  const { text, lines } = twiceRecording(l), at = text.indexOf(evidence);
  if (at < 0) return null;
  const inside = lines.filter(c => c.at < at + evidence.length && c.end > at);
  return inside.length ? [inside[0]!.from, inside[inside.length - 1]!.to] : null;
}

export const twiceAll: readonly TwiceSet[] = (data as unknown as { sets: TwiceSet[] }).sets;
if (!twiceAll.every(validateTwiceSet)) throw new Error("listen-twice-v1.json has an invalid set");
/** A set needs both of its recordings: one without its lesson in this build is left out. */
export const twiceSets: readonly TwiceSet[] = learnerPool(twiceAll).filter(s => twiceLesson(s.listen) && twiceLesson(s.delayed_check.listen));
export const twiceNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(twiceSets, state, today);
/** The learner has already answered about this recording in its lesson: the run is a repeat, and says so (LE-01). */
export const twiceMet = (state: LearnerState, set: TwiceSet, mode: "discover" | "check"): boolean =>
  twiceLesson(twiceOf(set, mode))?.questions.some(q => hasDiagnosticEvidence(state, q.id)) ?? false;
/** The other way round: a lesson whose recording has already been heard here, with its text after the answers. */
export const heardTwice = (state: Pick<LearnerState, "cards">, lessonId: string): boolean => twiceSets.some(s => {
  const reviews = state.cards[s.id]?.reviews ?? 0;
  return (reviews > 0 && s.listen.lesson === lessonId) || (reviews > 1 && s.delayed_check.listen.lesson === lessonId);
});
export const TWICE_KIND: Record<TwiceKind, { title_uk: string; about_uk: string }> = {
  story: { title_uk: "Розповіді", about_uk: "Одна людина читає вголос, повільно й чітко." },
  talk: { title_uk: "Живі розмови", about_uk: "Люди говорять зі звичайною швидкістю, без підготовленого тексту. Це важче." },
};
