import { describe, expect, it } from "vitest";
import { blankState, completeLink, createLink, advanceLink, plusLocalDays, type LinkEvent, type LinkSet } from "@hospodar/domain";
import { examBank, examBlueprints } from "./exam.ts";
import { linkAll, linkNext, linkSets } from "./linkIdeas.ts";
import { showsDraft } from "./release.ts";

const run = (s: LinkSet) => [...s.pairs.flatMap((p): LinkEvent[] => [{ type: "SUBMIT_PAIR", answer: p.answer_fi }, { type: "CONTINUE" }]),
  { type: "SUBMIT_TEXT", answer: s.text.model_fi } as LinkEvent, { type: "FINISH" } as LinkEvent].reduce((x, e) => advanceLink(x, s, e), createLink(s, "discover"));

describe("«Зв'язати думки» in the app (explicit-context-grammar, writing-revision)", () => {
  it("every set is proofread and reaches learners; none of its sentences stands in an exam form", () => {
    expect(linkSets.length).toBe(linkAll.length);
    const exam = JSON.stringify([examBlueprints, examBank]);
    for (const s of linkSets) {
      expect(showsDraft(s.id), s.id).toBe(false);
      for (const p of [...s.pairs, ...s.delayed_check.pairs]) expect(exam, p.answer_fi).not.toContain(p.answer_fi);
      expect(exam).not.toContain(s.text.model_fi.split("\n")[1] ?? s.text.model_fi);
    }
  });
  it("before a whole text the clinic offers one set: a check due today first, else the next new one, else nothing", () => {
    const day = new Date("2026-12-07T09:00:00");
    let state = blankState();
    expect(linkNext(state, "2026-12-07")).toEqual({ set: linkSets[0], due: false });
    state = completeLink(state, run(linkSets[0]!), linkSets[0]!, day);
    expect(linkNext(state, "2026-12-08")).toEqual({ set: linkSets[1], due: false });
    expect(linkNext(state, plusLocalDays(day, 7))).toEqual({ set: linkSets[0], due: true });
    for (const s of linkSets.slice(1)) state = completeLink(state, run(s), s, day);
    expect(linkNext(state, "2026-12-08")).toBeNull();
  });
});
