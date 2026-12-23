import { describe, expect, it } from "vitest";
import { glossBaseParts, isSpacedKind, photoWordsText, validatePracticeCard, wordCardId } from "@hospodar/domain";
import { readingItems } from "./reading.ts";
import { allListeningLessons, glossesFor, listeningLessons, mediaFor } from "./listening.ts";
import { practiceCards } from "./practice.ts";
import { spacedCards, wordCards } from "./words.ts";
import { phraseCards } from "./reactionSeries.ts";
import { photoWordItems } from "./photoWords.ts";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";

/**
 * Words marked in texts come back for review (glosses + spaced-retrieval + keyword-mnemonic-retrieval). Every glossed
 * word of the real LEARN texts makes exactly one review card, in its own sentence, with nothing of its meaning before
 * the answer — and no card ever comes from a text or recording an EXAM rehearsal uses.
 */
const examIds = new Set((exam as unknown as { blueprints: { skill_blocks: { item_id: string }[] }[] }).blueprints.flatMap(b => b.skill_blocks.map(s => s.item_id)));
const sources = [
  ...readingItems.flatMap(i => (i.glosses ?? []).map(g => ({ id: i.id, text: i.text_fi, title: i.title_fi, g }))),
  ...listeningLessons.flatMap(l => (glossesFor(l)?.glosses ?? []).map(g => ({ id: l.id, text: mediaFor(l).transcript ?? "", title: l.title_fi, g }))),
  ...photoWordItems.flatMap(p => p.words.map(g => ({ id: p.id, text: photoWordsText(p), title: p.title_fi, g }))),
];

describe("word review cards built from the real gloss banks", () => {
  it("every glossed word of a LEARN reading text or long listening lesson, and every word of a photo, makes exactly one valid, unpublished card", () => {
    expect(sources.length).toBeGreaterThan(400);                                  // 306 text words + 150 photo words on 21.12.2026 (texts an EXAM form uses are out)
    expect(photoWordItems).toHaveLength(51); // every admitted photo, incl. the 4 of PR #215
    expect(wordCards).toHaveLength(sources.length);
    for (const { id, title, text, g } of sources) {
      const c = wordCards.find(x => x.id === wordCardId(id, g.term_fi))!;
      expect(c, `${id}: ${g.term_fi}`).toBeTruthy();
      expect(validatePracticeCard(c) && isSpacedKind(c)).toBe(true);
      expect(c.group).toBe(title);
      expect(c.reviewStatus).not.toBe("published");
      const sentence = c.prompt.find(l => l.mark)!;
      expect(sentence.mark).toBe(g.term_fi);
      const shown = sentence.text.replace(/^…|…$/g, "");                           // a very long spoken sentence is cut around the word
      expect(` ${text.replace(/\s+/g, " ")} `, `${id}: ${g.term_fi}`).toMatch(new RegExp(`[\\s"“”«(]${shown.replace(/\s+/g, " ").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\d])`, "u"));   // its own sentence in whole words, never invented
      expect(sentence.text.length).toBeLessThanOrEqual(222);
      expect(JSON.stringify(c.prompt)).not.toContain(g.gloss_uk);                  // the meaning only after the own answer
      expect(c.reveal[0]).toMatchObject({ text: g.gloss_uk, lang: "uk" });
      if (g.base_uk) expect(glossBaseParts(g.base_uk), `${id}: ${g.term_fi} base_uk is not «форма — значення»`).not.toBeNull();
      expect(`${c.id}-transfer`).toMatch(/^[a-z\d_-]{1,100}$/i);
    }
  });
  it("ids are unique across every card the schedule may serve, and no word card comes from an EXAM text", () => {
    expect(new Set(spacedCards.map(c => c.id)).size).toBe(spacedCards.length);
    expect(spacedCards).toHaveLength(practiceCards.length + wordCards.length + phraseCards.length);
    expect(phraseCards).toHaveLength(42);                                          // three set phrases of each of the 14 speech acts
    const examTexts = [...examIds].filter(id => readingItems.every(i => i.id !== id));
    for (const id of examIds) expect(wordCards.some(c => c.id.startsWith(`w-${id}-`)), id).toBe(false);
    expect(examTexts.length).toBeGreaterThan(0);
    // the long lessons an EXAM rehearsal uses exist, carry no glosses, and make no cards
    for (const l of allListeningLessons.filter(x => examIds.has(x.id))) expect(glossesFor(l)).toBeNull();
  });
});
