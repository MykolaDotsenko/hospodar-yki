import { describe, expect, it } from "vitest";
import { markAt, PLACE_IDS } from "@hospodar/domain";
import manifest from "../../../../assets/audio/human/fleurs-fi/manifest.json";
import { coreItems, themeVocabulary } from "./lexicon.ts";
import { livePhrase, liveRows, liveWordCount } from "./liveWords.ts";
import { canHear, hearable, sentenceAudio } from "./wordAudio.ts";

describe("dictionary words in living speech (high-variability-phonetics, evidence-guided-listening)", () => {
  it("every phrase is read by a native speaker, holds its words, and is another sentence than the dictionary's own", () => {
    expect(liveWordCount).toBeGreaterThan(300);
    const rows = new Map(manifest.items.map(i => [i.key, i]));
    for (const r of liveRows) {
      expect(rows.get(r.id)?.text_fi, r.id).toBe(r.text_fi);
      for (const w of r.words) {
        const live = livePhrase(w.word_fi)!;
        expect(live, w.word_fi).toMatchObject({ fi: r.text_fi, uk: r.text_uk, mark: w.mark_fi });       // one phrase for one word
        expect(markAt(live.fi, live.mark), w.word_fi).not.toBeNull();
        expect(live.src).toMatch(/\.ogg/);
        expect(live.other === null || live.other !== live.src).toBe(true);
        expect(sentenceAudio(live.fi), w.word_fi).toBeNull();                                          // never one of the synthetic sentences
      }
    }
  });

  it("the words are words of the app's own sets, and an unknown word has no phrase", () => {
    const own = new Set([...coreItems.map(i => i.word_fi), ...PLACE_IDS.flatMap(p => themeVocabulary(p, ["verb", "noun", "adjective", "adverb"])).map(w => w.fi)]);
    expect(liveRows.flatMap(r => r.words).filter(w => own.has(w.word_fi)).length).toBeGreaterThan(liveWordCount * 0.8);
    expect(livePhrase("olematonsana")).toBeNull();
  });

  it("a learner's own word that the corpus has can be met by ear even without a recording of its own sentence", () => {
    const mine = { fi: "palkka", sentence_fi: "Sain palkan eilen.", mark: "palkan" };
    expect([hearable(mine), canHear(mine), canHear({ ...mine, fi: "olematonsana" })]).toEqual([false, true, false]);
  });
});
