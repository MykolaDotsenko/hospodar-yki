/** Genre, purpose and level of the simulation's own tasks (E03-G02): exam code only, shown after an attempt is finished (EXAM-02). */
import { readLabel, type TaskLabel } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/exam-patterns/exam-task-labels-v1.json";

const labels = new Map(Object.entries((data as unknown as { units: Record<string, string> }).units).map(([id, raw]) => {
  const label = readLabel(raw);
  if (!label) throw new Error(`exam-task-labels-v1.json: ${id} has a wrong label`);
  return [id, label] as const;
}));
export const examLabelOf = (sourceId: string): TaskLabel | null => labels.get(sourceId) ?? null;
