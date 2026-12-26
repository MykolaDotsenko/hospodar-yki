// @ts-expect-error Node only: the word lists are files of their own, not part of the bundle
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { baseItem, baseWords, createBase, gapSentence, lookAtSentence, SENTENCE_TRAIN, validBaseStage, validSentenceSet, wordsOf, type WholeSentence } from "@hospodar/domain";
import { checkFinnish, FinnishLexicon } from "@hospodar/domain/finnish";
import { rulesAll } from "./grammarPath.ts";
import { sentenceSetNames } from "./sentenceSets.ts";
import { baseHeardSrc, basePool, baseStagesAll, baseVoice, baseWord, canBeHeard, sentenceSetsAll, setVoice } from "./wholeSentences.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../../../../knowledge/dictionaries/fi/${p}`, import.meta.url), "utf8"));
const lex = new FinnishLexicon({ ...read("word-classes-v1.json"), words: read("inflection-types-v1.json").words });
const all: { at: string; s: WholeSentence }[] = [
  ...sentenceSetsAll.flatMap(x => (["train", "fresh"] as const).flatMap(k => x[k].map((s, i) => ({ at: `${x.id}/${k}/${i + 1}`, s })))),
  ...baseStagesAll.flatMap(b => b.forms.flatMap((f, n) => f.map((s, i) => ({ at: `${b.id}/form${n + 1}/${i + 1}`, s })))),
];
const known = new Set(rulesAll.map(r => r.id));
/** People, read by hand; one adverb the word list does not hold. */
const NAMES = new Set("Anni Anton Bohdan Dmytro Eija Elli Halyna Hanna Heikki Iryna Johannalla Julija Kaisa Kaisalla Katja Larisa Laura Lauran Leena Leo Lesja Liisa Liisalla Liisan Merja Mervi Mikko Nadija Niina Nina Oksanan Olena Olha Olli Ostap Paavo Pavlo Petro Reinon Riikalla Roman Sampon Santeri Sirpa Solomija Svitlana Taras Tarja Teppo Tetjana Timo Timolla Timon Ville Zoja toissapäivänä".split(" "));
/** Correct sentences the cautious checker still marks, read by hand: «tunti sitten» is a time, and the customer is the one who waits. */
const FALSE_ALARM = new Set(["where-to tunti", "government uusi asiakas"]);

describe("«Цілі речення» and «Чи тримається основа»: the banks (explicit-context-grammar, spaced-retrieval, unseen-diagnostics)", () => {
  it("fifteen sets and three stages are complete and together ask for all 46 rules; the light index is the bank itself", () => {
    expect(sentenceSetsAll.map(s => [s.id, validSentenceSet(s, known)])).toEqual(sentenceSetsAll.map(s => [s.id, true]));
    expect(baseStagesAll.map(s => [s.id, validBaseStage(s, known)])).toEqual([["gb-a", true], ["gb-b", true], ["gb-c", true]]);
    expect(sentenceSetsAll).toHaveLength(15);
    expect(sentenceSetNames.map(s => [s.id, s.level, s.title_uk, s.rules])).toEqual(sentenceSetsAll.map(s => [s.id, s.level, s.title_uk, s.rules]));
    expect([...known].filter(r => !sentenceSetsAll.some(s => s.rules.includes(r)))).toEqual([]);
    // the rules of a set come from its own level or an earlier one, so the path can lead to it
    const order = rulesAll.map(r => r.level), rank = (l: string) => [...new Set(order)].indexOf(l as never);
    expect(sentenceSetsAll.flatMap(s => s.rules.filter(r => rank(rulesAll.find(x => x.id === r)!.level) > rank(s.level)).map(r => `${s.id}: ${r}`))).toEqual([]);
  });
  it("the two forms of a stage together ask for every rule of its levels", () => {
    const levels: Record<string, readonly string[]> = { "gb-a": ["A1.3", "A2.1", "A2.2"], "gb-b": ["B1"], "gb-c": ["B1+", "B2.1"] };
    for (const b of baseStagesAll) expect([...new Set(b.forms.flat().flatMap(s => s.rules))].sort(), b.id).toEqual(rulesAll.filter(r => levels[b.id]!.includes(r.level)).map(r => r.id).sort());
  });
  it("every form is one the inflection rules know, and the checker finds nothing wrong", { timeout: 30_000 }, () => {
    const texts = all.flatMap(({ at, s }) => [s.fi, ...s.accept_fi].map(t => ({ at, t })));
    expect(texts.flatMap(({ at, t }) => (t.match(/[A-Za-zÅÄÖåäö-]+/g) ?? []).filter(w => !NAMES.has(w) && !lex.read(w).length && !lex.read(w.toLowerCase()).length).map(w => `${at}: ${w}`))).toEqual([]);
    expect(texts.flatMap(({ at, t }) => checkFinnish(t, lex).filter(f => f.sure && f.layer !== "tone" && !FALSE_ALARM.has(`${f.rule} ${f.fragment}`)).map(f => `${at}: ${f.rule} ${f.fragment} · ${t}`))).toEqual([]);
  });
  it("no sentence stands twice, here or in the rules, so what is called new is new", () => {
    const seen = new Set(rulesAll.flatMap(r => [...r.lesson, ...r.mix, ...r.check, ...r.check_later].map(i => wordsOf(i.prompt_fi.replace("___", i.answer_fi)).join(" "))));
    expect(all.filter(({ s }) => { const k = wordsOf(s.fi).join(" "), twice = seen.has(k); seen.add(k); return twice; }).map(x => x.at)).toEqual([]);
  });
  it("the list of words names dictionary forms, never the whole answer, and every key accepts itself", () => {
    for (const { at, s } of all) {
      expect(lookAtSentence(s, s.fi), at).toMatchObject({ right: true, order: false });
      for (const a of s.accept_fi) expect(lookAtSentence(s, a).right, at).toBe(true);
      const shown = new Set(s.words.flatMap(([fi]) => wordsOf(fi))), left = wordsOf(s.fi).filter(w => !shown.has(w));
      expect(left.length, `${at}: ${s.fi}`).toBeGreaterThan(0);
      expect(s.why_uk.length, at).toBeLessThanOrEqual(170);
    }
  });
  it("in every sentence only the person who acts may be named by a pronoun; another one is never called right", () => {
    const UK: Record<string, string> = { minä: "я", sinä: "ти", me: "ми", te: "ви" };
    let named = 0;
    for (const { at, s } of all) {
      const people = Object.keys(UK).filter(p => wordsOf(s.uk).includes(UK[p]!)), fine = Object.keys(UK).filter(p => lookAtSentence(s, `${p} ${s.fi}`).right);
      if (people.length === 0 || wordsOf(s.fi).includes("kuin")) continue;
      named++;
      expect(fine, `${at}: ${s.uk} ${s.fi}`).toEqual(people);
    }
    expect(named).toBeGreaterThan(80);
  });
  it("every sentence is recorded, and every stage has words to write and to hear for many turns", () => {
    expect(sentenceSetsAll.flatMap(s => [...s.train.map((_, i) => setVoice(s, "train", i)), ...s.fresh.map((_, i) => setVoice(s, "check", i))]).filter(v => !v)).toHaveLength(0);
    expect(sentenceSetsAll[0]!.train).toHaveLength(SENTENCE_TRAIN);
    for (const b of baseStagesAll) {
      expect(b.forms.flatMap((f, n) => f.map((_, i) => baseVoice(b, n, i))).filter(v => !v)).toHaveLength(0);
      const pool = basePool(b.id);
      expect(pool.length, b.id).toBeGreaterThan(200); expect(pool.filter(canBeHeard).length, b.id).toBeGreaterThan(150);
      for (let turn = 0; turn < 4; turn++) {
        const s = createBase(b.id, turn, baseWords(pool, canBeHeard, b.id, turn));
        for (let at = 8; at < 18; at++) { const i = baseItem(b, s, at, baseWord); if (i.part === "sentence") throw new Error("a word was expected"); expect(gapSentence(i.word), i.word.key).not.toBeNull(); if (i.part === "hear") expect(baseHeardSrc(i.word), i.word.key).toBeTruthy(); }
      }
    }
  });
});
