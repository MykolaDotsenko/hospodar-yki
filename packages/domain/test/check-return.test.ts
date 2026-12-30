import { describe, expect, it } from "vitest";
import { advanceLetter, advanceStem, blankState, checkReturn, checksLook, completeLetter, completeStem, createLetter, createStem, letterReturn, phraseAt, placeCards, recallOrder, restoreStemDraft, stemDraft, stemOutcomes,
  stemReturn, validateLetterSet, validateStemSet, type LearnerState, type LetterEvent, type LetterPhraseSet, type StemEvent, type StemSet, type StemWord } from "../src/index.ts";
import stems from "../../../learning/exercises/b1/grammar/stem-forms-v1.json";
import government from "../../../learning/exercises/b1/grammar/verb-government-v1.json";
import objects from "../../../learning/exercises/b1/grammar/object-case-v1.json";
import places from "../../../learning/exercises/b1/grammar/place-cases-v1.json";
import again from "../../../learning/exercises/b1/grammar/again-words-v1.json";
import letters from "../../../learning/exercises/b1/exam-prep/letter-phrases-v1.json";

const all = [stems, government, objects, places].flatMap(b => b.sets as unknown as StemSet[]);
const fresh = (id: string): StemWord[] => (again.sets as unknown as { set_id: string; words: StemWord[] }[]).find(s => s.set_id === id)!.words;
const at = (day: string) => new Date(`${day}T10:00:00`), next: StemEvent = { type: "CONTINUE" };
/** One run of a set as it stands today, the answers given by place in what is asked; a wrong one is «xx». */
function run(state: LearnerState, set: StemSet, day: string, right: (i: number) => boolean): LearnerState {
  const mode = state.cards[set.id] ? "check" : "discover", now = stemReturn(set, state, fresh(set.id));
  let s = createStem(now, mode);
  for (let guard = 0; s.phase !== "done" && guard < 90; guard++) {
    const part = mode === "check" ? now.delayed_check : now, i = s.answers.length;
    const ev: StemEvent = s.phase === "word" ? { type: "SUBMIT_WORD", answer: right(i) ? part.words[i]!.answer_fi : "xx", ...(placeCards(now, mode, i) ? { place: { relation: part.words[i]!.relation!, series: part.words[i]!.series! } } : {}) } : s.phase === "repair" ? { type: "SKIP_REPAIR" }
      : s.phase === "again" ? { type: "SUBMIT_AGAIN", answer: "xx" } : s.phase === "explain" ? { type: "SUBMIT_EXPLAIN", answer: "ok" } : s.phase === "transfer" ? { type: "SUBMIT_TRANSFER", answer: "Oma lause." } : next;
    s = advanceStem(s, now, ev);
  }
  return completeStem(state, s, now, at(day));
}

describe("a check that comes back asks only what was missed, in a new sentence for the same rule (spaced-retrieval, error-bottleneck-deliberate)", () => {
  const set = all.find(s => s.id === "rk-pitaa")!, first = run(blankState(), set, "2026-12-01", () => true);
  const missed = run(first, set, "2026-12-08", i => i !== 1 && i !== 4);

  it("two misses of six: those two verbs return, each with a new noun and sentence; the four that held do not", () => {
    expect(missed.attempts.at(-1)!.grammarTag).toMatch(/^st d7 w:4\/6 .* m:1,4$/);
    const back = stemReturn(set, missed, fresh(set.id));
    expect(back.delayed_check.words.map(w => w.verb_fi)).toEqual([1, 4].map(i => set.delayed_check.words[i]!.verb_fi));
    const known = [...set.words, ...set.delayed_check.words].map(w => w.prompt_fi);
    for (const w of back.delayed_check.words) expect(known).not.toContain(w.prompt_fi);
    expect(validateStemSet(back)).toBe(true);
  });
  it("what is missed again comes once more in the sentence of the first check; what is recalled leaves; nothing returns after that", () => {
    const twice = run(missed, set, "2026-12-15", i => i === 0), back = stemReturn(set, twice, fresh(set.id));
    expect(twice.attempts.at(-1)!.grammarTag).toMatch(/^st d7 w:1\/2 .* m:4$/);
    expect(back.delayed_check.words).toEqual([set.delayed_check.words[4]]);
    const held = run(twice, set, "2026-12-22", () => true);
    expect(held.attempts.at(-1)!.grammarTag).not.toContain("m:");
    expect(checkReturn(set.id, 6, held)).toBeNull();
  });
  it("the first check stays the result that is shown", () => {
    expect(stemOutcomes(set.id, run(missed, set, "2026-12-15", () => true).attempts).check).toMatchObject({ right: 4, of: 6 });
  });
  it("a first check is never shortened, and a record that names no place (or has left the history) brings the whole check back", () => {
    expect(stemReturn(set, first, fresh(set.id))).toBe(set);
    expect(stemReturn(set, { ...missed, attempts: [] }, fresh(set.id))).toBe(set);
    expect(stemReturn(set, { ...missed, attempts: missed.attempts.map(a => ({ ...a, grammarTag: a.grammarTag.replace(/ m:.*/, "") })) }, fresh(set.id))).toBe(set);
    expect(stemReturn(set, { ...missed, attempts: missed.attempts.map(a => ({ ...a, grammarTag: a.grammarTag.replace(/m:.*/, "m:9") })) }, fresh(set.id))).toBe(set);
  });
  it("without a new sentence at hand the missed one itself returns: nothing is lost", () => {
    expect(stemReturn(set, missed).delayed_check.words).toEqual([1, 4].map(i => set.delayed_check.words[i]));
  });
  it("an unfinished return is restored only against what it asked", () => {
    const back = stemReturn(set, missed, fresh(set.id)), draft = stemDraft(back, "check", 2, [{ type: "SUBMIT_WORD", answer: "abc" }], "");
    expect(restoreStemDraft(draft, back, missed, "2026-12-15")?.session.answers).toHaveLength(1);
  });
  it("every set of all four banks holds one new sentence for every word of its check: the same verb, reason or place, never a word the set has shown", () => {
    expect(again.sets.map(s => s.set_id).sort()).toEqual(all.map(s => s.id).sort());
    const seen = new Set(all.flatMap(s => [...s.words, ...s.delayed_check.words].map(w => w.prompt_fi)));
    for (const s of all) {
      const words = fresh(s.id), shown = [...s.examples, ...s.words, ...s.delayed_check.words].map(w => w.lemma_fi);
      expect(words, s.id).toHaveLength(s.delayed_check.words.length);
      expect(validateStemSet({ ...s, delayed_check: { ...s.delayed_check, words } }), s.id).toBe(true);
      words.forEach((w, i) => {
        const old = s.delayed_check.words[i]!;
        expect([w.verb_fi && s.part === "government" ? w.verb_fi : null, w.governs_fi, w.reason, w.relation, w.series], `${s.id} ${i}`).toEqual([old.verb_fi && s.part === "government" ? old.verb_fi : null, old.governs_fi, old.reason, old.relation, old.series]);
        expect(shown, `${s.id} ${w.lemma_fi}`).not.toContain(w.lemma_fi);
        expect(seen.has(w.prompt_fi), `${s.id} ${w.prompt_fi}`).toBe(false);
      });
    }
  });
  it("every single miss of every set can come back alone", () => {
    for (const s of all) for (let i = 0; i < s.delayed_check.words.length; i++) {
      const state = run(run(blankState(), s, "2026-12-01", () => true), s, "2026-12-08", k => k !== i), back = stemReturn(s, state, fresh(s.id));
      expect(back.delayed_check.words, `${s.id} ${i}`).toEqual([fresh(s.id)[i]]);
      expect(() => createStem(back, "check"), `${s.id} ${i}`).not.toThrow();
    }
  });
});

describe("«Фрази для листа» return the same way (chunk-learning, spaced-retrieval)", () => {
  const set = (letters.sets as unknown as LetterPhraseSet[])[0]!;
  const write = (state: LearnerState, day: string, wrong: readonly number[]) => {
    const now = letterReturn(set, state), order = recallOrder(now, "check"); let s = createLetter(now, "check");
    const events: LetterEvent[] = [...order.map(n => ({ type: "RECALL", answer: wrong.includes(n) ? "En tiedä yhtään." : phraseAt(set, n).fi }) as LetterEvent), { type: "CONTINUE" }, { type: "LETTER", text: "Hei!" }, { type: "CONTINUE" }];
    for (const e of events) s = advanceLetter(s, now, e);
    return completeLetter(state, s, now, at(day));
  };
  const first: LearnerState = { ...blankState(), cards: { [set.id]: { id: set.id, reviews: 1, due: "2026-12-08", lastReviewed: "2026-12-01", lastCorrect: true } as never } };
  it("only the phrases that were not recalled are asked again, in the order of the check", () => {
    const missed = write(first, "2026-12-08", [5, 2]), back = letterReturn(set, missed);
    expect(missed.attempts.at(-1)!.grammarTag).toMatch(/ m:2,5$/);
    expect(validateLetterSet(back)).toBe(true);
    expect([...recallOrder(back, "check")].sort()).toEqual([2, 5]);
    expect(recallOrder(back, "discover")).toHaveLength(6);
    const once = write(missed, "2026-12-15", [5]);
    expect(once.attempts.at(-1)!.grammarTag).toMatch(/ w:1\/2 m:5$/);
    expect(recallOrder(letterReturn(set, once), "check")).toEqual([5]);
  });
  it("the page counts what held after a week and what was recalled when it came back: first answers, no level and no share", () => {
    let s = write(first, "2026-12-08", [5, 2]);
    expect(checksLook(s.attempts)).toEqual({ checks: 1, whole: 0, returns: 0, recovered: 0, words: { returned: 0, recalled: 0 } });
    s = write(s, "2026-12-15", [5]);
    expect(checksLook(s.attempts)).toEqual({ checks: 1, whole: 0, returns: 1, recovered: 0, words: { returned: 2, recalled: 1 } });
    s = write(s, "2026-12-22", []);
    expect(checksLook(s.attempts)).toEqual({ checks: 1, whole: 0, returns: 2, recovered: 1, words: { returned: 3, recalled: 2 } });
    expect(checksLook(blankState().attempts).checks).toBe(0);
  });
});
