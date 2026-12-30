import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { FinnishLexicon } from "../src/finnishLexicon.ts";
import { OFFER_SIZE, wordFinder, wordsToOffer } from "../src/usedWords.ts";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../../../knowledge/dictionaries/${p}`, import.meta.url), "utf8"));
const lexicon = new FinnishLexicon({ ...json("fi/word-classes-v1.json"), words: json("fi/inflection-types-v1.json").words });
const find = wordFinder(lexicon);
const w = (fi: string, mark = "") => ({ key: fi, fi, mark });
const seen = (text: string, ...words: string[]) => find(text, words.map(x => w(x))).map(x => `${x.key}: ${x.form}`);
const card = (stage: number, lastReviewed = "2026-12-20") => ({ stage, due: "2026-12-31", reviews: stage, failures: 0, lastCorrect: true, lastReviewed });
const word = (key: string, stage: number, more: object = {}) => ({ key, uk: "значення", card: card(stage), ...more });

describe("own dictionary words in an own text", () => {
  it("offers only words recalled at least twice, unused ones first, and nothing when there is no choice", () => {
    const words = [word("new", 0), word("once", 1), word("a", 2), word("b", 3), word("c", 5), word("empty", 4, { uk: " " })];
    expect(wordsToOffer(words, new Set(), () => false).map(x => x.key)).toEqual(["a", "b", "c"]);
    expect(wordsToOffer(words, new Set(["a"]), () => false).map(x => x.key)).toEqual(["b", "c", "a"]);
    expect(wordsToOffer(words, new Set(), x => x.key === "c").map(x => x.key)[0]).toBe("c");
    expect(wordsToOffer(words, new Set(["c"]), x => x.key === "c").map(x => x.key)).toEqual(["a", "b", "c"]);
    expect(wordsToOffer(words.filter(x => x.key !== "a"), new Set(), () => true)).toEqual([]);
    expect(wordsToOffer(Array.from({ length: 20 }, (_, i) => word(`w${i}`, 2)), new Set(), () => true)).toHaveLength(OFFER_SIZE);
    // the word that waited longest comes first
    expect(wordsToOffer([word("x", 2), word("y", 2), { ...word("z", 2), card: card(2, "2026-11-01") }], new Set(), () => false)[0]!.key).toBe("z");
  });
  it("finds a word in any of its forms, in the order of the text and as it stands there", () => {
    expect(seen("Hei! Kävin eilen kaupassa. Tilaamme uuden sohvan vuokralla asuvalle.", "sohva", "tilata", "kauppa", "uusi", "pöytä"))
      .toEqual(["kauppa: kaupassa", "tilata: Tilaamme", "uusi: uuden", "sohva: sohvan"]);
    expect(seen("Hän lupasi auttaa. Ota takki!", "luvata", "ottaa", "auttaa")).toEqual(["luvata: lupasi", "auttaa: auttaa", "ottaa: Ota"]);
    expect(seen("Tarvitsen kalustetun asunnon.", "kalustettu", "asunto")).toEqual(["kalustettu: kalustetun", "asunto: asunnon"]);
  });
  it("keeps the whole sentence the word stands in", () => {
    expect(find("Hei Anna! Sain eilen avaimen. Terveisin Olena", [w("avain")])).toEqual([{ key: "avain", form: "avaimen", sentence: "Sain eilen avaimen." }]);
  });
  it("finds a phrase only when its words stand together, and drops the words that only hold a place", () => {
    expect(seen("Otin eilen yhteyttä vuokranantajaan.", "ottaa yhteyttä")).toEqual(["ottaa yhteyttä: Otin eilen yhteyttä"]);
    expect(seen("Otin lääkkeen. Hän ei ole pitänyt yhteyttä.", "ottaa yhteyttä")).toEqual([]);
    expect(seen("Pelkään koiria. Pystyn tulemaan perjantaina.", "pelätä jotakin", "pystyä tekemään")).toEqual(["pelätä jotakin: Pelkään", "pystyä tekemään: Pystyn"]);
  });
  it("does not take another word for the learner's one", () => {
    expect(seen("Voi olla, että sopimus on voimassa.", "voi", "voida")).toEqual([]);
    expect(seen("Laiva tuli satamaan. Käyn siellä kerran viikossa.", "sataa", "kerta")).toEqual([]);
    expect(seen("Maksoin laskun.", "laskea")).toEqual([]);
  });
  it("recognises at least 97 % of the dictionary's words in their own sentences", () => {
    const items = ["theme-words-v1", "core-words-v1", "object-words-v1"].flatMap(f => json(`b1/${f}.json`).items) as { word_fi: string; sentence_fi: string }[];
    expect(items.length).toBeGreaterThan(2500);
    expect(items.filter(i => find(i.sentence_fi, [w(i.word_fi)]).length === 1).length / items.length).toBeGreaterThan(0.97);
  });
});
