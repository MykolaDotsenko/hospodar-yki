import { describe, expect, it } from "vitest";
import { inputAudio, inputByEar, inputSets } from "./structuredInput.ts";
import recordings from "../../../../assets/audio/structured-input/manifest.json";

const exam = Object.values(import.meta.glob("./exam.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>)[0]!;

describe("structured-input sentences by ear (one synthetic voice, not checked by ear)", () => {
  it("every sentence to understand has its own recording; a sentence the learner completes has none — it would say the key", () => {
    const m = recordings as unknown as { synthetic: boolean; speakers: number; checked_by_ear: boolean; items: { key: string }[] };
    expect([m.synthetic, m.speakers, m.checked_by_ear]).toEqual([true, 1, false]);
    const wanted = inputSets.flatMap(s => [...s.items.map((_, i) => `${s.id}:${i}`), ...s.delayed_check.items.map((_, i) => `${s.id}:d7:${i}`)]);
    expect(m.items.map(r => r.key).sort()).toEqual([...wanted].sort());
    for (const s of inputSets) {
      expect(inputByEar(s), s.id).toBe(true);
      const urls = [...s.items.map((_, i) => inputAudio(s.id, "discover", i)), ...s.delayed_check.items.map((_, i) => inputAudio(s.id, "check", i))];
      expect(new Set(urls).size, s.id).toBe(7);
      expect(inputAudio(s.id, "discover", s.items.length)).toBeNull();
    }
  });
  it("the exam loads neither the sets nor their recordings", () => {
    expect(exam).not.toMatch(/structured-input|structuredInput/);
  });
});
