import { describe, expect, it } from "vitest";
import { addDiagnostic, advanceFast, blankState, completeFast, createFast, discoveryStatus, emptyFastInput, fastAt, fastDraft, fastMissed, fastMissionResult, fastOutcomes, fastResult, heardCount, heardWords, localDate, plusLocalDays,
  restoreFastDraft, saidLine, standardLine, validateFastSet, type FastClip, type FastEvent, type FastSet, type FastWord } from "../src/index.ts";

const word = (said_fi: string, standard_fi = said_fi): FastWord => ({ said_fi, standard_fi });
const LINES: FastWord[][] = [[word("mä", "minä"), word("tuun", "tulen"), word("töistä")], [word("sit", "sitten"), word("ku", "kun"), word("on", "on"), word("ilta")], [word("me"), word("mennään", "menemme"), word("kauppaan")], [word("ei", "ei"), word("oo", "ole"), word("kiire")]];
const clip = (id: string, stops: number, questions: number): FastClip => ({ id, audio: `${id}.mp3`, seconds: 20, scene_uk: "Розмова двох знайомих.", glosses: [],
  text_fi: `Mä tuun töistä, sit ku on ilta, me mennään kauppaan, ei oo kiire (${id}).`,
  questions: Array.from({ length: questions }, (_, i) => ({ fi: `Kysymys ${i + 1}?`, options_fi: ["Yksi", "Kaksi", "Kolme"], correct_index: i, evidence_fi: "ei oo kiire", why_uk: "Поспіху немає." })),
  stops: LINES.slice(0, stops).map((words, i) => ({ from: i * 4, to: i * 4 + 3, words, meaning_uk: "значення" })) });
const set: FastSet = { id: "fs-test", level: "B1+", topic: "work", title_uk: "Після роботи", focus_uk: "Як звучить «я прийду»", sounds: [{ said_fi: "mä", standard_fi: "minä", rule_uk: "Займенник коротший." }, { said_fi: "ku", standard_fi: "kun", rule_uk: "Кінцеве n зникає." }],
  main: clip("a", 4, 2), place: clip("b", 2, 0), delayed_check: { clip: clip("c", 3, 2) } };
const day = new Date("2026-12-07T09:00:00"), later = new Date("2026-12-14T09:00:00");
const W = (text: string): FastEvent => ({ type: "WRITE", text }), A = (...options: number[]): FastEvent => ({ type: "ANSWER", options }), GO: FastEvent = { type: "CONTINUE" };
const run = (events: FastEvent[], mode: "discover" | "check" = "discover") => events.reduce((s, e) => advanceFast(s, set, e), createFast(set, mode));
/** One question missed at first; one word missed at the first stop, nothing at all at the second. */
const FIRST: FastEvent[] = [A(0, 0), W("mä … töistä"), W("minä tulen töistä"), GO, W(""), W("sit ku"), GO, W("me mennään kauppaan"), GO, W("ei oo kiire"), GO, A(0, 1), GO, W("mä tuun töistä"), GO, W("ilta"), GO];
const CHECK: FastEvent[] = [A(0, 1), W("mä tuun töistä"), W("sitten kun"), W("me mennään kauppaan"), GO];

describe("«Швидка розмовна фінська»: the words of a stop (evidence-guided-listening, kirja-puhe)", () => {
  const line = [word("saaks", "saako"), word("mä", "minä"), word("tulla"), word("takasin", "takaisin")];
  it("a word counts as said or as in standard Finnish; capitals, stops, missing dots and one letter of a longer word do not matter", () => {
    expect(heardWords(line, "Saaks mä tulla takasin?")).toEqual(["same", "same", "same", "same"]);
    expect(heardCount(line, "saako minä tulla takaisin")).toBe(4);
    expect(heardWords(line, "saaks ma tula takasin")).toEqual(["same", "near", "near", "same"]);
    expect(heardWords(line, "sinä mä")).toEqual(["missed", "same", "missed", "missed"]);
    expect(heardCount([word("on"), word("ei")], "en ja")).toBe(0);                                        // a short word one letter off is another word
  });
  it("words are matched in their order: a word said twice is counted once for each time it is written", () => {
    expect(heardWords([word("se"), word("on"), word("se")], "se")).toEqual(["same", "missed", "missed"]);
    expect(heardWords([word("me"), word("tullaan"), word("tänne")], "tänne me tullaan")).toEqual(["same", "same", "missed"]);
    expect(heardWords(line, "")).toEqual(["missed", "missed", "missed", "missed"]);
  });
  it("what is written apart or together is spelling, not hearing", () => {
    expect(heardCount([word("se"), word("kielenkäyttöä")], "se kielen käyttöä")).toBe(2);
    expect(heardCount([word("suomen"), word("kielen"), word("opettaja")], "suomenkielen opettaja")).toBe(3);
    expect(heardCount([word("sit", "sitten"), word("ku", "kun")], "sitku")).toBe(2);
  });
});

describe("«Швидка розмовна фінська»: one run (yki-constructive-alignment, prompted-self-repair)", () => {
  it("a set has a passage with two questions and four stops, another with two stops and a third for the check", () => {
    expect(validateFastSet(set)).toBe(true);
    const wrong = (change: (s: FastSet) => void) => { const s = structuredClone(set); change(s); return validateFastSet(s); };
    expect(wrong(s => { s.place = s.main; })).toBe(false);
    expect(wrong(s => { s.main.stops.pop(); })).toBe(false);
    expect(wrong(s => { s.main.stops[0]!.words[1]!.said_fi = "tulen"; })).toBe(false);                    // the line must stand in the text as it was said
    expect(wrong(s => { s.main.stops[1]!.to = 40; })).toBe(false);
    expect(wrong(s => { s.main.questions[0]!.evidence_fi = "jotain muuta"; })).toBe(false);
    expect(wrong(s => { s.main.questions[0]!.options_fi[1] = "Yksi"; })).toBe(false);
  });
  it("the first answers are frozen, a missed word asks for one more try, a full line does not; the answers may change only after the second hearing", () => {
    const s = createFast(set, "discover");
    expect(() => advanceFast(s, set, A(0))).toThrow("Every question needs an answer");
    expect(() => advanceFast(s, set, W("mä"))).toThrow("does not belong");
    const one = run(FIRST.slice(0, 2));
    expect(one).toMatchObject({ phase: "again", first: [0, 0], lines: [{ first: "mä … töistä", second: null }] });
    expect(run(FIRST.slice(0, 3)).phase).toBe("heard");
    expect(run([...FIRST.slice(0, 8)])).toMatchObject({ phase: "heard" });                                // «me mennään kauppaan» was complete: no second try
    expect(run(FIRST.slice(0, 11))).toMatchObject({ phase: "settle", second: null });
    expect(run(FIRST.slice(0, 12))).toMatchObject({ phase: "key", first: [0, 0], second: [0, 1] });
    expect(run(FIRST.slice(0, 14))).toMatchObject({ phase: "heard" });
    expect(run([...FIRST.slice(0, 13), W("")])).toMatchObject({ phase: "heard" });                        // the other passage: one try, even when nothing was heard
    expect(fastAt(run(FIRST.slice(0, 13)))).toBe(4);
    expect(run(FIRST).phase).toBe("done");
  });
  it("understanding, words heard at once and words heard with the second listening are counted apart", () => {
    const s = run(FIRST);
    expect(fastResult(s, set)).toEqual({ questions: { first: 1, second: 2, of: 2 }, words: { first: 8, second: 11, of: 13 }, place: { right: 4, of: 7 } });
    expect(fastMissed(s, set).map(w => w.said_fi)).toEqual(["tuun", "sit", "ku"]);                        // only what sounds otherwise than it is written, each once
    expect(fastMissionResult(s, set)).toEqual({ taskId: "fs-test", grammarTag: "fs run q:1>2/2 w:8>11/13 p:4/7", firstAnswer: "Yksi · Yksi", firstCorrect: false, secondAnswer: "Yksi · Kaksi", repairCorrect: true,
      transferText: "mä … töistä · — · me mennään kauppaan · ei oo kiire · mä tuun töistä · ilta" });
    expect(() => fastMissionResult({ ...s, preview: true }, set)).toThrow("never learner evidence");
    expect(() => fastMissionResult(run(FIRST.slice(0, 5)), set)).toThrow("not finished");
    expect([saidLine(set.main.stops[1]!), standardLine(set.main.stops[1]!)]).toEqual(["sit ku on ilta", "sitten kun on ilta"]);
  });
  it("the check shows no key before its last answer: three stops, one try each, then everything", () => {
    expect(run(CHECK.slice(0, 2), "check").phase).toBe("stop");
    expect(run([CHECK[0]!, W("")], "check").phase).toBe("stop");                                          // no second try and no key between the stops
    expect(run(CHECK.slice(0, 4), "check").phase).toBe("keys");
    expect(fastResult(run(CHECK, "check"), set)).toEqual({ questions: { first: 2, second: 2, of: 2 }, words: { first: 8, second: 8, of: 10 }, place: null });
  });
});

describe("«Швидка розмовна фінська»: a week later and an interrupted run (spaced-retrieval)", () => {
  it("the first run comes back after seven days with a new passage, and both results stay readable", () => {
    const one = completeFast(blankState(), run(FIRST), set, day);
    expect(one.cards["fs-test"]).toMatchObject({ reviews: 1, due: plusLocalDays(day, 7) });
    expect(discoveryStatus(set, one, localDate(day)).state).toBe("waiting");
    expect(discoveryStatus(set, one, localDate(later)).state).toBe("due");
    const two = completeFast(one, run(CHECK, "check"), set, later);
    expect(fastOutcomes("fs-test", two.attempts)).toMatchObject({ run: { questions: { first: 1, second: 2, of: 2 }, words: { first: 8, second: 11, of: 13 }, place: { right: 4, of: 7 } }, check: { questions: { first: 2 }, words: { first: 8, of: 10 } } });
    expect(discoveryStatus(set, two, localDate(later)).state).toBe("done");
    expect(fastOutcomes("fs-other", two.attempts)).toEqual({ run: null, check: null });
  });
  it("an interrupted run comes back at the same step with the same answers, and an old or a foreign draft is refused", () => {
    const state = blankState(), input = { ...emptyFastInput(set, "discover"), text: "sit k", heard: true };
    expect(fastDraft(set, "discover", 0, [], emptyFastInput(set, "discover"))).toBeNull();
    const draft = JSON.parse(JSON.stringify(fastDraft(set, "discover", 0, FIRST.slice(0, 4), input)));
    expect(restoreFastDraft(draft, set, state)).toMatchObject({ session: { phase: "stop", first: [0, 0], lines: [{ first: "mä … töistä", second: "minä tulen töistä" }] }, draft: { input: { text: "sit k", heard: true } } });
    expect(restoreFastDraft(draft, set, completeFast(state, run(FIRST), set, day), localDate(day))).toBeNull();   // the run was finished meanwhile
    expect(restoreFastDraft({ ...draft, events: [W("mä")] }, set, state)).toBeNull();
    expect(restoreFastDraft(null, set, state)).toBeNull();
  });
  it("a finished run does not touch the records of other tasks", () => {
    const state = addDiagnostic(blankState(), { taskId: "other", skill: "reading", status: "ungraded", response: "x" }, day), before = JSON.stringify(state);
    const next = completeFast(state, run(FIRST), set, day);
    expect(next.diagnostics).toEqual(state.diagnostics);
    expect(next.attempts).toHaveLength(1);
    expect(JSON.stringify(state)).toBe(before);
  });
});
