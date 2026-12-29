/**
 * «На час» (yki-constructive-alignment, digital-task-literacy, prompted-self-repair, spaced-retrieval; LEARN-10, LEARN-11;
 * research/yki №26 §7, item 19): original short trainings in writing and speaking with a practice clock, two rounds for each
 * set. A possible answer to every spoken task is read by one synthetic voice (scripts/render_brief_audio.py), after the own
 * one, and the learner is told so. No task is about what a simulation asks for (examForms.test.ts).
 */
import { timedChoices, timedRoundMinutes, validateTimedSet, type LearnerState, type LocalDate, type TimedSet, type TimedTask } from "@hospodar/domain";
import manifest from "../../../../assets/audio/timed-answers/manifest.json";
import data from "../../../../learning/exercises/b1/exam-prep/timed-training-v1.json";
import { nextSet } from "./nextSet.ts";
import { recordingOf } from "./readers.ts";
import { learnerPool } from "./release.ts";

export const timedAll: readonly TimedSet[] = (data as unknown as { sets: TimedSet[] }).sets;
if (!timedAll.every(validateTimedSet)) throw new Error("timed-training-v1.json has an invalid set");
export const timedSets: readonly TimedSet[] = learnerPool(timedAll);
export const timedTexts = timedSets.filter(s => s.skill === "writing"), timedTalks = timedSets.filter(s => s.skill === "speaking");
/** The training to offer beside other tasks of a skill: one due today, else the next one not met yet. */
export const timedNext = (skill: TimedSet["skill"], state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(skill === "writing" ? timedTexts : timedTalks, state, today);
/** Minutes to plan for: the calmer clock, and the look at the answer after it. */
export const timedPlanMinutes = (s: TimedSet): number => 5 + (s.skill === "speaking" ? timedRoundMinutes(timedChoices(s)[0]!) : timedChoices(s)[0]!);

const files = import.meta.glob("../../../../assets/audio/timed-answers/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const answers = new Map((manifest as unknown as { items: { id: string; path: string; duration_seconds: number }[] }).items.map(r => [r.id, recordingOf(r, files[`../../../../${r.path}`]!)]));
/** The possible answer to a spoken task, read aloud. */
export const timedAnswerAudio = (task: Pick<TimedTask, "id">): { src: string; seconds: number } => answers.get(task.id)!;
