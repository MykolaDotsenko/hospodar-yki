import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { advanceCall, blankState, callDraft, callMissionResult, callOutcomes, callResult, CALL_TURNS, completeCall, createCall, discoveryStatus, noteTurn, plusLocalDays, restoreCallDraft, validateCallSet,
  type CallEvent, type CallSession, type CallSet, type CallTurn, type PhoneCall } from "../src/index.ts";

const turn = (partner_fi: string, x: Partial<CallTurn> = {}): CallTurn => ({ partner_fi, partner_uk: "Переклад.", cue_uk: "Привітайся.", seconds: 10, check_uk: "Чи ти привітався (привіталася)?", model_fi: "Hei!", ...x });
const call = (n: 1 | 2): PhoneCall => ({ id: `pc-work-${n}`, title_uk: `Дзвінок ${n}`, situation_uk: "Ти дзвониш.", goal_uk: "Домовся.",
  turns: [turn("Leipomo, Esa puhelimessa."), turn("Mitä työtä teit ennen?", { open: true }), turn("Selvä."), turn("Työ alkaa kello viisi."), turn("Palkka on neljätoista euroa tunnilta."), turn("Ota mukaan ansioluettelo.")],
  notes: [{ prompt_fi: "Mihin aikaan työ alkaa?", kind: "time", answer_fi: "5.00", accepted_fi: [], evidence_fi: "kello viisi" },
    { prompt_fi: "Mikä on palkka?", kind: "price", answer_fi: "14 €", accepted_fi: [], evidence_fi: "neljätoista euroa" },
    { prompt_fi: "Mitä otat mukaan?", kind: "word", answer_fi: "ansioluettelo", accepted_fi: ["ansioluettelo", "CV"], evidence_fi: "ansioluettelo" }] });
const set: CallSet = { id: "pc-work", level: "B1", place: "work", title_uk: "Дзвінок 1", call: call(1), after_uk: "Залиш повідомлення.", delayed_check: { call: call(2) } };
const right = ["klo 5", "14 euroa", "CV"], did = ["yes", "yes", "partly", "no", "yes", "yes"] as const, day = new Date("2026-12-07T09:00:00");
const said = (text = "", asked = 0): CallEvent => ({ type: "SAID", text, asked });
const talk = (way: "aloud" | "written" = "aloud", text = ""): CallEvent[] => [{ type: "DIAL", way }, ...Array.from({ length: CALL_TURNS }, () => said(text))];
const run = (events: CallEvent[], mode: "discover" | "check" = "discover"): CallSession => events.reduce((s, e) => advanceCall(s, set, e), createCall(set, mode));
const whole = (way: "aloud" | "written" = "aloud", text = ""): CallEvent[] => [...talk(way, text), { type: "NOTES", answers: right }, { type: "LOOK", did: [...did] }, { type: "CONTINUE" }, { type: "SKIP_AGAIN" }];

describe("«Розмова телефоном» (LEARN-10, negotiation-repair-dialogues, yki-constructive-alignment)", () => {
  it("the call goes on after every turn, an empty one too, and a line asked for again is only counted", () => {
    let s = run([{ type: "DIAL", way: "written" }]);
    for (const [i, e] of [said("Hei, täällä Sasha."), said("", 2), said("Joo."), said(" "), said("Kiitos.", 1), said("Hei hei!")].entries()) {
      expect([s.phase, s.said.length]).toEqual(["call", i]);
      s = advanceCall(s, set, e);
    }
    expect(s.phase).toBe("notes");
    expect(s.said.map(x => [x.text, x.asked])).toEqual([["Hei, täällä Sasha.", 0], ["", 2], ["Joo.", 0], ["", 0], ["Kiitos.", 1], ["Hei hei!", 0]]);
    expect(callResult(run(whole()), set)).toEqual(callResult(run([{ type: "DIAL", way: "aloud" }, ...Array.from({ length: CALL_TURNS }, () => said("", 5)), ...whole().slice(CALL_TURNS + 1)]), set));   // asking costs nothing
    expect(() => advanceCall(s, set, said("Vielä"))).toThrow();
    for (const bad of [{ type: "DIAL", way: "video" }, { type: "NOTES", answers: right }] as unknown as CallEvent[]) expect(() => run([bad])).toThrow();
    expect(() => run([{ type: "DIAL", way: "aloud" }, said("", -1)])).toThrow();
  });

  it("what was heard has a key and its first answers are frozen; a miss may be answered once more, and only what was missed is asked again", () => {
    let s = run([...talk(), { type: "NOTES", answers: ["17.00", "14", ""] }]);
    expect([s.phase, s.notes!.right]).toEqual(["notesAgain", [false, true, false]]);
    expect(() => advanceCall(s, set, { type: "NOTES", answers: right })).toThrow();
    s = advanceCall(s, set, { type: "NOTES_AGAIN", answers: ["5", "x", "todistus"] });
    expect([s.phase, s.notes!.again, s.notes!.againRight]).toEqual(["look", ["5", null, "todistus"], [true, null, false]]);
    expect(callResult(s, set).notes).toEqual({ right: 1, of: 3 });                                       // the second try is not counted
    expect(run([...talk(), { type: "NOTES", answers: right }]).phase).toBe("look");
  });

  it("a line that was read as text lets the call go on, and what it says is not counted as heard; writing never has a window", () => {
    const events = whole(); events[4] = { type: "SAID", asked: 1, read: true };                     // the fourth line tells the hour
    const s = run(events);
    expect(s.notes!.right).toEqual([true, true, true]);
    expect(callResult(s, set).notes).toEqual({ right: 2, of: 2 });
    expect(callMissionResult(s, set)).toMatchObject({ grammarTag: "pc run n:2/2 d:4/6", firstCorrect: false });
    expect([run([{ type: "DIAL", way: "aloud", timed: true }]).timed, run([{ type: "DIAL", way: "aloud" }]).timed, run([{ type: "DIAL", way: "written", timed: true }]).timed]).toEqual([true, false, false]);
    expect(completeCall(blankState(), run([{ type: "DIAL", way: "aloud", timed: true }, ...whole().slice(1)]), set, day).diagnostics[0]!.response).toContain("with practice windows");
  });

  it("the own answers are looked at before any possible answer, each turn on its own, and speech is never scored", () => {
    const s = run([...talk(), { type: "NOTES", answers: right }]);
    expect(() => advanceCall(s, set, { type: "CONTINUE" })).toThrow();
    expect(() => advanceCall(s, set, { type: "LOOK", did: did.slice(1) })).toThrow();
    const looked = advanceCall(s, set, { type: "LOOK", did: [...did] });
    expect([looked.phase, callResult(looked, set)]).toEqual(["models", { notes: { right: 3, of: 3 }, did: { yes: 4, of: 6 } }]);
    const state = completeCall(blankState(), run(whole()), set, day), row = state.diagnostics.at(-1)!;
    expect(row).toMatchObject({ skill: "speaking", taskId: "pc-work-1", status: "ungraded" });
    expect(row.correct).toBeUndefined();
    expect(row.response).toContain("own check: 4 of 6");
  });

  it("after the first call something changes and a message is left, aloud or written, or it is skipped", () => {
    const at = run(whole().slice(0, -1));
    expect(at.phase).toBe("after");
    expect(() => advanceCall(at, set, { type: "AFTER", answer: " " })).toThrow();
    expect(advanceCall(at, set, { type: "AFTER", answer: "", aloud: true }).after).toEqual({ answer: "", aloud: true });
    const left = advanceCall(at, set, { type: "AFTER", answer: "Hei, myöhästyn." });
    expect(callMissionResult(left, set)).toMatchObject({ taskId: "pc-work", grammarTag: "pc run n:3/3 d:4/6", firstCorrect: true, transferText: "Hei, myöhästyn.", repairCorrect: null });
    expect(callMissionResult(run(whole("written", "Joo")), set).transferText).toBe("Joo / Joo / Joo / Joo / Joo / Joo");
    expect(() => callMissionResult({ ...left, preview: true }, set)).toThrow();
    // a written call left empty is no speaking practice
    expect(completeCall(blankState(), run(whole("written")), set, day).diagnostics).toHaveLength(0);
  });

  it("seven days later comes another call of the theme, without the message; both runs stay readable", () => {
    let state = completeCall(blankState(), run(whole()), set, day);
    expect(discoveryStatus(set, state, "2026-12-08")).toEqual({ state: "waiting", opens: plusLocalDays(day, 7) });
    const check = run([...talk("written", "Joo"), { type: "NOTES", answers: ["5", "14", "passi"] }, { type: "SKIP_AGAIN" }, { type: "LOOK", did: did.map(() => "yes" as const) }, { type: "CONTINUE" }], "check");
    expect(check.phase).toBe("done");
    state = completeCall(state, check, set, new Date("2026-12-14T09:00:00"));
    expect(discoveryStatus(set, state, "2026-12-14")).toMatchObject({ state: "waiting", again: true });
    expect(state.diagnostics.map(d => d.taskId)).toEqual(["pc-work-1", "pc-work-2"]);
    expect(callOutcomes(set.id, state.attempts)).toEqual({ run: { notes: { right: 3, of: 3 }, did: { yes: 4, of: 6 } }, check: { notes: { right: 2, of: 3 }, did: { yes: 6, of: 6 } } });
  });

  it("an unfinished call comes back at the same turn, and a draft of a saved run or of another shape is refused", () => {
    const state = blankState(), input = { text: "Hei", notes: [], did: [], after: "" }, mid = talk("written", "Joo").slice(0, 4);
    expect(callDraft(set, "discover", 0, [], input, day)).toBeNull();
    const d = callDraft(set, "discover", 0, mid, input, day)!, back = restoreCallDraft(JSON.parse(JSON.stringify(d)), set, state, "2026-12-07")!;
    expect([back.session.phase, back.session.said.length, back.draft.input.text]).toEqual(["call", 3, "Hei"]);
    expect(callDraft(set, "discover", 0, whole(), input, day)).toBeNull();
    for (const bad of [{ ...d, setId: "pc-health" }, { ...d, reviews: 1 }, { ...d, mode: "check" }, { ...d, input: { ...input, did: ["maybe"] } }, { ...d, events: [{ type: "CONTINUE" }] }, { ...d, events: [{ type: "HACK" }] }, null, "x"])
      expect(restoreCallDraft(bad, set, state, "2026-12-07")).toBeNull();
    expect(restoreCallDraft(d, set, completeCall(state, run(whole()), set, day), "2026-12-07")).toBeNull();
  });

  it("a set is refused when a cue speaks Finnish or gives a fact away, when no turn asks for listening, or when a fact stands in two lines", () => {
    expect(validateCallSet(set)).toBe(true);
    const c = (x: Partial<PhoneCall>): CallSet => ({ ...set, call: { ...set.call, ...x } }), t = (i: number, x: Partial<CallTurn>) => c({ turns: set.call.turns.map((y, k) => k === i ? { ...y, ...x } : y) });
    expect(validateCallSet(t(0, { cue_uk: "Скажи: hei." }))).toBe(false);
    expect(validateCallSet(t(3, { cue_uk: "Повтори: 5.00." }))).toBe(false);
    expect(validateCallSet(t(1, { open: undefined }))).toBe(false);
    expect(validateCallSet(t(2, { partner_fi: "Selvä, siis kello viisi." }))).toBe(false);
    expect(validateCallSet(t(3, { partner_fi: "Työ alkaa kello 5." }))).toBe(false);                 // a digit would not be voiced as written
    expect(validateCallSet(t(0, { seconds: 45 }))).toBe(false);
    expect(validateCallSet(c({ turns: set.call.turns.slice(1) }))).toBe(false);
    expect(noteTurn(set.call, { evidence_fi: "neljätoista euroa" })).toBe(4);
  });

  it("the bank: nine themes, two different calls each, and no fact asked twice in a pair", () => {
    const bank = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/speaking/phone-calls-v1.json", import.meta.url), "utf8")) as { sets: CallSet[] };
    expect(bank.sets).toHaveLength(9);
    expect(new Set(bank.sets.map(s => s.place)).size).toBe(9);
    for (const s of bank.sets) {
      expect(validateCallSet(s), s.id).toBe(true);
      const calls = [s.call, s.delayed_check.call];
      expect(new Set(calls.flatMap(c => c.turns.map(t => t.partner_fi))).size, s.id).toBe(2 * CALL_TURNS);
      expect(new Set(calls.flatMap(c => c.notes.map(n => n.prompt_fi))).size, s.id).toBe(6);
    }
  });
});
