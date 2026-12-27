/**
 * Hints while a set phrase or a verb with its case is recalled (keyword-mnemonic-retrieval, chunk-learning, spaced-retrieval;
 * LE-01, DEC-08): one at a time, never the whole answer, no miss for help — but the phrase returns sooner.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  blankState, cardFacing, chunkCard, completePractice, governingWord, helpedDays, opinionCard, phraseGap, practiceDraft, practiceEvidence, practiceHints, practiceReducer, PRACTICE_HINTS_MAX,
  rektioCard, restorePracticeDraft, spacedOutcome, startPractice, type ChunkItem, type LearnerState, type PracticeCard, type PracticeHint, type RektioItem,
} from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8")).items;
const chunks = (read("knowledge/dictionaries/b1/contextual-chunks-v1.json") as ChunkItem[]).map(chunkCard);
const rektio = (read("knowledge/dictionaries/b1/rektio-v1.json") as RektioItem[]).map(rektioCard);
const chunk = chunks[0]!, opinion = opinionCard(read("learning/exercises/b1/high-yield/opinion-argumentation-v1.json")[0]);
const at = (d: number) => new Date(Date.UTC(2026, 11, d, 8));
const kinds = (h: PracticeHint[]) => h.map(x => x.kind);
const letters = (h: PracticeHint | undefined) => h && "words" in h ? h.words.map(w => `${w.shown}${"_".repeat(w.hidden)}`).join(" ") : null;

const run = (card: PracticeCard, hints: number, judgement: "same" | "partly" = "same") => {
  let s = startPractice(card);
  for (let i = 0; i < hints; i++) s = practiceReducer(s, card, { type: "HINT" });
  for (const e of [{ type: "ANSWER", value: "muuttaa Suomeen" }, { type: "JUDGE", judgement }, { type: "CONTINUE" }, { type: "SUBMIT_TRANSFER", text: "Muutan Suomeen." }] as const) s = practiceReducer(s, card, e);
  return s;
};

describe("hints for a phrase and for a verb with its case", () => {
  it("a phrase: the own association, its sentence without it, the first letters, half of every word; the same list every time", () => {
    const h = practiceHints(chunk, "мітла");
    expect(kinds(h)).toEqual(["cue", "context", "letter", "half"]);
    expect(h[1]).toEqual({ kind: "context", parts: ["", " ", " kolme vuotta sitten."] });
    expect([letters(h[2]), letters(h[3])]).toEqual(["m______ S______", "muut___ Suom___"]);
    expect(practiceHints(chunk, "мітла")).toEqual(h);
    expect(kinds(practiceHints(chunk, null))).toEqual(["context", "letter", "half"]);
  });
  it("a verb with its case: the verb, then letters; the ending and the name of the case stay with the learner", () => {
    const h = practiceHints(rektio[0]!, null);
    expect(kinds(h)).toEqual(["verb", "letter", "half"]);
    expect(h[0]).toEqual({ kind: "verb", fi: "odottaa" });
    expect(letters(h[2])).toBe("Odo___ bus___ pysäk____");
    expect(["olla kiinnostunut jostakin", "pystyä tekemään", "tutustua johonkin/johonkuhun", "kysyä joltakulta"].map(governingWord)).toEqual(["olla kiinnostunut", "pystyä", "tutustua", "kysyä"]);
    for (const c of rektio) for (const x of practiceHints(c, null)) expect(JSON.stringify(x), c.id).not.toMatch(/tiivi|jotakin|johonkin|jostakin|jollekin|joltakulta/);
  });
  it("a phrase that comes back to be understood: only the first letters of its meaning", () => {
    const h = practiceHints(cardFacing(chunk, "understand"), null);
    expect(kinds(h)).toEqual(["letter"]);
    expect(letters(h[0])).toBe("п________ д_ Ф________");
  });
  it("the sentence is offered only when every word of the phrase could be taken out of it", () => {
    expect(phraseGap("Se, onko elokuva hyvä, on makuasia.", "olla makuasia")).toEqual(["Se, onko elokuva hyvä, ", " ", "."]);
    expect(phraseGap("Ne, joilla ei ole nettiä, ovat eriarvoisessa asemassa.", "olla eriarvoisessa asemassa")).toEqual(["Ne, joilla ei ole nettiä, ", " ", " ", "."]);
    expect(phraseGap("Tein muuttoilmoituksen ennen muuttoa.", "tehdä muuttoilmoitus")).toEqual(["", " ", " ennen muuttoa."]);
    expect(phraseGap("Saisinko kuitin, kiitos?", "pyytää kuitti")).toBeNull();                        // the verb is not in it
    expect(phraseGap("Lainasin kirjastosta helppolukuisen kirjan.", "lainata kirja")).toBeNull();      // «kirjastosta» would say it
    expect(phraseGap("Puhun vähän suomea.", "puhua vähän suomea")).toBeNull();                         // nothing would be left
    expect(chunks.filter(c => !kinds(practiceHints(c, null)).includes("context")).length).toBeLessThanOrEqual(10);
  });
  it("no hint is the whole answer: one letter of every word stays hidden, and the sentence no longer says the phrase", () => {
    for (const c of [...chunks, ...rektio]) for (const card of [c, cardFacing(c, "understand")]) {
      const h = practiceHints(card, "x"), answer = card.reveal[0]!.text.toLocaleLowerCase("fi-FI");
      expect(h.length, c.id).toBeLessThanOrEqual(PRACTICE_HINTS_MAX);
      expect(new Set(kinds(h)).size).toBe(h.length);
      for (const x of h) {
        if ("words" in x) expect(x.words.every(w => w.hidden > 0), c.id).toBe(true);
        if (x.kind === "context") expect(x.parts.join("＿").toLocaleLowerCase("fi-FI"), c.id).not.toContain(answer);
      }
    }
  });
});

describe("what a hint does to the schedule (LE-01, DEC-08)", () => {
  const known = (stage: number): LearnerState => ({ ...blankState(), cards: { [chunk.id]: { stage, due: "2026-12-10", reviews: 4, failures: 1, lastCorrect: true, lastReviewed: "2026-12-01" } } });
  it("a phrase recalled with a hint is no miss: its step stays and it returns sooner than one recalled alone", () => {
    for (const [stage, alone, helped] of [[0, 1, 1], [1, 3, 1], [2, 7, 3], [3, 14, 7], [4, 30, 14], [5, 30, 14]] as const) {
      expect(helpedDays(stage)).toBe(helped);
      const card = chunk;
      expect(spacedOutcome(known(stage), run(card, 0), card, at(10))).toEqual({ kind: "next_in", days: alone });
      expect(spacedOutcome(known(stage), run(card, 2), card, at(10))).toEqual({ kind: "helped", days: helped });
      expect(completePractice(known(stage), run(card, 2), card, at(10)).cards[card.id]).toMatchObject({ stage, failures: 1, reviews: 5, lastCorrect: false });
    }
  });
  it("a new phrase said with a hint comes back tomorrow without a miss; said alone it is not scheduled; a miss is a miss", () => {
    expect(spacedOutcome(blankState(), run(chunk, 1), chunk, at(10))).toEqual({ kind: "helped", days: 1 });
    expect(completePractice(blankState(), run(chunk, 1), chunk, at(10)).cards[chunk.id]).toMatchObject({ stage: 0, due: "2026-12-11", failures: 0 });
    expect(completePractice(blankState(), run(chunk, 0), chunk, at(10)).cards[chunk.id]).toBeUndefined();
    expect(completePractice(known(3), run(chunk, 3, "partly"), chunk, at(10)).cards[chunk.id]).toMatchObject({ stage: 0, failures: 2 });
    expect(completePractice(known(3), run(chunk, 3), chunk, at(9)).cards[chunk.id]).toEqual(known(3).cards[chunk.id]);          // before its day: nothing moves
  });
  it("the help is kept apart from the own answer in the evidence, and never makes it a score", () => {
    const [first] = practiceEvidence(run(chunk, 3), chunk);
    expect(first).toMatchObject({ status: "ungraded" });
    expect(first).not.toHaveProperty("correct");
    expect(first!.response).toContain("after 3 hints");
    expect(practiceEvidence(run(chunk, 1), chunk)[0]!.response).toContain("after 1 hint;");
  });
  it("hints open before the first answer only and never beside an opinion; a reload keeps them open, an older draft with the own cue too", () => {
    expect(() => practiceReducer(startPractice(opinion), opinion, { type: "HINT" })).toThrow();
    const open = practiceReducer(practiceReducer(startPractice(chunk), chunk, { type: "HINT" }), chunk, { type: "HINT" });
    expect(() => practiceReducer(practiceReducer(open, chunk, { type: "ANSWER", value: "x" }), chunk, { type: "HINT" })).toThrow();
    const draft = JSON.parse(JSON.stringify(practiceDraft(open, "")));
    expect(restorePracticeDraft(draft, chunk)!.session.hints).toBe(2);
    const { hints: _h, ...session } = draft.session;
    expect(restorePracticeDraft({ ...draft, session: { ...session, cueShown: true } }, chunk)!.session).toEqual({ ...session, hints: 1 });
    for (const hints of [0, -1, 1.5, PRACTICE_HINTS_MAX + 1, "2"]) expect(restorePracticeDraft({ ...draft, session: { ...session, hints } }, chunk)).toBeNull();
    expect(restorePracticeDraft({ ...draft, session: { ...session, cueShown: "yes" } }, chunk)).toBeNull();
  });
});
