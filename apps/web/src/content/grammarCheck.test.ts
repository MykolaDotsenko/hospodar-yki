import { describe, expect, it } from "vitest";
import { validateSkillRetentionBank } from "@hospodar/domain";
import { grammarCheckBank } from "./grammarCheck.ts";
import { listeningMediaFor, skillRetentionBank } from "./skillRetention.ts";
import { allListeningLessons } from "./listening.ts";
import { showsDraft } from "./release.ts";

const sources = import.meta.glob(["../**/*.ts", "../**/*.tsx", "!../**/*.test.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const banks = import.meta.glob(["../../../../learning/**/*.json", "../../../../knowledge/dictionaries/**/*.json", "!../../../../learning/exercises/b1/held-out/**", "!../../../../learning/editor-checks.json"],
  { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const words = (t: string) => t.toLowerCase().match(/[a-zäöå]+/gu) ?? [];
const loading = (needle: string) => Object.entries(sources).filter(([, code]) => code.includes(needle)).map(([p]) => p.split("/").pop()!).sort();

describe("withheld bank of the delayed checks (QL-04, GL-03, R4-06; holdout-item-bank-and-calibration)", () => {
  it("only the delayed checks and the reviewer list load the withheld sentences and recordings: no exercise, no plan, no exam form", () => {
    expect(loading("held-out/grammar-checks-v1.json\"")).toEqual(["grammarCheck.ts", "reviewBanks.ts"]);
    expect(loading("held-out/listening-checks-v1.json\"")).toEqual(["reviewBanks.ts", "skillRetention.ts"]);
    expect(loading("audio/held-out/")).toEqual(["skillRetention.ts"]);
    // Whoever uses the loaders shows a check or counts what is due; the sentences themselves are drawn by one screen.
    expect(loading("grammarCheckBank")).toEqual(["GrammarChecks.tsx", "grammarCheck.ts"]);
  });
  it("no withheld sentence shares four words in a row with anything the learner may read elsewhere", () => {
    const known = Object.values(banks).map(t => ` ${words(t).join(" ")} `);
    expect(known.length).toBeGreaterThan(60);
    const shared = grammarCheckBank.items.flatMap(i => {
      const w = words(i.prompt_fi.replace("___", i.answer_fi).replace(/ \([^)]*\)/u, ""));
      return w.slice(0, -3).map((_, n) => w.slice(n, n + 4).join(" ")).filter(run => known.some(k => k.includes(` ${run} `))).map(run => `${i.id}: ${run}`);
    });
    expect(shared).toEqual([]);
  });
  it("each window of the listening check has its own recording, alike in length and number of questions, with sound, subtitles and text", () => {
    expect(validateSkillRetentionBank(skillRetentionBank)).toBe(true);
    const held = skillRetentionBank.listeningWithheld!;
    expect(held).toHaveLength(3);
    expect(new Set(held.map(l => l.questions.length))).toEqual(new Set([6]));
    const lengths = held.map(l => words(listeningMediaFor(l.id).transcript!).length);
    expect(Math.max(...lengths) / Math.min(...lengths)).toBeLessThan(1.15);
    for (const l of held) {
      expect(listeningMediaFor(l.id)).toMatchObject({ audio: expect.any(String), subtitles: expect.any(String) });
      expect(allListeningLessons.some(x => x.id === l.id)).toBe(false);
    }
  });
  it("every withheld sentence was proofread", () => {
    expect(grammarCheckBank.items.filter(showsDraft).map(i => i.id)).toEqual([]);
  });
});
