import { describe, expect, it } from "vitest";
import { addDiagnostic, advanceStance, blankState, completeStance, createStance, discoveryStatus, emptyStanceInput, localDate, plusLocalDays, restoreStanceDraft, stanceDraft, stanceEnough, stanceMissionResult, stanceOutcomes,
  stanceResult, stanceText, validateStanceSet, type StanceClip, type StanceEvent, type StanceMode, type StanceSet } from "../src/index.ts";

const clip = (id: string): StanceClip => ({ id, audio: `${id}.mp3`, seconds: 30, scene_uk: "Сусід розповідає про свій город.", glosses: [],
  parts: [{ from: 0, to: 9, text_fi: "Minulla on pieni puutarha." }, { from: 9, to: 20, text_fi: "Kukaan muu sitä ei hoida." }, { from: 20, to: 30, text_fi: "No, menee se näinkin." }],
  questions: [
    { kind: "gist", fi: "Mistä puhutaan?", options_fi: ["Puutarhasta", "Talosta", "Autosta"], correct_index: 0, evidence_fi: "pieni puutarha", why_uk: "Мова про город." },
    { kind: "stance", fi: "Miten puhuja suhtautuu asiaan?", options_fi: ["Innostuneesti", "Tyytyen", "Vihaisesti"], correct_index: 1, evidence_fi: "menee se näinkin", why_uk: "Мириться з цим." },
    { kind: "reason", fi: "Miksi hän jatkaa?", options_fi: ["Rahan takia", "Huvikseen", "Muita ei ole"], correct_index: 2, evidence_fi: "Kukaan muu", why_uk: "Більше нікому." },
  ],
  place: { right: [2], why_uk: "Останні слова." }, cues: [{ fi: "No, menee", shows_uk: "поступка" }, { fi: "Kukaan muu", shows_uk: "причина" }],
  view_fi: "Puhuja tyytyy tilanteeseen, koska kukaan muu ei auta.", need_uk: ["мириться", "бо нікому більше"] });
const set: StanceSet = { id: "sn-testi", level: "B2.1", topic: "home", title_uk: "Город", rule_uk: "Поступка наприкінці речення.", main: clip("a"), delayed_check: { clip: clip("b") } };
const day = new Date("2026-12-24T10:00:00"), later = new Date("2026-12-31T10:00:00");
const H: StanceEvent = { type: "HEARD" }, GO: StanceEvent = { type: "CONTINUE" }, A = (...options: number[]): StanceEvent => ({ type: "ANSWER", options });
const RUN: StanceEvent[] = [H, A(0, 0, 2), { type: "AGAIN", place: 2, options: [0, 1, 2] }, GO, { type: "WRITE", text: " Puhuja tyytyy siihen, mitä on. " }, GO];
const CHECK: StanceEvent[] = [H, A(0, 1, 1), GO];
const run = (events: StanceEvent[], mode: StanceMode = "discover") => events.reduce((s, e) => advanceStance(s, set, e), createStance(set, mode));

describe("«Ставлення й натяк»: the bank and one run (evidence-guided-listening, yki-constructive-alignment)", () => {
  it("a passage has its three questions in one order, words that show the attitude, and a place where they are heard", () => {
    expect(validateStanceSet(set)).toBe(true);
    expect(stanceText(set.main)).toBe("Minulla on pieni puutarha. Kukaan muu sitä ei hoida. No, menee se näinkin.");
    const wrong = (change: (c: StanceClip, s: StanceSet) => void) => { const s = structuredClone(set); change(s.main, s); return validateStanceSet(s); };
    expect(wrong(c => { c.questions.reverse(); })).toBe(false);
    expect(wrong(c => { c.questions[1]!.evidence_fi = "jotain muuta"; })).toBe(false);
    expect(wrong(c => { c.questions[1]!.options_fi[0] = "Tyytyen"; })).toBe(false);
    expect(wrong(c => { c.cues[0]!.fi = "ihan muuta"; })).toBe(false);
    expect(wrong(c => { c.place.right = [0]; })).toBe(false);                                             // no words there show anything
    expect(wrong(c => { c.place.right = [0, 1, 2]; })).toBe(false);                                       // every place right is no question
    expect(wrong(c => { c.parts[1]!.from = 5; })).toBe(false);
    expect(wrong(c => { c.view_fi = "Мириться"; })).toBe(false);
    expect(wrong((_, s) => { s.delayed_check.clip.audio = s.main.audio; })).toBe(false);                  // the check is never the same recording
  });
  it("no answer before the recording has sounded, the first answers are frozen, and they may change only together with the place", () => {
    expect(() => run([A(0, 0, 2)])).toThrow("does not belong");
    expect(() => run([H, A(0, 0)])).toThrow("Every question needs an answer");
    expect(run(RUN.slice(0, 2))).toMatchObject({ phase: "again", first: [0, 0, 2], second: null });
    expect(() => run([...RUN.slice(0, 2), { type: "AGAIN", place: 3, options: [0, 1, 2] }])).toThrow("One part");
    expect(run(RUN.slice(0, 3))).toMatchObject({ phase: "key", first: [0, 0, 2], second: [0, 1, 2], place: 2 });
    expect(() => run([...RUN.slice(0, 3), A(0, 1, 2)])).toThrow("does not belong");
    expect(() => run([...RUN.slice(0, 4), { type: "WRITE", text: "en tiedä" }])).toThrow("own");
    expect(run(RUN)).toMatchObject({ phase: "done", own: "Puhuja tyytyy siihen, mitä on." });
    expect([stanceEnough("Hän on tyytyväinen."), stanceEnough("Hän on siihen tyytyväinen.")]).toEqual([false, true]);
  });
  it("the attitude is counted apart from the rest, before and after the second look", () => {
    const s = run(RUN);
    expect(stanceResult(s, set)).toEqual({ questions: { first: 2, second: 3, of: 3 }, stance: { first: false, second: true }, place: true });
    expect(stanceMissionResult(s, set)).toEqual({ taskId: "sn-testi", grammarTag: "sn run q:2>3/3 s:0>1 p:1", firstAnswer: "Puutarhasta · Innostuneesti · Muita ei ole", firstCorrect: false,
      secondAnswer: "Puutarhasta · Tyytyen · Muita ei ole", repairCorrect: true, transferText: "Puhuja tyytyy siihen, mitä on." });
    expect(() => stanceMissionResult({ ...s, preview: true }, set)).toThrow("never learner evidence");
    expect(() => stanceMissionResult(run(RUN.slice(0, 4)), set)).toThrow("not finished");
  });
  it("the check has one listening and one try, then the key", () => {
    expect(run(CHECK.slice(0, 2), "check")).toMatchObject({ phase: "key", second: null });
    expect(stanceResult(run(CHECK, "check"), set)).toEqual({ questions: { first: 2, second: 2, of: 3 }, stance: { first: true, second: true }, place: null });
    expect(stanceMissionResult(run(CHECK, "check"), set)).toMatchObject({ grammarTag: "sn d7 q:2/3 s:1", repairCorrect: null, transferText: "[no written answer]" });
  });
});

describe("«Ставлення й натяк»: a week later and an interrupted run (spaced-retrieval)", () => {
  it("the first run comes back after seven days with another speaker, and both results stay readable", () => {
    const one = completeStance(blankState(), run(RUN), set, day);
    expect(one.cards["sn-testi"]).toMatchObject({ reviews: 1, due: plusLocalDays(day, 7) });
    expect(discoveryStatus(set, one, localDate(day)).state).toBe("waiting");
    const two = completeStance(one, run(CHECK, "check"), set, later);
    expect(discoveryStatus(set, two, localDate(later))).toMatchObject({ state: "waiting", again: true });
    expect(stanceOutcomes("sn-testi", two.attempts)).toEqual({ run: stanceResult(run(RUN), set), check: stanceResult(run(CHECK, "check"), set) });
    expect(stanceOutcomes("sn-muu", two.attempts)).toEqual({ run: null, check: null });
  });
  it("an interrupted run comes back at the same step with the same answers, and an old or a foreign draft is refused", () => {
    const state = blankState(), input = { ...emptyStanceInput(), options: [0, 1, null], place: 1 };
    expect(stanceDraft(set, "discover", 0, [], input)).toBeNull();                                        // nothing has sounded yet
    const draft = JSON.parse(JSON.stringify(stanceDraft(set, "discover", 0, RUN.slice(0, 2), input)));
    expect(restoreStanceDraft(draft, set, state)).toMatchObject({ session: { phase: "again", first: [0, 0, 2] }, draft: { input: { options: [0, 1, null], place: 1 } } });
    expect(restoreStanceDraft(draft, set, completeStance(state, run(RUN), set, day), localDate(day))).toBeNull();
    expect(restoreStanceDraft({ ...draft, events: [A(0, 0, 2)] }, set, state)).toBeNull();
    expect(restoreStanceDraft({ ...draft, input: { ...input, place: 7 } }, set, state)).toBeNull();
    expect(restoreStanceDraft(null, set, state)).toBeNull();
  });
  it("a finished run does not touch the records of other tasks", () => {
    const state = addDiagnostic(blankState(), { taskId: "other", skill: "reading", status: "ungraded", response: "x" }, day), before = JSON.stringify(state);
    expect(completeStance(state, run(RUN), set, day).diagnostics).toEqual(state.diagnostics);
    expect(JSON.stringify(state)).toBe(before);
  });
});
