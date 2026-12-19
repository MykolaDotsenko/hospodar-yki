/**
 * Echo player (method `shadowing`, docs/29 stage 5): a licensed human recording played one phrase at a time, so the
 * learner can repeat it aloud — or speak along with a long one — and, if they wish, hear themselves in the tab.
 * Phrase cues are found automatically at pauses (scripts/build_echo_cues.py) and are NOT checked by ear; nothing here
 * is a transcript, a key or a score. Research #26: repeating after a voice is motor and listening rehearsal, not
 * spontaneous B1 speech, so it never counts as a speaking attempt.
 */

/** One phrase of a recording: start and end in seconds. */
export type EchoCue = readonly [start: number, end: number];

/** A phrase shorter than this is a cough or a click; longer than this nobody repeats it from memory. */
export const ECHO_CUE_MIN_SECONDS = 0.3;
export const ECHO_CUE_MAX_SECONDS = 11;
/** From this length the learner is told to speak along with the voice rather than after it. */
export const ECHO_LONG_SECONDS = 5;

/**
 * Cues a player may use: at least one, in order, not overlapping, each a phrase-sized stretch inside the recording.
 * A recording whose cues fail is shown without the echo player (fail closed: no guessed boundary).
 */
export function validEchoCues(cues: unknown, durationSeconds: number): cues is EchoCue[] {
  if (!Array.isArray(cues) || cues.length === 0 || !(durationSeconds > 0)) return false;
  let previousEnd = 0;
  for (const c of cues) {
    if (!Array.isArray(c) || c.length !== 2) return false;
    const [a, b] = c as unknown[];
    if (typeof a !== "number" || typeof b !== "number" || !Number.isFinite(a) || !Number.isFinite(b)) return false;
    if (a < previousEnd || b - a < ECHO_CUE_MIN_SECONDS || b - a > ECHO_CUE_MAX_SECONDS || b > durationSeconds + 0.05) return false;
    previousEnd = b;
  }
  return true;
}

/** Where the player is: the phrase index, kept inside the recording. */
export const echoIndex = (index: number, count: number) => Math.min(Math.max(0, Math.trunc(index)), Math.max(0, count - 1));
