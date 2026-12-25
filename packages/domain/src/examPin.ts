/**
 * UC-09, EXAM-10: a choice in a simulation is stored as the NUMBER of the option. When the app is updated and the question
 * is reworded between two visits, the same number may point at another option, and the learner would read an answer they
 * never gave. So an attempt keeps, per task, a short stamp of what the answer belongs to: the question and its options.
 *
 *  - An attempt still running: a choice whose question changed is taken out and its number is told, never moved to an
 *    option by guess. An own text or recording is never taken out: it stays the learner's, and says what it says.
 *  - A finished attempt is never rewritten. A choice whose question changed is not shown and not counted (examAudio.ts,
 *    status «changed»); the points of that day stay in the history.
 *  - An attempt from before the stamps: nothing can be known, so nothing is taken out and the screen says so.
 *
 * The stamp holds no key. The text and the recording are left out on purpose: a corrected letter there does not move an answer.
 */
import type { ExamItem, ExamSession } from "./exam.ts";

/** What the running attempt knows about its tasks; `dropped`: choices taken out; `late`: stamped only after answers were given. */
export interface TaskPin { stamps: Record<string, string>; dropped?: string[]; late?: true }

export function taskStamp(item: Pick<ExamItem, "kind" | "prompt" | "options">): string {
  const text = JSON.stringify([item.kind, item.prompt, item.options ?? null]);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, "0");
}
const stampsFor = (items: readonly ExamItem[]) => Object.fromEntries(items.map(i => [i.id, taskStamp(i)]));
/** The stamps of this attempt; null when it has none, or when what is stored is damaged. */
export function taskPinOf(session: ExamSession): TaskPin | null {
  const p = session.tasks as Partial<TaskPin> | undefined;
  if (!p || typeof p !== "object" || !p.stamps || typeof p.stamps !== "object" || Array.isArray(p.stamps)) return null;
  return { stamps: Object.fromEntries(Object.entries(p.stamps).filter(([, v]) => typeof v === "string" && /^[0-9a-f]{8}$/.test(v))),
    ...(Array.isArray(p.dropped) ? { dropped: p.dropped.filter(x => typeof x === "string") } : {}), ...(p.late === true ? { late: true as const } : {}) };
}
export const pinTasks = (session: ExamSession, items: readonly ExamItem[]): ExamSession => ({ ...session, tasks: { stamps: stampsFor(items) } });

const chosen = (session: ExamSession, item: ExamItem) => Boolean(item.options) && String(session.answers[item.id] ?? "").trim() !== "";
/** Is this a choice given to a question that has since been reworded? */
export function isTaskChanged(session: ExamSession, item: ExamItem): boolean {
  const known = taskPinOf(session)?.stamps[item.id];
  return known !== undefined && chosen(session, item) && known !== taskStamp(item);
}
/** Nothing is known about the questions some of the choices were given to: the attempt is older than the stamps. */
export const tasksUnknown = (session: ExamSession, items: readonly ExamItem[]): boolean => {
  const pin = taskPinOf(session);
  return items.some(i => chosen(session, i)) && (pin === null || pin.late === true);
};

/**
 * An attempt found again on opening, set against the tasks as they are now. The same object when nothing has to change
 * (so nothing is saved). The place in the attempt never points past its last task.
 */
export function settleTasks(session: ExamSession, items: readonly ExamItem[]): { session: ExamSession; dropped: string[] } {
  if (session.finishedAt || items.length === 0) return { session, dropped: [] };
  const pin = taskPinOf(session), now = stampsFor(items), index = Math.min(session.index, items.length - 1);
  if (!pin) return { session: { ...session, index, tasks: { stamps: now, ...(items.some(i => chosen(session, i)) ? { late: true as const } : {}) } }, dropped: [] };
  const dropped = items.filter(i => isTaskChanged(session, i)).map(i => i.id);
  if (index === session.index && dropped.length === 0 && items.every(i => pin.stamps[i.id] === now[i.id])) return { session, dropped };
  const answers = Object.fromEntries(Object.entries(session.answers).filter(([id]) => !dropped.includes(id)));
  const all = [...new Set([...(pin.dropped ?? []), ...dropped])];
  return { session: { ...session, index, answers, tasks: { stamps: now, ...(all.length ? { dropped: all } : {}), ...(pin.late ? { late: true as const } : {}) } }, dropped };
}
