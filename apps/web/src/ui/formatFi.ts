/**
 * Finnish twins of the Ukrainian learner labels, for the inside of an EXAM attempt, which is Finnish (TZ-EXAM-09).
 */

/** «24 s», «1 min», «2 min 23 s» — SI abbreviations as Finnish writes them. Rounded to whole seconds; a negative or
 * missing length reads as 0 s. */
export function durationFi(seconds: number): string {
  const s = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const m = Math.floor(s / 60), r = s % 60;
  return m === 0 ? `${r} s` : r === 0 ? `${m} min` : `${m} min ${r} s`;
}
