import { describe, expect, it } from "vitest";
import { advancePack, blankState, completePack, createPack, discoveryStatus, emptyPackInput, localDate, longWordCount, packDraft, packEmpty, packFindings, packLeft, packMissionResult, packOutcomes, packParts, packProblems, packQuestions, packResult,
  packTextOf, packToCompare, plusLocalDays, replayPack, restorePackDraft, validatePackSet, type LongGenre, type PackAnswer, type PackEvent, type PackQuestion, type PackSet, type PackText, type TextPack } from "../src/index.ts";

const LINES = ["Kellari siivotaan torstaina.", "Ota nauha laatikosta.", "Pyörät viedään varastoon.", "Ovi on kiinni aamulla."], EVID = ["torstaina", "laatikosta", "varastoon", "kiinni aamulla"];
const text = (id: string, genre: LongGenre, kinds: ("tf" | "ch" | "open")[]): PackText => {
  const blocks = [{ kind: "paragraph" as const, sentences_fi: LINES.slice(0, 2) }, { kind: "list" as const, sentences_fi: LINES.slice(2) }];
  const questions = kinds.map((k, i): PackQuestion => {
    const base = { id: `${id}-${i + 1}`, kind: "detail" as const, evidence_fi: EVID[i]! };
    return k === "tf" ? { ...base, type: "true_false", statement_fi: `Väite ${i + 1}.`, answer: i % 2 === 0, trap: "opposite", why_uk: "Бо так сказано." }
      : k === "open" ? { ...base, type: "open", prompt_fi: `Mitä ${i + 1}?`, model_answer_fi: "Varastoon.", need_uk: "на склад" }
      : { ...base, type: "choice", prompt_fi: `Mikä ${i + 1}?`, options: [{ text_fi: "oikea", why_uk: "Так." }, { text_fi: "sama sana", trap: "word", why_uk: "Ні." }, { text_fi: "muu", trap: "outside", why_uk: "Ні." }] };
  });
  return { id, level: "B1", genre, genre_uk: "оголошення", title_fi: "Kellari", from_fi: "Tiedote 1.3.", word_count: longWordCount({ blocks }), blocks, glosses: [{ term_fi: "nauha", gloss_uk: "стрічка" }], questions };
};
const pack = (id: string): TextPack => ({ id, texts: [text(`${id}a`, "notice", ["tf", "tf", "tf", "tf"]), text(`${id}b`, "email", ["ch", "ch", "ch", "open"]), text(`${id}c`, "news", ["ch", "open", "ch", "open"])] });
const set: PackSet = { id: "kt-test", skill: "reading", level: "B1", title_uk: "Підвал", pack: pack("kt-test-1"), delayed_check: { pack: pack("kt-test-2") } };
const day = new Date("2026-12-07T09:00:00");
//                          text a: + + − −(empty)         text b: + − + open          text c: wrong, open "", empty, open ""
const FIRST: PackAnswer[] = [true, false, false, null, /**/ 0, 1, 0, "varastoon", /**/ 1, "", null, ""];
const SECOND: PackAnswer[] = [true, true, true, false, /**/ 0, 0, 0, "varastoon", /**/ 2, "talo", 0, ""];
const start: PackEvent = { type: "START", minutes: 15 }, round: PackEvent = { type: "ROUND", answers: FIRST, unsure: [5, 2], seconds: [120, 700, 80], clock: "up" };
const look: PackEvent = { type: "LOOK", answers: SECOND };
const compare: PackEvent = { type: "COMPARE", looks: [null, null, null, null, null, null, null, "yes", null, "no", null, null] };
const run = (events: PackEvent[], mode: "discover" | "check" = "discover") => events.reduce((s, e) => advancePack(s, set, e), createPack(set, mode));

describe("«Кілька текстів разом» (yki-constructive-alignment, unseen-diagnostics; QL-07)", () => {
  it("a set has two packs of three genres, nine questions with a key and three open ones, each resting on its own line of the text", () => {
    expect(validatePackSet(set)).toBe(true);
    const wrong = (change: (p: TextPack) => void) => { const p = structuredClone(set.pack); change(p); return packProblems(p).join(" "); };
    expect(wrong(p => { p.texts[1]!.genre = "notice"; })).toContain("three different genres");
    expect(wrong(p => { p.texts.pop(); })).toBe("texts");
    expect(wrong(p => { p.texts[0]!.questions[1]!.evidence_fi = "torstaina"; })).toContain("follow the text");
    expect(wrong(p => { p.texts[0]!.questions[1]!.evidence_fi = "keskiviikkona"; })).toContain("evidence");
    expect(wrong(p => { delete p.texts[1]!.questions[3]!.need_uk; })).toContain("open question");
    expect(wrong(p => { p.texts[0]!.word_count = 3; })).toContain("word count");
    expect(wrong(p => { for (const q of p.texts[0]!.questions) if (q.type === "true_false") q.answer = true; })).toContain("all true");
    expect(wrong(p => { const q = p.texts[1]!.questions[0]!; if (q.type === "choice") delete q.options[1]!.trap; })).toContain("traps");
    // The label is read after a wrong answer: «not in the text» would be untrue of a true statement, «true, but not what was asked» of any statement.
    const label = (i: number, trap: "outside" | "part" | "word") => wrong(p => { const q = p.texts[0]!.questions[i]!; if (q.type === "true_false") q.trap = trap; });
    expect(label(0, "outside")).toContain("untrue of the text"); expect(label(1, "part")).toContain("untrue of the text");
    expect(label(1, "outside")).toBe(wrong(() => {})); expect(label(0, "word")).toBe(wrong(() => {}));
    expect(validatePackSet({ ...set, delayed_check: { pack: set.pack } })).toBe(false);
    expect([0, 3, 4, 11].map(packTextOf)).toEqual([0, 0, 1, 2]);
  });

  it("the round may leave places empty and is frozen; without the clock every question with a key gets an answer, an open one may stay empty", () => {
    const s = run([start, round]);
    expect(s).toMatchObject({ phase: "look", minutes: 15, timeUp: true, unsure: [2, 5], seconds: [120, 700, 80] });
    expect(packEmpty(packQuestions(set.pack), FIRST)).toEqual([3, 9, 10, 11]);
    expect(packEmpty(packQuestions(set.pack), FIRST, true)).toEqual([3, 10]);
    expect(() => advancePack(s, set, { type: "LOOK", answers: FIRST })).toThrow("Every question with a key");
    expect(() => advancePack(s, set, round)).toThrow("does not belong");                                 // given answers never change
    const k = advancePack(s, set, look);
    expect(packToCompare(k, set.pack)).toEqual([7, 9]);                                                  // an empty answer is not compared
    expect(() => advancePack(k, set, { type: "COMPARE", looks: compare.type === "COMPARE" ? compare.looks.map(() => null) : [] })).toThrow("Compare every written answer");
    expect(() => advancePack(createPack(set, "discover"), set, { type: "START", minutes: 7 })).toThrow("Unknown time");
    expect(() => run([start, { ...round, answers: FIRST.map((a, i) => i === 0 ? 2 : a) } as PackEvent])).toThrow("does not fit");
  });

  it("the clock can be chosen, left out or taken away: only a round that kept it to its end counts as one with a clock", () => {
    expect(run([start, { ...round, clock: "on" } as PackEvent])).toMatchObject({ minutes: 15, timeUp: false });
    expect(run([start, { ...round, clock: "off" } as PackEvent])).toMatchObject({ minutes: null, timeUp: false });
    expect(() => run([{ type: "START", minutes: null }, round])).toThrow("clock");
    const x = { ...emptyPackInput(set.pack), seconds: [100, 200, 0], clock: true };
    expect([packLeft(15, x), packLeft(15, { ...x, clock: false }), packLeft(null, x), packLeft(15, { ...x, seconds: [900, 9, 0] })]).toEqual([600, null, null, 0]);
  });

  it("time and understanding are told apart: empty and then right, wrong both times with its trap, spoiled, sure but wrong, and the text that took the time", () => {
    const s = run([start, round, look, compare]);
    expect(packResult(s, set)).toEqual({ keyed: { first: 4, second: 7, of: 9 }, open: { yes: 1, partly: 0, of: 3 }, empty: 4, seconds: [120, 700, 80], minutes: 15 });
    expect(packFindings(s, set)).toEqual({ late: [3, 10], fixed: [2, 5], spoiled: [1], stuck: [{ at: 8, trap: "outside" }], sureWrong: [], slow: 1 });
    const sure = packFindings(run([start, { ...round, unsure: [] } as PackEvent, look, compare]), set);
    expect([sure.fixed, sure.sureWrong, sure.stuck.map(x => x.at)]).toEqual([[], [2, 5], [8]]);          // a wrong answer that seemed certain is told apart, and each question is named once
    const even = run([start, { ...round, seconds: [300, 310, 290] } as PackEvent, look, compare]);
    expect(packFindings(even, set).slow).toBeNull();
    const full = run([start, { ...round, answers: SECOND.map((a, i) => i === 11 ? "x" : a) } as PackEvent, look, compare]);
    expect(packFindings(full, set).slow).toBeNull();                                                     // nothing was left empty, so no text took time from another
  });

  it("the record keeps both results, the seconds and the minutes in a short tag, and never comes from a reviewer's walk", () => {
    const s = run([start, round, look, compare]), r = packMissionResult(s, set);
    expect(r).toMatchObject({ taskId: "kt-test", grammarTag: "kt run k:4>7/9 o:1+0/3 t:120+700+80 e:4 l:15", firstCorrect: false, repairCorrect: false, transferText: "varastoon · talo" });
    expect(r.firstAnswer).toBe("Oikein · Väärin · Väärin · — · oikea · sama sana · oikea · varastoon · sama sana · — · — · —");
    const longest = packMissionResult({ ...s, seconds: [9999, 9999, 9999] }, set).grammarTag;
    expect(longest.length).toBeLessThanOrEqual(50);                                                      // the store clips a tag at 50 characters
    expect(() => packMissionResult({ ...s, preview: true }, set)).toThrow("never learner evidence");
  });

  it("the first run comes back after seven days with three other texts, and both results can be read back", () => {
    const one = completePack(blankState(), run([start, round, look, compare]), set, day);
    expect(one.cards["kt-test"]).toMatchObject({ reviews: 1, due: plusLocalDays(day, 7) });
    const later = new Date("2026-12-14T09:00:00");
    expect(discoveryStatus(set, one, localDate(later)).state).toBe("due");
    const two = completePack(one, run([start, { ...round, clock: "off" } as PackEvent, look, compare], "check"), set, later);
    // Which kind of text was harder (E03-G02): each text apart, from the stored answers; a place left empty says nothing about the text.
    expect(packParts(two.attempts, set, "discover")).toEqual([{ right: 2, of: 3 }, { right: 2, of: 3 }, { right: 0, of: 1 }]);
    expect(packParts(blankState().attempts, set, "discover")).toBeNull();
    expect(packParts([{ ...two.attempts.find(a => a.grammarTag.startsWith("kt run"))!, firstAnswer: "a · b" }], set, "discover")).toBeNull();
    expect(packOutcomes("kt-test", two.attempts)).toMatchObject({ run: { keyed: { first: 4, second: 7, of: 9 }, empty: 4, seconds: [120, 700, 80], minutes: 15 }, check: { minutes: 0 } });
    expect(discoveryStatus(set, two, localDate(later))).toMatchObject({ state: "waiting", again: true });
  });

  it("an unfinished run comes back with its answers and its time; a broken, foreign or already saved one is refused", () => {
    const state = blankState(), input = { ...emptyPackInput(set.pack), answers: FIRST, unsure: [2], seconds: [40, 0, 5], at: 2, clock: true };
    expect(packDraft(set, "discover", 0, [], emptyPackInput(set.pack), day)).toBeNull();                 // not started
    const raw = JSON.parse(JSON.stringify(packDraft(set, "discover", 0, [start], input, day)!));
    expect(restorePackDraft(raw, set, state, localDate(day))).toMatchObject({ session: { phase: "round", minutes: 15 }, draft: { input: { answers: FIRST, seconds: [40, 0, 5], at: 2, clock: true } } });
    for (const bad of [null, { ...raw, setId: "kt-x" }, { ...raw, mode: "check" }, { ...raw, reviews: 1 }, { ...raw, savedAt: "x" }, { ...raw, input: { ...input, answers: [1] } }, { ...raw, input: { ...input, seconds: [1, 2] } },
      { ...raw, input: { ...input, at: 3 } }, { ...raw, events: [round] }, { ...raw, events: [{ type: "X" }] }, { ...raw, events: "x" }])
      expect(restorePackDraft(bad, set, state, localDate(day))).toBeNull();
    expect(replayPack(set, "discover", [start, round, look, compare])?.phase).toBe("done");
    expect(packDraft(set, "discover", 0, [start, round, look, compare], input, day)).toBeNull();
    expect(() => createPack({ ...set, id: "x" }, "discover")).toThrow("Invalid set of texts");
  });
});
