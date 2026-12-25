import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { actPhraseCards, asksMeaning, blankState, cardFacing, cardForReturn, chunkCard, completePractice, directionAt, practiceDraft, practiceReducer, practiceView, restorePracticeDraft,
  rektioCard, scheduleMarkedWords, startPractice, taskOf, updateCard, validatePracticeCard, wordCard, type ChunkItem, type PracticeCard, type RektioItem, type SpeechAct } from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const chunks = (read("knowledge/dictionaries/b1/contextual-chunks-v1.json").items as ChunkItem[]).map(chunkCard);
const phrases = (read("learning/exercises/b1/high-yield/speech-acts-v1.json").items as SpeechAct[]).flatMap(actPhraseCards);
const rektio = (read("knowledge/dictionaries/b1/rektio-v1.json").items as RektioItem[]).map(rektioCard);
const word = (text: string, term_fi: string, base_uk = "lasku — рахунок") => wordCard({ id: "t", title_fi: "Teksti", text, kind: "reading" }, { term_fi, gloss_uk: "рахунок (що?)", base_uk }, "draft")!;
const finish = (card: PracticeCard, judgement: "same" | "partly") =>
  [{ type: "ANSWER", value: "vastaus" } as const, { type: "JUDGE", judgement } as const, { type: "CONTINUE" } as const, { type: "SUBMIT_TRANSFER", text: "Uusi lause." } as const]
    .reduce((s, e) => practiceReducer(s, card, e), startPractice(card));

describe("a word or phrase is understood, then said (COG-09, spaced-retrieval)", () => {
  it("both ways: every return changes the direction, a miss starts from understanding again, and the longest interval asks the learner to say it", () => {
    let c = updateCard(null, false, new Date("2026-12-01T10:00:00"));
    const seen = [directionAt(c.stage)];
    for (let i = 0; i < 6; i++) { c = updateCard(c, true, new Date(`${c.due}T10:00:00`)); seen.push(directionAt(c.stage)); }
    expect(seen).toEqual(["understand", "say", "understand", "say", "understand", "say", "say"]);
    expect(directionAt(updateCard(c, false).stage)).toBe("understand");
  });

  it("both ways: every phrase of the banks turns into a valid card that shows the Finnish and keeps its meaning for after the answer; rektio never turns", () => {
    for (const c of [...chunks, ...phrases]) {
      const t = cardFacing(c, "understand");
      expect(t.turned, c.id).toBe(true);
      expect(validatePracticeCard(t), c.id).toBe(true);
      expect([t.id, asksMeaning(t), t.transfer]).toEqual([c.id, true, c.transfer]);
      expect(t.prompt[0]!.text).toBe(c.reveal[0]!.text);
      expect(t.prompt.every(l => l.lang === "fi"), c.id).toBe(true);
      expect(JSON.stringify(practiceView(startPractice(t), t)), c.id).not.toContain(c.prompt[0]!.text);
      expect(t.reveal[0]!.text).toBe(c.prompt[0]!.text);
      expect(cardFacing(c, "say")).toBe(c);
    }
    for (const c of rektio) expect(cardFacing(c, "understand")).toBe(c);
  });

  it("both ways: a word is written into its own sentence; a sentence that prints the word a second time is not turned", () => {
    const c = word("Laskun eräpäivä on perjantai.", "Laskun"), t = cardFacing(c, "say");
    expect(t.prompt.map(l => l.text)).toEqual(["рахунок (що?)", "_____ eräpäivä on perjantai."]);
    expect(t.reveal.slice(0, 2).map(l => l.text)).toEqual(["Laskun", "Laskun eräpäivä on perjantai."]);
    expect([t.attemptSkill, asksMeaning(t), validatePracticeCard(t)]).toEqual(["writing", false, true]);
    const twice = word("Maksoin laskun, mutta toinen lasku jäi.", "laskun");
    expect(cardFacing(twice, "say")).toBe(twice);                                     // «lasku» would stand beside the gap
  });

  it("both ways: the card turns only on its day, and an unfinished one goes on in the direction it was started in", () => {
    const c = phrases[0]!, at = (stage: number, due = "2026-12-25") => cardForReturn(c, { stage, due }, "2026-12-25");
    expect([at(0).turned, at(1).turned, at(2).turned]).toEqual([true, undefined, true]);
    expect(at(0, "2026-12-26")).toBe(c);                                              // opened early: as the bank has it
    expect(cardForReturn(c, undefined, "2026-12-25")).toBe(c);
    const t = at(0), draft = practiceDraft(practiceReducer(startPractice(t), t, { type: "ANSWER", value: "значення" }), "")!;
    expect(cardForReturn(c, { stage: 1, due: "2026-12-25" }, "2026-12-25", draft).turned).toBe(true);
    expect(restorePracticeDraft(draft, t)?.session.first).toBe("значення");
    expect(restorePracticeDraft(draft, c)).toBeNull();                                 // a meaning is never shown as a Finnish answer
    expect(() => practiceReducer(startPractice(t), c, { type: "ANSWER", value: "x" })).toThrow();
  });

  it("both ways: the same place in the schedule moves whichever way it was asked, nothing is scored, and the record says which way it was", () => {
    const c = phrases[0]!, day = new Date("2026-12-23T10:00:00");
    const marked = scheduleMarkedWords(blankState(), [c.id], new Date("2026-12-22T10:00:00"));
    const t = cardForReturn(c, marked.cards[c.id], "2026-12-23");
    const after = completePractice(marked, finish(t, "same"), t, day);
    expect(after.cards[c.id]).toMatchObject({ stage: 1, reviews: 1, due: "2026-12-24" });
    expect(after.diagnostics.map(d => [d.skill, d.status])).toEqual(expect.arrayContaining([["reading", "ungraded"], ["speaking", "ungraded"]]));
    expect(after.diagnostics.some(d => d.response.startsWith("[set phrase, own meaning recalled from the Finnish"))).toBe(true);
    expect(cardForReturn(c, after.cards[c.id], "2026-12-24")).toBe(c);                 // next time it is said
  });

  it("both ways: «Мій словник» follows the same rule, with a text and by ear", () => {
    const at = (stage: number) => ({ card: { stage, due: "2026-12-25", reviews: 0, failures: 0, lastCorrect: false, lastReviewed: "" } });
    expect([0, 1, 2, 3, 4, 5].map(n => taskOf(at(n), "learn"))).toEqual(["meaning", "write", "meaning", "write", "meaning", "write"]);
    expect([0, 1, 2, 3].map(n => taskOf(at(n), "hear"))).toEqual(["hear", "dictate", "hear", "dictate"]);
  });
});
