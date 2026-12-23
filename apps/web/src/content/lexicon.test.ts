import { describe, expect, it } from "vitest";
import { markAt, newOwnWord, PLACE_IDS, validOwnWord, wordKey, writeTarget } from "@hospodar/domain";
import { examBlueprints, itemsFor } from "./exam.ts";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import { entryInput, instructionWords, lexicon, lookUp, MARKS, suggest, themeWords, THINGS } from "./lexicon.ts";
import { isThingPhoto, photoOf, pictures, wordPhotos } from "./media.ts";

const NOW = new Date("2026-12-23T10:00:00");
const words = lexicon.map((e, i) => newOwnWord(entryInput(e), [], `o-${i}`, NOW));

describe("the app's own words for «Мій словник»", () => {
  it("every entry makes a valid word with a meaning and a sentence it really stands in, so it can be learned in context", () => {
    expect(lexicon.length).toBeGreaterThan(600);
    for (const w of words) {
      expect(validOwnWord(w), w.fi).toBe(true);
      expect(w.uk, w.fi).toMatch(/\p{Script=Cyrillic}/u);
      expect(markAt(w.sentence_fi, w.mark), `${w.fi}: ${w.sentence_fi}`).not.toBeNull();
    }
    expect(new Set(lexicon.map(e => wordKey(e.fi))).size).toBe(lexicon.length);
    expect(new Set(lexicon.map(e => e.ref)).size).toBe(lexicon.length);
  });

  it("a part named by hand is really in its example, and only the listed phrases need one", () => {
    for (const [ref, mark] of Object.entries(MARKS)) expect(lexicon.find(e => e.ref === ref)?.sentence_fi, ref).toContain(mark);
    expect(writeTarget(words[lexicon.findIndex(e => e.ref === "rektio-001")]!)).toBe("Odotan bussia");
  });

  it("a word caught in its inflected form finds the dictionary form; what is typed is completed, never guessed", () => {
    expect(lookUp("polkupyöriä")).toMatchObject({ fi: "polkupyörä", uk: "велосипед", mark: "polkupyöriä" });
    expect(lookUp("Polkupyöriä,")?.fi).toBe("polkupyörä");
    expect(lookUp("epäjärjestelmällisyys")).toBeNull();
    expect(suggest("apt").map(e => e.fi)).toContain("apteekki");
    expect([suggest("a"), suggest("qqqq")]).toEqual([[], []]);
  });

  it("each of the nine themes has a ready set of phrases and photo words, without glosses of texts and without exam items", () => {
    const examIds = new Set((exam as unknown as { blueprints: { skill_blocks: { item_id: string }[] }[] }).blueprints.flatMap(b => b.skill_blocks.map(s => s.item_id)));
    for (const p of PLACE_IDS) {
      const set = themeWords(p);
      expect(set.length, p).toBeGreaterThanOrEqual(10);
      expect(set.every(e => e.from === THINGS || e.from === "Слова з фото" || e.from === "Фрази для життя"), p).toBe(true);
    }
    expect(lexicon.filter(e => examIds.has(e.ref.split(":")[0]!))).toEqual([]);
    for (const e of lexicon) if (e.photoId) expect(photoOf(e.photoId), e.photoId).not.toBeNull();
  });

  it("every photo of a thing brings its word into a theme, with a translated sentence and its author; a scene cannot ask for one word", () => {
    const things = lexicon.filter(e => e.from === THINGS);
    expect(things.length).toBe(wordPhotos.length);
    expect(things.length).toBeGreaterThanOrEqual(100);
    for (const e of things) {
      expect(e.place, e.ref).not.toBeNull();
      expect(e.sentence_uk, e.ref).toMatch(/\p{Script=Cyrillic}/u);
      expect(isThingPhoto(e.photoId), e.ref).toBe(true);
      expect(photoOf(e.photoId)!.credit.credit, e.ref).not.toBe("");
    }
    for (const p of PLACE_IDS) expect(things.filter(e => e.place === p).length, p).toBeGreaterThanOrEqual(5);
    expect(pictures.some(p => isThingPhoto(p.id))).toBe(false);
    expect(lookUp("avaimen")).toMatchObject({ fi: "avain", mark: "avaimen", photoId: "ow-avain" });
  });

  it("the words tasks are worded with are a set of their own (EXAM-05): translated, found by their form, in no theme, and quoting no simulator task", () => {
    const groups = (["answer", "task", "conditions"] as const).map(instructionWords), set = groups.flat();
    for (const g of groups) expect(g.length).toBeGreaterThanOrEqual(8);
    expect(set.map(e => e.fi)).toEqual(expect.arrayContaining(["perustella", "vaihtoehto", "väittämä", "tehtävänanto", "enintään", "vähintään"]));
    const tasks = [...examBlueprints.flatMap(b => itemsFor(b.id)).flatMap(i => [i.prompt, i.passage ?? ""])].join(" ");
    for (const e of set) {
      expect(lexicon.some(x => x.ref === e.ref), e.fi).toBe(true);           // not lost to an entry of the same word
      expect(e.place, e.fi).toBeNull();
      expect(e.sentence_uk, e.fi).toMatch(/\p{Script=Cyrillic}/u);
      expect(tasks, e.fi).not.toContain(e.sentence_fi);
    }
    expect(lookUp("perustele")).toMatchObject({ fi: "perustella", from: "Слова завдань" });
  });
});
