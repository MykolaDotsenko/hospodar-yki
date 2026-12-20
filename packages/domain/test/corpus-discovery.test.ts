import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as d from "../src/index.ts";

const sets: d.DiscoverySet[] = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/corpus-discovery-v1.json", import.meta.url), "utf8")).sets;
const set = sets[0]!;
const DAY0 = new Date("2026-12-20T10:00:00Z");
const firstRun = (hyp: number | null, gap: string, repair?: string) => {
  let s = d.createDiscovery(set, "discover");
  s = d.advanceDiscovery(s, set, { type: "CHOOSE_HYPOTHESIS", index: hyp });
  s = d.advanceDiscovery(s, set, { type: "CONTINUE" });
  s = d.advanceDiscovery(s, set, { type: "SUBMIT_GAP", answer: gap });
  if (s.phase === "repair") s = d.advanceDiscovery(s, set, repair ? { type: "SUBMIT_REPAIR", answer: repair } : { type: "SKIP_REPAIR" });
  s = d.advanceDiscovery(s, set, { type: "CONTINUE" });
  return d.advanceDiscovery(s, set, { type: "SUBMIT_TRANSFER", answer: "Pidän kahvista." });
};

describe("guided corpus discovery (guided-corpus-discovery)", () => {
  it("corpus discovery: every set has real corpus examples with the highlighted form, one right hypothesis, and two unseen gap sentences whose keys never appear in the examples or the rule", () => {
    expect(sets.length).toBeGreaterThanOrEqual(6);
    for (const s of sets) {
      expect(s.examples.length).toBeGreaterThanOrEqual(4);
      for (const e of s.examples) expect(e.text_fi).toMatch(new RegExp(`(?<![\\p{L}])${e.target_fi}(?![\\p{L}])`, "u"));
      expect(s.hypothesis.options_uk[s.hypothesis.correct_index]).toBeTruthy();
      const sentences = new Set(s.examples.map(e => e.source_id));
      for (const g of [s.new_situation, s.delayed_check]) {
        expect(sentences.has(g.source_id)).toBe(false);                       // a held-out sentence, not one of the examples
        expect(g.prompt_fi.match(/___/g)).toHaveLength(1);
        expect(g.prompt_fi).toContain(`(${g.lemma_fi}`);
        expect(s.examples.some(e => d.normalizeFinnish(e.target_fi) === d.normalizeFinnish(g.answer_fi))).toBe(false);
      }
      expect(s.new_situation.source_id).not.toBe(s.delayed_check.source_id);
    }
    // a key (or a listed alternative) never stands in what the learner reads before or beside the gap: the rule, title,
    // focus or a hypothesis option — otherwise the gap is copying, not applying the rule
    for (const s of sets) {
      const read = [s.rule_uk, s.title_uk, s.focus_uk, ...s.hypothesis.options_uk].join(" ").toLocaleLowerCase("fi-FI");
      for (const g of [s.new_situation, s.delayed_check]) for (const k of [g.answer_fi, ...g.accepted_alternatives_fi])
        expect(read, `${s.id}: ${k}`).not.toMatch(new RegExp(`(?<![\\p{L}])${k.toLocaleLowerCase("fi-FI")}(?![\\p{L}])`, "u"));
    }
    // the right option is not always in the same place
    expect(new Set(sets.map(s => s.hypothesis.correct_index)).size).toBeGreaterThan(1);
  });

  it("corpus discovery: the hypothesis is frozen before the rule, the first gap answer is frozen before the key, repair is guided and the own sentence ungraded", () => {
    let s = d.createDiscovery(set, "discover");
    expect(s.phase).toBe("hypothesis");
    expect(() => d.advanceDiscovery(s, set, { type: "SUBMIT_GAP", answer: "ruoasta" })).toThrow();   // no gap before a hypothesis
    s = d.advanceDiscovery(s, set, { type: "CHOOSE_HYPOTHESIS", index: (set.hypothesis.correct_index + 1) % 3 });
    expect(s.hypothesis).toEqual({ index: (set.hypothesis.correct_index + 1) % 3, correct: false });
    expect(() => d.advanceDiscovery(s, set, { type: "CHOOSE_HYPOTHESIS", index: set.hypothesis.correct_index })).toThrow();
    expect(() => d.advanceDiscovery(s, set, { type: "CHOOSE_HYPOTHESIS", index: 9 } as never)).toThrow();

    const wrong = firstRun(set.hypothesis.correct_index, "ruokasta", "ruoasta");
    expect(d.discoveryMissionResult(wrong, set)).toEqual({ taskId: set.id, grammarTag: "corpus h:ok", firstAnswer: "ruokasta", firstCorrect: false,
      secondAnswer: "ruoasta", repairCorrect: true, transferText: "Pidän kahvista." });
    // a listed alternative is a right first answer; «Не знаю» is an honest path, never a wrong hypothesis
    expect(d.discoveryMissionResult(firstRun(null, "Ruuasta."), set)).toMatchObject({ grammarTag: "corpus h:help", firstCorrect: true });
    expect(() => d.discoveryMissionResult(d.createDiscovery(set, "discover", { reviewerPreview: true }), set)).toThrow();
    const preview = { ...wrong, preview: true };
    expect(() => d.discoveryMissionResult(preview, set)).toThrow(/preview/);
  });

  it("corpus discovery: the first run comes back after 7 days as a check on another unseen sentence, answered before any example or rule; after it the set is done", () => {
    let state = d.completeDiscovery(d.blankState(), firstRun(0, "ruoasta"), set, DAY0);
    expect(state.cards[set.id]).toMatchObject({ reviews: 1, due: "2026-12-27" });
    expect(state.attempts.at(-1)).toMatchObject({ transferScoring: "ungraded", skill: "grammar" });
    expect(d.discoveryStatus(set, state, "2026-12-26")).toEqual({ state: "waiting", opens: "2026-12-27" });
    expect(d.discoveryModeNow(d.discoveryStatus(set, state, "2026-12-26"))).toBeNull();
    const due = d.discoveryStatus(set, state, "2026-12-27");
    expect(due).toEqual({ state: "due", opens: "2026-12-27" });
    expect(d.discoveryModeNow(due)).toBe("check");

    let c = d.createDiscovery(set, "check");
    expect(c.phase).toBe("gap");                                                // no hypothesis, example or rule first
    expect(d.discoveryGap(set, "check")).toBe(set.delayed_check);
    c = d.advanceDiscovery(c, set, { type: "SUBMIT_GAP", answer: set.delayed_check.answer_fi });
    c = d.advanceDiscovery(c, set, { type: "CONTINUE" });
    c = d.advanceDiscovery(c, set, { type: "SUBMIT_TRANSFER", answer: "En luovu toivosta." });
    expect(d.discoveryMissionResult(c, set)).toMatchObject({ grammarTag: "corpus d7", firstCorrect: true });
    state = d.completeDiscovery(state, c, set, new Date("2026-12-27T09:00:00Z"));
    expect(state.cards[set.id]!.reviews).toBe(2);
    expect(d.discoveryStatus(set, state, "2027-02-01")).toEqual({ state: "done" });
    expect(d.discoveryOutcomes(set.id, state.attempts)).toEqual({ hypothesis: "ok", first: true, check: true });
  });

  it("corpus discovery: an unfinished run resumes at the same step, never reopens a frozen answer, and a draft from before a saved run is refused", () => {
    const events: d.DiscoveryEvent[] = [{ type: "CHOOSE_HYPOTHESIS", index: 2 }, { type: "CONTINUE" }, { type: "SUBMIT_GAP", answer: "ruoka" }];
    const draft = d.discoveryDraft(set, "discover", 0, events, "ruo", DAY0)!;
    const blank = d.blankState();
    const back = d.restoreDiscoveryDraft(JSON.parse(JSON.stringify(draft)), set, blank, "2026-12-20")!;
    expect(back.session.phase).toBe("repair");
    expect(back.session.hypothesis?.index).toBe(2);
    expect(back.session.first).toEqual({ answer: "ruoka", correct: false });
    expect(back.draft.value).toBe("ruo");
    expect(d.discoveryDraft(set, "discover", 0, [], "", DAY0)).toBeNull();                  // nothing answered yet: no draft
    // the run was saved but the draft stayed: the card now counts one run — refused, so nothing is recorded twice
    const saved = d.completeDiscovery(blank, firstRun(0, "ruoasta"), set, DAY0);
    expect(d.restoreDiscoveryDraft(draft, set, saved, "2026-12-20")).toBeNull();
    expect(d.restoreDiscoveryDraft({ ...draft, events: [{ type: "SUBMIT_GAP", answer: "x" }] }, set, blank, "2026-12-20")).toBeNull();
    expect(d.restoreDiscoveryDraft({ ...draft, setId: "other" }, set, blank, "2026-12-20")).toBeNull();
  });
});
