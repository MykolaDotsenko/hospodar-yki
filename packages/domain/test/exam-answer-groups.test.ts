/**
 * Exam results by part (EXAM-08 results after a durable finish): the per-item answers are shown grouped as the attempt ran
 * them — each part once, and inside reading/listening each text or recording once with its title — so a learner reviewing
 * a mistake knows which part and text it came from. Real mini-rehearsal content.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { answerGroups, buildItems, createSession, finishSession, scoreAttempt, writeAnswer, type ExamItem } from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const json = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const content = { reading: json("learning/exercises/b1/contextual/reading-pack-v1.json"), listening: json("learning/exercises/b1/audio-long/lessons.json"),
  baseline: json("learning/exercises/b1/diagnostics/baseline-v1.json") };
const blueprints = json("learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json").blueprints;
const T0 = new Date("2026-12-19T10:00:00Z");

describe("answers by part after a finished rehearsal", () => {
  for (const blueprint of blueprints) {
    it(`${blueprint.id}: every answer exactly once, parts in route order, each text or recording once with its title`, () => {
      const items: ExamItem[] = buildItems(blueprint, content);
      const done = finishSession(writeAnswer(createSession(blueprint.id, 0, T0, `s-${blueprint.id}`), items[0]!.id, "0", T0), T0);
      const { details } = scoreAttempt(items, done);
      const groups = answerGroups(items, details);
      // nothing added, dropped or reordered: flattening the groups gives the scored details in item order
      expect(groups.flatMap(g => g.sources.flatMap(s => s.details))).toEqual(details);
      expect(groups.map(g => g.skill)).toEqual([...new Set(items.map(i => i.skill))]);          // reading, listening, writing, speaking
      for (const g of groups) {
        expect(new Set(g.sources.map(s => s.sourceId)).size).toBe(g.sources.length);            // a source never splits into two runs
        for (const s of g.sources) {
          const own = items.filter(i => i.sourceId === s.sourceId);
          expect(s.details.map(d => d.id)).toEqual(own.map(i => i.id));
          if (g.skill === "reading" || g.skill === "listening") expect(s.heading).toBe(own[0]!.heading);   // the text or recording's title
          else expect(s.heading).toBeUndefined();                                                 // a writing/speaking prompt is its own heading
        }
      }
    });
  }
  it("a detail with no item is a programming error, never a silently dropped answer", () => {
    const items: ExamItem[] = buildItems(blueprints[0], content);
    expect(() => answerGroups(items, [{ id: "not-an-item" }])).toThrow("No item for answer not-an-item");
  });
});
