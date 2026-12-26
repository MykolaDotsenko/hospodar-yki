import { describe, expect, it } from "vitest";
import { glossSentence, isEditorCheckedItem, longText, PLACE_IDS, placeOfTheme } from "@hospodar/domain";
import { longTextsAll } from "./longTexts.ts";
import { places } from "./places.ts";
import { sessionTasks } from "./session.ts";
import { lexicon, lookUp } from "./lexicon.ts";

describe("«Довгі тексти» in the app (IV-05, UC-03)", () => {
  it("every life place has a long text among its reading tasks; none is a step of «Ціла справа»; every text is proofread", () => {
    expect(new Set(longTextsAll.map(t => placeOfTheme(t.theme)))).toEqual(new Set(PLACE_IDS));
    const quests = places.flatMap(p => p.quests.filter(q => q.view === "longread").map(q => ({ place: p.id, id: q.itemId, part: q.part })));
    expect(quests.map(q => q.id).sort()).toEqual(longTextsAll.map(t => t.id).sort());
    for (const q of quests) expect(q).toMatchObject({ part: "reading", place: placeOfTheme(longTextsAll.find(t => t.id === q.id)!.theme) });
    const steps = new Set(places.flatMap(p => p.scenario?.map(s => s.itemId) ?? []));
    for (const t of longTextsAll) { expect(steps.has(t.id), t.id).toBe(false); expect(isEditorCheckedItem(t), t.id).toBe(true); }
  });
  it("the study plan can offer a long text as reading, and its explained words are in the app's word stock with their sentence", () => {
    for (const t of longTextsAll) {
      expect(sessionTasks.find(i => i.id === t.id), t.id).toMatchObject({ skill: "reading", view: "longread" });
      for (const g of t.glosses) expect(glossSentence(longText(t), g.term_fi)?.length ?? 999, `${t.id} ${g.term_fi}`).toBeLessThan(260);
    }
    const words = lexicon.filter(w => w.from === "Довгі тексти");
    // a word another set already teaches keeps that set's entry: found all the same
    for (const t of longTextsAll) for (const g of t.glosses) expect(lookUp(g.term_fi), `${t.id} ${g.term_fi}`).not.toBeNull();
    expect(words.length).toBeGreaterThan(20);
    for (const w of words) expect(w.sentence_fi, w.ref).toContain(w.form);
  });
});
