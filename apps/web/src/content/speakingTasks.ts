/**
 * «Від завдання до відповіді» (LEARN-10, yki-constructive-alignment, pre-task-planning, task-repetition-transfer,
 * spaced-retrieval; research/yki №26): original speaking situations of the kinds that were the hardest in the 2011 data —
 * to persuade, to say that something is wrong, to congratulate, to advise — two for each set. A possible answer of each is
 * read aloud by one synthetic voice (scripts/render_brief_audio.py), after the own one. No situation is about what a
 * rehearsal asks for (speakingTasks.test.ts), and neither sample answer is called a level. Twelve sets are B1, twelve B2.1:
 * there the weaker answer says everything asked, and loses on its reasons, its tone for this listener or its coherence.
 */
import { validateExamTaskSet, type ExamTask, type ExamTaskSet, type LearnerState, type LocalDate } from "@hospodar/domain";
import manifest from "../../../../assets/audio/task-answers/manifest.json";
import data from "../../../../learning/exercises/b1/exam-prep/speaking-tasks-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";
import { recordingOf } from "./readers.ts";

export const speakingTasksAll: readonly ExamTaskSet[] = (data as unknown as { sets: ExamTaskSet[] }).sets;
if (!speakingTasksAll.every(s => validateExamTaskSet(s) && s.skill === "speaking")) throw new Error("speaking-tasks-v1.json has an invalid set");
export const speakingTasks: readonly ExamTaskSet[] = learnerPool(speakingTasksAll);
/** «Підготовка до YKI» offers the harder ones apart, in the group «Для рівня 4». */
const HARDER = "B2.1";
export const basicSpeakingTasks = speakingTasks.filter(s => s.level !== HARDER), harderSpeakingTasks = speakingTasks.filter(s => s.level === HARDER);
export const SPEAKING_KINDS: readonly { kind: string; title_uk: string }[] = [
  { kind: "persuade", title_uk: "Умовити" }, { kind: "upset", title_uk: "Сказати, що щось не так" },
  { kind: "congratulate", title_uk: "Привітати, сказати теплі слова" }, { kind: "advise", title_uk: "Порадити" },
];
/** The situation to offer beside other speaking: one due today, else the next one not met yet. */
export const speakingTaskNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(speakingTasks, state, today);

const files = import.meta.glob("../../../../assets/audio/task-answers/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const answers = new Map((manifest as unknown as { items: { id: string; path: string; duration_seconds: number }[] }).items.map(r => [r.id, recordingOf(r, files[`../../../../${r.path}`]!)]));
export const taskAnswerAudio = (task: Pick<ExamTask, "id">): { src: string; seconds: number } => answers.get(task.id)!;
