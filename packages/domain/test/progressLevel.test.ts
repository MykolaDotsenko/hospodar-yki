import { describe, expect, it } from "vitest";
import {
  addDiagnostic, blankState, buildDataExport, CHECK_MOST, checkWaits, checkStatus, finishCheck, firstRuns, inspectWebLearnBackup, LEVEL_ANSWERS, levelChange, levelMonths, mondayOf, noteProgress, NO_PROGRESS_LOG, openCheck,
  parseProgressLog, planCheck, serialiseDataExport, skillLook, weeksDone, type CheckTask, type DoneCount, type LabelledText, type LearnerState, type ProgressLog, type TextMark,
} from "../src/index.ts";

const text = (id: string, level: string, n = 4, skill: "reading" | "listening" = "reading"): LabelledText =>
  ({ id, label: { skill, genre: "news", purpose: "inform", level }, record: { from: "questions", ids: Array.from({ length: n }, (_, i) => `${id}-q${i}`) } });
const bank = [..."abcdefghij"].flatMap(c => [text(`a-${c}`, "A2.2"), text(`b-${c}`, "B1"), text(`p-${c}`, "B1+"), text(`t-${c}`, "B2")]);
const log = (texts: Record<string, TextMark>): ProgressLog => ({ ...NO_PROGRESS_LOG, texts });
const count = (n: number): DoneCount => ({ reading: n, listening: 0, writing: 0, speaking: 0, grammar: 0 });
const answer = (s: LearnerState, id: string, correct: boolean, at: string) => addDiagnostic(s, { skill: "reading", taskId: id, status: "scored", correct, response: "0" }, new Date(at));

describe("the level of the tasks a learner copes with (DEC-09, IV-REQ-09, QL-09, R6-08)", () => {
  it("says nothing before three texts and twelve first answers, and names what is still missing", () => {
    const two = skillLook(log({ "b-a": [4, 4, "2026-12-01"], "b-b": [4, 4, "2026-12-02"] }), bank, "reading");
    expect(two).toMatchObject({ level: null, known: false, next: "B1" });
    expect(two.bands.find(b => b.band === "B1")).toMatchObject({ state: "little", needAnswers: LEVEL_ANSWERS - 8, needTexts: 1 });
    expect(skillLook(NO_PROGRESS_LOG, bank, "reading")).toMatchObject({ level: null, known: false, next: "B1" });
  });
  it("a difficulty holds from three right answers of four; the next one is where new answers tell most", () => {
    const l = skillLook(log({ "b-a": [3, 4, "2026-12-01"], "b-b": [3, 4, "2026-12-02"], "b-c": [3, 4, "2026-12-03"] }), bank, "reading");
    expect(l).toMatchObject({ level: "B1", sure: false, next: "B1+", known: true });
    expect(skillLook(log({ "b-a": [3, 4, "2026-12-01"], "b-b": [3, 4, "2026-12-02"], "b-c": [2, 4, "2026-12-03"] }), bank, "reading")).toMatchObject({ level: null, known: true, next: "A" });
  });
  it("a harder difficulty never counts above an easier one that does not hold yet", () => {
    const l = skillLook(log({ "b-a": [1, 4, "2026-12-01"], "b-b": [2, 4, "2026-12-01"], "b-c": [2, 4, "2026-12-01"], "p-a": [4, 4, "2026-12-02"], "p-b": [4, 4, "2026-12-02"], "p-c": [4, 4, "2026-12-02"] }), bank, "reading");
    expect(l.level).toBeNull();
  });
  it("the newest answers decide: a weak start is outgrown, and an earlier day is seen as it was", () => {
    const old = Object.fromEntries([..."abc"].map(c => [`b-${c}`, [1, 4, "2026-10-01"] as TextMark])), late = Object.fromEntries([..."defghi"].map(c => [`b-${c}`, [4, 4, "2026-12-01"] as TextMark]));
    const l = log({ ...old, ...late }), now = skillLook(l, bank, "reading"), before = skillLook(l, bank, "reading", "2026-10-31");
    expect([now.level, now.sure, before.level, before.known]).toEqual(["B1", true, null, true]);
    expect([levelChange(now, before), levelChange(before, now), levelChange(now, now), levelChange(now, skillLook(NO_PROGRESS_LOG, bank, "reading"))]).toEqual(["up", "down", "same", "first"]);
    expect(levelMonths(l, bank, "reading", "2026-12-30").map(m => [m.until, m.look.level])).toEqual([["2026-10-31", null], ["2026-11-30", null], ["2026-12-30", "B1"]]);
  });
});

describe("the log keeps first results that the bounded history forgets", () => {
  it("keeps the day of a first answer, lets a text answered in two sittings grow, and never takes a repeat", () => {
    let s = answer(answer(blankState(), "b-a-q0", true, "2026-12-01T10:00:00Z"), "b-a-q1", false, "2026-12-01T10:05:00Z");
    let l = noteProgress(NO_PROGRESS_LOG, bank, s, count(0), "2026-12-01");
    expect(l.texts["b-a"]).toEqual([1, 2, "2026-12-01"]);
    s = answer(answer(s, "b-a-q2", true, "2026-12-09T10:00:00Z"), "b-a-q1", true, "2026-12-09T10:00:00Z");      // the second is a repeat
    l = noteProgress(l, bank, s, count(1), "2026-12-09");
    expect(l.texts["b-a"]).toEqual([2, 3, "2026-12-01"]);
    expect(noteProgress(l, bank, s, count(1), "2026-12-09")).toBe(l);
    for (let i = 0; i < 125; i++) s = addDiagnostic(s, { skill: "writing", taskId: `w-${i}`, status: "ungraded", response: "x" }, new Date("2026-12-20T10:00:00Z"));
    expect(firstRuns(bank, s).get("b-a")).toMatchObject({ right: 2, of: 3, day: "" });                                // the day is gone from the history
    expect(noteProgress(l, bank, s, count(1), "2026-12-20").texts["b-a"]).toEqual([2, 3, "2026-12-01"]);
  });
  it("counts what a week added, from what was done before it began", () => {
    expect(mondayOf("2026-12-30")).toBe("2026-12-28");
    const s = answer(blankState(), "b-a-q0", true, "2026-12-30T10:00:00Z");
    let l = noteProgress(NO_PROGRESS_LOG, bank, s, count(2), "2026-12-30");
    expect(weeksDone(l, count(3), "2026-12-30")).toEqual([{ monday: "2026-12-28", done: 3 }]);                          // a new learner's first week began with nothing
    l = noteProgress(l, bank, s, count(5), "2027-01-14");
    expect(weeksDone(l, count(6), "2027-01-14").map(w => w.done)).toEqual([2, 0, 4]);
    const old = noteProgress(NO_PROGRESS_LOG, bank, answer(blankState(), "b-a-q0", true, "2026-11-01T10:00:00Z"), count(40), "2026-12-30");
    expect(weeksDone(old, count(41), "2026-12-30")).toEqual([{ monday: "2026-12-28", done: 1 }]);                       // older work is not claimed for this week
  });
  it("a damaged entry is dropped and the rest stays; the copy of all data carries the log", () => {
    const good = finishCheck(openCheck(noteProgress(log({ "b-a": [3, 4, "2026-12-01"] }), bank, blankState(), count(1), "2026-12-30"), ["b-b"], "2026-12-30"), { reading: [5, 6], listening: [0, 0] }, "2026-12-30");
    expect(parseProgressLog(JSON.parse(JSON.stringify(good)))).toEqual(good);
    expect(parseProgressLog({ ...good, texts: { ...good.texts, x: [5, 4, "2026-12-01"], y: [1, 2, "yesterday"], "__": 1 }, open: { day: "2026-13-01", ids: ["b"] } })).toEqual(good);
    for (const bad of [null, 1, "x", [], { version: 2 }, { version: 1, texts: [], weeks: 3, checks: {} }]) expect(parseProgressLog(bad)).toEqual(NO_PROGRESS_LOG);
    const copy = (progress?: ProgressLog) => inspectWebLearnBackup(serialiseDataExport(buildDataExport({ learn: { state: blankState(), revision: 1, imports: [], ...(progress ? { progress } : {}) }, exam: { current: null, history: [] }, exportedAt: new Date() })));
    expect(copy(good)).toMatchObject({ ok: true, progress: good });
    expect(copy()).toMatchObject({ ok: true, progress: NO_PROGRESS_LOG });
  });
});

describe("the regular check (unseen-diagnostics, GL-05)", () => {
  const pool: CheckTask[] = [
    ...["a", "b", "c"].map(c => ({ id: `r-${c}`, skill: "reading" as const, band: "B1" as const, questions: 3 })), { id: "long", skill: "reading", band: "B1+", questions: 6 },
    { id: "s-1", skill: "listening", band: "B1", questions: 3 }, { id: "l-1", skill: "listening", band: "B1", questions: 3, first: true }, { id: "l-2", skill: "listening", band: "B2", questions: 3, first: true },
  ];
  const look = (next: "A" | "B1" | "B1+" | "B2", known = true) => ({ ...skillLook(NO_PROGRESS_LOG, bank, "reading"), next, known });
  it("takes only tasks never met, two of a skill or one long one, at the difficulty that tells most, else the nearest", () => {
    expect(planCheck(pool, { reading: look("B1"), listening: look("B1") }, new Set(), 0)).toEqual(["r-a", "r-b", "l-1", "s-1"]);
    expect(planCheck(pool, { reading: look("B1+"), listening: look("B2") }, new Set(["l-2"]), 0)).toEqual(["long", "l-1", "s-1"]);
    expect(planCheck(pool, { reading: look("A"), listening: look("B1") }, new Set(["r-a", "s-1", "l-1", "l-2"]), 1)).toEqual(["r-b", "r-c"]);
    expect(planCheck(pool, { reading: look("A"), listening: look("A") }, new Set(pool.map(p => p.id)), 0)).toEqual([]);
  });
  it("is longer where nothing can be said yet: enough texts and answers for a level", () => {
    const many: CheckTask[] = Array.from({ length: 9 }, (_, i) => ({ id: `r-${i}`, skill: "reading", band: "B1", questions: 3 }));
    expect(planCheck(many, { reading: look("B1", false), listening: look("B1") }, new Set(), 0)).toEqual(["r-0", "r-1", "r-2", "r-3"]);
    expect(planCheck(many.map(t => ({ ...t, questions: 2 })), { reading: look("B1", false), listening: look("B1") }, new Set(), 0)).toHaveLength(CHECK_MOST);
  });
  it("comes the first time in two parts, a skill each: the second at once or later, then one check for both", () => {
    const part = (log: ProgressLog, right: { reading: [number, number]; listening: [number, number] }, day: string) => finishCheck(openCheck(log, ["x"], day), right, day);
    const one = part(NO_PROGRESS_LOG, { reading: [9, 12], listening: [0, 0] }, "2026-12-30");
    expect(checkStatus(one, "2026-12-30")).toEqual({ state: "second", skill: "listening", last: "2026-12-30", opens: "2027-01-13" });
    expect([checkWaits(NO_PROGRESS_LOG, "2026-12-30"), checkWaits(one, "2027-01-12"), checkWaits(one, "2027-01-13")]).toEqual([false, false, true]);
    expect(planCheck(pool, { reading: look("B1"), listening: look("B1") }, new Set(), 0, ["listening"])).toEqual(["l-1", "s-1"]);
    const both = part(one, { reading: [0, 0], listening: [8, 12] }, "2027-01-05");
    expect(checkStatus(both, "2027-01-06")).toEqual({ state: "waiting", last: "2027-01-05", opens: "2027-01-19" });
    // Nothing left to read: the first part is listening, and no part waits for reading for ever.
    expect(checkStatus(NO_PROGRESS_LOG, "2026-12-30", ["listening"])).toEqual({ state: "new", skill: "listening", parts: 1 });
    expect(checkStatus(part(NO_PROGRESS_LOG, { reading: [0, 0], listening: [8, 12] }, "2026-12-30"), "2026-12-31", ["listening"])).toMatchObject({ state: "waiting" });
    // A second part whose recordings could not play is no reason to ask for ever.
    expect(checkStatus(part(one, { reading: [0, 0], listening: [0, 0] }, "2026-12-31"), "2027-01-02")).toMatchObject({ state: "waiting" });
  });
  it("comes back after two weeks, can be begun and left, and nothing is lost when it is late", () => {
    expect(checkStatus(NO_PROGRESS_LOG, "2026-12-30")).toEqual({ state: "new", skill: "reading", parts: 2 });
    const open = openCheck(NO_PROGRESS_LOG, ["r-a"], "2026-12-30");
    expect(checkStatus(open, "2027-02-01")).toEqual({ state: "open" });
    const done = finishCheck(open, { reading: [2, 3], listening: [1, 3] }, "2026-12-30");
    expect(checkStatus(done, "2027-01-12")).toEqual({ state: "waiting", last: "2026-12-30", opens: "2027-01-13" });
    expect(checkStatus(done, "2027-03-01")).toMatchObject({ state: "due" });
    expect(finishCheck(done, { reading: [0, 0], listening: [0, 0] })).toBe(done);
  });
});
