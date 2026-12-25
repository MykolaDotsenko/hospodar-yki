import { labelLine } from "../content/taskLabels.ts";

/**
 * Under the title of a task: its genre, its purpose and the level its author aimed at (E03-G02). In reading and listening the
 * purpose waits for the own answers, because a question may ask for it (content/taskLabels.ts).
 */
export function TaskKind({ id, answered = false }: { id: string; answered?: boolean }) {
  const line = labelLine(id, answered);
  return line ? <p className="muted task-kind" data-testid="task-kind"><span className="visually-hidden">Тип завдання: </span>{line}</p> : null;
}
