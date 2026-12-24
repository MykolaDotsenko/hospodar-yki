/**
 * «Від завдання до тексту» (LEARN-11, yki-constructive-alignment, writing-revision, prompted-self-repair, spaced-retrieval;
 * research/yki №26): original writing tasks in the three kinds of the YKI writing part, two for each set. No task is about what
 * a rehearsal or the writing workshop asks for (examTasks.test.ts), and neither sample text is called a level. Twelve sets are
 * B1, twelve B2.1: there the weaker text does everything asked, and loses on its tone, its reasons or its one-sidedness.
 */
import { validateExamTaskSet, type ExamTaskSet, type LearnerState, type LocalDate } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/exam-prep/writing-tasks-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

export const writingTasksAll: readonly ExamTaskSet[] = (data as unknown as { sets: ExamTaskSet[] }).sets;
if (!writingTasksAll.every(s => validateExamTaskSet(s) && s.skill === "writing")) throw new Error("writing-tasks-v1.json has an invalid set");
export const writingTasks: readonly ExamTaskSet[] = learnerPool(writingTasksAll);
/** «Підготовка до YKI» offers the harder ones apart, in the group «Для рівня 4». */
const HARDER = "B2.1";
export const basicWritingTasks = writingTasks.filter(s => s.level !== HARDER), harderWritingTasks = writingTasks.filter(s => s.level === HARDER);
/** The kinds of text in the order of the exam part. */
export const TASK_KINDS: readonly { kind: string; title_uk: string }[] = [
  { kind: "reply", title_uk: "Відповідь на лист" }, { kind: "message", title_uk: "Повідомлення знайомим і сусідам" },
  { kind: "formal", title_uk: "Офіційне повідомлення" }, { kind: "opinion", title_uk: "Думка з причинами" },
];
/** The task to offer beside other writing: one due today, else the next one not met yet. */
export const writingTaskNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(writingTasks, state, today);
