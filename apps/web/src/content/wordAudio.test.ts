import { describe, expect, it } from "vitest";
import { markAt, PLACE_IDS } from "@hospodar/domain";
import manifest from "../../../../assets/audio/words/manifest.json";
import notByEar from "../../../../assets/audio/words/not-by-ear.json";
import { examBlueprints, itemsFor } from "./exam.ts";
import { instructionWords, linkWords, themeVocabulary, themeWords, THINGS } from "./lexicon.ts";
import { hearable, sentenceAudio } from "./wordAudio.ts";

describe("dictionary words by ear", () => {
  it("every word of the ready sets has its sentence recorded and stands in it; a changed sentence has no recording; a word a speech recogniser could not make out is never asked by ear", () => {
    const parts = ["verb", "noun", "adjective", "adverb"] as const;
    const sets = [...PLACE_IDS.flatMap(p => [...themeVocabulary(p, parts), ...themeWords(p).filter(e => e.from === THINGS)]),
      ...(["because", "contrast", "add", "time", "attitude"] as const).flatMap(linkWords), ...(["answer", "task", "conditions", "day"] as const).flatMap(instructionWords)];
    expect(sets.length).toBeGreaterThan(500);
    for (const e of sets) { expect(sentenceAudio(e.sentence_fi), e.fi).not.toBeNull(); expect(markAt(e.sentence_fi, e.mark ?? e.fi), e.fi).not.toBeNull(); }
    const keys = new Set(manifest.items.map(i => i.key)), asked = sets.filter(e => hearable({ sentence_fi: e.sentence_fi, mark: e.mark ?? e.fi }));
    expect(notByEar.items.filter(k => !keys.has(k))).toEqual([]);
    expect(notByEar.items.length).toBeGreaterThan(0);
    expect(asked.some(e => notByEar.items.includes(e.ref))).toBe(false);
    expect(asked.length).toBeGreaterThan(sets.length * 0.9);
    const own = { sentence_fi: sets[0]!.sentence_fi, mark: sets[0]!.mark ?? "" };
    expect(hearable(own)).toBe(!notByEar.items.includes(sets[0]!.ref));
    expect(hearable({ ...own, sentence_fi: `${own.sentence_fi} Kiitos!` })).toBe(false);       // the learner's own words are never paired with another recording
    expect(hearable({ ...own, mark: "sanaton" })).toBe(false);
  });

  it("the recordings say what they are: one synthetic voice nobody has checked by ear; none of them belongs to the simulator", () => {
    expect(manifest).toMatchObject({ synthetic: true, speakers: 1, checked_by_ear: false });
    const exam = examBlueprints.flatMap(b => itemsFor(b.id)).map(i => JSON.stringify(i)).join(" ");
    expect(manifest.items.some(i => exam.includes(i.path.split("/").pop()!))).toBe(false);
  });
});
