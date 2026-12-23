import { describe, expect, it } from "vitest";
import { advanceStem, blankState, checkStemWord, completeStem, createStem, discoveryStatus, normalizeFinnish, plusLocalDays, replayStem, restoreStemDraft, stemAt, stemDraft, stemLeft,
  stemMissionResult, stemOutcomes, stemPart, stemResult, stemSlip, validateStemSet, type StemEvent, type StemMode, type StemSession, type StemSet, type StemWord } from "../src/index.ts";
import bank from "../../../learning/exercises/b1/grammar/stem-forms-v1.json";

const sets = bank.sets as unknown as StemSet[];
const set = sets.find(s => s.id === "st-kauppa")!;
const next: StemEvent = { type: "CONTINUE" };
const word = (answer: string): StemEvent => ({ type: "SUBMIT_WORD", answer });
const repair = (answer: string): StemEvent => ({ type: "SUBMIT_REPAIR", answer });
const text: StemEvent = { type: "SUBMIT_TRANSFER", answer: "Käyn kaupassa illalla." };
const play = (s: StemSet, mode: StemMode, events: StemEvent[], preview = false): StemSession =>
  events.reduce((x, e) => advanceStem(x, s, e), createStem(s, mode, { reviewerPreview: preview }));
const whole = (s: StemSet): StemEvent[] => [...s.words.flatMap(w => [word(w.answer_fi), next]), text];
const wholeCheck = (s: StemSet): StemEvent[] => [...s.delayed_check.words.map(w => word(w.answer_fi)), next, text];
const of = (s: StemSet, lemma: string): StemWord => [...s.words, ...s.delayed_check.words].find(w => w.lemma_fi === lemma)!;

describe("the stem in front of a given ending (finnish-morph-contrast, explicit-context-grammar; R03 M02, M05, M06)", () => {
  it("every set is valid: three examples, six words, four new words a week later — never a word the set has already shown (M3-04)", () => {
    expect(sets.length).toBeGreaterThanOrEqual(20);
    for (const s of sets) {
      expect(validateStemSet(s), s.id).toBe(true);
      const lemmas = [...s.examples, ...s.words, ...s.delayed_check.words].map(w => w.lemma_fi);
      expect(new Set(lemmas).size, s.id).toBe(13);
    }
    expect(new Set(sets.map(s => s.id)).size).toBe(sets.length);
    expect(new Set(sets.map(s => s.part))).toEqual(new Set(["nominal", "verb"]));
    const sentences = sets.flatMap(s => [...s.words, ...s.delayed_check.words].map(w => w.prompt_fi));
    expect(new Set(sentences).size).toBe(sentences.length);
  });
  it("a mixed set asks only words that no set of one type has asked: the type has to be recognised, not remembered", () => {
    const asked = (s: StemSet) => [...s.words, ...s.delayed_check.words].map(w => w.lemma_fi);
    const mixed = sets.filter(s => s.mixed), single = new Set(sets.filter(s => !s.mixed).flatMap(asked));
    expect(mixed.length).toBeGreaterThanOrEqual(3);
    for (const s of mixed) for (const l of asked(s)) expect(single.has(l), `${s.id} ${l}`).toBe(false);
  });
  it("the pattern is a decision, not a copy: the sets of nouns and adjectives on one change also ask a word whose stem stays as in the dictionary", () => {
    for (const id of ["st-kauppa", "st-katu", "st-ilta", "st-ovi", "st-vesi", "st-huone"]) {
      const s = sets.find(x => x.id === id)!;
      expect(s.words.some(w => normalizeFinnish(w.stem_fi) === normalizeFinnish(w.lemma_fi)), id).toBe(true);
      expect(s.words.filter(w => normalizeFinnish(w.stem_fi) !== normalizeFinnish(w.lemma_fi)).length, id).toBeGreaterThanOrEqual(4);
    }
  });
  it("a set that would show a word of the check, or whose key is not its stem and ending, is refused", () => {
    const bad = (change: (s: StemSet) => void) => { const c = structuredClone(set); change(c); return validateStemSet(c); };
    expect(bad(() => {})).toBe(true);
    expect(bad(s => { s.delayed_check.words[0]!.lemma_fi = s.words[0]!.lemma_fi; })).toBe(false);
    expect(bad(s => { s.delayed_check.words[0]!.lemma_fi = s.examples[0]!.lemma_fi; })).toBe(false);
    expect(bad(s => { s.words[0]!.answer_fi = "keitton"; })).toBe(false);
    expect(bad(s => { s.words[0]!.prompt_fi = "Lapsi söi keiton loppuun."; })).toBe(false);
    expect(bad(s => { s.words.pop(); })).toBe(false);
    expect(bad(s => { s.examples[0]!.text_fi = "Käyn torilla."; })).toBe(false);
    expect(() => createStem({ ...set, id: "x" }, "discover")).toThrow(TypeError);
  });
  it("every correct variant passes, whatever the case of the letters; the dots of ä and ö do not pass for a and o (M3-08)", () => {
    const ruoka = of(sets.find(s => s.id === "st-katu")!, "ruoka");
    expect(["ruoan", "ruuan", " Ruoan "].map(a => checkStemWord(ruoka, a))).toEqual([true, true, true]);
    const poyta = of(sets.find(s => s.id === "st-katu")!, "pöytä");
    expect([checkStemWord(poyta, "pöydällä"), checkStemWord(poyta, "poydalla")]).toEqual([true, false]);
    expect(stemSlip(poyta, "poydalla", "nominal")).toBe("dots");
  });
  it("a wrong form is named only as far as it can be told: the stem apart from the ending, and anything else stays «other» (M3-02, M3-07)", () => {
    const pankki = of(set, "pankki"), lukea = sets.find(s => s.id === "st-lukea")!, nukkua = of(lukea, "nukkua");
    expect(["pankissa", "pankki", "pankkissa", "pangissa", "pankista", "pankkiin", "xyz"].map(a => stemSlip(pankki, a, "nominal")))
      .toEqual([null, "lemma", "glued", "stem", "ending", "other", "other"]);
    expect(["nukkun", "nukuu", "nukkua"].map(a => stemSlip(nukkua, a, "verb"))).toEqual(["glued", "ending", "lemma"]);
    for (const s of sets) for (const w of [...s.words, ...s.delayed_check.words]) expect(stemSlip(w, w.answer_fi, s.part), w.answer_fi).toBeNull();
  });
  it("the first answer is frozen: a wrong one gets one own repair before the key, a right one gets the key at once", () => {
    let s = play(set, "discover", [word("keitton")]);
    expect([s.phase, stemAt(s)]).toEqual(["repair", 0]);
    expect(() => advanceStem(s, set, word("keiton"))).toThrow(/does not belong/);
    s = advanceStem(s, set, repair("keiton"));
    expect(s).toMatchObject({ phase: "key", answers: [{ answer: "keitton", correct: false, repair: { correct: true } }] });
    s = play(set, "discover", [word("keiton")]);
    expect(s).toMatchObject({ phase: "key", answers: [{ correct: true, repair: null }] });
    expect(() => play(set, "discover", [word("  ")])).toThrow(/Empty/);
    expect(() => advanceStem(s, sets.find(x => x.id !== set.id)!, next)).toThrow(/another set/);
  });
  it("only a word that never came out right returns, once, after the other words — and it never changes the first result", () => {
    const [a, b, ...rest] = set.words;
    let s = play(set, "discover", [word("väärä"), { type: "SKIP_REPAIR" }, next, word("väärä"), repair(b!.answer_fi), next, ...rest.flatMap(w => [word(w.answer_fi), next])]);
    expect([s.phase, stemLeft(s), stemAt(s)]).toEqual(["again", [0], 0]);
    s = advanceStem(s, set, { type: "SUBMIT_AGAIN", answer: a!.answer_fi });
    expect([s.phase, stemAt(s)]).toEqual(["again_key", 0]);
    s = advanceStem(advanceStem(s, set, next), set, text);
    expect(s.phase).toBe("done");
    expect(stemResult(s, set)).toEqual({ right: 4, of: 6, stem: 0 });
    expect(play(set, "discover", whole(set)).again).toEqual([]);
  });
  it("the check a week later asks four new words with no verdict and no key until the last one is written (M3-09)", () => {
    const [w1, w2, w3, w4] = set.delayed_check.words.map(w => w.answer_fi) as [string, string, string, string];
    let s = play(set, "check", [word("reppussa")]);
    expect([s.phase, stemAt(s)]).toEqual(["word", 1]);
    s = play(set, "check", [word("reppussa"), word(w2), word(w3), word(w4)]);
    expect(s.phase).toBe("keys");
    s = advanceStem(advanceStem(s, set, next), set, text);
    expect(s.phase).toBe("done");
    expect(stemResult(s, set)).toEqual({ right: 3, of: 4, stem: 1 });
    expect(w1).toBe("repussa");
    expect(stemPart(set, "check").words.map(w => w.lemma_fi).some(l => set.words.some(w => w.lemma_fi === l))).toBe(false);
  });
  it("a finished run is one grammar record with first answers only; the check opens after seven days, and a preview is never evidence", () => {
    const now = new Date("2026-12-23T10:00:00"), start = blankState();
    const events = [word("keitton"), repair("keiton"), next, ...set.words.slice(1).flatMap(w => [word(w.answer_fi), next]), text];
    const done = play(set, "discover", events), state = completeStem(start, done, set, now);
    expect(state.attempts).toHaveLength(1);
    expect(state.attempts[0]).toMatchObject({ taskId: set.id, grammarTag: "st run w:5/6 s:1", firstCorrect: false, repairCorrect: null, transferScoring: "ungraded" });
    expect(state.attempts[0]!.firstAnswer.startsWith("keitton · ")).toBe(true);
    const due = plusLocalDays(now, 7);
    expect(discoveryStatus(set, state, "2026-12-29")).toEqual({ state: "waiting", opens: due });
    expect(discoveryStatus(set, state, due)).toEqual({ state: "due", opens: due });
    const after = completeStem(state, play(set, "check", wholeCheck(set)), set, new Date("2026-12-30T10:00:00"));
    expect(discoveryStatus(set, after, "2026-12-31").state).toBe("done");
    expect(stemOutcomes(set.id, after.attempts)).toEqual({ run: { right: 5, of: 6, stem: 1 }, check: { right: 4, of: 4, stem: 0 } });
    expect(() => stemMissionResult(play(set, "discover", whole(set), true), set)).toThrow(/preview/);
    expect(() => stemMissionResult(play(set, "discover", whole(set).slice(0, -1)), set)).toThrow(/not finished/);
    expect(start.attempts).toEqual([]);
  });
  it("an unfinished run comes back at the same step, and a draft of a run already saved or of another set does not", () => {
    const state = blankState(), today = "2026-12-23", events = [word("keitton")];
    const d = stemDraft(set, "discover", 0, events, "keit", new Date("2026-12-23T10:00:00"))!;
    expect(restoreStemDraft(d, set, state, today)).toMatchObject({ draft: { value: "keit" }, session: { phase: "repair", answers: [{ answer: "keitton", correct: false }] } });
    expect(restoreStemDraft(d, sets.find(s => s.id !== set.id)!, state, today)).toBeNull();
    const saved = completeStem(state, play(set, "discover", whole(set)), set, new Date("2026-12-23T10:00:00"));
    expect(restoreStemDraft(d, set, saved, "2027-01-02")).toBeNull();
    expect(stemDraft(set, "discover", 0, [], "")).toBeNull();
    expect(stemDraft(set, "discover", 0, whole(set), "")).toBeNull();
    expect(replayStem(set, "discover", [next])).toBeNull();
    // the longest possible run still fits: every word wrong, repaired wrong, asked again
    const worst = [...set.words.flatMap(() => [word("väärä"), repair("väärä"), next]), ...set.words.flatMap(() => [{ type: "SUBMIT_AGAIN", answer: "väärä" } as StemEvent, next])];
    expect(replayStem(set, "discover", worst)?.phase).toBe("transfer");
    expect(stemDraft(set, "discover", 0, worst, "Oma")).not.toBeNull();
  });
});
