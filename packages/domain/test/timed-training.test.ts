import { describe, expect, it } from "vitest";
import { advanceTimed, blankState, completeTimed, createTimed, discoveryStatus, emptyTimedInput, localDate, plusLocalDays, replayTimed, restoreTimedDraft, TIMED_MINUTES, TIMED_PACES, timedAdvice, timedDraft, timedLeft, timedMissing,
  timedMissionResult, timedOutcomes, timedResult, timedRoundMinutes, timedSetProblems, timedToRepeat, timedWindow, validateTimedSet, type TimedEvent, type TimedMode, type TimedSet, type TimedTask, type TimedTaskKind } from "../src/index.ts";

const task = (id: string, kind: TimedTaskKind): TimedTask => ({ id, kind, title_uk: "Завдання", words: [{ fi: "a", uk: "а" }, { fi: "b", uk: "б" }, { fi: "c", uk: "в" }], model_fi: "Hei! Kiitos viestistäsi.",
  parts: [{ fi: "Ystäväsi muuttaa." }, { fi: "Kiitä kutsusta.", point_uk: "подякувати" }, { fi: "Kysy osoite.", point_uk: "спитати адресу" }, ...(kind === "situation" ? [] : [{ fi: "Ehdota apua.", point_uk: "запропонувати допомогу" }])] });
const round = (id: string, kinds: TimedTaskKind[]) => ({ id, tasks: kinds.map((k, i) => task(`${id}${"abcd"[i]}`, k)) });
const TALK: TimedTaskKind[] = ["tell", "situation", "situation", "opinion"];
const written: TimedSet = { id: "ct-w-muutto", skill: "writing", kind: "friend", level: "B1", place: "housing", title_uk: "Переїзд", run: round("ct-w-muutto-1", ["friend"]), delayed_check: { run: round("ct-w-muutto-2", ["friend"]) } };
const spoken: TimedSet = { id: "ct-s-koti", skill: "speaking", kind: "talk", level: "B1", place: "housing", title_uk: "Дім", run: round("ct-s-koti-1", TALK), delayed_check: { run: round("ct-s-koti-2", TALK) } };
const go = (set: TimedSet, events: TimedEvent[], mode: TimedMode = "discover") => events.reduce((s, e) => advanceTimed(s, set, e), createTimed(set, mode));
const day = new Date("2026-12-28T09:00:00");
const TEXT = "Hei Anna! Kiitos kutsusta. Missä uusi koti on?";
const turn = (seconds: number, clock: "on" | "up" | "off" = "on", said = true): TimedEvent => ({ type: "TURN", said, seconds, clock });

describe("«На час»: writing and speaking with a practice clock (yki-constructive-alignment, digital-task-literacy; LEARN-10, LEARN-11)", () => {
  it("a set has two rounds of the same kind: one text, or something told, two situations and an opinion", () => {
    expect(validateTimedSet(written) && validateTimedSet(spoken)).toBe(true);
    const wrong = (set: TimedSet, change: (s: TimedSet) => void) => { const s = structuredClone(set); change(s); return timedSetProblems(s).length > 0; };
    expect(wrong(spoken, s => { s.run.tasks.pop(); })).toBe(true);
    expect(wrong(spoken, s => { s.run.tasks.reverse(); })).toBe(true);
    expect(wrong(written, s => { s.delayed_check.run.id = "ct-w-muutto-1"; })).toBe(true);
    expect(wrong(written, s => { s.run.tasks[0]!.parts = s.run.tasks[0]!.parts.slice(1); })).toBe(true);             // nothing tells the situation
    expect(wrong(written, s => { s.run.tasks[0]!.words = []; })).toBe(true);
    expect(wrong(written, s => { s.run.tasks[0]!.model_fi = "Привіт"; })).toBe(true);
  });

  it("a training lasts 10–15 minutes, or longer when the learner takes the calmer choice; the seconds follow the pace", () => {
    expect(timedRoundMinutes(TIMED_PACES[0]!)).toBe(8);                                                                   // the answers alone; with the pages between them about ten
    expect(timedRoundMinutes(TIMED_PACES[1]!)).toBe(12);
    expect(timedWindow("situation", 15)).toEqual({ prep: 33, answer: 38 });
    for (const m of Object.values(TIMED_MINUTES)) { expect(m[0]).toBeLessThanOrEqual(15); expect(m).toHaveLength(2); }
  });

  it("the first answer is taken as it stands and never changes: only the clock may take an empty page", () => {
    expect(() => go(written, [{ type: "START", time: 7 }])).toThrow("Unknown time");
    expect(() => go(written, [{ type: "START", time: 10 }, { type: "TEXT", text: "  ", seconds: 5, clock: "on" }])).toThrow("Empty answer");
    expect(() => go(written, [{ type: "START", time: null }, { type: "TEXT", text: TEXT, seconds: 5, clock: "up" }])).toThrow("the clock");
    const s = go(written, [{ type: "START", time: 10 }, { type: "TEXT", text: TEXT, seconds: 600, clock: "up" }]);
    expect(s).toMatchObject({ phase: "look", time: 10, first: [{ text: TEXT, seconds: 600, up: true }] });
    expect(() => advanceTimed(s, written, { type: "TEXT", text: "Muu", seconds: 1, clock: "on" })).toThrow("does not belong");
    expect(go(written, [{ type: "START", time: 10 }, { type: "TEXT", text: "", seconds: 600, clock: "up" }]).first[0]!.text).toBe("");
    expect(go(written, [{ type: "START", time: 10 }, { type: "TEXT", text: TEXT, seconds: 700, clock: "off" }]).time).toBeNull();       // the clock was taken away
  });

  it("each asked thing is found in the own text or named as missing; what was completed without the clock is a second result (prompted-self-repair)", () => {
    const start: TimedEvent[] = [{ type: "START", time: 10 }, { type: "TEXT", text: TEXT, seconds: 500, clock: "on" }];
    expect(() => go(written, [...start, { type: "LOOK", at: [[1, 5, -1]] }])).toThrow("One look");                       // there is no such sentence
    const look: TimedEvent = { type: "LOOK", at: [[1, 2, -1]] }, fixed = `${TEXT} Voin auttaa muutossa.`;
    const s = go(written, [...start, look, { type: "FIX", task: 0, text: fixed }]);
    expect(s.phase).toBe("again");
    expect(timedMissing(s, 0)).toEqual([2]);
    expect(() => advanceTimed(s, written, { type: "AGAIN", at: [null, null, null] })).toThrow("each missing point");
    const done = advanceTimed(s, written, { type: "AGAIN", at: [null, null, 3] });
    expect(timedResult(done)).toEqual({ points: { first: 2, last: 3, of: 3 }, seconds: [500], words: 8, time: 10, up: 0, empty: 0 });
    expect(timedMissionResult(done, written)).toEqual({ taskId: "ct-w-muutto", grammarTag: "ct run p:2>3/3 s:500 w:8 l:10 u:0", firstAnswer: TEXT, firstCorrect: false, secondAnswer: "", repairCorrect: null, transferText: fixed });
    expect(go(written, [...start, { type: "LOOK", at: [[1, 2, 0]] }, { type: "FIX", task: 0, text: fixed }]).phase).toBe("done");       // nothing was missing: no second look
    expect(go(written, [...start, look, { type: "SKIP" }]).phase).toBe("done");
  });

  it("four spoken answers in a row: a passed one stays empty, and the one with most missing is offered again", () => {
    const s = go(spoken, [{ type: "START", time: 10 }, turn(80), turn(25, "up"), turn(0, "on", false), turn(70)]);
    expect(s.phase).toBe("look");
    expect(() => advanceTimed(s, spoken, { type: "LOOK", at: [[0, 0, 0], [0, -1], [0, -1], [0, 0, 0]] })).toThrow("One look");           // nothing was said there
    const looked = advanceTimed(s, spoken, { type: "LOOK", at: [[0, 0, -1], [0, -1], [-1, -1], [0, 0, 0]] });
    expect(timedToRepeat(looked)).toBe(2);
    expect(timedToRepeat({ look: [[0, 0, 0], [0, 0], [0, 0], [0, 0, 0]] })).toBe(3);
    const done = go(spoken, [], "discover") && [{ type: "FIX", task: 2, aloud: true }, { type: "AGAIN", at: [0, 0] }].reduce((x, e) => advanceTimed(x, spoken, e as TimedEvent), looked);
    expect(timedMissionResult(done, spoken)).toMatchObject({ grammarTag: "ct run p:6>8/10 s:80+25+0+70 w:0 l:10 u:1", firstAnswer: "[said aloud] · [said aloud] · — · [said aloud]", transferText: "[said aloud]" });
    const saved = completeTimed(blankState(), done, spoken, day);
    expect(saved.diagnostics.map(d => [d.taskId, d.skill, d.status])).toEqual([["ct-s-koti-1a", "speaking", "ungraded"], ["ct-s-koti-1b", "speaking", "ungraded"], ["ct-s-koti-1d", "speaking", "ungraded"]]);
    expect(saved.diagnostics.every(d => d.correct == null)).toBe(true);
    expect(timedOutcomes(spoken.id, saved.attempts).run).toEqual({ points: { first: 6, last: 8, of: 10 }, seconds: [80, 25, 0, 70], words: 0, time: 10, up: 1 });
  });

  it("the longest possible record still fits the tag it is read from", () => {
    const four = [turn(9999), turn(9999), turn(9999), turn(9999)].map(t => ({ ...t, clock: "off" as const })), all: TimedEvent = { type: "LOOK", at: [[0, 0, 0], [0, 0], [0, 0], [0, 0, 0]] };
    const saved = completeTimed(blankState(), go(spoken, [{ type: "START", time: null }, ...four, all, { type: "SKIP" }]), spoken, day);
    expect(timedOutcomes(spoken.id, saved.attempts).run).toMatchObject({ points: { first: 10, of: 10 }, seconds: [999, 999, 999, 999], time: 0 });
  });

  it("one piece of advice, about the use of time, from this run alone: time that ran out is never called a language error", () => {
    const text = (time: number | null, seconds: number, clock: "on" | "up" | "off", at: number[], t = TEXT) => { const s = go(written, [{ type: "START", time }, { type: "TEXT", text: t, seconds, clock }, { type: "LOOK", at: [at] }, { type: "SKIP" }]); return timedAdvice(s, written); };
    expect(text(10, 600, "up", [-1, -1, -1], "")).toBe("empty");
    expect(text(10, 600, "up", [1, 2, -1])).toBe("plan");
    expect(text(10, 400, "on", [1, 2, -1])).toBe("reread");
    expect(text(null, 400, "off", [1, 2, -1])).toBe("reread");
    expect(text(10, 600, "up", [1, 2, 0])).toBe("late");
    expect(text(10, 300, "on", [1, 2, 0])).toBe("check");
    expect(text(10, 560, "on", [1, 2, 0])).toBe("good");
    const said = (a: number, look: number[][]) => timedAdvice(go(spoken, [{ type: "START", time: 10 }, turn(a), turn(25, "up"), turn(20), turn(100), { type: "LOOK", at: look }, { type: "SKIP" }]), spoken), full = [[0, 0, 0], [0, 0], [0, 0], [0, 0, 0]];
    expect(said(40, full)).toBe("short");
    expect(said(60, full)).toBe("good");
    expect(said(60, [[0, 0, 0], [0, -1], [0, 0], [0, 0, 0]])).toBe("plan");
    expect(said(60, [[0, 0, -1], [0, 0], [0, 0], [0, 0, 0]])).toBe("reread");
  });

  it("seven days later the other round; a reviewer preview is never saved", () => {
    const all: TimedEvent[] = [{ type: "START", time: 10 }, { type: "TEXT", text: TEXT, seconds: 500, clock: "on" }, { type: "LOOK", at: [[1, 2, 0]] }, { type: "SKIP" }];
    const one = completeTimed(blankState(), go(written, all), written, day);
    expect(one.cards[written.id]).toMatchObject({ reviews: 1, due: plusLocalDays(day, 7) });
    const later = new Date("2027-01-04T09:00:00");
    expect(discoveryStatus(written, one, localDate(later)).state).toBe("due");
    const two = completeTimed(one, go(written, all, "check"), written, later);
    expect(two.diagnostics.at(-1)!.taskId).toBe("ct-w-muutto-2a");
    expect(discoveryStatus(written, two, localDate(later)).state).toBe("done");
    const seen = all.reduce((s, e) => advanceTimed(s, written, e), createTimed(written, "discover", { reviewerPreview: true }));
    expect(() => completeTimed(blankState(), seen, written, day)).toThrow("never learner evidence");
  });

  it("an unfinished training comes back with its text and the time already spent; one of a run already saved is refused", () => {
    const events: TimedEvent[] = [{ type: "START", time: 10 }], input = { ...emptyTimedInput(written.run), text: "Hei", seconds: 125, clock: true };
    expect(timedDraft(written, "discover", 0, [], input)).toBeNull();                                                   // not started: nothing to keep
    const d = JSON.parse(JSON.stringify(timedDraft(written, "discover", 0, events, input, day)));
    const back = restoreTimedDraft(d, written, blankState(), localDate(day))!;
    expect(back.session.phase).toBe("work");
    expect(timedLeft(back.session.time, back.draft.input)).toBe(475);
    expect(timedLeft(10, { seconds: 700, clock: true })).toBe(0);
    expect(timedLeft(10, { seconds: 5, clock: false })).toBeNull();
    for (const bad of [{ ...d, setId: "x" }, { ...d, reviews: 1 }, { ...d, mode: "check" }, { ...d, events: [{ type: "TURN" }] }, { ...d, input: { ...d.input, at: [] } }, null]) expect(restoreTimedDraft(bad, written, blankState(), localDate(day))).toBeNull();
    expect(replayTimed(written, "discover", [{ type: "NO" }])).toBeNull();
  });
});
