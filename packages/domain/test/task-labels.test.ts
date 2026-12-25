import { describe, expect, it } from "vitest";
import { addDiagnostic, briefOutcomes, completeMission, blankState, examKinds, genresTried, GENRES, keyedFirstAnswers, kindReport, KIND_ANSWERS, KIND_TEXTS, levelBand, PURPOSES, readLabel, type LabelledText, type LearnerState } from "../src/index.ts";

const now = new Date("2026-12-25T10:00:00Z");
const text = (id: string, genre: string, n = 4, level = "B1", skill = "reading"): LabelledText =>
  ({ id, label: readLabel(`${skill} ${genre} inform ${level}`)!, record: { from: "questions", ids: Array.from({ length: n }, (_, i) => `${id}-q${i + 1}`) } });
/** Answers the first `right` questions of a text with the key, the rest beside it. */
const answered = (state: LearnerState, t: LabelledText, right: number, status: "scored" | "ungraded" = "scored"): LearnerState =>
  (t.record as { ids: string[] }).ids.reduce((s, id, i) => addDiagnostic(s, { skill: t.label.skill, taskId: id, status, ...(status === "scored" ? { correct: i < right } : {}), response: "x" }, now), state);
const run = (state: LearnerState, taskId: string, grammarTag: string) =>
  completeMission(state, { taskId, grammarTag, firstAnswer: "x", firstCorrect: false, secondAnswer: "", repairCorrect: null, transferText: "x" }, now);

describe("genre, purpose and difficulty of a task (E03-G02)", () => {
  it("a label has a known skill, genre, purpose and level; anything else is refused", () => {
    expect(readLabel("reading notice inform B1")).toEqual({ skill: "reading", genre: "notice", purpose: "inform", level: "B1" });
    expect(readLabel("speaking conversation ask A2.2–B1+")?.level).toBe("A2.2–B1+");
    for (const bad of ["reading poem inform B1", "reading notice sell B1", "reading notice inform C1", "maths notice inform B1", "reading notice inform", "reading notice inform B1 extra", "", null, 5]) expect(readLabel(bad)).toBeNull();
    expect([GENRES.length, PURPOSES.length]).toEqual([11, 8]);
  });
  it("a range belongs to its harder end", () => {
    expect(["A1.3", "A2.2", "A2.2–B1", "B1.2", "B1", "A2.2–B1+", "B1+", "B1+–B2", "B2.1"].map(levelBand)).toEqual(["A", "A", "B1", "B1", "B1", "B1+", "B1+", "B2", "B2"]);
  });
});

describe("which kind of text was harder: first answers with a key, only with enough of them", () => {
  const notices = [1, 2, 3, 4].map(i => text(`n${i}`, "notice")), news = [1, 2, 3, 4].map(i => text(`w${i}`, "news")), all = [...notices, ...news];

  it("names the kind that went clearly worse, and lists the kinds hardest first", () => {
    let s = blankState();
    for (const t of notices) s = answered(s, t, 4);
    for (const t of news) s = answered(s, t, 1);
    const r = kindReport(all, s, "reading");
    expect(r).toMatchObject({ texts: 8, of: 32, harder: "news", enough: true });
    expect(r.genre).toEqual([{ kind: "news", right: 4, of: 16, texts: 4 }, { kind: "notice", right: 16, of: 16, texts: 4 }]);
    expect(kindReport(all, s, "listening")).toMatchObject({ texts: 0, harder: null, enough: false });
  });
  it("a small gap or too few texts name nothing: chance is not a finding", () => {
    let close = blankState(), few = blankState();
    for (const t of notices) close = answered(close, t, 3);
    news.forEach((t, i) => { close = answered(close, t, i % 2 ? 3 : 2); });
    expect(kindReport(all, close, "reading")).toMatchObject({ harder: null, enough: true });
    for (const t of notices) few = answered(few, t, 4);
    for (const t of news.slice(0, KIND_TEXTS - 1)) few = answered(few, t, 0);
    expect(kindReport(all, few, "reading")).toMatchObject({ harder: null, enough: false });
    expect(KIND_ANSWERS).toBeGreaterThanOrEqual(12);
  });
  it("one kind alone has nothing to be compared with", () => {
    let s = blankState();
    for (const t of notices) s = answered(s, t, 0);
    expect(kindReport(all, s, "reading")).toMatchObject({ texts: 4, harder: null, enough: false });
  });
  it("an answer given with help, and a repeat of a known question, are not counted", () => {
    const helped = answered(blankState(), notices[0]!, 0, "ungraded");
    expect(kindReport(all, answered(helped, notices[0]!, 4), "reading").texts).toBe(0);
    const twice = answered(answered(blankState(), notices[0]!, 1), notices[0]!, 4);
    expect(kindReport(all, twice, "reading").genre).toEqual([{ kind: "notice", right: 1, of: 4, texts: 1 }]);
  });
  it("answers that left the recent history still count when their outcome was archived; an unknown one does not", () => {
    const got = keyedFirstAnswers({ diagnostics: [{ skill: "reading", taskId: "a", status: "scored", correct: true, response: "", completedAt: now.toISOString() }], archivedDiagnosticIds: ["a", "b", "c", "d"],
      archivedFirstDiagnostics: [{ taskId: "a", skill: "reading", outcome: "incorrect" }, { taskId: "b", skill: "reading", outcome: "correct" }, { taskId: "c", skill: "reading", outcome: "ungraded" }] });
    expect([...got]).toEqual([["a", false], ["b", true]]);
  });
  it("the same question met in a check after 7, 14 or 30 days belongs to its text", () => {
    const s = addDiagnostic(blankState(), { skill: "reading", taskId: "d14-n1-q1", status: "scored", correct: true, response: "x" }, now);
    expect(kindReport(all, s, "reading").genre).toEqual([{ kind: "notice", right: 1, of: 1, texts: 1 }]);
  });
  it("a set of several recordings counts each under its own kind; an older record without parts is left out, not guessed", () => {
    const at = (i: number, genre: string): LabelledText => ({ id: `br-x-${i}`, label: readLabel(`listening ${genre} inform B1`)!, record: { from: "briefs", set: "br-x", mode: "discover", at: i } });
    const set = [at(0, "notice"), at(1, "news"), at(2, "message")];
    const s = run(blankState(), "br-x", "br run g:2/3 d:4/6 p:3/3,1/3,2/3");
    expect(briefOutcomes("br-x", s.attempts).run?.parts).toEqual([{ right: 3, of: 3 }, { right: 1, of: 3 }, { right: 2, of: 3 }]);
    expect(kindReport(set, s, "listening").genre.map(k => [k.kind, k.right, k.of])).toEqual([["news", 1, 3], ["message", 2, 3], ["notice", 3, 3]]);
    const old = run(blankState(), "br-x", "br run g:2/3 d:4/6");
    expect(briefOutcomes("br-x", old.attempts).run).toEqual({ gist: { right: 2, of: 3 }, details: { right: 4, of: 6 } });
    expect(kindReport(set, old, "listening").texts).toBe(0);
  });
  it("a recording that was known before «Послухати двічі» is not a first answer", () => {
    const t: LabelledText = { id: "tl-x", label: readLabel("listening story tell B1")!, record: { from: "twice", set: "tl-x" } };
    expect(kindReport([t], run(blankState(), "tl-x", "tl run c:3>4/4 o:1+0/2 u:0"), "listening")).toMatchObject({ texts: 1, of: 4 });
    expect(kindReport([t], run(blankState(), "tl-x", "tl run c:3>4/4 o:1+0/2 u:0 r"), "listening").texts).toBe(0);
  });
});

describe("without a key, and in one simulation", () => {
  it("writing and speaking are counted as tried, never as right or wrong; every genre of the bank is listed", () => {
    const units = [["w1", "writing letter ask B1"], ["w2", "writing letter ask B1"], ["w10", "writing opinion argue B1"], ["s1", "speaking story tell B1"]].map(([id, raw]) => ({ id: id!, label: readLabel(raw)! }));
    const s = addDiagnostic(blankState(), { skill: "writing", taskId: "w1-transfer", status: "ungraded", response: "x" }, now);
    expect(genresTried(units, s, "writing")).toEqual([{ kind: "letter", done: 1 }, { kind: "opinion", done: 0 }]);
    expect(genresTried(units, run(s, "s1", "ta run"), "speaking")).toEqual([{ kind: "story", done: 1 }]);
  });
  it("a finished simulation is told by genre: an empty place, an unheard recording and an open question are left out", () => {
    const item = (id: string, sourceId: string, options: string[] | undefined = ["a", "b"]) => ({ id, sourceId, skill: "reading" as const, options });
    const items = [item("1", "a"), item("2", "a"), item("3", "b"), item("4", "b"), { ...item("5", "b"), options: undefined }, item("6", "none")];
    const details = [["1", "correct"], ["2", "incorrect"], ["3", "correct"], ["4", "unanswered"], ["5", "correct"], ["6", "correct"]].map(([id, status]) => ({ id: id!, status: status as "correct" }));
    const label = (id: string) => readLabel(({ a: "reading news inform B1", b: "reading notice inform B1" } as Record<string, string>)[id]);
    expect(examKinds(items, details, label, "reading")).toEqual([{ kind: "news", right: 1, of: 2, texts: 1 }, { kind: "notice", right: 1, of: 1, texts: 1 }]);
    expect(examKinds(items, details, label, "listening")).toEqual([]);
  });
});
