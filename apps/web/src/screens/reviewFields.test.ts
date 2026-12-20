import { describe, expect, test } from "vitest";
import { reviewBanks } from "../content/reviewBanks.ts";
import { declaredLevel, isKeyField, keyCues, resolveKey, stimulusOf } from "./reviewFields.ts";

/** Every record (the item and anything nested in it) of every unit the S2 reviewer workspace shows. */
function records(): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (v && typeof v === "object") { out.push(v as Record<string, unknown>); Object.values(v).forEach(walk); }
  };
  for (const bank of reviewBanks) for (const unit of bank.units) walk(unit.item);
  return out;
}

describe("S2 reviewer workspace: what a reviewer is shown about a key (QL-01)", () => {
  test("every 0-based key index in every bank reads as the words of the option it points at", () => {
    const keyed = records().filter(r => typeof r.correct_index === "number");
    expect(keyed.length).toBeGreaterThanOrEqual(150);                 // 158 on 18.12.2026, in nine banks
    for (const r of keyed) {
      const target = resolveKey(r, "correct_index");
      expect(target, JSON.stringify(r).slice(0, 120)).not.toBeNull();
      expect(target && "option" in target, `${String(r.id)} points at no option`).toBe(true);
    }
    const reading = reviewBanks.find(b => b.id === "reading")!.units.find(u => u.id === "ctx-reading-01-identity")!;
    const q1 = (reading.item.questions as Record<string, unknown>[])[0]!;
    expect(q1.correct_index).toBe(1);
    expect(resolveKey(q1, "correct_index")).toEqual({ option: "Ei tarvitse" });   // not «Kyllä, joka kerta», the first one counted from 1
    // a Ukrainian option list (corpus-discovery hypothesis) resolves too, and says it is Ukrainian, so it is never marked lang="fi"
    expect(resolveKey({ options_uk: ["Так вимагає дієслово", "Це місце"], correct_index: 0 }, "correct_index")).toEqual({ option: "Так вимагає дієслово", uk: true });
  });

  test("item-writing cues beside a key: clearly the longest option, or the only option found word for word in the text; a cue, never a verdict", () => {
    const LONG = "ключ помітно найдовший із варіантів — уважний учень може вгадати за довжиною";
    const SCAN = "ключ дослівно є в тексті, а інших варіантів там немає — його можна знайти пошуком слова, не розуміючи";
    const text = "Huolto tehdään kellarissa, joten työntekijöiden ei tarvitse tulla asuntoihin.";
    expect(keyCues({ options_fi: ["Pihalla", "Kellarissa", "Jokaisen asunnon keittiössä"], correct_index: 1 }, "correct_index", text)).toEqual([SCAN]);
    expect(keyCues({ options_fi: ["Uusi laite tai rahat takaisin", "Vain uusi laite", "Maksullinen korjaus"], correct_index: 0 }, "correct_index", null)).toEqual([LONG]);
    expect(keyCues({ options_fi: ["Keskiviikkona", "Maanantaina", "Tiistaina"], correct_index: 0 }, "correct_index", null)).toEqual([]);   // longest, not clearly
    expect(keyCues({ options_fi: ["kellarissa", "pihalla", "asuntoihin"], correct_index: 0 }, "correct_index", text)).toEqual([]);         // a distractor is there too
    expect(keyCues({ options_fi: ["Oikein", "Väärin"], correct_index: 0 }, "correct_index", text)).toEqual([]);                             // two options: no cue
    expect(keyCues({ options_fi: ["a", "b", "c"], correct_index: 5 }, "correct_index", text)).toEqual([]);                                 // a broken key is resolveKey's
    expect(keyCues({ options_fi: ["Kellarissa", "Pihalla", "Katolla"], correct_index: 0 }, "options_fi", text)).toEqual([]);              // only beside the key
    expect(stimulusOf({ text_fi: "Teksti.", transcript_fi: "Muu." })).toBe("Teksti.");
    expect(stimulusOf({ title_fi: "Otsikko" })).toBeNull();
    // Across every bank the reviewer opens: some keys carry a cue, most do not (a cue for all would be noise).
    let keyed = 0, cued = 0;
    for (const bank of reviewBanks) for (const unit of bank.units) {
      const stimulus = stimulusOf(unit.item);
      const walk = (v: unknown) => {
        if (Array.isArray(v)) { v.forEach(walk); return; }
        if (!v || typeof v !== "object") return;
        const r = v as Record<string, unknown>;
        if (typeof r.correct_index === "number") { keyed++; if (keyCues(r, "correct_index", stimulus).length) cued++; }
        Object.values(r).forEach(walk);
      };
      walk(unit.item);
    }
    expect(cued).toBeGreaterThan(0);
    expect(cued / keyed).toBeLessThan(0.5);
  });

  test("a key that points at no option, or an answer that is not among the choices, is named instead of passed", () => {
    expect(resolveKey({ options_fi: ["a", "b"], correct_index: 2 }, "correct_index")).toEqual({ problem: "у списку варіантів немає такого номера" });
    expect(resolveKey({ options_fi: ["a", "b"], correct_index: -1 }, "correct_index")).toEqual({ problem: "у списку варіантів немає такого номера" });
    expect(resolveKey({ choices: ["opiskelen", "opiskelin"], answer: "opiskelemme" }, "answer")).toEqual({ problem: "ключа немає серед варіантів" });
    expect(resolveKey({ choices: ["opiskelen", "opiskelin"], answer: "opiskelin" }, "answer")).toBeNull();
    expect(resolveKey({ correct_index: 1 }, "correct_index")).toBeNull();                  // no list beside it: the number is all there is
    for (const r of records()) if (typeof r.answer === "string") expect(resolveKey(r, "answer"), String(r.id)).toBeNull();
  });

  test("keys, accepted variants, models, scaffolds and feedback are marked; settings and flags about keys are not", () => {
    for (const [name, value] of [
      ["answer_fi", "kirjastoon"], ["accepted_alternatives_fi", []], ["correct_index", 0], ["model_answer_fi", "Kiitos…"],
      ["explanation_uk", "…"], ["feedback_uk", "…"], ["scaffold_hidden_until_attempt", ["Minun mielestäni ..."]],
      ["answer", false], ["answer", "15:30"], ["answer_key", null], ["model_fi", "Hei!"], ["corrected_fi", "…"],
      ["stem_visual_after_answer", "kauppa → kaupassa"], ["scaffold_after_attempt_fi", ["Tässä on tori."]],
    ] as const) expect(isKeyField(name, value), name).toBe(true);
    for (const [name, value] of [
      ["model_visibility", "after_first_attempt"], ["speaker_model", "Piper fi_FI-harri-medium"], ["variant", "normal"],
      ["answer_reveal", "after_submission"], ["variant_exposure", "subtitles and answer key hidden until after initial attempt"],
      ["feedback_dimensions", ["clear_position_or_choice"]], ["scaffold_illustration_id", null], ["answerKeyReviewed", false],
      ["model_hidden_until_attempt", true], ["correct_answer_hidden_until_attempt", true], ["teacher_page_contains_answers", true],
      ["model_is_official_yki_answer", false], ["answers_visible_after_submission", true],
    ] as const) expect(isKeyField(name, value), name).toBe(false);
  });

  test("the level the author wrote is found under each name the banks use, and only shown — never chosen", () => {
    expect(declaredLevel({ level_hint: "A2.2-B1 (uncalibrated)" })).toEqual({ field: "level_hint", value: "A2.2-B1 (uncalibrated)" });
    expect(declaredLevel({ cefr_suggested: "A2.1–A2.2" })).toEqual({ field: "cefr_suggested", value: "A2.1–A2.2" });
    expect(declaredLevel({ cefr_level_verified: false })).toBeNull();
    const withLevel = reviewBanks.flatMap(b => b.units).filter(u => declaredLevel(u.item)).length;
    expect(withLevel).toBeGreaterThan(400);                              // most units carry the author's level under one of five names
  });
});
