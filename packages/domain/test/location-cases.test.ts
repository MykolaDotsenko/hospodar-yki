import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { INNER_LOCATION_CASES, LOCATION_SERIES, OUTER_LOCATION_CASES, locationCasesOf, locationSchemeFor } from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const cloze = JSON.parse(readFileSync(new URL("learning/exercises/b1/grammar/contextual-cloze.json", root), "utf8")).exercises as
  { id: string; grammar_tag: string; answer_fi: string; semantic_relation_uk?: string }[];

describe("UIO-06 inner location cases as one picture of a place", () => {
  it("location scheme: only for an inner location case with a spatial meaning; the form shown is the task's own key", () => {
    expect(INNER_LOCATION_CASES.map(c => [c.id, c.tag, c.question_fi])).toEqual([
      ["in", "inessiivi", "missä?"], ["from", "elatiivi", "mistä?"], ["into", "illatiivi", "mihin?"]]);
    const byId = Object.fromEntries(cloze.map(e => [e.id, locationSchemeFor(e)]));
    expect(byId["b1-g-001"]).toEqual({ series: "inner", current: "into", form_fi: "kirjastoon" });
    expect(byId["b1-g-002"]).toEqual({ series: "inner", current: "from", form_fi: "kaupasta" });
    expect(byId["b1-g-003"]).toEqual({ series: "inner", current: "in", form_fi: "koulussa" });
    expect(byId["b1-g-014"]).toBeNull();                                  // "bussilla": adessive of means, not a place
    expect(byId["b1-g-004"]).toBeNull();                                  // allative to a person: no place, no picture
    expect(byId["b1-g-021"]).toBeNull();                                  // elative without an editor's spatial meaning
    for (const e of cloze.filter(x => byId[x.id])) expect(e.semantic_relation_uk).toMatch(/де\?|звідки\?|куди\?/);
    expect(locationSchemeFor({ grammar_tag: "illatiivi", semantic_relation_uk: " ", answer_fi: "x" })).toBeNull();
    expect(locationSchemeFor({ grammar_tag: "partitiivi", semantic_relation_uk: "що?", answer_fi: "x" })).toBeNull();
  });

  it("location scheme, outer cases: on / off / onto a place only where the editor wrote a spatial meaning — never for a means («bussilla») or a person («naapurille»)", () => {
    expect(OUTER_LOCATION_CASES.map(c => [c.id, c.tag, c.question_fi, c.endings_fi])).toEqual([
      ["in", "adessiivi", "missä?", "-lla / -llä"], ["from", "ablatiivi", "mistä?", "-lta / -ltä"], ["into", "allatiivi", "mihin?", "-lle"]]);
    // Both series answer the same three questions: the picture differs, the questions do not.
    expect(OUTER_LOCATION_CASES.map(c => c.question_fi)).toEqual(INNER_LOCATION_CASES.map(c => c.question_fi));
    expect(LOCATION_SERIES.map(s => [s.id, s.cases.length])).toEqual([["inner", 3], ["outer", 3]]);
    expect(locationCasesOf("outer")).toBe(OUTER_LOCATION_CASES);
    const byId = Object.fromEntries(cloze.map(e => [e.id, locationSchemeFor(e)]));
    expect(byId["b1-g-032"]).toEqual({ series: "outer", current: "in", form_fi: "pöydällä" });
    expect(byId["b1-g-066"]).toEqual({ series: "outer", current: "from", form_fi: "pöydältä" });
    expect(byId["b1-g-069"]).toEqual({ series: "outer", current: "into", form_fi: "pöydälle" });
    expect(byId["b1-g-014"]).toBeNull();                                  // «bussilla»: a means
    expect(byId["b1-g-033"]).toBeNull();                                  // «naapurille»: a person
    // Every relation of the outer series has at least two spatial tasks, so the scheme is met more than once.
    const outer = cloze.map(e => byId[e.id]).filter(s => s?.series === "outer");
    for (const r of ["in", "from", "into"]) expect(outer.filter(s => s!.current === r).length, r).toBeGreaterThanOrEqual(2);
    // The relation text shown after the answer names the question, never the series: «усередині / на поверхні» stays the learner's decision in the next task.
    for (const e of cloze.filter(x => byId[x.id]?.series === "outer")) expect(e.semantic_relation_uk).toMatch(/^(перебування на місці: де\?|рух із місця: звідки\?|рух до місця: куди\?)$/);
  });
});
