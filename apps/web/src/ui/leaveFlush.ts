/**
 * Typing in a task is saved after a short pause (650 ms; the exam editor 1.2 s). Leaving inside that pause — the phone's
 * Back, the header link, another screen — used to drop what was typed last: the pause timer died with the screen
 * (measured: « Voitteko tulla?» typed 0.3 s before Back was gone when the learner came back). A waiting save is now
 * registered here; the app runs every waiting save just before it changes the screen, and when the page is hidden or
 * closed. Each save runs once: at the end of its pause or on leaving, whichever comes first. The screens' own guards
 * (an edit generation, a step in progress) still decide whether anything is written.
 */
const waiting = new Set<() => void>();

/** Run `save` after `delay` ms, or at once if the learner leaves first. Returns the effect cleanup. */
export function debouncedSave(save: () => void, delay = 650): () => void {
  let done = false;
  const run = () => {
    if (done) return;
    done = true; clearTimeout(timer); waiting.delete(run);
    save();
  };
  const timer = setTimeout(run, delay);
  waiting.add(run);
  return () => { clearTimeout(timer); waiting.delete(run); };
}

/** Called by the app just before it leaves a screen, and when the page is hidden or closed. */
export function flushOnLeave() {
  for (const run of [...waiting]) {
    try { run(); } catch { /* a screen reports its own save failure */ }
  }
}

/** Waiting saves (tests). */
export const waitingSaves = () => waiting.size;
