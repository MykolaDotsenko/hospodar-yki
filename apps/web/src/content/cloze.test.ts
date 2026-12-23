import { describe, expect, it } from "vitest";
import { checkCloze, isSpokenForm, normalizeFinnish } from "@hospodar/domain";
import { exercises } from "./cloze.ts";
import { workshopItems } from "./workshop.ts";

const norm = (s: string) => normalizeFinnish(s);
describe("the grammar cloze bank: what counts as right (retrieval-cloze, M3-05, M3-06)", () => {
  it("another right form of the same sentence is accepted, a spoken one is told apart, and no form stands in two lists", () => {
    for (const e of exercises) {
      const right = [e.answer_fi, ...(e.accepted_alternatives_fi ?? [])].map(norm), said = (e.spoken_forms_fi ?? []).map(norm);
      expect(new Set([...right, ...said]).size, e.id).toBe(right.length + said.length);
      for (const a of right) expect([checkCloze(e, a).correct, isSpokenForm(e, a)], `${e.id} ${a}`).toEqual([true, false]);
      for (const a of said) expect([checkCloze(e, a).correct, isSpokenForm(e, a)], `${e.id} ${a}`).toEqual([false, true]);
    }
    const of = (id: string) => exercises.find(e => e.id === id)!;
    for (const [id, a] of [["b1-g-003", "koululla"], ["b1-g-015", "ystäväni"], ["b1-g-062", "Lapseni"]] as const) expect(checkCloze(of(id), a).correct, a).toBe(true);
    for (const [id, a] of [["b1-g-008", "käytiin"], ["b1-g-026", "leikkii"], ["b1-g-053", "mun"]] as const) expect(isSpokenForm(of(id), a), a).toBe(true);
    expect(exercises.filter(e => e.spoken_forms_fi).length).toBeGreaterThanOrEqual(15);
  });
  it("the workshop knows the spoken forms of its tasks, so none of them makes a weak spot", () => {
    for (const e of exercises.filter(x => x.spoken_forms_fi)) expect(workshopItems.find(i => i.id === e.id)?.spoken_forms_fi, e.id).toEqual(e.spoken_forms_fi);
  });
  it("every object and partitive task quotes the words of its own sentence that decide the form (M3-05)", () => {
    const own = exercises.filter(e => e.grammar_tag === "object" || e.grammar_tag === "partitiivi");
    expect(own.length).toBeGreaterThanOrEqual(6);
    for (const e of own) expect(e.decided_by_fi && e.prompt_fi.includes(e.decided_by_fi), e.id).toBe(true);
  });
});
