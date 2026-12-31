import { describe, expect, it } from "vitest";
import { LETTER_PHRASES, advanceLetter, blankState, completeLetter, createLetter, discoveryStatus, letterAt, letterDraft, letterLeft, letterMissionResult, letterOf, letterOutcomes, letterResult, lookAtPhrase,
  phraseAt, phrasePoint, phraseSide, phraseVariants, phraseWordings, phrasesIn, plusLocalDays, recallOrder, replayLetter, restoreLetterDraft, sortOrder, validateLetterSet,
  type LetterEvent, type LetterInput, type LetterMode, type LetterPhraseSet, type LetterSession } from "../src/index.ts";
import bank from "../../../learning/exercises/b1/exam-prep/letter-phrases-v1.json";

const sets = bank.sets as unknown as LetterPhraseSet[];
const by = (id: string) => sets.find(s => s.id === id)!;
const set = by("lp-perua"), all = Array.from({ length: LETTER_PHRASES }, (_, n) => n);
const next: LetterEvent = { type: "CONTINUE" };
const own: LetterEvent = { type: "OWN", texts: ["En tule tänään.", "En voi tulla."] };
const letter: LetterEvent = { type: "LETTER", text: "Hei! Valitettavasti en pääse." };
const sorted = (s: LetterPhraseSet): LetterEvent => ({ type: "SORT", sides: sortOrder(s).map(phraseSide) });
const key = (s: LetterPhraseSet, mode: LetterMode, at: number) => phraseAt(s, recallOrder(s, mode)[at]!).fi;
const play = (s: LetterPhraseSet, mode: LetterMode, events: LetterEvent[], preview = false): LetterSession => events.reduce((x, e) => advanceLetter(x, s, e), createLetter(s, mode, { reviewerPreview: preview }));
const start = (s: LetterPhraseSet): LetterEvent[] => [own, sorted(s), next];
const whole = (s: LetterPhraseSet): LetterEvent[] => [...start(s), ...all.map(i => ({ type: "RECALL", answer: key(s, "discover", i) }) as LetterEvent), letter, next];
const wholeCheck = (s: LetterPhraseSet): LetterEvent[] => [...all.map(i => ({ type: "RECALL", answer: key(s, "check", i) }) as LetterEvent), next, letter, next];
const blank: LetterInput = { own: ["", ""], sides: [], text: "" };

describe("«Фрази для листа»: the bank (chunk-learning, yki-constructive-alignment)", () => {
  it("twelve valid sets: three thoughts for two readers each, and two letters, the second to the other reader", () => {
    expect(sets).toHaveLength(12);
    for (const s of sets) expect(validateLetterSet(s), s.id).toBe(true);
    const keys = sets.flatMap(s => all.map(n => phraseAt(s, n).fi));
    expect(new Set(keys).size).toBe(keys.length);
    const tasks = sets.flatMap(s => [s.letter, s.delayed_check.letter]);
    expect(new Set(tasks.map(t => t.task_fi)).size).toBe(24);
    for (const s of sets) expect([letterOf(s, "discover").to, letterOf(s, "check").to].sort(), s.id).toEqual([0, 1]);
  });
  it("every listed wording stands for whole phrases, and none is listed twice for the same reader", () => {
    expect(phraseVariants("(Olen|Oon) (ihan|) väsynyt")).toEqual(["Olen ihan väsynyt", "Olen  väsynyt", "Oon ihan väsynyt", "Oon  väsynyt"]);
    expect(() => phraseVariants("(Olen väsynyt")).toThrow(TypeError);
    expect(() => phraseVariants("a|b")).toThrow(TypeError);
    for (const s of sets) for (const n of all) {
      const mine = phraseWordings(phraseAt(s, n));
      expect(mine.length, phraseAt(s, n).fi).toBeGreaterThanOrEqual(2);
      for (const m of all) if (m !== n && phraseSide(m) === phraseSide(n)) expect(phraseWordings(phraseAt(s, m)).filter(w => mine.includes(w)), `${s.id} ${n}/${m}`).toEqual([]);
    }
  });
  it("a set whose letters go to the same reader, whose key has no marked words, or whose model writes in the other tone is refused", () => {
    const bad = (change: (s: LetterPhraseSet) => void) => { const c = structuredClone(set); change(c); return validateLetterSet(c); };
    expect(bad(() => {})).toBe(true);
    expect(bad(s => { s.delayed_check.letter.to = s.letter.to; })).toBe(false);
    expect(bad(s => { s.points[0]!.phrases[0].key_fi = "Valitettavasti"; })).toBe(false);
    expect(bad(s => { s.points[0]!.phrases[0].fi = s.points[0]!.phrases[1].fi; })).toBe(false);
    expect(bad(s => { s.letter.model_fi = `${s.letter.model_fi} Sori!`; })).toBe(false);
    expect(bad(s => { s.points[0]!.phrases[0].accepted_fi = ["(En tule"]; })).toBe(false);
    expect(bad(s => { s.points.pop(); })).toBe(false);
    expect(() => createLetter({ ...set, id: "x" }, "discover")).toThrow(TypeError);
  });
  it("the two phrases of one thought never stand next to each other, and the order differs between the steps", () => {
    for (const s of sets) {
      const orders = [sortOrder(s), recallOrder(s, "discover"), recallOrder(s, "check")];
      for (const o of orders) {
        expect([...o].sort()).toEqual(all);
        for (let i = 1; i < o.length; i++) expect(phrasePoint(o[i]!) === phrasePoint(o[i - 1]!), `${s.id}: ${o.join()}`).toBe(false);
      }
      expect(new Set(orders.map(o => o.join())).size).toBe(3);
    }
    expect(new Set(sets.map(s => sortOrder(s).join())).size, "not one pattern to learn").toBeGreaterThan(1);
  });
});

describe("«Фрази для листа»: what the app says about a typed phrase (M3-05, digital-task-literacy)", () => {
  const at = (id: string, n: number, answer: string) => lookAtPhrase(by(id), n, answer);
  it("a listed wording is right whatever its capitals and stops; missing dots over ä and ö are named, not accepted", () => {
    expect(at("lp-perua", 3, "valitettavasti en pääse sovittuun aikaan")).toEqual({ verdict: "match" });
    expect(at("lp-perua", 3, "En valitettavasti voi tulla sovittuun aikaan!")).toEqual({ verdict: "match" });
    expect(at("lp-perua", 3, "Valitettavasti en paase sovittuun aikaan")).toEqual({ verdict: "dots", words: ["paase"] });
    expect(at("lp-perua", 3, "Välitettävästi en pääse sovittuun aikaan"), "too many dots are dots as well").toEqual({ verdict: "dots", words: ["välitettävästi"] });
    expect(at("lp-perua", 2, "Anteeksi, kun ilmoitan näin myöhään")).toEqual({ verdict: "match" });
  });
  it("the same thought to the other reader is told apart from another phrase and from an unlisted one, which is never called wrong", () => {
    expect(at("lp-perua", 0, "Valitettavasti en pääse sovittuun aikaan.")).toEqual({ verdict: "tone" });
    expect(at("lp-perua", 0, "Pahoittelen, että ilmoitan näin myöhään.")).toEqual({ verdict: "other" });
    expect(at("lp-perua", 0, "Minulla on huomenna muuta.")).toEqual({ verdict: "open" });
  });
  it("a phrase with a word or two apart names the learner's own word and how many are missing, not the right one", () => {
    expect(at("lp-perua", 3, "Valitettavasti en pääse sovittu aikaan")).toEqual({ verdict: "near", words: ["sovittu"], missing: 0 });
    expect(at("lp-perua", 3, "Valitettavasti en pääse aikaan")).toEqual({ verdict: "near", missing: 1 });
    expect(at("lp-pyytaa", 4, "Pyydän teitä lähettää minulle lomakkeen")).toEqual({ verdict: "near", words: ["lähettää"], missing: 0 });
    expect(() => at("lp-perua", 0, " … ")).toThrow("Empty answer");
  });
  it("phrases of the set are found in a letter by their marked words, whole words only", () => {
    expect(phrasesIn(set, "Hei! Valitettavasti en tule. Lapseni on sairastunut.")).toEqual([3, 4]);
    expect(phrasesIn(set, "Soritie 5")).toEqual([]);
    for (const s of sets) for (const t of [s.letter, s.delayed_check.letter]) expect(phrasesIn(s, t.model_fi).length, `${s.id} → ${t.to}`).toBeGreaterThanOrEqual(1);
  });
});

describe("«Фрази для листа»: a run (own-first-attempt, chunk-learning, spaced-retrieval)", () => {
  it("own words come first, then the readers, then the phrases from memory; the first answers never change", () => {
    let s = createLetter(set, "discover");
    expect(s.phase).toBe("own");
    expect(() => advanceLetter(s, set, sorted(set))).toThrow();
    expect(() => advanceLetter(s, set, { type: "OWN", texts: ["Moi", " "] })).toThrow("Empty answer");
    s = advanceLetter(s, set, own);
    expect(() => advanceLetter(s, set, { type: "SORT", sides: [0, 1] })).toThrow(TypeError);
    s = advanceLetter(s, set, { type: "SORT", sides: [0, 0, 0, 0, 0, 0] });
    expect(letterResult(s, set).sorted).toEqual({ right: 3, of: 6 });
    s = advanceLetter(advanceLetter(s, set, next), set, { type: "RECALL", answer: "En tiedä" });
    expect([s.phase, letterAt(s)]).toEqual(["repair", 0]);
    s = advanceLetter(s, set, { type: "REPAIR", answer: key(set, "discover", 0) });
    expect(s.phase).toBe("key");
    expect(s.answers[0]).toEqual({ answer: "En tiedä", verdict: "open", repair: { answer: key(set, "discover", 0), verdict: "match" } });
    expect(letterResult(s, set).recalled).toEqual({ right: 0, of: 1 });
  });
  it("a right phrase leads straight to the next one: no key to click away (UIO: practice, not clicks)", () => {
    const s = play(set, "discover", [...start(set), { type: "RECALL", answer: key(set, "discover", 0) }]);
    expect([s.phase, letterAt(s), s.answers.length]).toEqual(["recall", 1, 1]);
  });
  it("a phrase that never came out is asked once more before the letter; one repaired is not", () => {
    const events: LetterEvent[] = [...start(set), { type: "RECALL", answer: "En tiedä" }, { type: "SKIP" }, next, { type: "RECALL", answer: "En tiedä" }, { type: "REPAIR", answer: key(set, "discover", 1) }, next,
      ...[2, 3, 4, 5].map(i => ({ type: "RECALL", answer: key(set, "discover", i) }) as LetterEvent)];
    let s = play(set, "discover", events);
    expect([s.phase, letterLeft(s), letterAt(s)]).toEqual(["again", [0], 0]);
    s = advanceLetter(s, set, { type: "AGAIN", answer: "Vieläkään en tiedä" });
    expect([s.phase, letterAt(s)]).toEqual(["again_key", 0]);
    expect(advanceLetter(s, set, next).phase).toBe("letter");
    expect(letterResult(s, set).recalled).toEqual({ right: 4, of: 6 });
    const came = play(set, "discover", [...events, { type: "AGAIN", answer: key(set, "discover", 0) }]);
    expect([came.phase, letterResult(came, set).recalled.right], "right the second time leads on, the first answer still counts").toEqual(["letter", 4]);
  });
  it("a finished run comes back in seven days, with no key before the last phrase and a letter to the other reader", () => {
    const day = new Date("2026-12-07T09:00:00");
    let state = completeLetter(blankState(), play(set, "discover", whole(set)), set, day);
    expect(state.attempts[0]).toMatchObject({ taskId: set.id, grammarTag: "lp run s:6/6 w:6/6", firstCorrect: true });
    expect(state.diagnostics.at(-1)).toMatchObject({ skill: "writing", taskId: "lp-perua-1", status: "ungraded" });
    expect(discoveryStatus(set, state, "2026-12-08").state).toBe("waiting");
    expect(discoveryStatus(set, state, plusLocalDays(day, 7)).state).toBe("due");
    let s = createLetter(set, "check");
    for (const i of all) { expect(s.phase).toBe("recall"); s = advanceLetter(s, set, { type: "RECALL", answer: i === 0 ? "En tiedä" : key(set, "check", i) }); }
    expect(s.phase).toBe("keys");
    state = completeLetter(state, [next, letter, next].reduce((x, e) => advanceLetter(x, set, e), s), set, new Date("2026-12-14T09:00:00"));
    expect(letterOutcomes(set.id, state.attempts)).toEqual({ run: { sorted: { right: 6, of: 6 }, recalled: { right: 6, of: 6 } }, check: { sorted: null, recalled: { right: 5, of: 6 } } });
    expect(discoveryStatus(set, state, "2026-12-15")).toMatchObject({ state: "waiting", again: true });
  });
  it("a reviewer's walk and an unfinished run leave no record", () => {
    expect(() => letterMissionResult(play(set, "discover", whole(set), true), set)).toThrow(TypeError);
    expect(() => letterMissionResult(play(set, "discover", whole(set).slice(0, -1)), set)).toThrow(TypeError);
    expect(play(set, "check", wholeCheck(set)).phase).toBe("done");
  });
  it("an unfinished run is replayed to the same step, with what was being typed; a draft of a run already saved is refused", () => {
    const state = blankState(), events = whole(set).slice(0, 6), input: LetterInput = { ...blank, text: "Lapsi tuli" };
    const d = letterDraft(set, "discover", 0, events, input)!;
    const back = restoreLetterDraft(JSON.parse(JSON.stringify(d)), set, state)!;
    expect(back.session).toEqual(play(set, "discover", events));
    expect(back.draft.input.text).toBe("Lapsi tuli");
    expect(letterDraft(set, "discover", 0, [], blank)).toBeNull();
    expect(letterDraft(set, "discover", 0, [], { ...blank, own: ["Moi", ""] })).not.toBeNull();
    expect(restoreLetterDraft({ ...d, mode: "check" }, set, state)).toBeNull();
    expect(restoreLetterDraft({ ...d, input: { ...input, own: ["x"] } }, set, state)).toBeNull();
    expect(replayLetter(set, "discover", [{ type: "HACK" }])).toBeNull();
    const saved = completeLetter(state, play(set, "discover", whole(set)), set);
    expect(restoreLetterDraft(d, set, saved)).toBeNull();
  });
});
