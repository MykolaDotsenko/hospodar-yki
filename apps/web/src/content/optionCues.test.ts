import { describe, expect, it } from "vitest";
import longListening from "../../../../learning/exercises/b1/audio-long/lessons.json";
import courseAudio from "../../../../learning/exercises/b1/audio-long/course-lessons-v1.json";
import novellas from "../../../../learning/exercises/b1/audio-long/human-novellas-v1.json";
import fast from "../../../../learning/exercises/b1/exam-prep/fast-speech-v1.json";
import stance from "../../../../learning/exercises/b1/exam-prep/stance-v1.json";
import thought from "../../../../learning/exercises/b1/exam-prep/thought-line-v1.json";
import talks from "../../../../learning/exercises/b1/audio-long/human-talk-v1.json";
import themeAudio from "../../../../learning/exercises/b1/audio-training/index.json";
import scenes from "../../../../learning/exercises/b1/listening/video-scenes-v1.json";
import shortRecordings from "../../../../learning/exercises/b1/listening/short-recordings-v1.json";
import voices from "../../../../learning/exercises/b1/listening/voice-sentences-v1.json";
import videos from "../../../../learning/exercises/video/video-lessons-v1.json";
import library from "../../../../learning/exercises/b1/reading-library/graded-reading-v1.json";
import pack from "../../../../learning/exercises/b1/contextual/reading-pack-v1.json";
import inference from "../../../../learning/exercises/b1/high-yield/reading-inference-bank.json";
import paraphrase from "../../../../learning/exercises/b1/high-yield/paraphrase-drills.json";
import masterclasses from "../../../../learning/exercises/b1/masterclasses/lessons.json";
import discovery from "../../../../learning/exercises/b1/grammar/corpus-discovery-v1.json";
import wordParts from "../../../../learning/exercises/b1/grammar/word-parts-v1.json";
import collocations from "../../../../learning/exercises/b1/grammar/corpus-collocations-v1.json";
import photoRun from "../screens/PhotoSituationRun.tsx?raw";
import baseline from "../../../../learning/exercises/b1/diagnostics/baseline-v1.json";
import real from "../../../../learning/exercises/b1/mixed/real-finnish-v1.json";
import longTexts from "../../../../learning/exercises/b1/long-texts/long-texts-v1.json";
import several from "../../../../learning/exercises/b1/exam-prep/several-texts-v1.json";
import practiceForms from "../../../../learning/exercises/b1/exam-patterns/practice-forms-v2.json";

const fullSets = Object.entries(import.meta.glob("../../../../learning/exercises/b1/exam-patterns/full-sets/*.json", { import: "default", eager: true }));

/**
 * E03-G05: the wording of the options must not give the key away. A learner who has not understood the text can
 * still notice that the longest option is the right one, or that «aina», «vain» and «ei koskaan» stand only in
 * wrong ones. These are the cues a program can see; whether a distractor is plausible is checked by reading
 * (editor round, solved first without and then with the text).
 */
interface Item { options: string[]; key: number }
const keyed = (node: unknown, found: Item[] = []): Item[] => {
  if (Array.isArray(node)) node.forEach(n => keyed(n, found));
  else if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    const options = [o.options_fi, o.choices_fi, o.options, o.options_uk].find((x): x is string[] => Array.isArray(x) && x.every(t => typeof t === "string"));
    if (options && typeof o.correct_index === "number") found.push({ options, key: o.correct_index });
    Object.values(o).forEach(n => keyed(n, found));
  }
  return found;
};
const BANKS: [string, unknown][] = [
  ["long recordings", longListening], ["course recordings", courseAudio], ["novellas", novellas], ["conversation", talks], ["fast speech", fast], ["attitude", stance], ["real Finnish", real], ["a writer's thought", thought], ["theme recordings", themeAudio],
  ["filmed scenes", scenes], ["short recordings", shortRecordings], ["voice sentences", voices], ["video lessons", videos], ["reading library", library],
  ["reading pack and inference texts", [pack, inference]], ["the same in other words", paraphrase], ["masterclasses", masterclasses],
  ["practice exam", practiceForms], ...fullSets.map(([file, set]): [string, unknown] => [`full practice exam ${file.slice(-7, -5)}`, set]), ["what the examples have in common (Ukrainian)", [discovery, collocations]],
];
const themes = Object.values(import.meta.glob("../../../../learning/exercises/b1/themes/0*.json", { import: "default", eager: true }));
BANKS.push(["themes and the starting diagnostic", [themes, baseline]]);
const ABSOLUTE = /(^|[^\p{L}])(aina|vain|varmasti|koskaan|kaikki|kaikille|kaikkien|jokainen|jokaisen|kokonaan|täysin|mitään|ketään|kukaan)(?=$|[^\p{L}])/iu;
const share = (items: Item[], test: (i: Item, others: string[]) => boolean) =>
  items.filter(i => test(i, i.options.filter((_, n) => n !== i.key))).length / items.length;
const mean = (xs: string[]) => xs.reduce((n, x) => n + x.length, 0) / xs.length;

describe("the wording of the options does not give the key away (E03-G05)", () => {
  it.each(BANKS)("%s: neither «take the longest» nor «take the shortest» works, and a key is rarely much longer than the rest", (_, bank) => {
    const items = keyed(bank);
    expect(items.length).toBeGreaterThanOrEqual(12);
    expect(items.every(i => i.options.length === 3 && new Set(i.options).size === 3)).toBe(true);
    expect(share(items, (i, others) => i.options[i.key]!.length > Math.max(...others.map(o => o.length)))).toBeLessThanOrEqual(0.42);
    expect(share(items, (i, others) => i.options[i.key]!.length < Math.min(...others.map(o => o.length)))).toBeLessThanOrEqual(0.42);
    expect(share(items, (i, others) => i.options[i.key]!.length > 1.3 * mean(others))).toBeLessThanOrEqual(0.15);
  });

  it.each(BANKS)("%s: «always», «only» and «never» do not mark the wrong options", (_, bank) => {
    const items = keyed(bank);
    const inKeys = share(items, i => ABSOLUTE.test(i.options[i.key]!));
    const wrong = items.flatMap(i => i.options.filter((__, n) => n !== i.key));
    expect(wrong.filter(o => ABSOLUTE.test(o)).length / wrong.length).toBeLessThanOrEqual(inKeys + 0.1);
  });

  // «Oikein» or «Väärin» must not pay off as a habit, and a word like «aina» must not mean «Väärin» by itself.
  it("statements to be judged are true about as often as false, and a sweeping word stands in both", () => {
    const said: { text: string; answer: boolean }[] = [];
    const walk = (node: unknown): void => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== "object") return;
      const o = node as Record<string, unknown>;
      const text = [o.statement_fi, o.fi, o.prompt_fi].find((x): x is string => typeof x === "string");
      const answer = [o.answer, o.is_true, o.true].find((x): x is boolean => typeof x === "boolean");
      if (text && answer !== undefined) said.push({ text, answer });
      Object.values(o).forEach(walk);
    };
    walk([several, longTexts, pack, inference, practiceForms]);
    expect(said.length).toBeGreaterThanOrEqual(100);
    const trueShare = (xs: typeof said) => xs.filter(s => s.answer).length / xs.length;
    expect(trueShare(said)).toBeGreaterThanOrEqual(0.4);
    expect(trueShare(said)).toBeLessThanOrEqual(0.6);
    const sweeping = said.filter(s => ABSOLUTE.test(s.text));
    expect(sweeping.length < 6 || trueShare(sweeping) >= 0.25).toBe(true);
  });

  // Three questions, keys always on three different places: whoever is sure of two answers has the third for nothing.
  it.each([["conversation", talks], ["filmed scenes", scenes], ["attitude", stance], ["word parts", wordParts]] as [string, unknown][])("%s: two known answers do not tell where the third key stands", (_, bank) => {
    const threes: number[][] = [];
    const walk = (node: unknown): void => {
      if (Array.isArray(node)) {
        const keys = node.map(q => (q as { correct_index?: unknown } | null)?.correct_index);
        if (keys.length === 3 && keys.every((k): k is number => typeof k === "number")) threes.push(keys);
        node.forEach(walk);
      } else if (node && typeof node === "object") Object.values(node).forEach(walk);
    };
    walk(bank);
    expect(threes.length).toBeGreaterThanOrEqual(10);
    expect(threes.filter(keys => new Set(keys).size === 3).length / threes.length).toBeLessThanOrEqual(0.4);   // by chance 2 of 9
    expect(threes.filter(keys => new Set(keys).size === 1).length / threes.length).toBeLessThanOrEqual(0.2);
  });

  // «Куди? — saunaan…» over «місце, куди хтось іде»: the title of a set stands over its question.
  it("the title of a set names no word that only the right hypothesis has", () => {
    const words = (t: string) => new Set(t.toLocaleLowerCase("uk").match(/\p{L}{4,}/gu) ?? []);
    const told = [...discovery.sets, ...collocations.sets].flatMap(s => {
      const wrong = words(s.hypothesis.options_uk.filter((_, i) => i !== s.hypothesis.correct_index).join(" "));
      const right = words(s.hypothesis.options_uk[s.hypothesis.correct_index]!);
      return [...words(s.title_uk)].filter(w => right.has(w) && !wrong.has(w)).map(w => `${s.id}: ${w}`);
    });
    expect(told).toEqual([]);
  });

  // In the file the key of a photo situation stands first in two of three: the screen has to mix them.
  it("a photo situation shows its options in the mixed order, not in the order of the file", () => {
    expect(photoRun).toContain("shownChoices(`${item.id}-notice`, item.notice.options_fi)");
    expect(photoRun).not.toMatch(/options_fi\.map\(/);
  });
});
