import { describe, expect, it } from "vitest";
import { exercises } from "./cloze.ts";
import { coveredRepairTags, CUE_READ_AGAINST, repairExampleFor, repairQuestionFor } from "./repairCues.ts";

/** Productive Finnish content remains S2_PENDING. Tests validate the release
 * boundary and content-type routing, not linguistic correctness or efficacy. */
describe("R03 / COG-05 contextual repair prompts", () => {
  it("provides a non-empty grammar-appropriate prompt for every currently bundled cloze tag", () => {
    const tags = new Set(exercises.map(x => x.grammar_tag));
    expect(exercises).toHaveLength(71); // review bank changes explicitly
    expect(tags.has(undefined)).toBe(false);
    expect(new Set(coveredRepairTags())).toEqual(tags);
    for (const task of exercises) {
      const hint = repairQuestionFor(task.grammar_tag);
      expect(hint.length).toBeGreaterThan(45);
      expect(hint.length).toBeLessThan(220);
      expect(hint).not.toContain(task.answer_fi); // no word-form answer disclosure in repair
      expect(hint).not.toMatch(/правильна відповідь:\s/i);
    }
  });
  it("does not misdirect tense, negative, verb or numeral errors into location-case cues", () => {
    for (const tag of ["imperfekti", "perfekti", "past_negation", "negation", "konditionaali",
      "politeness", "numerals", "verb_type_4", "verb_type_1", "kpt", "plural_verb", "perfect_plural"]) {
      const hint = repairQuestionFor(tag);
      expect(hint).not.toMatch(/куди|звідки|перебування в місці|де саме/iu);
    }
    expect(repairQuestionFor("imperfekti")).toContain("минулий час");
    expect(repairQuestionFor("rektio_partitiivi")).toContain("керування");
    expect(repairQuestionFor("numerals")).toContain("числівник");
    expect(repairQuestionFor("illatiivi")).toContain("куди");
  });
  it("each cue was read against every task of its tag; a new task of a tag fails until its cue is read again", () => {
    const byTag: Record<string, string[]> = {};
    for (const t of exercises) (byTag[t.grammar_tag!] ??= []).push(t.id);
    expect(byTag).toEqual(Object.fromEntries(Object.entries(CUE_READ_AGAINST).map(([k, v]) => [k, [...v]])));
    // Codex P2 on PR #214: a cue must fit every task of its tag, not only the first one written.
    expect(repairQuestionFor("adessiivi")).not.toMatch(/транспорт|поїздк/u);          // also «Kirjat ovat ___ (pöytä)»
    expect(repairQuestionFor("adessiivi")).toMatch(/на чому/u);
    expect(repairQuestionFor("adessiivi")).toMatch(/де хтось перебуває/u);            // «Odotan sinua ___ (bussipysäkki)» is a place, not a surface or a means
    expect(repairQuestionFor("allatiivi")).toMatch(/адресата/u);                      // «Soitan ___ (lääkäri)»
    expect(repairQuestionFor("allatiivi")).toMatch(/куди щось кладуть/u);             // «Laita kirje ___ (pöytä)» has no addressee
    expect(repairQuestionFor("ablatiivi")).toMatch(/звідки хтось або щось вирушає/u); // «Bussi lähtee ___ (asema) keskustaan»: a bus is not «хтось»
    expect(repairQuestionFor("necessity")).toMatch(/того, хто мусить/u);              // «___ (minä) täytyy soittaa» asks for the person
    expect(repairQuestionFor("konditionaali")).toMatch(/бажання/u);                   // «Ottaisin mielelläni …» is a wish, not a condition
    expect(repairQuestionFor("rektio_elatiivi")).toMatch(/вираз/u);                   // «Kiitos ___ (apu)!» depends on a noun
    expect(repairQuestionFor("plural")).toMatch(/якщо є прикметник/u);                // «Lapset menevät …» has no adjective
  });
  it("every form has one worked example on a word the bank never asks for, so it gives no key away (LE-03)", () => {
    const words = (t: string) => t.toLocaleLowerCase("fi-FI").match(/\p{L}+/gu) ?? [], keys = new Set(exercises.flatMap(t => words(t.answer_fi)).filter(w => w.length > 3));
    const bases = new Set(exercises.flatMap(t => words(/\(([^),]+)/.exec(t.prompt_fi)?.[1] ?? "")));
    for (const tag of coveredRepairTags()) {
      const e = repairExampleFor(tag)!;
      expect(e, tag).not.toBeNull();
      expect(e.fi, tag).toMatch(/\[[^\]]+\]/u);
      expect(words(e.fi).filter(w => keys.has(w)), tag).toEqual([]);
      expect(words(e.base).filter(w => bases.has(w)), tag).toEqual([]);
    }
    expect(repairExampleFor("unknown-new-tag")).toBeNull();
    expect(repairExampleFor("__proto__")).toBeNull();
  });
  it("never guesses an error type for an unknown, empty or inherited tag", () => {
    const base = repairQuestionFor("unknown-new-tag");
    expect(base).toContain("Перечитай зміст");
    expect(repairQuestionFor(null)).toBe(base);
    expect(repairQuestionFor("__proto__")).toBe(base);
    expect(repairQuestionFor("constructor")).toBe(base);
  });
});
