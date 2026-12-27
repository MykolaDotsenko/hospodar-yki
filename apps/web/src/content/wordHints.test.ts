import { describe, expect, it } from "vitest";
import { hintsFor, newOwnWord, studyWordOf, taskTarget, wordKey, type StudyWord, type WordTask } from "@hospodar/domain";
import { entryInput, lexicon } from "./lexicon.ts";

const words: StudyWord[] = lexicon.map((e, i) => studyWordOf(newOwnWord(entryInput(e), [], `o-${i}`, new Date(2026, 11, 27))));
const has = (text: string, word: string) => ` ${text.toLocaleLowerCase("fi").replace(/[^\p{L}\d]+/gu, " ")} `.includes(` ${wordKey(word).replace(/[^\p{L}\d]+/gu, " ")} `);

describe("hints for every word the app offers (keyword-mnemonic-retrieval, LE-01)", () => {
  it("a written word always has a hint, and no hint shows the whole word", () => {
    const bad: string[] = [];
    for (const w of words) for (const task of ["write", "name", "dictate"] as WordTask[]) {
      const hints = hintsFor(w, task, { photo: false }), target = taskTarget(w, task);
      if (!hints.some(h => h.kind === "letter")) bad.push(`${w.fi} ${task}: no letter`);
      for (const h of hints) {
        if ((h.kind === "letter" || h.kind === "half") && h.words.some(x => x.hidden < 1)) bad.push(`${w.fi} ${task}: ${h.kind} shows all`);
        if (h.kind === "base" && has(h.fi, target)) bad.push(`${w.fi} ${task}: the dictionary form says ${target}`);
        if (h.kind === "gap" && (has(h.before + "¦" + h.after, target))) bad.push(`${w.fi}: the gap sentence says it`);
      }
    }
    expect(bad).toEqual([]);
  });
  it("a meaning has at least one hint unless it is a very short word", () => {
    const without = words.filter(w => !hintsFor(w, "meaning", { photo: false }).length).map(w => w.uk);
    expect(without.filter(uk => /\p{L}{4}/u.test(uk.replace(/\([^)]*\)/g, "").split(/[,;/]/)[0]!))).toEqual([]);
    expect(without.length).toBeLessThan(words.length * 0.05);
  });
});
