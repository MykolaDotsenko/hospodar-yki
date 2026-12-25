/**
 * «Хід думки» (yki-constructive-alignment, graduated-task-sequencing, prompted-self-repair, spaced-retrieval; research/yki
 * №26 §7): original opinion texts for following a writer's thought from paragraph to paragraph. The texts come neither from
 * a rehearsal nor from the other reading practice (thoughtLine.test.ts).
 */
import { thoughtWords, validateThoughtSet, type LearnerState, type LocalDate, type ThoughtKind, type ThoughtSet, type ThoughtText } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/exam-prep/thought-line-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

export const thoughtAll: readonly ThoughtSet[] = (data as unknown as { sets: ThoughtSet[] }).sets;
if (!thoughtAll.every(validateThoughtSet)) throw new Error("thought-line-v1.json has an invalid set");
export const thoughtSets: readonly ThoughtSet[] = learnerPool(thoughtAll);
/** The set to offer beside other reading: one due today, else the next one not met yet. */
export const thoughtNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(thoughtSets, state, today);
/** How much there is to read, to the nearest ten. */
export const thoughtAbout = (t: ThoughtText): number => Math.round(thoughtWords(t) / 10) * 10;
/** What each kind of question asks for, and what helps with it next time. */
export const THOUGHT_KIND: Record<ThoughtKind, { name: string; advice: string }> = {
  main: { name: "головна думка", advice: "Спитай себе одним реченням: чого автор хоче від читача? Приклад або поступка — ще не головна думка." },
  role: { name: "навіщо це сказано", advice: "Прочитай речення перед прикладом і після нього: приклад щось показує — чи автор із чимось погоджується, щоб потім заперечити?" },
  link: { name: "до чого це стосується", advice: "Слова «se», «siksi», «niin», «silloin» вказують назад. Підстав замість них те, на що вони вказують, і прочитай речення ще раз." },
  infer: { name: "що звідси випливає", advice: "Прямо цього не сказано. Назви факт із тексту, з якого це випливає. Немає такого факту — це здогад, а не висновок." },
  tone: { name: "як автор до цього ставиться", advice: "Шукай слова, які нічого не додають до фактів: «kyllä», «silti», «ehkä», «sekin». У них і видно ставлення." },
};
