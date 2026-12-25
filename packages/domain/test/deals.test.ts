import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { advanceDeal, blankState, completeDeal, createDeal, dealDecider, dealDraft, dealElsewhere, dealFates, dealMissionResult, dealNotes, dealOutcomes, dealPaths, dealProblems, dealResult, discoveryStatus, EMPTY_DEAL_INPUT, plusLocalDays,
  restoreDealDraft, validateDeal, validateDealSet, type Deal, type DealEvent, type DealSession, type DealSet } from "../src/index.ts";

const bank = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/speaking/deals-v1.json", import.meta.url), "utf8")) as { sets: DealSet[] };
const set = bank.sets.find(s => s.id === "dl-services")!, sofa = set.delayed_check.talk, jacket = set.talk, day = new Date("2026-12-07T09:00:00");
const run = (d: Deal, events: DealEvent[]): DealSession => events.reduce((s, e) => advanceDeal(s, d, e), createDeal(d));
/** The whole talk along the given ways, answered as well as it can be. */
function along(d: Deal, ways: number[], opts: { way?: "aloud" | "written"; text?: string } = {}): DealEvent[] {
  const events: DealEvent[] = [{ type: "BEGIN", way: opts.way ?? "aloud" }], left = [...ways];
  let s = run(d, events);
  const put = (e: DealEvent) => { events.push(e); s = advanceDeal(s, d, e); };
  while (s.phase === "talk" || s.phase === "way") put(s.phase === "talk" ? { type: "SAID", text: opts.text, asked: 0 } : { type: "WAY", way: left.shift()! });
  expect([s.phase, left]).toEqual(["close", []]);
  put({ type: "HEARD", asked: 0 });
  put({ type: "NOTES", answers: dealNotes(d, s.said, s.at).map(n => n.note.answer_fi) });
  put({ type: "CARD", fates: dealFates(d, s.said) });
  put({ type: "LOOK", did: s.said.map(() => "yes") });
  put({ type: "CONTINUE" });
  return events;
}

describe("«Домовитися» (IV-07, information-gap-decisions, negotiation-repair-dialogues)", () => {
  it("every way through every talk has at least two decisions, two exact things and an own card that matters, and nothing on the screen says what to decide", () => {
    expect(bank.sets).toHaveLength(9);
    for (const s of bank.sets) {
      expect([s.id, dealProblems(s.talk), dealProblems(s.delayed_check.talk), validateDealSet(s)]).toEqual([s.id, [], [], true]);
      for (const d of [s.talk, s.delayed_check.talk]) {
        expect(dealPaths(d).length, d.id).toBeGreaterThanOrEqual(6);
        // each talk has more than one decision with its own consequence, and each row of the card is somewhere at stake
        expect(d.nodes.filter(n => n.ways.length > 1).length, d.id).toBeGreaterThanOrEqual(3);
        for (const n of d.nodes) expect(n.cue_uk, `${d.id} ${n.id}`).not.toMatch(/картк|не погоджуйся|відмов|зверни увагу/i);
      }
    }
    const loop = structuredClone(jacket); loop.nodes[1]!.ways[0]!.to = loop.nodes[1]!.id;
    const lost = structuredClone(jacket); lost.nodes[1]!.ways[0]!.to = "q";
    const quote = structuredClone(jacket); quote.nodes[1]!.note!.evidence_fi = "kolme viikkoa";
    const free = structuredClone(jacket); for (const n of free.nodes) for (const w of n.ways) delete w.breaks;
    for (const bad of [loop, lost, quote, free]) expect(validateDeal(bad)).toBe(false);
  });

  it("the partner's next line follows the way the learner marked, and the ways come only after the own answer", () => {
    let s = run(sofa, [{ type: "BEGIN", way: "aloud" }]);
    expect(() => advanceDeal(s, sofa, { type: "WAY", way: 0 })).toThrow();
    s = advanceDeal(s, sofa, { type: "SAID", asked: 0 });                                                // one way only: the talk goes on at once
    expect([s.phase, s.at]).toEqual(["talk", "b"]);
    s = advanceDeal(s, sofa, { type: "SAID", asked: 1 });
    expect([s.phase, s.at]).toEqual(["way", "b"]);
    expect(() => advanceDeal(s, sofa, { type: "SAID", asked: 0 })).toThrow();                            // the answer is given once
    expect(() => advanceDeal(s, sofa, { type: "WAY", way: 2 })).toThrow();
    expect([advanceDeal(s, sofa, { type: "WAY", way: 0 }).at, advanceDeal(s, sofa, { type: "WAY", way: 1 }).at]).toEqual(["c", "d"]);
    const saturday = run(sofa, along(sofa, [1, 1, 2, 0])), thursday = run(sofa, along(sofa, [0, 0, 1]));
    expect(saturday.said.map(x => x.node)).toEqual(["a", "b", "d", "e", "h", "f"]);
    expect(thursday.said.map(x => x.node)).toEqual(["a", "b", "c", "f"]);
    expect(dealElsewhere(thursday, sofa).map(x => [x.node.id, x.next.id])).toEqual([["b", "d"], ["c", "g"], ["f", "x"]]);
  });

  it("what became of the own card has a key that follows from the way gone; to give something up is a decision and is said as such", () => {
    const fates = (ways: number[]) => { const s = run(sofa, along(sofa, ways)); return Object.fromEntries(sofa.card.map((f, i) => [f.id, dealFates(sofa, s.said)[i]])); };
    expect(fates([1, 1, 2, 0])).toEqual({ sat: "kept", carry: "kept", money: "kept", old: "kept" });
    expect(fates([1, 1, 1, 1])).toEqual({ sat: "kept", carry: "broken", money: "kept", old: "open" });
    expect(fates([0, 0, 1])).toEqual({ sat: "broken", carry: "broken", money: "kept", old: "open" });
    const s = run(sofa, along(sofa, [1, 1, 1, 1]).slice(0, -3)), key = dealFates(sofa, s.said);
    expect(s.phase).toBe("card");
    expect(() => advanceDeal(s, sofa, { type: "CARD", fates: key.slice(1) })).toThrow();
    const marked = advanceDeal(s, sofa, { type: "CARD", fates: ["kept", "kept", "kept", "open"] });
    expect([marked.phase, marked.card!.right]).toEqual(["look", [true, false, true, true]]);
    expect(() => advanceDeal(marked, sofa, { type: "CARD", fates: key })).toThrow();                      // the first answer stays
    expect(dealDecider(sofa, s.said).map(i => i === null ? null : s.said[i]!.node)).toEqual(["d", "e", "e", null]);
  });

  it("only what the partner said on this way is asked for; first answers are frozen, and a line that was read is not counted as heard", () => {
    const all = along(sofa, [0, 0, 1]), at = all.findIndex(e => e.type === "NOTES");
    let s = run(sofa, all.slice(0, at));
    expect(dealNotes(sofa, s.said, s.at).map(n => n.note.answer_fi)).toEqual(["35 €", "20"]);
    expect(() => advanceDeal(s, sofa, { type: "NOTES", answers: ["35"] })).toThrow();
    s = advanceDeal(s, sofa, { type: "NOTES", answers: ["45 euroa", "20"] });
    expect([s.phase, s.notes!.right]).toEqual(["notesAgain", [false, true]]);
    s = advanceDeal(s, sofa, { type: "NOTES_AGAIN", answers: ["35", null] });
    expect([s.phase, s.notes!.first, s.notes!.againRight, dealResult(s, sofa).notes]).toEqual(["card", ["45 euroa", "20"], [true, null], { right: 1, of: 2 }]);
    const read = run(sofa, all.map(e => e.type === "HEARD" ? { ...e, read: true } : e));
    expect(dealResult(read, sofa).notes).toEqual({ right: 1, of: 1 });
    expect(dealMissionResult(read, set, "check")).toMatchObject({ grammarTag: "dl d7 n:1/1 f:4/4 d:4/4", firstCorrect: false });
  });

  it("the talk is saved as an ungraded speaking row; seven days later comes another talk with another card", () => {
    let state = completeDeal(blankState(), run(jacket, along(jacket, [1, 1, 0])), set, "discover", day);
    expect(state.diagnostics.at(-1)).toMatchObject({ skill: "speaking", taskId: "dl-services-1", status: "ungraded" });
    expect(state.diagnostics.at(-1)!.correct).toBeUndefined();
    expect(state.cards[set.id]).toMatchObject({ due: plusLocalDays(day, 7), reviews: 1 });
    expect(discoveryStatus(set, state, "2026-12-13").state).toBe("waiting");
    expect(discoveryStatus(set, state, "2026-12-14").state).toBe("due");
    state = completeDeal(state, run(sofa, along(sofa, [0, 0, 1])), set, "check", new Date("2026-12-14T09:00:00"));
    expect(discoveryStatus(set, state, "2026-12-14").state).toBe("done");
    expect(dealOutcomes(set.id, state.attempts)).toMatchObject({ run: { notes: { right: 4, of: 4 }, card: { right: 3, of: 3 } }, check: { notes: { right: 2, of: 2 }, did: { yes: 4, of: 4 } } });
    expect(completeDeal(blankState(), run(jacket, along(jacket, [1, 1, 0], { way: "written" })), set, "discover", day).diagnostics).toHaveLength(0);   // left empty: no speaking practice
    expect(() => dealMissionResult(run(jacket, along(jacket, [1, 1, 0]).slice(0, -1)), set, "discover")).toThrow();
  });

  it("an unfinished talk comes back at the same place, never with another way or a second first answer", () => {
    const events = along(jacket, [1, 1, 0], { way: "written", text: "Hei!" }), state = blankState(), input = { ...EMPTY_DEAL_INPUT, text: "Kesken" };
    for (let n = 1; n < events.length; n++) {
      const d = dealDraft(set, "discover", 0, events.slice(0, n), input, day)!, back = restoreDealDraft(JSON.parse(JSON.stringify(d)), set, state, "2026-12-07")!;
      expect(back.session, String(n)).toEqual(run(jacket, events.slice(0, n)));
      expect(back.draft.input.text).toBe("Kesken");
    }
    expect(dealDraft(set, "discover", 0, [], input)).toBeNull();
    expect(dealDraft(set, "discover", 0, events, input)).toBeNull();
    const d = dealDraft(set, "discover", 0, events.slice(0, 5), input, day)!;
    for (const bad of [null, { ...d, setId: "dl-work" }, { ...d, reviews: 1 }, { ...d, mode: "check" }, { ...d, events: [{ type: "WAY", way: 0 }] }, { ...d, input: { text: 1 } }, { ...d, savedAt: "x" }])
      expect(restoreDealDraft(bad, set, state, "2026-12-07")).toBeNull();
    expect(restoreDealDraft(d, set, completeDeal(state, run(jacket, events), set, "discover", day), "2026-12-07")).toBeNull();
  });
});
