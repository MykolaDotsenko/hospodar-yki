import { describe, expect, it } from "vitest";
import { answerPlaces, answerPlaceSegments, glossMarks, glossSentence, isEditorCheckedItem, READING_GLOSS_MAX, validWordGlosses } from "@hospodar/domain";
import bank from "../../../../learning/exercises/b1/audio-long/listening-glosses-v1.json";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import { allListeningLessons, glossesFor, listeningLessons, mediaFor } from "./listening.ts";

const sets = (bank as unknown as { items: { id: string; lesson_id: string; glosses: { term_fi: string; gloss_uk: string; base_uk?: string }[]; quality_status: string }[] }).items;
const examIds = new Set((exam as unknown as { blueprints: { skill_blocks: { item_id: string }[] }[] }).blueprints.flatMap(b => b.skill_blocks.map(x => x.item_id)));

describe("word glosses in listening transcripts (method glosses)", () => {
  it("every set glosses a LEARN lesson's own transcript (whole words, at most 8, Ukrainian meanings) and stays an S2-pending draft; none touches a lesson an EXAM rehearsal uses", () => {
    expect(sets.length).toBeGreaterThan(0);
    for (const g of sets) {
      expect(examIds.has(g.lesson_id), g.id).toBe(false);
      const lesson = listeningLessons.find(l => l.id === g.lesson_id);
      expect(lesson, g.id).toBeDefined();
      const text = mediaFor(lesson!).transcript!;
      expect(validWordGlosses(g.glosses, text), g.id).toBe(true);
      expect(g.glosses.length).toBeLessThanOrEqual(READING_GLOSS_MAX);
      expect(g.quality_status).toBe("pending_S2_teacher_review");
      // The beta draft label follows the owner-accepted editor check (19.12.2026); the S2 status above stays pending.
      expect(glossesFor(lesson!)).toMatchObject({ id: g.id, draft: !isEditorCheckedItem(g) });
    }
    // The lessons the EXAM rehearsals use exist in the data, so the check above is not vacuous.
    expect(allListeningLessons.some(l => examIds.has(l.id))).toBe(true);
    for (const l of allListeningLessons.filter(l => examIds.has(l.id))) expect(glossesFor(l)).toBeNull();
  });

  it("no recording of the learning pool is left without explained words, short theme recordings and the fairy tale included (23.12.2026)", () => {
    expect(listeningLessons.filter(l => mediaFor(l).transcript && !glossesFor(l)).map(l => l.id)).toEqual([]);
    for (const g of sets) expect(g.glosses.length, g.id).toBeGreaterThanOrEqual(5);                          // enough to read the text on, not one token word
  });

  it("the fairy tale is shown without the marks and line ends of its plain-text edition, so a marked word keeps its whole sentence", () => {
    const text = mediaFor(listeningLessons.find(l => l.id === "human-prinsessa-complete")!).transcript!;
    expect(text).not.toMatch(/_|--|PRINSESA/);
    expect(glossSentence(text, "puolisokseen")).toMatch(/Oli kerran prinssi, joka tahtoi puolisokseen prinsessaa, mutta ei hän olisi huolinut/);
  });

  it("every glossed word can be tapped in the review: no mark crosses the edge of a marked answer place", () => {
    for (const g of sets) {
      const lesson = listeningLessons.find(l => l.id === g.lesson_id)!;
      const text = mediaFor(lesson).transcript!;
      const segments = answerPlaceSegments(text, answerPlaces(text, lesson.questions, lesson.duration_seconds));
      expect(segments.map(s => s.text).join("")).toBe(text);
      const edges: number[] = [];
      segments.reduce((at, s) => { edges.push(at); return at + s.text.length; }, 0);
      for (const m of glossMarks(text, g.glosses)!) {
        expect(edges.some(e => e > m.start && e < m.end), `${g.id}: «${m.term}» crosses an answer place`).toBe(false);
      }
    }
  });

  it("a gloss is checked as a whole word of the transcript: a word that is only part of another, or a Finnish «meaning», is refused", () => {
    const lesson = listeningLessons.find(l => l.id === sets[0]!.lesson_id)!;
    const text = mediaFor(lesson).transcript!;
    expect(validWordGlosses([{ term_fi: "vara", gloss_uk: "запас" }], text)).toBe(false);                 // only inside «varastossa»
    expect(validWordGlosses([{ term_fi: "varastossa", gloss_uk: "varasto" }], text)).toBe(false);         // not Ukrainian
    expect(validWordGlosses([{ term_fi: "varastossa", gloss_uk: "на складі" }], text)).toBe(true);
  });
});
