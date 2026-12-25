import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blankState, GrammarCheckError, grammarCheckReducer, grammarCheckResults, grammarOutcome, grammarRetentionQueue, readState, recordGrammarCheck, startGrammarCheck,
  validateGrammarCheckBank, type GrammarCheckBank, type GrammarCheckItem, type GrammarFamily, type LearnerState, type MissionAttempt } from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const bank: GrammarCheckBank = { version: "test", items: read("learning/exercises/b1/held-out/grammar-checks-v1.json").items as GrammarCheckItem[] };
const cloze = read("learning/exercises/b1/grammar/contextual-cloze.json").exercises as { id: string; grammar_tag: string }[];
const practice = cloze.map(e => ({ id: e.id, tag: e.grammar_tag }));
const families: GrammarFamily[] = [...new Set(bank.items.map(i => i.family))].map(id => ({ id, tags: [...new Set(bank.items.filter(i => i.family === id).map(i => i.grammar_tag))] }));
const location = cloze.filter(e => ["inessiivi", "elatiivi", "illatiivi"].includes(e.grammar_tag)).map(e => e.id);
const at = (day: string) => new Date(`${day}T10:00:00+02:00`);
const attempt = (taskId: string, day: string): MissionAttempt => ({ taskId, grammarTag: "x", firstAnswer: "a", firstCorrect: false, secondAnswer: "", repairCorrect: null,
  transferText: "", transferScoring: "ungraded", skill: "grammar", completedAt: at(day).toISOString() });
const practised = (...days: string[]): LearnerState => ({ ...blankState(), attempts: days.map((d, i) => attempt(location[i]!, d)) });
const queue = (s: LearnerState, day: string) => grammarRetentionQueue(s, bank, families, practice, at(day)).find(q => q.family === "location")!;
function take(s: LearnerState, day: string, answer: (i: GrammarCheckItem, n: number) => string | null = i => i.answer_fi) {
  const due = queue(s, day).due!;
  let run = startGrammarCheck("location", due.day);
  due.items.forEach((i, n) => { const v = answer(i, n); run = grammarCheckReducer(run, due.items, v === null ? { type: "DONT_KNOW", itemId: i.id } : { type: "ANSWER", itemId: i.id, value: v }); });
  return { run, next: recordGrammarCheck(s, bank, families, practice, run, at(day)) };
}

describe("grammar checks on withheld sentences (QL-04, R8-09)", () => {
  it("the bank asks six sentences per family on day 14 and on day 30, the same forms on both days", () => {
    expect(validateGrammarCheckBank(bank, families)).toEqual([]);
    expect(families).toHaveLength(5);
    const broken = { ...bank, items: bank.items.map((i, n) => n === 0 ? { ...i, accepted_alternatives_fi: [i.answer_fi] } : i).slice(0, -1) };
    expect(validateGrammarCheckBank(broken, families)).toEqual([expect.stringContaining("the same form stands twice"), expect.stringContaining("needs 6 sentences")]);
  });
  it("the count starts when three different tasks of the family were answered; one task done three times is no start", () => {
    expect(queue(practised("2026-11-01", "2026-11-02"), "2026-12-20").anchorDate).toBeNull();
    const same = { ...blankState(), attempts: ["2026-11-01", "2026-11-02", "2026-11-03"].map(d => attempt(location[0]!, d)) };
    expect(queue(same, "2026-12-20").anchorDate).toBeNull();
    const s = practised("2026-11-01", "2026-11-02", "2026-11-05");
    expect(queue(s, "2026-11-18")).toMatchObject({ anchorDate: "2026-11-05", ageDays: 13, due: null, nextDay: 14 });
    expect(queue(s, "2026-11-19").due).toMatchObject({ day: 14 });
    expect(queue(s, "2026-11-19").due!.items.every(i => i.day === 14 && i.family === "location")).toBe(true);
  });
  it("a missed day-14 window is reported missed on day 30 and never passed afterwards; day 30 brings other sentences", () => {
    const s = practised("2026-11-01", "2026-11-01", "2026-11-01"), first = queue(s, "2026-11-15").due!.items.map(i => i.id);
    const later = queue(s, "2026-12-01");
    expect(later).toMatchObject({ missed: [14], completed: [], nextDay: null, due: { day: 30 } });
    expect(later.due!.items.some(i => first.includes(i.id))).toBe(false);
    const { next } = take(s, "2026-12-01");
    expect(queue(next, "2026-12-02")).toMatchObject({ due: null, completed: [30], missed: [14] });
  });
  it("first answers only: a sentence is answered once and in order; an empty answer is refused, «I don't know» is kept as one", () => {
    const items = queue(practised("2026-11-01", "2026-11-01", "2026-11-01"), "2026-11-15").due!.items, s0 = startGrammarCheck("location", 14);
    expect(() => grammarCheckReducer(s0, items, { type: "ANSWER", itemId: items[0]!.id, value: "  " })).toThrow(GrammarCheckError);
    expect(() => grammarCheckReducer(s0, items, { type: "ANSWER", itemId: items[1]!.id, value: "x" })).toThrow(/not allowed/);
    const s1 = grammarCheckReducer(s0, items, { type: "DONT_KNOW", itemId: items[0]!.id });
    expect(s1).toMatchObject({ index: 1, phase: "answer", answers: { [items[0]!.id]: "" } });
    expect(() => grammarCheckReducer(s1, items, { type: "ANSWER", itemId: items[0]!.id, value: "x" })).toThrow(/not allowed/);
  });
  it("saved once, with the six answers and their count; early, repeated and unfinished checks are refused; the V1 reader keeps the record", () => {
    const s = practised("2026-11-01", "2026-11-01", "2026-11-01");
    const { next, run } = take(s, "2026-11-17", (i, n) => n === 0 ? null : n === 1 ? "väärin | kaksi" : i.answer_fi.toUpperCase());
    expect(next.retention).toHaveLength(1);
    expect(next.retention[0]).toMatchObject({ taskId: "grammar-location", day: 14, status: "ungraded", independent: true, actualAgeDays: 16, lateByDays: 2 });
    expect(next.retention[0]!.response).toMatch(/^4\/6 first answers correct \| hold-g-location-14-1= \| hold-g-location-14-2=väärin kaksi \| /);
    expect(grammarCheckResults(next, families)).toEqual([expect.objectContaining({ family: "location", day: 14, correct: 4, of: 6 })]);
    expect(next.diagnostics).toEqual([]);                                              // no skill score is made from it
    expect(() => recordGrammarCheck(next, bank, families, practice, run, at("2026-11-17"))).toThrow(/not due/);
    expect(() => recordGrammarCheck(s, bank, families, practice, run, at("2026-11-10"))).toThrow(/not due/);
    expect(() => recordGrammarCheck(s, bank, families, practice, startGrammarCheck("location", 14), at("2026-11-17"))).toThrow(GrammarCheckError);
    expect(readState(JSON.stringify(next)).state.retention).toEqual(next.retention);
  });
  it("the day the count started survives in the finished check when old missions leave the bounded history", () => {
    const { next } = take(practised("2026-11-01", "2026-11-01", "2026-11-01"), "2026-11-16");
    expect(queue({ ...next, attempts: [] }, "2026-12-01")).toMatchObject({ anchorDate: "2026-11-01", completed: [14], due: { day: 30 } });
  });
  it("names what a wrong answer is: a spoken form, missing dots, another form, or not known; accepted forms are right", () => {
    const by = (f: (i: GrammarCheckItem) => boolean) => bank.items.find(f)!;
    const alt = by(i => i.accepted_alternatives_fi!.length > 0), spoken = by(i => (i.spoken_forms_fi ?? []).length > 0), dots = by(i => /[äö]/u.test(i.answer_fi));
    expect(grammarOutcome(alt, alt.accepted_alternatives_fi![0]!)).toBe("correct");
    expect(grammarOutcome(spoken, spoken.spoken_forms_fi![0]!)).toBe("spoken");
    expect(grammarOutcome(dots, dots.answer_fi.replace(/ä/gu, "a").replace(/ö/gu, "o"))).toBe("dots");
    expect(grammarOutcome(alt, "kissa")).toBe("other");
    expect(grammarOutcome(alt, "")).toBe("unknown");
  });
});
