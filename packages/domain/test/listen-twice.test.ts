import { describe, expect, it } from "vitest";
import { addDiagnostic, advanceTwice, blankState, completeTwice, createTwice, discoveryStatus, emptyTwiceInput, keepFirstAttempts, localDate, plusLocalDays, replayTwice, restoreTwiceDraft, twiceAnswerSeconds, twiceChange, twiceDraft, twiceEmpty,
  twiceMissionResult, twiceOutcomes, twiceResult, twiceToCompare, validateTwiceSet, type TwiceAnswer, type TwiceEvent, type TwiceListen, type TwiceSet } from "../src/index.ts";

const listen = (id: string, lesson: string): TwiceListen => ({ id, lesson, span: [10, 90], scene_uk: "Розмова на роботі.", items: [
  { kind: "claim", fi: "Mies tulee aamulla.", holds: true, evidence_fi: "kello seitsemän", why_uk: "О сьомій – це ранок." },
  { kind: "claim", fi: "Hän tulee autolla.", holds: false, evidence_fi: "auto on rikki", why_uk: "Авто зламане." },
  { kind: "open", fi: "Mitä hän juo?", answer_fi: "Kahvia.", need_uk: "каву", evidence_fi: "ota kahvia" },
  { kind: "claim", fi: "Työ alkaa heti.", holds: true, evidence_fi: "aloitetaan nyt", why_uk: "Починають зараз." },
  { kind: "open", fi: "Kuka auttaa?", answer_fi: "Liisa.", need_uk: "Liisa", evidence_fi: "Liisa näyttää" },
  { kind: "claim", fi: "Liisa on uusi.", holds: false, evidence_fi: "Liisa on ollut täällä kauan", why_uk: "Вона тут давно." }] });
const set: TwiceSet = { id: "tl-test", kind: "talk", level: "B1", place: "work", title_uk: "Робота", listen: listen("tl-test-1", "talk-a"), delayed_check: { listen: listen("tl-test-2", "talk-b") } };
const day = new Date("2026-12-07T09:00:00");
const FIRST: TwiceAnswer[] = [null, true, "maitoa", true, "", false], SECOND: TwiceAnswer[] = [true, true, "kahvia", false, "Liisa", false];
const first: TwiceEvent = { type: "FIRST", answers: FIRST, unsure: [3] }, second: TwiceEvent = { type: "SECOND", answers: SECOND };
const looks: TwiceEvent = { type: "LOOK", looks: [null, null, "yes", null, "partly", null] };
const run = (events: TwiceEvent[], mode: "discover" | "check" = "discover") => events.reduce((s, e) => advanceTwice(s, set, e), createTwice(set, mode));

describe("«Послухати двічі» (yki-constructive-alignment, evidence-guided-listening; QL-07)", () => {
  it("a set has two different recordings, each with four statements of both kinds and two short questions", () => {
    expect(validateTwiceSet(set)).toBe(true);
    const wrong = (change: (s: TwiceSet) => void) => { const s = structuredClone(set); change(s); return validateTwiceSet(s); };
    expect(wrong(s => { s.delayed_check.listen.lesson = "talk-a"; })).toBe(false);                       // the check would be the same recording
    expect(wrong(s => { for (const i of s.listen.items) if (i.kind === "claim") i.holds = false; })).toBe(false);
    expect(wrong(s => { s.listen.items.pop(); })).toBe(false);
    expect(wrong(s => { s.listen.items[0]!.fi = "Він приходить уранці."; })).toBe(false);
    expect(wrong(s => { s.listen.span = [90, 10]; })).toBe(false);
  });

  it("the first answers may stay empty and are frozen; after the second listening every statement has an answer, an open one may stay empty", () => {
    const s = run([first]);
    expect(s).toMatchObject({ phase: "second", unsure: [3], first: [null, true, "maitoa", true, "", false] });
    expect(twiceEmpty(set.listen, FIRST)).toEqual([0]);
    expect(() => advanceTwice(s, set, { type: "SECOND", answers: FIRST })).toThrow("Every statement");
    expect(() => advanceTwice(s, set, first)).toThrow("does not belong");                                // given answers never change
    const k = advanceTwice(s, set, { type: "SECOND", answers: [true, true, "  ", false, "Liisa", false] });
    expect(k.phase).toBe("keys");
    expect(twiceToCompare(k, set.listen)).toEqual([4]);                                                  // an empty answer is not compared
    expect(() => advanceTwice(k, set, looks)).toThrow("Compare every written answer");
  });

  it("what was right after each listening, what changed and which kind of miss is left are told apart; open answers are only the learner's own comparison", () => {
    const s = run([first, second, looks]);
    expect(twiceResult(s, set)).toEqual({ claims: { first: 2, second: 2, of: 4 }, open: { yes: 1, partly: 1, of: 2 }, sureWrong: 1 });
    expect(twiceChange(s, set)).toEqual({ fixed: [0], spoiled: [3], believed: [1], missed: [3], empty: [] });
    expect(twiceMissionResult(s, set)).toEqual({ taskId: "tl-test", grammarTag: "tl run c:2>2/4 o:1+1/2 u:1", firstAnswer: "— · oikein · maitoa · oikein · — · väärin", firstCorrect: false,
      secondAnswer: "oikein · oikein · kahvia · väärin · Liisa · väärin", repairCorrect: false, transferText: "kahvia · Liisa" });
    expect(() => twiceMissionResult({ ...s, preview: true }, set)).toThrow("never learner evidence");
  });

  it("with the clock an empty statement is taken as it stands and named apart from a wrong one; without it, or once it is taken away, every statement needs an answer (yki-constructive-alignment, digital-task-literacy)", () => {
    expect(twiceAnswerSeconds(set.listen)).toBe(80);
    const timed = advanceTwice(createTwice(set, "discover"), set, { ...first, pace: true } as TwiceEvent);
    const left: TwiceAnswer[] = [null, true, "", true, "", false];
    expect(() => advanceTwice(timed, set, { type: "SECOND", answers: left, pace: true })).toThrow("Every statement");       // sent by the learner
    expect(() => advanceTwice(timed, set, { type: "SECOND", answers: left, up: true })).toThrow("Every statement");         // the clock was taken away
    expect(() => advanceTwice(run([first]), set, { type: "SECOND", answers: left, pace: true, up: true })).toThrow("Every statement");
    const k = advanceTwice(timed, set, { type: "SECOND", answers: left, pace: true, up: true });
    expect(twiceChange(k, set)).toEqual({ fixed: [], spoiled: [], believed: [1], missed: [], empty: [0] });
    const done = advanceTwice(k, set, { type: "LOOK", looks: [null, null, null, null, null, null] });
    expect(twiceMissionResult(done, set).grammarTag).toBe("tl run c:2>2/4 o:0+0/2 u:1 t");
    expect(twiceOutcomes("tl-test", completeTwice(blankState(), done, set, day, true).attempts).run).toMatchObject({ met: true, pace: true });
    const calm = run([{ ...first, pace: true } as TwiceEvent, second, looks]);
    expect(twiceMissionResult(calm, set).grammarTag).not.toContain(" t");
    // a draft from before the clock existed goes on without one
    const old = { setId: set.id, mode: "discover", reviews: 0, events: [], input: { answers: FIRST.map(a => a ?? null), unsure: [], looks: [null, null, null, null, null, null], heard: true }, savedAt: day.toISOString() };
    expect(restoreTwiceDraft(old, set, blankState())?.draft.input).toMatchObject({ pace: false, left: null, heard: true });
  });

  it("the first run comes back after seven days with the other recording; a known recording is saved as a repeat", () => {
    const one = completeTwice(blankState(), run([first, second, looks]), set, day);
    expect(one.cards["tl-test"]).toMatchObject({ reviews: 1, due: plusLocalDays(day, 7) });
    expect(discoveryStatus(set, one, localDate(day)).state).toBe("waiting");
    const later = new Date("2026-12-14T09:00:00");
    expect(discoveryStatus(set, one, localDate(later)).state).toBe("due");
    const two = completeTwice(one, run([first, second, looks], "check"), set, later, true);
    expect(twiceOutcomes("tl-test", two.attempts)).toMatchObject({ run: { claims: { first: 2, second: 2, of: 4 }, met: false }, check: { sureWrong: 1, met: true } });
    expect(discoveryStatus(set, two, localDate(later))).toMatchObject({ state: "waiting", again: true });
  });

  it("an unfinished run is replayed from its answers; a broken, foreign or already saved one is refused", () => {
    const state = blankState(), input = { ...emptyTwiceInput(set.listen), answers: SECOND, heard: true };
    expect(twiceDraft(set, "discover", 0, [], emptyTwiceInput(set.listen), day)).toBeNull();             // nothing done yet
    const d = twiceDraft(set, "discover", 0, [first], input, day)!, raw = JSON.parse(JSON.stringify(d));
    expect(restoreTwiceDraft(raw, set, state, localDate(day))).toMatchObject({ session: { phase: "second", first: FIRST.map(a => a) }, draft: { input: { heard: true, answers: SECOND } } });
    for (const bad of [{ ...raw, setId: "tl-x" }, { ...raw, mode: "check" }, { ...raw, reviews: 1 }, { ...raw, savedAt: "x" }, { ...raw, input: { ...input, answers: [1] } }, { ...raw, events: [{ type: "SECOND", answers: SECOND }] }, { ...raw, events: [{ type: "X" }] }])
      expect(restoreTwiceDraft(bad, set, state, localDate(day))).toBeNull();
    expect(replayTwice(set, "discover", [first, second, looks])?.phase).toBe("done");
    expect(twiceDraft(set, "discover", 0, [first, second, looks], input, day)).toBeNull();
    expect(() => createTwice({ ...set, id: "x" }, "discover")).toThrow("Invalid listening set");
  });

  it("a lesson whose recording was already heard here, with its text, is a repeat and never a scored first attempt (LE-01)", () => {
    const answer = { skill: "listening" as const, taskId: "talk-a-q1", status: "scored" as const, correct: true };
    expect(keepFirstAttempts(blankState(), [answer])).toEqual([answer]);
    expect(keepFirstAttempts(blankState(), [answer], true)).toEqual([{ skill: "listening", taskId: "talk-a-q1", status: "ungraded", response: "[repeat: met before in another exercise, with its text; matched the key: yes]" }]);
    expect(keepFirstAttempts(addDiagnostic(blankState(), answer), [answer], true)[0]!.response).toContain("answered before with its key shown");
  });
});
