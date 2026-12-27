import { describe, expect, it } from "vitest";
import { unsureWords } from "../src/index.ts";

describe("what a recogniser did not hear clearly (uncertainty-aware-asr)", () => {
  it("a word is unsure when the guesses disagree on it: what else was heard is named, agreement says nothing", () => {
    expect(unsureWords(["Odotan pussin pysäkillä.", "odotan bussin pysäkillä", "Odotan bussia pysäkillä"])).toEqual([{ word: "pussin", others: ["bussin", "bussia"] }]);
    expect(unsureWords(["tapasin siellä sillä", "tapasin siellä sillä"])).toEqual([]);
    expect(unsureWords(["Vain yksi arvaus"])).toEqual([]);                                   // most browsers give one guess: nothing can be marked
    expect(unsureWords([])).toEqual([]);
  });
  it("a word another guess leaves out or splits is unsure too; capitals and full stops are not a difference", () => {
    expect(unsureWords(["Minä menen nyt kotiin.", "minä menen kotiin"])).toEqual([{ word: "nyt", others: [] }]);
    expect(unsureWords(["kello viisitoista", "kello viisi toista"]).map(w => w.word)).toEqual(["viisitoista"]);
    expect(unsureWords(["Asun Turussa.", "asun turussa"])).toEqual([]);
  });
});
