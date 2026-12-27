import { describe, expect, it } from "vitest";
import { asksMeaning, cardFacing, hasHints, practiceHints, PRACTICE_HINTS_MAX } from "@hospodar/domain";
import { spacedCards } from "./words.ts";

const plain = (t: string) => ` ${t.toLocaleLowerCase("fi").replace(/[^\p{L}\d]+/gu, " ").trim()} `;

describe("hints for every phrase, verb and marked word of «Практика» (keyword-mnemonic-retrieval, LE-01)", () => {
  const asked = spacedCards.filter(hasHints).flatMap(c => [...new Set([c, cardFacing(c, "say"), cardFacing(c, "understand")])]);
  it("a Finnish answer always has a hint, and no hint of any card shows the whole answer", () => {
    const bad: string[] = [];
    for (const c of asked) {
      const hints = practiceHints(c, "власна"), lang = asksMeaning(c) ? "uk" : "fi", answer = plain(c.reveal.find(l => l.lang === lang)!.text);
      if (hints.length > PRACTICE_HINTS_MAX || new Set(hints.map(h => h.kind)).size !== hints.length) bad.push(`${c.id}: ${hints.map(h => h.kind).join()}`);
      if (lang === "fi" && !hints.some(h => h.kind === "letter")) bad.push(`${c.id}: no letter`);
      for (const h of hints) {
        if ("words" in h && h.words.some(w => w.hidden < 1)) bad.push(`${c.id}: ${h.kind} shows a whole word`);
        const said = h.kind === "context" ? h.parts.join(" ¦ ") : h.kind === "verb" || h.kind === "base" ? h.fi : h.kind === "parts" ? h.fi.join(" ¦ ") : "";
        if (said && plain(said).includes(answer)) bad.push(`${c.id}: ${h.kind} says ${answer}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it("few cards have nothing to offer: only words with a very short meaning", () => {
    const without = asked.filter(c => !practiceHints(c, null).length);
    expect(without.every(asksMeaning)).toBe(true);
    expect(without.length).toBeLessThan(asked.length * 0.01);
  });
});
