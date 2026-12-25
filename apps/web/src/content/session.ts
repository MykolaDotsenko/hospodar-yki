/**
 * Candidates for «План заняття» (packages/domain/src/sessionPlan.ts), built only from LEARN pools that already exclude
 * EXAM items and, in a release build, unpublished items (learnerPool). Nothing here is stored.
 */
import { grammarCheckTaskId, delayedTransferQueue, dueCards, externalRecallsDue, localDate, pictureRecallsDue, pictureRepeatsDue, placeOfTask, practiceDue, skillRetentionQueue, skillRetentionTaskId, workshopStatus,
  type LearnerState, type SessionCandidates, type SessionTask, type YkiSkill } from "@hospodar/domain";
import { exercises } from "./cloze.ts";
import { spacedCards } from "./words.ts";
import { transferBank } from "./transfer.ts";
import { grammarChecks } from "./grammarCheck.ts";
import { skillRetentionBank } from "./skillRetention.ts";
import { FAMILIES, workshopItems } from "./workshop.ts";
import { formChecksDue } from "./formChecks.ts";
import { readingItems } from "./reading.ts";
import { LONG_TEXT_MINUTES, longTexts } from "./longTexts.ts";
import { listeningLessons } from "./listening.ts";
import { clinicItems } from "./writingClinic.ts";
import { dialogues } from "./dialogues.ts";
import { placeIndex } from "./places.ts";
import { externalMissions } from "./externalMissions.ts";
import { pictureBank, pictureMissions } from "./pictureMissions.ts";
import { showsDraft } from "./release.ts";

/** Editorial estimates in minutes, shown as «≈» (not measured): a reading text or a recording with its questions, a
 *  dialogue with role-play, a writing-clinic message with its rewrite and new situation. */
export const TASK_MINUTES: Readonly<Record<YkiSkill, number>> = Object.freeze({ reading: 8, listening: 8, speaking: 10, writing: 15 });
export type SessionView = "reading" | "longread" | "listening" | "writing" | "dialogue";
export interface SessionTaskInfo extends SessionTask { title_fi: string; view: SessionView }

/**
 * Evidence written only when a whole task is finished — what marks a plan block done. Reading, listening and dialogues
 * save all their evidence at the end; the writing clinic saves the first draft early (WritingClinicScreen.persistFirst),
 * so only its `-transfer` (after model and rewrite) finishes it.
 */
const DONE_SUFFIX: Readonly<Record<YkiSkill, string>> = Object.freeze({ reading: "-transfer", listening: "", writing: "-transfer", speaking: "-roleplay" });
/** Listening evidence is keyed by the shared prefix of the lesson's question ids (b1long-1-q1 → b1long-1). */
const listeningPrefix = (l: { id: string; questions: { id: string }[] }) => {
  const prefixes = new Set(l.questions.map(q => q.id.replace(/-q\d+$/, "")));
  return prefixes.size === 1 ? [...prefixes][0]! : l.id;
};
/** A long recording is heard once and once more in places, then come the questions: about 1.5 times its length and five minutes. */
export const listeningMinutes = (seconds: number): number => Math.max(TASK_MINUTES.listening, Math.round(seconds / 60 * 1.5 + 5));
const info = (item: unknown, id: string, skill: YkiSkill, view: SessionView, title_fi: string, prefix: string, minutes = TASK_MINUTES[skill]): SessionTaskInfo => ({
  id, skill, view, title_fi, prefix, donePrefix: `${prefix}${DONE_SUFFIX[skill]}`, minutes, place: placeOfTask(placeIndex, prefix)?.place ?? null,
  // From what the entry is built from (builtFrom), as the draft note is: a lesson made from checked units (the training
  // recordings) is checked although the entry itself carries no marker. Anything untraceable stays a draft (fail closed).
  releasable: !showsDraft(item),
});
export const sessionTasks: SessionTaskInfo[] = [
  ...readingItems.map(i => info(i, i.id, "reading", "reading", i.title_fi, i.id)),
  ...longTexts.map(t => info(t, t.id, "reading", "longread", t.title_fi, t.id, LONG_TEXT_MINUTES)),
  ...listeningLessons.map(l => info(l, l.id, "listening", "listening", l.title_fi, listeningPrefix(l), listeningMinutes(l.duration_seconds))),
  ...clinicItems.map(c => info(c, c.id, "writing", "writing", c.title_fi, c.id)),
  ...dialogues.map(d => info(d, d.id, "speaking", "dialogue", d.title_fi, d.id)),
];
export const taskInfo = (id: string) => sessionTasks.find(t => t.id === id) ?? null;
/** Not-yet-proofread tasks are planned in every build: they carry their note, and a release build no longer hides them. */
export const PLAN_DRAFTS = true;

export function sessionCandidates(state: LearnerState, now: Date = new Date()): SessionCandidates {
  const today = localDate(now);
  const delayed = [
    ...delayedTransferQueue(state, transferBank, now).filter(q => q.due).map(q => ({ id: q.taskId, prefix: q.taskId })),
    ...skillRetentionQueue(state, skillRetentionBank, now).filter(q => q.due).map(q => ({ id: skillRetentionTaskId(q.skill), prefix: skillRetentionTaskId(q.skill) })),
    ...grammarChecks(state, now).filter(q => q.due).map(q => ({ id: grammarCheckTaskId(q.family), prefix: grammarCheckTaskId(q.family) })),
  ];
  const phrases = practiceDue(state, spacedCards, today).map(c => c.id);         // practice cards and marked words
  const grammar = dueCards(state, today).filter(c => exercises.some(e => e.id === c.id)).map(c => c.id);
  // Later own recalls of external-source and live-voice picture missions, oldest first (laterRecall.ts).
  const recalls = [...externalRecallsDue(externalMissions, state, today).map(r => ({ id: r.mission.id, opens: r.opens })),
    ...pictureRecallsDue(pictureMissions.map(m => m.lesson), state, today).map(r => ({ id: r.lesson.lesson_id, opens: r.opens }))]
    .sort((a, b) => a.opens.localeCompare(b.opens) || a.id.localeCompare(b.id)).map(r => r.id);
  const weak = workshopStatus(state, FAMILIES, workshopItems, today).filter(w => w.isBottleneck && w.set.length > 0);
  const pick = weak.find(w => w.retestDue) ?? weak[0];
  return {
    review: { delayed, phrases, grammar, forms: formChecksDue(state, today).map(f => f.id), recalls,
      photos: pictureRepeatsDue(pictureBank(state), state, today).map(r => r.next.lesson_id) },
    weakSpot: pick ? { family: pick.family, retestDue: pick.retestDue, set: pick.set } : null,
    tasks: sessionTasks,
  };
}
