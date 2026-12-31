import { describe, expect, it } from "vitest";
import { COURSE_STAGES, formFrame, formOf, formRight, NO_CORE_ANSWERS, slotsOf, wordKey } from "@hospodar/domain";
import levels from "../../../../knowledge/dictionaries/b1/word-levels-v1.json";
import { FORM_VARIANTS } from "./formVariants.ts";
import { formItems, voicedEntries, wordGrammar } from "./lexicon.ts";
import { countWords, drillWord, TYPE_UK, WORD_TYPES, wordsFrom, wordsOf, wordsOfStage } from "./wordLevels.ts";

const placed = Object.values(levels.stages).flatMap(s => Object.values(s).flat());

describe("words by type and level (R8-16, LEARN-02)", () => {
  it("every ready word stands at exactly one stage and type, and every id of the bank is a real word", () => {
    expect(placed.filter((id, i) => placed.indexOf(id) !== i)).toEqual([]);
    const refs = new Set(voicedEntries.map(e => e.ref));
    expect(placed.filter(id => !refs.has(id))).toEqual([]);
    const here = new Set(COURSE_STAGES.flatMap(s => WORD_TYPES.flatMap(t => wordsOf(s, t).map(e => wordKey(e.fi)))));
    expect(voicedEntries.filter(e => !here.has(wordKey(e.fi))).map(e => e.fi)).toEqual([]);
    expect(here.size).toBe(COURSE_STAGES.flatMap(s => WORD_TYPES.flatMap(t => wordsOf(s, t))).length);   // and is offered once
  });
  it("the type of a word is the one its dictionary entry gives", () => {
    const at = new Map(COURSE_STAGES.flatMap(s => WORD_TYPES.flatMap(t => wordsOf(s, t).map(e => [e.ref, t] as const))));
    for (const i of formItems) if (at.has(i.id)) {
      if (i.pos === "verb" || i.pos === "noun") expect(at.get(i.id), i.word_fi).toBe(i.pos);
      if (i.pos === "adjective") expect(["adjective", "small"], i.word_fi).toContain(at.get(i.id));      // sama, oma, moni work like small words
    }
  });
  it("new words of a stage come mixed by type, and the guide goes on to later stages before it goes back", () => {
    const type = new Map(WORD_TYPES.flatMap(t => wordsOf("a22", t).map(e => [e.ref, t] as const)));
    expect(new Set(wordsOfStage("a22").slice(0, 8).map(e => type.get(e.ref))).size).toBeGreaterThanOrEqual(3);
    const road = wordsFrom("a22").map(e => e.ref), first = (s: typeof COURSE_STAGES[number]) => road.indexOf(wordsOfStage(s)[0]!.ref);
    expect([first("a22"), first("b1") > 0, first("a13") > first("b21")]).toEqual([0, true, true]);
    expect(new Set(road).size).toBe(road.length);
  });
  it("counts what the learner knows and learns; each type says how to learn it", () => {
    const verbs = wordsOf("a13", "verb");
    expect(countWords(verbs, NO_CORE_ANSWERS, new Set([wordKey(verbs[0]!.fi)]))).toEqual({ of: verbs.length, mine: 1, known: 0 });
    for (const t of WORD_TYPES) expect(TYPE_UK[t].tip.length, t).toBeGreaterThan(20);
    expect(levels.selection_uk).toContain("не офіційний список");
  });
});

describe("«Форми слова»: what the drill asks (finnish-morph-contrast, spaced-retrieval)", () => {
  const all = formItems.flatMap(i => drillWord(i.word_fi) ?? []);
  it("has a frame for every form of over 1500 words and accepts the form the dictionary shows", () => {
    expect(all.length).toBeGreaterThan(1500);
    for (const w of all) for (const s of slotsOf(w)) {
      expect(formFrame(w, s).split("___"), `${w.fi}/${s}`).toHaveLength(2);
      expect(formRight(w, s, formOf(w, s)!), `${w.fi}/${s}`).toBe(true);
      expect(wordGrammar(w.fi)?.forms, w.fi).toContain(formOf(w, s)!);
    }
  });
  it("a second standard form belongs to a real word and slot and is never the one already shown", () => {
    const byId = new Map(all.map(w => [w.id, w]));
    for (const [id, slots] of Object.entries(FORM_VARIANTS)) for (const [slot, more] of Object.entries(slots)) {
      const w = byId.get(id);
      expect(w, id).toBeDefined();
      expect(more.map(wordKey), id).not.toContain(wordKey(formOf(w!, slot as "part")!));
      expect(new Set(more).size).toBe(more.length);
    }
  });
});
