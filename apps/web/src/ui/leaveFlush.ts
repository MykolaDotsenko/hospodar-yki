/**
 * Typing in a task is saved after a short pause (650 ms; the exam editor 1.2 s). Leaving inside that pause — the phone's
 * Back, the header link, another screen — used to drop what was typed last: the pause timer died with the screen
 * (measured: « Voitteko tulla?» typed 0.3 s before Back was gone when the learner came back). A waiting save is now
 * registered here; the app runs every waiting save just before it changes the screen, and when the page is hidden or
 * closed. Each save runs once: at the end of its pause or on leaving, whichever comes first. The screens' own guards
 * (an edit generation, a step in progress) still decide whether anything is written.
 */
const waiting = new Set<() => void>();
/** Saves that have begun and are not confirmed yet: the next screen waits for them before it looks for an unfinished task. */
const running = new Set<Promise<unknown>>();

/** Run `save` after `delay` ms, or at once if the learner leaves first. Returns the effect cleanup. */
export function debouncedSave(save: () => void | Promise<unknown>, delay = 650): () => void {
  let done = false;
  const run = () => {
    if (done) return;
    done = true; clearTimeout(timer); waiting.delete(run);
    const going = save();
    if (!going) return;
    const kept: Promise<unknown> = going.catch(() => { /* a screen reports its own save failure */ }).finally(() => running.delete(kept));
    running.add(kept);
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

/** Resolves when the saves already begun are over (at once if there are none), or after `limit` ms: a stuck save never holds a screen. */
export async function savesSettled(limit = 1500): Promise<void> {
  if (running.size === 0) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([Promise.all([...running]), new Promise(done => { timer = setTimeout(done, limit); })]);
  clearTimeout(timer);
}

/** Waiting saves (tests). */
export const waitingSaves = () => waiting.size;
