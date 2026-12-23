import { describe, expect, it } from "vitest";
import { longestPauses, meanRun, pauseProfile, silencePerMinute, type PauseProfile } from "../src/index.ts";

const RATE = 16_000;
let seed = 1;
const noise = () => ((seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647) * 2 - 1;
/** Speech as syllables: 160 ms of sound, 60 ms weaker. `plan` alternates seconds of speech and seconds of silence. */
function telling(plan: number[], { voice = 0.3, room = 0.001 } = {}): Float32Array {
  const out: number[] = [];
  plan.forEach((seconds, i) => {
    for (let n = 0; n < seconds * RATE; n++) {
      const t = n / RATE, strong = t % 0.22 < 0.16 ? 1 : 0.25;
      out.push((i % 2 ? 0 : voice * strong * Math.sin(2 * Math.PI * 180 * t)) + room * noise());
    }
  });
  return Float32Array.from(out);
}
const read = (x: Float32Array) => { const p = pauseProfile(x, RATE); if (typeof p === "string") throw new Error(p); return p as PauseProfile; };

describe("pauses in the learner's own recording (fluency-432, LEARN-10)", () => {
  it("finds the stops of half a second and more, where they are; the silence around the telling is not counted", () => {
    const p = read(telling([0, 2, 4, 1, 3, 2.5, 5, 1.5]));
    expect(p.pauses).toHaveLength(2);
    expect(p.pauses[0]!.start).toBeCloseTo(6, 0);
    expect(p.pauses[1]!.end - p.pauses[1]!.start).toBeCloseTo(2.5, 0);
    expect(p.seconds).toBeCloseTo(15.5, 0);
    expect(silencePerMinute(p)).toBeGreaterThanOrEqual(12);
    expect(silencePerMinute(p)).toBeLessThanOrEqual(15);
    expect(meanRun(p)).toBeCloseTo(4, 0);
    expect(longestPauses(p, 1)[0]!.start).toBeCloseTo(10, 0);
  });
  it("a long Finnish consonant is never shown as a stop: silence under half a second is part of speaking", () => {
    const p = read(telling([3, 0.3, 2, 0.4, 3]));
    expect(p.pauses).toEqual([]);
    expect(p.runs).toHaveLength(1);
    expect(silencePerMinute(p)).toBe(0);
  });
  it("a quiet voice and a loud one read the same", () => {
    const plan = [4, 1, 3, 2, 4];
    const [loud, quiet] = [read(telling(plan, { voice: 0.6, room: 0.002 })), read(telling(plan, { voice: 0.03, room: 0.0001 }))];
    expect(quiet.pauses).toHaveLength(2);
    expect(quiet.pauses).toHaveLength(loud.pauses.length);
    expect(silencePerMinute(quiet)).toBe(silencePerMinute(loud));
  });
  it("gives no numbers when it cannot know: a loud room, near silence, a few seconds", () => {
    expect(pauseProfile(telling([4, 1, 4], { voice: 0.3, room: 0.12 }), RATE)).toBe("unclear");
    expect(pauseProfile(telling([4, 1, 4], { voice: 0.0005, room: 0.0001 }), RATE)).toBe("unclear");
    expect(pauseProfile(telling([2]), RATE)).toBe("too_short");
    expect(pauseProfile(telling([0, 6, 1, 6]), RATE)).toBe("too_short");
    expect(pauseProfile(new Float32Array(0), RATE)).toBe("too_short");
    expect(() => pauseProfile(new Float32Array(10), 0)).toThrow();
  });
});
