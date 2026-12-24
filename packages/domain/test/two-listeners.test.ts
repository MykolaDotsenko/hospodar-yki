import { describe, expect, it } from "vitest";
import { advanceListeners, blankState, completeListeners, createListeners, discoveryStatus, emptyListenerInput, listenerDraft, listenerMissing, listenerMissionResult, listenerOutcomes, listenerResult, replayListeners,
  restoreListenerDraft, saysSina, saysTe, validateListenerSet, type ListenerChoice, type ListenerEvent, type ListenerMatter, type ListenerSet } from "../src/index.ts";

const KEY: ListenerChoice[] = ["b", "a", "both", "a", "b", "both"];
const matter = (id: string): ListenerMatter => ({ id, title_uk: "Темна стежка", situation_fi: "Polku on pimeä. Haluat, että valot korjataan.",
  a: { who_uk: "сусід", to_uk: "сусідові", opens_fi: "Moi! Mitä sä teet?" }, b: { who_uk: "інженер", to_uk: "інженерові", opens_fi: "Hyvää päivää. Miten voin auttaa teitä?" },
  tell_uk: "де ця стежка", ask: { fi: "Onko tämä mielestänne yleistä?", uk: "Чи це поширено?" },
  lines: KEY.map((to, i) => ({ fi: `Rivi ${i + 1}.`, to, why_uk: "Пояснення." })),
  models: { a_fi: "Polku on pimeä. Voisitko sä soittaa?", b_fi: "Soitan polusta. Voisitteko auttaa?", ask_fi: "Luulen, että on." }, words: [{ fi: "polku", uk: "стежка" }] });
const set: ListenerSet = { id: "tl-test", level: "B2.1", place: "housing", title_uk: "Темна стежка", main: matter("tl-test-1"),
  shifts: [{ a_fi: "Polku on pimeä.", b_fi: "Soitan polusta.", uk: "Місце" }, { a_fi: "Voisitko sä soittaa?", b_fi: "Voisitteko auttaa?", uk: "Прохання" }, { a_fi: "Polku", b_fi: "polusta", uk: "Слово" }],
  delayed_check: { matter: matter("tl-test-2") } };
const day = new Date("2026-12-07T09:00:00"), later = new Date("2026-12-14T09:00:00");
const run = (events: ListenerEvent[], mode: "discover" | "check" = "discover") => events.reduce((s, e) => advanceListeners(s, set, e), createListeners(set, mode));
const HELP_FREE: ListenerEvent[] = [{ type: "SAY", aloud: true }, { type: "SAY", aloud: true }, { type: "REPLY", aloud: true, read: false }, { type: "LOOK", there: [true, false, true] }];
const FIRST: ListenerEvent[] = [...HELP_FREE, { type: "SORT", to: ["b", "a", "both", "a", "b", "b"] }, { type: "CONTINUE" }, { type: "SAY", aloud: true }];
const CHECK: ListenerEvent[] = [{ type: "SAY", text: "Moi! Polku on pimeä." }, { type: "SAY", text: "Hyvää päivää. Soitan polusta." }, { type: "REPLY", text: "On.", read: true }, { type: "LOOK", there: [true, true, true] }, { type: "SORT", to: KEY }, { type: "CONTINUE" }];

describe("«Двом слухачам»: the same matter to two listeners (pragmatic-speech-acts, yki-constructive-alignment)", () => {
  it("«te» and «sinä» are found by whole words: a place («sinne») and a noun («jatko») are neither", () => {
    for (const fi of ["Miten voin auttaa teitä?", "Kertokaa, mitä asianne koskee.", "Osaatteko sanoa?", "Mitä haluaisitte kysyä?"]) expect([saysTe(fi), saysSina(fi)], fi).toEqual([true, false]);
    for (const fi of ["Mitä sä teet?", "Viitsisitkö viedä?", "Mikä paperi sulla on?", "Ootko nähnyt?"]) expect([saysTe(fi), saysSina(fi)], fi).toEqual([false, true]);
    for (const fi of ["Mä menen sinne huomenna.", "Kurssille on jatko.", "Että näin."]) expect([saysTe(fi), saysSina(fi)], fi).toEqual([false, false]);
  });

  it("the key stands on what is heard: the close listener says «sinä», the other «te», and the possible answers keep to it", () => {
    expect(validateListenerSet(set)).toBe(true);
    const bad = (change: (m: ListenerMatter) => void) => { const s = structuredClone(set); change(s.main); return validateListenerSet(s); };
    expect(bad(m => { m.b.opens_fi = "Hyvää päivää. Miten voin auttaa sinua?"; })).toBe(false);
    expect(bad(m => { m.a.opens_fi = "Moi!"; })).toBe(false);
    expect(bad(m => { m.models.b_fi = "Soitan polusta. Voisitteko auttaa? Tiedätkö sä?"; })).toBe(false);
    expect(bad(m => { m.lines = m.lines.map(l => ({ ...l, to: l.to === "both" ? "a" : l.to })); })).toBe(false);
    expect(bad(m => { m.situation_fi = "Стежка темна."; })).toBe(false);
    expect(validateListenerSet({ ...set, shifts: [{ ...set.shifts[0]!, b_fi: "Ei missään mallissa." }, ...set.shifts.slice(1)] })).toBe(false);         // what is explained is what is heard
  });

  it("nothing of the key is met before both listeners, the question and the own look are over; first answers never change", () => {
    expect(run(HELP_FREE.slice(0, 1)).phase).toBe("second");
    expect(run(HELP_FREE.slice(0, 2)).phase).toBe("ask");
    expect(run(HELP_FREE.slice(0, 3)).phase).toBe("look");
    expect(run(HELP_FREE).phase).toBe("lines");
    expect(() => run([{ type: "SORT", to: KEY }])).toThrow(/does not belong/);
    expect(() => run([{ type: "SAY" }])).toThrow(/Empty/);
    expect(() => run([...HELP_FREE, { type: "SORT", to: KEY.slice(1) }])).toThrow(/each line/);
    expect(() => run([...HELP_FREE.slice(0, 3), { type: "LOOK", there: [true, true] }])).toThrow(/each thing/);
    const done = run(FIRST);
    expect(done.phase).toBe("done");
    expect([done.b, done.again]).toEqual([{ text: "", aloud: true }, { text: "", aloud: true }]);
    expect(() => advanceListeners(done, set, { type: "SAY", aloud: true })).toThrow(/does not belong/);
  });

  it("what is missing in the own answer goes into the second telling; the second telling can be left out", () => {
    expect(listenerMissing(run(HELP_FREE))).toEqual(["told"]);
    expect(run([...FIRST.slice(0, -1), { type: "SKIP" }])).toMatchObject({ phase: "done", again: null });
  });

  it("the lines are counted by the key, the own marks apart; the own Finnish gets no verdict", () => {
    const s = run(FIRST), r = listenerResult(s, set);
    expect(r).toEqual({ lines: { right: 5, of: 6 }, there: { yes: 2, of: 3 }, asked: "heard" });
    expect(listenerMissionResult(s, set)).toMatchObject({ grammarTag: "tl run l:5/6 m:2/3 q:heard", firstCorrect: false, repairCorrect: null, transferText: "[said aloud]" });
    expect(() => listenerMissionResult({ ...s, preview: true }, set)).toThrow(/preview/);
    expect(() => listenerMissionResult(run(HELP_FREE), set)).toThrow(/not finished/);
  });

  it("another matter comes back after seven days: no key before its end, no second telling, and both results stay apart (spaced-retrieval)", () => {
    const first = completeListeners(blankState(), run(FIRST), set, day);
    expect(discoveryStatus(set, first, "2026-12-13")).toMatchObject({ state: "waiting", opens: "2026-12-14" });
    expect(discoveryStatus(set, first, "2026-12-14").state).toBe("due");
    expect(first.diagnostics.at(-1)).toMatchObject({ skill: "speaking", taskId: "tl-test-1", status: "ungraded" });
    expect(first.diagnostics.at(-1)).not.toHaveProperty("correct");
    const second = run(CHECK, "check");
    expect(second.phase).toBe("done");
    const both = completeListeners(first, second, set, later);
    expect(discoveryStatus(set, both, "2026-12-14").state).toBe("done");
    expect(listenerOutcomes(set.id, both.attempts)).toEqual({ run: { lines: { right: 5, of: 6 }, there: { yes: 2, of: 3 }, asked: "heard" }, check: { lines: { right: 6, of: 6 }, there: { yes: 3, of: 3 }, asked: "read" } });
    expect(both.diagnostics.at(-1)).toMatchObject({ taskId: "tl-test-2", response: "Hyvää päivää. Soitan polusta." });
  });

  it("an unfinished run goes on from the same step; one of another run or with a strange event is refused", () => {
    const state = blankState(), input = { ...emptyListenerInput(), to: ["b", null, null, null, null, null] as (ListenerChoice | null)[] };
    expect(listenerDraft(set, "discover", 0, [], emptyListenerInput(), day)).toBeNull();
    expect(listenerDraft(set, "discover", 0, [], { ...emptyListenerInput(), text: "Moi" }, day)).not.toBeNull();
    const draft = JSON.parse(JSON.stringify(listenerDraft(set, "discover", 0, HELP_FREE, input, day)));
    expect(restoreListenerDraft(draft, set, state, "2026-12-07")).toMatchObject({ session: { phase: "lines", there: [true, false, true] }, draft: { input: { to: ["b", null, null, null, null, null] } } });
    expect(restoreListenerDraft({ ...draft, reviews: 1 }, set, state, "2026-12-07")).toBeNull();
    expect(restoreListenerDraft({ ...draft, input: { ...draft.input, to: ["c"] } }, set, state, "2026-12-07")).toBeNull();
    expect(replayListeners(set, "discover", [{ type: "KEY" }])).toBeNull();
    expect(listenerDraft(set, "discover", 0, FIRST, input, day)).toBeNull();                                      // finished: nothing to go on with
  });
});
