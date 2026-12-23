/**
 * A photo mission returns with ANOTHER photo (IV-REQ-06, IV-06, spaced-retrieval; docs/11 «Picture + Ukrainian gloss in
 * learning only, then independent production»).
 *
 * A week after the last photo mission of a life place the learner describes a photo of the same place never met
 * before — first alone, as in every photo mission, so nothing of the earlier photo, its models or its translation helps.
 * When it is finished, the learner's own two first descriptions stand side by side for the learner's own comparison;
 * nothing is graded and nothing says which one is better.
 *
 * One return per place, not one per mission: six finished missions of a place ask for one new photo, not six, and any
 * new photo mission there starts the week again. A mission whose own later task names a day (laterRecall.ts) comes back
 * from memory first; the week to the new photo starts when that recall is answered. No unmet photo left, or the finish
 * has left the bounded history: nothing is offered — no reminder rather than a wrong one. The week is one fixed interval,
 * not a measured optimum.
 */
import { localDate, type LearnerState, type LocalDate } from "./learner.ts";
import { laterRecallId, recallDaysSince } from "./laterRecall.ts";
import { pictureRecall, type PictureLesson } from "./pictureMission.ts";

export const PICTURE_REPEAT_DAYS = 7;
/** `next`: the photo mission that comes back in place of `earlier`; `opens` may lie ahead. */
export interface PictureRepeat { place: string; earlier: PictureLesson; since: LocalDate; opens: LocalDate; next: PictureLesson }
/** The photo and voice missions on offer, the life place of each, and photos the learner met elsewhere (photo situations). */
export interface PictureBank { lessons: readonly PictureLesson[]; placeOf: (lessonId: string) => string | null; metImages?: ReadonlySet<string> }
type History = Pick<LearnerState, "diagnostics" | "archivedDiagnosticIds">;

const LEVELS = ["A1.3", "A2.1", "A2.2", "B1.1", "B1.2", "B2.1"];
const addDays = (day: LocalDate, n: number): LocalDate => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
/** The day this evidence was first saved, null when there is none or it has left the kept history. */
function savedOn(taskId: string, state: History): LocalDate | null {
  const days = (state.diagnostics ?? []).filter(d => d.taskId === taskId).map(d => new Date(d.completedAt))
    .filter(d => !Number.isNaN(d.getTime())).map(d => localDate(d)).sort();
  return days[0] ?? null;
}
const photoOnly = (l: PictureLesson) => !l.audio_id;
const describedOn = (l: PictureLesson, state: History) => savedOn(`${l.lesson_id}-transfer`, state);

/** One entry per place, soonest first. */
export function pictureRepeats(bank: PictureBank, state: History): PictureRepeat[] {
  const known = new Set([...(state.archivedDiagnosticIds ?? []), ...(state.diagnostics ?? []).map(d => d.taskId)]);
  const met = new Set(bank.metImages ?? []);
  for (const l of bank.lessons) if (known.has(l.lesson_id) || known.has(`${l.lesson_id}-transfer`)) met.add(l.image_id);
  const byPlace = new Map<string, PictureLesson[]>();
  for (const l of bank.lessons.filter(photoOnly)) {
    const place = bank.placeOf(l.lesson_id);
    if (place) byPlace.set(place, [...(byPlace.get(place) ?? []), l]);
  }
  return [...byPlace].flatMap(([place, rows]) => {
    const recalls = rows.map(l => pictureRecall(l, state).state);
    if (recalls.some(r => r === "due" || r === "upcoming")) return [];          // from memory first
    const last = rows.flatMap(l => { const day = describedOn(l, state); return day ? [{ l, day, since: savedOn(laterRecallId({ id: l.lesson_id }), state) ?? day }] : []; })
      .sort((a, b) => b.day.localeCompare(a.day) || a.l.lesson_id.localeCompare(b.l.lesson_id));
    if (!last.length) return [];
    const since = last.map(x => x.since).sort().at(-1)!;
    const level = LEVELS.indexOf(last[0]!.l.level);
    // the nearest printed level; of two equally near the harder one (the place is no longer new), then the order of the bank
    const next = rows.map((l, i) => ({ l, i, far: Math.abs(LEVELS.indexOf(l.level) - level) })).filter(x => !met.has(x.l.image_id))
      .sort((a, b) => a.far - b.far || LEVELS.indexOf(b.l.level) - LEVELS.indexOf(a.l.level) || a.i - b.i)[0];
    return next ? [{ place, earlier: last[0]!.l, since, opens: addDays(since, PICTURE_REPEAT_DAYS), next: next.l }] : [];
  }).sort((a, b) => a.opens.localeCompare(b.opens) || a.place.localeCompare(b.place));
}
export const pictureRepeatsDue = (bank: PictureBank, state: History, today: LocalDate = localDate()) =>
  pictureRepeats(bank, state).filter(r => r.opens <= today);
/** The nearest day a photo returns that is not open yet, and how many return that day; null when none. */
export function nextPictureRepeatDay(bank: PictureBank, state: History, today: LocalDate = localDate()): { day: LocalDate; count: number } | null {
  const days = pictureRepeats(bank, state).map(r => r.opens).filter(d => d > today);
  return days.length ? { day: days[0]!, count: days.filter(d => d === days[0]).length } : null;
}

/**
 * For the end of a photo mission met for the first time: the learner's own first description of the latest photo of the
 * same place, made at least a week before `today`. Null when there is none or its text is no longer kept.
 */
export function earlierDescription(l: PictureLesson, bank: PictureBank, state: History, today: LocalDate = localDate()):
  { lesson: PictureLesson; text: string; days: number } | null {
  const place = bank.placeOf(l.lesson_id);
  if (!place || !photoOnly(l)) return null;
  return bank.lessons.filter(x => x.lesson_id !== l.lesson_id && photoOnly(x) && bank.placeOf(x.lesson_id) === place).flatMap(x => {
    const day = describedOn(x, state);
    const text = (state.diagnostics ?? []).find(d => d.taskId === x.lesson_id)?.response.replace(/^\[picture, unassisted first attempt\]\s*/, "").trim() ?? "";
    const days = day ? recallDaysSince(day, today) : 0;
    return text && days >= PICTURE_REPEAT_DAYS ? [{ lesson: x, text, days }] : [];
  }).sort((a, b) => a.days - b.days || a.lesson.lesson_id.localeCompare(b.lesson.lesson_id))[0] ?? null;
}
