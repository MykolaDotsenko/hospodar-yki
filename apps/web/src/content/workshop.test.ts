import { describe, expect, it } from "vitest";
import { blankState, familyOfTag, localDate, plusLocalDays } from "@hospodar/domain";
import { exercises, isDraft } from "./cloze.ts";
import { FAMILIES, FAMILY_INPUT, familyInput, hasTagLabel, workshopItems } from "./workshop.ts";
import { inputSets } from "./structuredInput.ts";

describe("Майстерня слабких місць content (error-bottleneck-deliberate, interleaving-grammar)", () => {
  it("every grammar tag of the cloze bank belongs to exactly one family of confusable forms", () => {
    const map = familyOfTag(FAMILIES);
    const tags = [...new Set(exercises.map(e => e.grammar_tag).filter(Boolean))] as string[];
    expect(tags.filter(t => !map.has(t))).toEqual([]);
    expect(workshopItems).toHaveLength(exercises.filter(e => e.grammar_tag).length);
  });
  it("every family has real tasks, a Ukrainian title and an explanation why its forms are mixed", () => {
    for (const f of FAMILIES) {
      expect(workshopItems.filter(i => f.tags.includes(i.tag)).length, f.id).toBeGreaterThanOrEqual(3);
      expect(f.title_uk && f.why_uk).toBeTruthy();
    }
  });
  it("every family holds at least 9 proofread tasks, so a weak-spot set and its day-7 check on a new task do not run out after the first round", () => {
    // Two wrong first answers open a weak spot; a set takes up to 5 never-seen tasks; the delayed check needs one more.
    for (const f of FAMILIES) {
      const own = exercises.filter(e => e.grammar_tag && f.tags.includes(e.grammar_tag));
      expect(own.length, f.id).toBeGreaterThanOrEqual(9);
      expect(own.filter(isDraft).map(e => e.id), f.id).toEqual([]);   // each one proofread (learning/editor-checks.json)
    }
  });
  it("every family leads from a weak spot to real «what an ending decides» sets: a check due today first, then a set not met yet, none while all wait", () => {
    expect(Object.keys(FAMILY_INPUT).sort()).toEqual(FAMILIES.map(f => f.id).sort());
    const ids = Object.values(FAMILY_INPUT).flat();
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(inputSets.some(s => s.id === id), id).toBe(true);
    const state = blankState(), today = localDate(), later = plusLocalDays(new Date(), 5);
    expect(familyInput("location", state)).toMatchObject({ set: { id: "si-paikka" }, due: false });
    const card = (due: string) => ({ due, reviews: 1 }) as never;
    expect(familyInput("location", { cards: { "si-paikka": card(later) } })).toMatchObject({ set: { id: "si-henkilo" }, due: false });
    expect(familyInput("location", { cards: { "si-henkilo": card(today) } })).toMatchObject({ set: { id: "si-henkilo" }, due: true });
    expect(familyInput("past", { cards: { "si-aika": card(later) } })).toBeNull();
  });
  it("every tag has a learner-facing name; no internal key such as verb_type_1 reaches the screen", () => {
    expect(FAMILIES.flatMap(f => f.tags).filter(t => !hasTagLabel(t))).toEqual([]);
  });
});
