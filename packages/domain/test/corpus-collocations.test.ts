import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as d from "../src/index.ts";

const file = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/corpus-collocations-v1.json", import.meta.url), "utf8"));
const sets: d.DiscoverySet[] = file.sets;
const formSets: d.DiscoverySet[] = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/grammar/corpus-discovery-v1.json", import.meta.url), "utf8")).sets;
const DAY0 = new Date("2026-12-21T10:00:00Z");
const word = (k: string) => new RegExp(`(?<![\\p{L}])${k.toLocaleLowerCase("fi-FI")}(?![\\p{L}])`, "u");

describe("collocation noticing (corpus-collocation-noticing)", () => {
  it("collocation noticing: six sets of real corpus collocations, each gap a held-out sentence whose verb is chosen among three forms with one key that the rule, title, focus and options never show", () => {
    expect(file.method_id).toBe("corpus-collocation-noticing");
    expect(file.provenance.license_url).toBe("https://creativecommons.org/licenses/by/4.0/");      // UD Finnish-FTB, CC BY 4.0 only
    expect(sets.length).toBeGreaterThanOrEqual(6);
    const formIds = new Set(formSets.map(s => s.id));
    for (const s of sets) {
      expect(s.kind).toBe("collocation");
      expect(formIds.has(s.id)).toBe(false);
      expect(s.examples.length).toBeGreaterThanOrEqual(4);
      for (const e of s.examples) {
        expect(e.text_fi).toMatch(new RegExp(`(?<![\\p{L}])${e.target_fi}(?![\\p{L}])`, "u"));
        expect(e.target_fi.split(" ").length, e.source_id).toBeGreaterThanOrEqual(2);         // a collocation: verb and noun together
      }
      const seen = new Set(s.examples.map(e => e.source_id));
      const read = [s.rule_uk, s.title_uk, s.focus_uk, ...s.hypothesis.options_uk].join(" ").toLocaleLowerCase("fi-FI");
      for (const g of [s.new_situation, s.delayed_check]) {
        expect(seen.has(g.source_id)).toBe(false);
        expect(g.prompt_fi.match(/___/g)).toHaveLength(1);
        expect(g.choices_fi).toHaveLength(3);
        expect(new Set(g.choices_fi).size).toBe(3);
        expect(g.choices_fi!.filter(c => d.checkDiscoveryGap(g, c))).toEqual([g.answer_fi]);   // exactly one key among the three
        expect(read, `${s.id}: ${g.answer_fi}`).not.toMatch(word(g.answer_fi));
        // the gap sentence is the corpus sentence with the key in its place
        expect(g.prompt_fi.replace("___", g.answer_fi)).toBe((g as d.DiscoveryGap & { original_text_fi: string }).original_text_fi.replace(/\s+([,.!?])/g, "$1"));
      }
      expect(s.new_situation.source_id).not.toBe(s.delayed_check.source_id);
    }
    // neither the key's place among the choices nor the right hypothesis is always the same
    expect(new Set(sets.flatMap(s => [s.new_situation, s.delayed_check].map(g => g.choices_fi!.indexOf(g.answer_fi)))).size).toBe(3);
    expect(new Set(sets.map(s => s.hypothesis.correct_index)).size).toBeGreaterThan(1);
  });

  it("collocation noticing: a choice outside the three is refused, a wrong first choice goes straight to the key with no coin-toss repair, and the check comes 7 days later on another unseen sentence before any example", () => {
    const set = sets[0]!;
    const g = set.new_situation;
    const wrongChoice = g.choices_fi!.find(c => c !== g.answer_fi)!;
    let s = d.createDiscovery(set, "discover");
    s = d.advanceDiscovery(s, set, { type: "CHOOSE_HYPOTHESIS", index: set.hypothesis.correct_index });
    s = d.advanceDiscovery(s, set, { type: "CONTINUE" });
    expect(() => d.advanceDiscovery(s, set, { type: "SUBMIT_GAP", answer: "teki" })).toThrow(/choices/);    // free text is not a choice
    s = d.advanceDiscovery(s, set, { type: "SUBMIT_GAP", answer: wrongChoice });
    expect(s.phase).toBe("feedback");
    expect(s.first).toEqual({ answer: wrongChoice, correct: false });
    expect(() => d.advanceDiscovery(s, set, { type: "SUBMIT_REPAIR", answer: g.answer_fi })).toThrow();
    s = d.advanceDiscovery(s, set, { type: "CONTINUE" });
    s = d.advanceDiscovery(s, set, { type: "SUBMIT_TRANSFER", answer: "Tein tärkeän päätöksen." });
    expect(d.discoveryMissionResult(s, set)).toEqual({ taskId: set.id, grammarTag: "corpus h:ok", firstAnswer: wrongChoice, firstCorrect: false,
      secondAnswer: "", repairCorrect: null, transferText: "Tein tärkeän päätöksen." });
    let state = d.completeDiscovery(d.blankState(), s, set, DAY0);
    expect(state.cards[set.id]).toMatchObject({ reviews: 1, due: "2026-12-28" });
    let c = d.createDiscovery(set, "check");
    expect(c.phase).toBe("gap");
    c = d.advanceDiscovery(c, set, { type: "SUBMIT_GAP", answer: set.delayed_check.answer_fi });
    expect(c.phase).toBe("feedback");
    c = d.advanceDiscovery(c, set, { type: "CONTINUE" });
    c = d.advanceDiscovery(c, set, { type: "SUBMIT_TRANSFER", answer: "Teen virheitä, mutta opin." });
    state = d.completeDiscovery(state, c, set, new Date("2026-12-28T09:00:00Z"));
    expect(d.discoveryOutcomes(set.id, state.attempts)).toEqual({ hypothesis: "ok", first: false, check: true });
    // a word-form set keeps its typed gap and its guided repair
    const form = formSets[0]!;
    let f = d.advanceDiscovery(d.advanceDiscovery(d.createDiscovery(form, "discover"), form, { type: "CHOOSE_HYPOTHESIS", index: 0 }), form, { type: "CONTINUE" });
    f = d.advanceDiscovery(f, form, { type: "SUBMIT_GAP", answer: "ruokasta" });
    expect(f.phase).toBe("repair");
  });
});
