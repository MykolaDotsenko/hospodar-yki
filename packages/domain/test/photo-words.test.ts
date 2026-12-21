import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as d from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const items: d.PhotoWords[] = JSON.parse(readFileSync(new URL("learning/exercises/a1/image-led/photo-words-v1.json", root), "utf8")).items;
const pictures: { id: string }[] = JSON.parse(readFileSync(new URL("assets/images/pictures/available.json", root), "utf8")).assets;
const lessons: d.PictureLesson[] = JSON.parse(readFileSync(new URL("learning/exercises/a1/image-led/lessons.json", root), "utf8")).items;
const P = items[0]!;
const L = lessons.find(l => l.image_id === P.image_id)!;
const DAY0 = new Date("2026-12-01T10:00:00");

describe("words of this photo (multimedia-dual-code, glosses, spaced-retrieval)", () => {
  it("every photo has its words: each a whole word of its own sentence, first met there, with a Ukrainian meaning", () => {
    expect(new Set(items.map(i => i.image_id))).toEqual(new Set(pictures.map(p => p.id)));
    for (const i of items) expect(d.validatePhotoWords(i), i.id).toBe(true);
    expect(items.every(i => i.words.length >= d.PHOTO_WORDS_MIN && i.words.length <= d.MARKED_WORDS_MAX)).toBe(true);
  });
  it("refuses a word that first appears in an earlier sentence, a Ukrainian sentence, an unreadable dictionary form", () => {
    const [a, b] = P.words;
    expect(d.validatePhotoWords({ ...P, words: [{ ...a!, sentence_fi: `${b!.term_fi} ${a!.sentence_fi}` }, ...P.words.slice(1)] })).toBe(false);
    expect(d.validatePhotoWords({ ...P, words: [{ ...a!, sentence_fi: "Це речення." }, ...P.words.slice(1)] })).toBe(false);
    expect(d.validatePhotoWords({ ...P, words: [{ ...a!, base_uk: "без форми" }, ...P.words.slice(1)] })).toBe(false);
    expect(d.validatePhotoWords({ ...P, words: [{ ...a!, gloss_uk: "будинок (talo)" }, ...P.words.slice(1)] })).toBe(false);
    expect(d.validatePhotoWords({ ...P, words: [{ ...a!, term_fi: "Xyz" }, ...P.words.slice(1)] })).toBe(false);
    expect(d.validatePhotoWords({ ...P, words: [a!, a!, ...P.words.slice(2)] })).toBe(false);
    expect(d.validatePhotoWords({ ...P, id: "pw-other" })).toBe(false);
    expect(d.validatePhotoWords({ ...P, is_official_exam: true })).toBe(false);
    expect(d.validatePhotoWords({ ...P, words: P.words.slice(0, d.PHOTO_WORDS_MIN - 1) })).toBe(false);
  });
  it("a word card asks for the meaning in the sentence about the photo — no photo, no meaning — and names the photo", () => {
    const cards = d.photoWordCards(P);
    expect(cards).toHaveLength(P.words.length);
    cards.forEach((c, k) => {
      const w = P.words[k]!;
      expect(c.id).toBe(d.wordCardId(P.id, w.term_fi));
      expect(c.kind).toBe("word");
      expect(c.group).toBe(P.title_fi);
      expect(c.prompt).toEqual([{ label_uk: "Речення про фото, яке ти описував(ла)", text: w.sentence_fi, lang: "fi", mark: w.term_fi }]);
      expect(JSON.stringify(c.prompt)).not.toContain(w.gloss_uk);
      expect(c.reveal[0]).toEqual({ label_uk: "Значення в цьому реченні", text: w.gloss_uk, lang: "uk" });
      expect(d.validatePracticeCard(c)).toBe(true);
    });
  });
});

describe("picture mission: marking a word of the photo, scheduled with the mission's final save", () => {
  const support = d.pictureReducer(d.startPicture(L), L, { type: "SUBMIT_FIRST", text: "Tässä on talo." });
  const term = P.words[1]!.term_fi;
  it("a word can be marked only while the models and the photo are shown (after the own answer), as a toggle", () => {
    expect(() => d.pictureReducer(d.startPicture(L), L, { type: "MARK_WORD", term })).toThrow(d.PictureError);
    const marked = d.pictureReducer(support, L, { type: "MARK_WORD", term });
    expect(marked.review).toEqual([term]);
    expect("review" in d.pictureReducer(marked, L, { type: "MARK_WORD", term })).toBe(false);   // unmarked: no empty list
    const tr = d.pictureReducer(marked, L, { type: "CONTINUE" });
    expect(tr.review).toEqual([term]);
    expect(() => d.pictureReducer(tr, L, { type: "MARK_WORD", term: P.words[0]!.term_fi })).toThrow(d.PictureError);   // the photo is gone
    const done = d.pictureReducer(tr, L, { type: "SUBMIT_TRANSFER", text: "Asun kerrostalossa." });
    expect(done.review).toEqual([term]);
    expect(JSON.stringify(d.pictureEvidence(done, L))).not.toContain(term);                     // marking is no evidence
  });
  it("at most MARKED_WORDS_MAX words; the marked ones come back tomorrow at the first step, new ones count no review", () => {
    let s = support;
    for (let k = 0; k < d.MARKED_WORDS_MAX; k++) s = d.pictureReducer(s, L, { type: "MARK_WORD", term: `sana${k}` });
    expect(s.review).toHaveLength(d.MARKED_WORDS_MAX);
    expect(() => d.pictureReducer(s, L, { type: "MARK_WORD", term: "yksi-liikaa" })).toThrow(d.PictureError);
    const cards = d.photoWordCards(P);
    const ids = d.markedWordIds(P.id, [term, "not-a-word"], cards);
    expect(ids).toEqual([d.wordCardId(P.id, term)]);
    const state = d.scheduleMarkedWords(d.blankState(), ids, DAY0);
    expect(state.cards[ids[0]!]).toMatchObject({ stage: 0, due: "2026-12-02", reviews: 0, failures: 0 });
  });
});
