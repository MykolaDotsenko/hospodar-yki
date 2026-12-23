import { describe, expect, it } from "vitest";
import { reviewNote, sourceReview, type ReviewNotes } from "../src/index.ts";

const done = { finishedAt: "2026-12-23T10:00:00.000Z" }, open = { finishedAt: null };
const notes: ReviewNotes[] = [{ id: "review-a", source_id: "a", questions: [
  { id: "q1", evidence_fi: "kello viisi", why_uk: "О п'ятій." },
  { id: "q2", evidence_fi: "Ovi on auki.", why_uk: "Двері відчинено." },
  { id: "q3", evidence_fi: "Tule", why_uk: "Двічі в тексті." }] }];
const paragraphs = ["Tule torstaina. Aloitamme kello viisi.", "Ovi on auki. Tule sisään."];

describe("review after a finished rehearsal (AC-20)", () => {
  it("nothing before the finish: neither the place nor the reason of an answer can be read from an open attempt", () => {
    expect(() => sourceReview(open, { sourceId: "a", paragraphs }, notes, ["q1"])).toThrow(/before finishing/);
    expect(() => reviewNote(open, notes, "q1")).toThrow(/before finishing/);
    expect(reviewNote(done, notes, "q1")!.why_uk).toBe("О п'ятій.");
    expect(reviewNote(done, notes, "unknown")).toBeNull();
  });
  it("marks each place with the question's number in the results list, keeps every paragraph and every word", () => {
    const r = sourceReview(done, { sourceId: "a", paragraphs }, notes, ["q2", "q1"])!;        // the order of the results
    expect(r.paragraphs.map(p => p.map(x => x.text).join(""))).toEqual(paragraphs);
    expect(r.paragraphs[0]).toEqual([{ text: "Tule torstaina. Aloitamme ", questionNumber: null }, { text: "kello viisi", questionNumber: 2 }, { text: ".", questionNumber: null }]);
    expect(r.paragraphs[1]![0]).toEqual({ text: "Ovi on auki.", questionNumber: 1 });
    expect(r.places).toEqual([{ questionId: "q1", questionNumber: 2, seekSeconds: null }, { questionId: "q2", questionNumber: 1, seekSeconds: null }]);
  });
  it("a quote that stands twice in the text gets no place instead of a guess", () => {
    const r = sourceReview(done, { sourceId: "a", paragraphs }, notes, ["q1", "q3"])!;
    expect(r.places.map(p => p.questionId)).toEqual(["q1"]);
  });
  it("a recording: the replay starts from the known start of its segment, one second early; without known starts from the share of the text", () => {
    const at = (starts: number[]) => sourceReview(done, { sourceId: "a", paragraphs, timing: { durationSeconds: 40, starts } }, notes, ["q1", "q2"])!.places.map(p => p.seekSeconds);
    expect(at([0, 30])).toEqual([11, 29]);
    expect(at([])[1]).toBeGreaterThan(15);
    expect(at([])[1]).toBeLessThan(29);
  });
  it("a source without notes has no review", () => {
    expect(sourceReview(done, { sourceId: "b", paragraphs }, notes, ["q1"])).toBeNull();
  });
});
