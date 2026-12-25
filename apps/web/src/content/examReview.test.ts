/** The review after a rehearsal: every reading and listening question of every set has its place and its reason; EXAM-only. */
import { describe, expect, it } from "vitest";
import { answerGroups, reviewNote, sourceReview } from "@hospodar/domain";
import { examBank, examBlueprints, itemsFor } from "./exam.ts";
import older from "../../../../learning/exercises/b1/exam-patterns/answer-review-v1.json";
import { examReviewNotes, reviewSourceOf } from "./examReview.ts";

const done = { finishedAt: "2026-12-23T10:00:00.000Z" };
const sources = [...new Map(examBlueprints.flatMap(b => answerGroups(itemsFor(b.id), itemsFor(b.id).map(i => ({ id: i.id })))
  .filter(g => g.skill === "reading" || g.skill === "listening").flatMap(g => g.sources.map(s => [s.sourceId, { skill: g.skill, ids: s.details.map(d => d.id) }] as const)))).entries()];

describe("review after a finished rehearsal (AC-20, evidence-guided-listening)", () => {
  it("every reading and listening question of every practice set has one place in its text or recording and one Ukrainian reason; no note is left over", () => {
    expect(sources).toHaveLength(28 + 10 * 11);                                    // the older sets, then ten full ones: 5 texts and 6 recordings each
    for (const [id, { skill, ids }] of sources) {
      const review = sourceReview(done, reviewSourceOf(id)!, examReviewNotes, ids)!;
      expect(review.places.map(p => p.questionId).sort(), id).toEqual([...ids].sort());
      expect(review.paragraphs.map(p => p.map(r => r.text).join("")), id).toEqual(reviewSourceOf(id)!.paragraphs);
      expect(review.places.every(p => (p.seekSeconds !== null) === (skill === "listening")), id).toBe(true);
      for (const q of ids) {
        const why = reviewNote(done, examReviewNotes, q)!.why_uk;
        expect(why, q).toMatch(/^[\p{Lu}№].*[.!]$/su);
        expect(why, q).not.toMatch(/[A-Za-zÅÄÖåäö’]/u);                                                  // Ukrainian only: a Finnish word would need its own language mark
        expect(why.length, q).toBeLessThanOrEqual(230);
      }
    }
    expect(examReviewNotes.flatMap(n => n.questions.map(q => q.id)).sort()).toEqual(sources.flatMap(([, s]) => s.ids).sort());
  });
  // The notes of the older bank stand in a file of their own: when a question was reworded, its reason went on explaining the old one.
  it("a reason explains the question that is asked now, and no two questions of a text or recording rest on the same words (E03-G05)", () => {
    const keyed = [...examBank.reading, ...examBank.listening].flatMap(u => u.questions).filter(q => q.type !== "open");
    const own = (older as { items: { source_id: string; questions: { id: string; explains_fi?: string; evidence_fi: string }[] }[] }).items;
    const notes = new Map(own.flatMap(n => n.questions).map(q => [q.id, q.explains_fi]));
    const checked = keyed.filter(q => notes.has(q.id));
    expect(checked.length).toBeGreaterThanOrEqual(80);
    for (const q of checked) {
      const key = q.type === "true_false" ? (q.answer ? "Oikein" : "Väärin") : q.options_fi![q.correct_index!];
      expect(notes.get(q.id), q.id).toBe(`${q.prompt_fi ?? q.statement_fi} → ${key}`);
    }
    for (const n of own) for (const a of n.questions) for (const b of n.questions)
      if (a.id !== b.id) expect(b.evidence_fi.includes(a.evidence_fi), `${a.id} / ${b.id}`).toBe(false);
  });
  it("every exam recording has the known starts of its segments, so the replay of a place is never a share of the whole recording", () => {
    for (const [id, { skill }] of sources) {
      if (skill !== "listening") continue;
      const { paragraphs, timing } = reviewSourceOf(id)!;
      expect(timing!.starts, id).toHaveLength(paragraphs.length);
      expect(timing!.starts.every((s, i) => i === 0 ? s < 1 : s > timing!.starts[i - 1]!), id).toBe(true);
      expect(timing!.starts[timing!.starts.length - 1]!, id).toBeLessThan(timing!.durationSeconds);
    }
  });
});
