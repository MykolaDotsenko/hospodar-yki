/**
 * Pauses in the learner's own recording (fluency-432, LEARN-10; research/pedagogy №26 §18). Only sound against silence is measured, on
 * the device: no words, no pronunciation, no correctness, no level. The learner sees how much of a telling was silence and
 * where the long stops are, and compares his or her own rounds — never a norm or another person.
 *
 *  - A frame counts as sound when it is less than 25 dB below the loudest frames of the same recording, so a quiet telling
 *    and a loud one are treated alike. The limit was chosen and checked on the app's own human recordings (docs/ARCHITECTURE.md).
 *  - A pause is a silence of at least half a second. Research on second language fluency uses about 0.25–0.3 s; here it is
 *    longer on purpose: the hold of a long Finnish consonant (kukka, tyttö) must never be shown to a learner as a stop.
 *  - Silence before the first and after the last word belongs to pressing the button, not to speaking.
 *  - A recording that is nearly silent, or whose background is loud beside the voice, gives no numbers at all.
 */
export const PAUSE_MIN_SECONDS = 0.5;
const SOUND_BELOW_LOUDEST_DB = 25, MIN_SOUND_SECONDS = 0.08, FRAME = 0.02, MIN_VOICE_DB = -55, MIN_CONTRAST_DB = 22, MIN_SPEECH_SECONDS = 3;

export interface Stretch { start: number; end: number }
export interface PauseProfile {
  /** From the first to the last sound. */
  seconds: number;
  /** Silences of at least half a second, in order; times count from the start of the recording. */
  pauses: Stretch[];
  /** What was said without a stop, in order. */
  runs: Stretch[];
}
export type PauseReading = PauseProfile | "too_short" | "unclear";

const at = (sorted: ArrayLike<number>, share: number) => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))]!;

export function pauseProfile(samples: ArrayLike<number>, rate: number): PauseReading {
  if (!(rate > 0)) throw new RangeError("rate");
  const size = Math.round(rate * FRAME), frames = Math.floor(samples.length / size);
  if (frames * FRAME < MIN_SPEECH_SECONDS) return "too_short";
  const level = new Float64Array(frames);
  for (let f = 0; f < frames; f++) {
    let mean = 0, sum = 0;
    for (let i = f * size; i < (f + 1) * size; i++) mean += samples[i]!;
    mean /= size;                                                         // a microphone's constant offset is not sound
    for (let i = f * size; i < (f + 1) * size; i++) sum += (samples[i]! - mean) ** 2;
    level[f] = 10 * Math.log10(sum / size + 1e-10);
  }
  const sorted = Float64Array.from(level).sort(), loudest = at(sorted, 0.97), quietest = at(sorted, 0.03);
  if (loudest < MIN_VOICE_DB) return "unclear";
  if (loudest - quietest < MIN_CONTRAST_DB) return "unclear";                 // a loud background: quiet speech would pass for silence
  const threshold = Math.max(loudest - SOUND_BELOW_LOUDEST_DB, quietest + 6);
  const sounds: Stretch[] = [];
  for (let f = 0; f < frames; f++) {
    if (level[f]! < threshold) continue;
    let e = f; while (e + 1 < frames && level[e + 1]! >= threshold) e++;
    const last = sounds[sounds.length - 1], start = f * FRAME, end = (e + 1) * FRAME;
    if (last && start - last.end < 0.2) last.end = end; else sounds.push({ start, end });
    f = e;
  }
  const runs: Stretch[] = [];
  for (const s of sounds.filter(x => x.end - x.start >= MIN_SOUND_SECONDS)) {              // a click or a breath is not speech
    const last = runs[runs.length - 1];
    if (last && s.start - last.end < PAUSE_MIN_SECONDS) last.end = s.end; else runs.push({ ...s });
  }
  if (runs.reduce((n, r) => n + r.end - r.start, 0) < MIN_SPEECH_SECONDS) return "too_short";
  return { seconds: runs[runs.length - 1]!.end - runs[0]!.start, runs, pauses: runs.slice(1).map((r, i) => ({ start: runs[i]!.end, end: r.start })) };
}

/** Silence in one minute of speaking: rounds of different length can be compared. */
export const silencePerMinute = (p: PauseProfile): number => Math.round(p.pauses.reduce((n, x) => n + x.end - x.start, 0) / p.seconds * 60);
/** How long one speaks on average before stopping, in seconds (one decimal). */
export const meanRun = (p: PauseProfile): number => Math.round(p.runs.reduce((n, x) => n + x.end - x.start, 0) / p.runs.length * 10) / 10;
/** The longest stops, longest first: at most `n`. */
export const longestPauses = (p: PauseProfile, n = 2): Stretch[] => [...p.pauses].sort((a, b) => (b.end - b.start) - (a.end - a.start)).slice(0, n);
