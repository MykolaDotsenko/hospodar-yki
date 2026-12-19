import { describe, expect, it } from "vitest";
import { readingReducer, startReading, type ReadingItem, type ReadingSession } from "@hospodar/domain";
import { readingItems } from "../content/reading.ts";
import { readingFingerprint, readingPayload, validReadingDraft } from "./readingDraft.ts";

const item = readingItems[0]!;
const shortText = "Tulen tapaamiseen ensi viikolla. Haluan harjoitella puhumista suomeksi.";
function answerAll(i: ReadingItem): ReadingSession {
  let state = startReading(i);
  for (const q of i.questions) {
    const value = q.type === "single_choice" ? String(q.correct_index) : q.type === "true_false" ? "true" : shortText;
    state = readingReducer(state, i, { type: "ANSWER", questionId: q.id, value });
  }
  return state;
}
function transfer(): ReadingSession {
  let s = answerAll(item);
  for (const q of item.questions) if (q.type === "open")
    s = readingReducer(s, item, { type: "JUDGE", questionId: q.id, judgement: "partly" });
  return readingReducer(s, item, { type: "TO_TRANSFER", kind: "writing" });
}
describe("LEARN Reading checkpoint replay / safe reveal", () => {
  it("accepts unfinished first choice, open answer, feedback judgement and independent transfer", () => {
    const fresh = startReading(item);
    expect(validReadingDraft(readingPayload(fresh, "1", item), item)).toBe(true);
    let s = readingReducer(fresh, item, { type: "ANSWER", questionId: item.questions[0]!.id, value: "0" });
    expect(validReadingDraft(readingPayload(s, "", item), item)).toBe(true);
    expect(validReadingDraft(readingPayload(answerAll(item), "", item), item)).toBe(true);
    const t = transfer();
    expect(validReadingDraft(readingPayload(t, shortText, item), item)).toBe(true);
    expect(validReadingDraft(readingPayload(t, "", item), item)).toBe(true);
    expect(validReadingDraft(readingPayload(readingReducer(t, item, { type: "SUBMIT_TRANSFER", text: shortText }), "", item), item)).toBe(false);
  });
  it("refuses forged feedback, skipped questions, forged judgement and answer-key changes", () => {
    const s = startReading(item);
    const p = readingPayload(s, "", item);
    expect(validReadingDraft({ ...p, session: { ...s, phase: "feedback" } }, item)).toBe(false);
    expect(validReadingDraft({ ...p, session: { ...s, index: item.questions.length } }, item)).toBe(false);
    expect(validReadingDraft({ ...p, session: { ...s, judged: { [item.questions[0]!.id]: "same" } } }, item)).toBe(false);
    expect(validReadingDraft({ ...p, session: { ...s, answers: { fake: "0" } } }, item)).toBe(false);
    expect(validReadingDraft({ ...p, input: "x".repeat(1601) }, item)).toBe(false);
    expect(validReadingDraft({ ...p, contentFingerprint: "outdated" }, item)).toBe(false);
    expect(validReadingDraft({ ...p, session: { ...s, secret: "answer" } }, item)).toBe(false);
    expect(validReadingDraft({ ...p, extra: true }, item)).toBe(false);
    expect(readingFingerprint({ ...item, text_fi: item.text_fi + " päivitetty" })).not.toBe(readingFingerprint(item));
    expect(readingFingerprint({ ...item, questions: item.questions.map((q, n) =>
      n === 0 ? { ...q, evidence_fi: q.evidence_fi + "!" } : q) })).not.toBe(readingFingerprint(item));
  });
  it("feedback is reachable only with every frozen answer; transfer only after open-answer judgement", () => {
    const f = answerAll(item);
    expect(validReadingDraft(readingPayload(f, "", item), item)).toBe(true);
    expect(validReadingDraft(readingPayload(f, "forged draft", item), item)).toBe(false);
    const t = transfer();
    expect(validReadingDraft(readingPayload(t, "Oma uusi vastaus.", item), item)).toBe(true);
    expect(validReadingDraft({ ...readingPayload(t, "", item), session: { ...t, judged: {} } }, item)).toBe(false);
    expect(validReadingDraft({ ...readingPayload(t, "", item), session: { ...t, answers: {} } }, item)).toBe(false);
  });
  it("a paused reading keeps the opened word glosses and from which question answers are supported; an impossible support record is refused", () => {
    expect(item.glosses?.length).toBeGreaterThan(0);                                                  // beta build: draft glosses joined
    const [g1, g2] = [item.glosses![0]!.term_fi, item.glosses![1]!.term_fi];
    const q0 = item.questions[0]!;
    const a0 = q0.type === "single_choice" ? String(q0.correct_index) : q0.type === "true_false" ? "true" : shortText;
    let s = readingReducer(startReading(item), item, { type: "ANSWER", questionId: q0.id, value: a0 });
    s = readingReducer(readingReducer(s, item, { type: "GLOSS", term: g1 }), item, { type: "GLOSS", term: g2 });
    expect(validReadingDraft(readingPayload(s, "", item), item)).toBe(true);                         // glossed while question 2 was open
    expect(validReadingDraft(readingPayload({ ...s, glossFrom: s.index + 1 }, "", item), item)).toBe(false); // support «from» a question not reached
    const { glossed: _gl, ...noTerms } = s;
    expect(validReadingDraft(readingPayload(noTerms as ReadingSession, "", item), item)).toBe(false);     // support without any opened word
    expect(validReadingDraft(readingPayload({ ...s, glossed: ["ei tekstissä"] }, "", item), item)).toBe(false);
    const { glossFrom: _f, glossed: _g, ...old } = s;                                                 // a draft from before glosses existed
    expect(validReadingDraft(readingPayload(old as ReadingSession, "", item), item)).toBe(true);
    let after = answerAll(item);
    after = readingReducer(after, item, { type: "GLOSS", term: g1 });                                  // after the answers: no support
    expect(after.glossFrom).toBeUndefined();
    expect(validReadingDraft(readingPayload(after, "", item), item)).toBe(true);
  });
  it("words marked for review survive a pause in every phase the text is shown, and up to the transfer; a forged mark is refused", () => {
    const [g1, g2] = [item.glosses![0]!.term_fi, item.glosses![1]!.term_fi];
    const q0 = item.questions[0]!;
    const a0 = q0.type === "single_choice" ? String(q0.correct_index) : q0.type === "true_false" ? "true" : shortText;
    // marked while question 1 is open, then answered on: the mark stays, nothing else moves
    let s = readingReducer(readingReducer(startReading(item), item, { type: "GLOSS", term: g1 }), item, { type: "MARK_WORD", term: g1 });
    expect(validReadingDraft(readingPayload(s, "", item), item)).toBe(true);
    s = readingReducer(s, item, { type: "ANSWER", questionId: q0.id, value: a0 });
    expect(validReadingDraft(readingPayload(s, "", item), item)).toBe(true);
    // after the answers: open, mark and unmark; the transfer phase keeps the list
    let fb = readingReducer(readingReducer(answerAll(item), item, { type: "GLOSS", term: g2 }), item, { type: "GLOSS", term: g1 });
    fb = readingReducer(readingReducer(fb, item, { type: "MARK_WORD", term: g1 }), item, { type: "MARK_WORD", term: g2 });
    expect(validReadingDraft(readingPayload(fb, "", item), item)).toBe(true);
    let t = fb;
    for (const q of item.questions) if (q.type === "open") t = readingReducer(t, item, { type: "JUDGE", questionId: q.id, judgement: "partly" });
    t = readingReducer(t, item, { type: "TO_TRANSFER", kind: "writing" });
    expect(t.review).toEqual([g1, g2]);
    expect(validReadingDraft(readingPayload(t, "", item), item)).toBe(true);
    const unmarked = readingReducer(readingReducer(fb, item, { type: "MARK_WORD", term: g1 }), item, { type: "MARK_WORD", term: g2 });
    expect("review" in unmarked).toBe(false);
    expect(validReadingDraft(readingPayload(unmarked, "", item), item)).toBe(true);
    // forged: a word never opened, an empty list, a word twice, not a list
    const opened = readingReducer(answerAll(item), item, { type: "GLOSS", term: g1 });              // only g1 was opened
    for (const review of [[g2], [], [g1, g1], "x"] as unknown[])
      expect(validReadingDraft(readingPayload({ ...opened, review } as ReadingSession, "", item), item)).toBe(false);
  });
});
