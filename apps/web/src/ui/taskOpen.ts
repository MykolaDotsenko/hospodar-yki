import { useLayoutEffect } from "react";

/**
 * While an exercise is open, the page says so on its root (`data-task`): on a phone the styles then leave one line above
 * the exercise, the way up, and the brand row and the section names wait outside it (UIO-08, COG-07; brand §9 rule 11).
 * Counted, because an exercise may stand inside another screen that marks itself. Never used by the exam, which has its
 * own focused mode.
 */
let open = 0;
const show = () => { const root = document.documentElement; if (open > 0) root.dataset.task = "open"; else delete root.dataset.task; };
export function useTaskOpen(on: boolean): void {
  useLayoutEffect(() => {
    if (!on) return;
    open++; show();
    return () => { open--; show(); };
  }, [on]);
}

/** Keys of useSubScreen that name a list, a choice or a notice, not an open exercise. */
const NOT_A_TASK: readonly string[] = ["list", "library", "kinds", "blocked", "crossword"];
export const isTaskKey = (key: string | null): boolean => key !== null && !NOT_A_TASK.includes(key) && !key.startsWith("kind:");
