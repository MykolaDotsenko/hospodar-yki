import { describe, expect, it } from "vitest";
import { helperRequest, speechFacts, speechParts, type PauseProfile } from "../src/index.ts";

const profile = (runs: [number, number][]): PauseProfile => ({ seconds: runs[runs.length - 1]![1] - runs[0]![0], runs: runs.map(([start, end]) => ({ start, end })),
  pauses: runs.slice(1).map(([start], i) => ({ start: runs[i]![1], end: start })) });

describe("own speech as text (LEARN-10, R04)", () => {
  it("own speech: the recording is cut only at its own silences, into parts short enough to write down", () => {
    const p = profile([[0.4, 2], [2.6, 4], [5, 8.1], [9, 20], [21, 22]]);
    expect(speechParts(p)).toEqual([{ start: 0.4, end: 8.1 }, { start: 9, end: 20 }, { start: 21, end: 22 }]);   // 11 s without a stop stays whole
    expect(speechParts(p, 4).map(x => x.start)).toEqual([0.4, 5, 9, 21]);
    expect(p.runs[0]).toEqual({ start: 0.4, end: 2 });                                                            // the profile itself is not changed
  });
  it("own speech: only words, seconds and silences are counted — no level, no norm", () => {
    const f = speechFacts(profile([[1, 5], [6, 11]]), "Hei, minä … tulen kello 9. ");
    expect(f).toEqual({ words: 5, seconds: 10, pauses: 1, silence: 1 });
  });
  it("the ready request asks for the message first, a few mistakes with reasons and no level; relaxed speech is not a mistake", () => {
    const speech = helperRequest({ skill: "speaking", prompt_fi: "Soita ja siirrä aika.", response_fi: " Moi, mä soitan… " });
    expect(speech).toContain("Soita ja siirrä aika.");
    expect(speech).toContain("Moi, mä soitan…");
    expect(speech).toMatch(/не називай рівень/);
    expect(speech).toMatch(/Розмовні форми/);
    expect(helperRequest({ skill: "writing", prompt_fi: "x", response_fi: "y" })).not.toMatch(/Розмовні форми/);
    expect(speech.indexOf("Чи виконано завдання")).toBeLessThan(speech.indexOf("помилок"));
  });
});
