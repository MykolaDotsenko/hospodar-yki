import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as d from "../src/index.ts";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../../../learning/exercises/${p}`, import.meta.url), "utf8"));
const file = json("b1/grammar/corpus-spoken-v1.json");
type Gap = d.DiscoveryGap & { original_text_fi: string };
const sets: d.DiscoverySet[] = file.sets;
const others = new Set([...json("b1/grammar/corpus-discovery-v1.json").sets, ...json("b1/grammar/corpus-collocations-v1.json").sets].map((s: d.DiscoverySet) => s.id));
const word = (k: string) => new RegExp(`(?<![\\p{L}])${k.toLocaleLowerCase("fi-FI")}(?![\\p{L}])`, "u");
const plain = (t: string) => t.replace(/[\s".,!?]+/g, "");

describe("spoken and written Finnish (kirja-puhe)", () => {
  it("spoken and written Finnish: real colloquial sentences, each paired with a standard counterpart; the gap asks the standard form of a held-out sentence and no rule, title, option or example shows its key", () => {
    expect(file.method_id).toBe("kirja-puhe");
    expect(file.provenance.license_url).toBe("https://creativecommons.org/licenses/by/4.0/");
    expect(file.provenance.transformations.join(" ")).toContain("they are not corpus text");           // the standard side is never passed off as attested
    expect(sets.length).toBeGreaterThanOrEqual(7);
    const all = sets.flatMap(s => [...s.examples, s.new_situation, s.delayed_check].map(x => x.source_id));
    expect(new Set(all).size).toBe(all.length);                                                        // every corpus sentence is met once
    for (const s of sets) {
      expect(s.kind).toBe("register");
      expect(others.has(s.id)).toBe(false);
      expect(s.examples).toHaveLength(4);
      for (const e of s.examples as (d.DiscoveryExample & { original_text_fi: string })[]) {
        expect(e.text_fi).toMatch(new RegExp(`(?<![\\p{L}])${e.target_fi}(?![\\p{L}])`, "u"));
        expect(plain(e.text_fi)).toBe(plain(e.original_text_fi));                                      // the attested words, only spacing normalized
        expect(e.standard_fi, e.source_id).toBeTruthy();
        expect(e.standard_fi).not.toBe(e.text_fi);
        expect(d.spokenForms(e.standard_fi!), e.source_id).toEqual([]);
      }
      const read = [s.rule_uk, s.title_uk, s.focus_uk, ...s.hypothesis.options_uk, ...s.examples.map(e => e.standard_fi)].join(" ").toLocaleLowerCase("fi-FI");
      for (const g of [s.new_situation, s.delayed_check] as Gap[]) {
        expect(plain(g.spoken_fi!)).toBe(plain(g.original_text_fi));
        expect(g.spoken_fi).toMatch(new RegExp(`(?<![\\p{L}])${g.lemma_fi}(?![\\p{L}])`, "u"));
        expect(g.prompt_fi.match(/___/g)).toHaveLength(1);
        expect(g.choices_fi).toBeUndefined();                                                          // written, not picked
        expect(d.checkDiscoveryGap(g, g.lemma_fi), `${s.id}: copying the spoken form`).toBe(false);
        for (const k of [g.answer_fi, ...g.accepted_alternatives_fi]) expect(read, `${s.id}: ${k}`).not.toMatch(word(k));
        expect(d.spokenForms(g.prompt_fi.replace("___", g.answer_fi)), g.source_id).toEqual([]);
      }
    }
    expect(new Set(sets.map(s => s.hypothesis.correct_index)).size).toBe(3);
  });

  it("spoken and written Finnish: a set links to a human recording only where the publisher's own script has a colloquial form of that set", () => {
    const voices: { lesson_id: string; model_after_attempt_fi: string[] }[] = json("a1/audio-visual/lessons.json").items;
    const linked = sets.flatMap(s => (s.heard_in ?? []).map(id => ({ s, id })));
    expect(linked.length).toBeGreaterThan(0);
    const FORMS: Record<string, RegExp> = { "pk-persoonat": /\b(mä|sä|mun|sun|mulla|sulla)(?!\p{L})/iu, "pk-me-mennaan": /\bme \p{L}+(taan|tään)(?!\p{L})/iu,
      "pk-onks": /\p{L}+ks(?!\p{L})/iu, "pk-eiku": /\b(eiku|tää|mut|sit)(?!\p{L})/iu };
    for (const { s, id } of linked) {
      const lesson = voices.find(v => v.lesson_id === id)!;
      expect(lesson.model_after_attempt_fi.join(" "), `${s.id} → ${id}`).toMatch(FORMS[s.id]!);
    }
  });

  it("spoken and written Finnish: colloquial forms left in a standard-language message are named from a closed list of unambiguous words, never scored", () => {
    expect(d.spokenForms("Moi! Mä oon kipee, mut tuun huomenna.")).toEqual([
      { spoken: "mä", standard: "minä" }, { spoken: "oon", standard: "olen" }, { spoken: "mut", standard: "mutta / minut" }, { spoken: "tuun", standard: "tulen" }]);
    expect(d.spokenForms("MÄ tulen. Mä odotan.")).toEqual([{ spoken: "mä", standard: "minä" }]);       // each form once
    // words that also exist in standard Finnish are never flagged
    expect(d.spokenForms("Hän toi minulle mustan laukun, mutta musta takki puuttuu. Et ole kotona. Ne ovat pöydällä. Me menemme.")).toEqual([]);
    expect(d.spokenForms("Hyvä sää! Ostin multaa: multa oli halpaa.")).toEqual([]);                      // «weather», «soil»
    const standard: string[] = [...json("b1/reading-library/graded-reading-v1.json").items.map((i: { text_fi: string }) => i.text_fi),
      ...json("b1/high-yield/writing-repair-clinic.json").items.map((i: { model_fi: string }) => i.model_fi)];
    expect(standard.length).toBeGreaterThan(70);
    for (const t of standard) expect(d.spokenForms(t), t.slice(0, 60)).toEqual([]);                        // no false cue in the app's own standard texts
    expect(d.spokenForms("")).toEqual([]);
    const set = sets[0]!;
    let s = d.advanceDiscovery(d.createDiscovery(set, "check"), set, { type: "SUBMIT_GAP", answer: set.delayed_check.answer_fi });
    s = d.advanceDiscovery(d.advanceDiscovery(s, set, { type: "CONTINUE" }), set, { type: "SUBMIT_TRANSFER", answer: "Mä oon täällä." });
    expect(JSON.stringify(d.discoveryMissionResult(s, set))).not.toMatch(/minä|spoken/);
  });
});
