import { useLayoutEffect, useRef } from "react";
import { focusQuietly } from "./stepStart.ts";
import { isTaskKey, useTaskOpen } from "./taskOpen.ts";

/**
 * A part of a screen that the learner opens from a list — a card, a lesson, a mission — is a screen of its own: it
 * starts at its top with its heading in focus (R10-02). The page used to keep the offset of the list, or the browser
 * anchored it to a button both views share, so the last card of 120 opened on its end with the heading far above.
 *
 * Going back to the list returns to the row the learner opened — in view and in focus — so a long list does not begin
 * again from its first row. A row says what it opens with `data-opens={key}`.
 *
 * `key` names what is shown now (null while the screen is still finding out); `run` restarts the same key (the same
 * card once more). Nothing happens for the first key: arriving on the screen is the app's own step, and it restores
 * the place after Back.
 */
export function useSubScreen(key: string | null, run = 0): void {
  const last = useRef<{ key: string; run: number } | null>(null);
  useTaskOpen(isTaskKey(key));
  useLayoutEffect(() => {
    if (key === null) return;                                             // still finding out what to show
    const from = last.current;
    last.current = { key, run };
    if (!from || (from.key === key && from.run === run)) return;
    const main = document.getElementById("main");
    if (!main) return;
    const row = from.key === key ? undefined : [...main.querySelectorAll<HTMLElement>("[data-opens]")].find(e => e.dataset.opens === from.key);
    // a row in a folded part of the list: unfold it, or the learner would land on something that is not shown
    for (let d = row?.closest("details"); d; d = d.parentElement?.closest("details")) d.open = true;
    if (row) { row.scrollIntoView({ block: "center" }); row.focus({ preventScroll: true }); return; }
    window.scrollTo(0, 0);
    const heading = main.querySelector<HTMLElement>("h1");
    if (heading) focusQuietly(heading);
  }, [key, run]);
}
