import assert from "node:assert/strict";
import { test } from "vitest";
import { backFrom, createSession, examInstructions, examReport, finishSession, ownMarksOf, ownPoints, partVolume, questionFocus, resolveExamRules, scoreAttempt, simulationChoices,
  simulationMinutes, speakingWindows, startPartClock, validPracticeChoices, withOwnMark, writeAnswer, type ExamItem, type ExamSession, type OwnMarks } from "../src/index.ts";

const START = "2026-12-23T10:00:00.000Z";
const at = (min: number) => new Date(Date.parse(START) + min * 60_000);
const choice = (id: string, prompt: string, skill: "reading" | "listening" = "reading"): ExamItem =>
  ({ id, skill, kind: "choice", sourceId: `${skill}-1`, prompt, options: ["a", "b", "c"], correct: 0, ...(skill === "reading" ? { passage: "yksi kaksi kolme" } : {}) });
const ITEMS: ExamItem[] = [
  choice("r1", "Miksi vanhat koivut kaadettiin?"), choice("r2", "Miksi juna on myöhässä?"), choice("r3", "Milloin kurssille pitää ilmoittautua?"),
  { id: "r4", skill: "reading", kind: "boolean", sourceId: "reading-1", prompt: "Laboratorio on uudessa talossa.", options: ["Oikein", "Väärin"], correct: "true" },
  { id: "r5", skill: "reading", kind: "text", sourceId: "reading-1", prompt: "Missä voi kuivata pyykkiä?" },
  choice("l1", "Mitä pihalle tulee?", "listening"),
  { id: "w1", skill: "writing", kind: "text", sourceId: "w1", prompt: "Kirjoita viesti.", requiredPoints: ["syy", "ehdotus", "kysymys"] },
  { id: "w2", skill: "writing", kind: "text", sourceId: "w2", prompt: "Kirjoita mielipide.", requiredPoints: ["mielipide", "perustelu"] },
  { id: "s1", skill: "speaking", kind: "text", sourceId: "s1", prompt: "Kerro retkestä." },
];
const session = (answers: Record<string, string>, extra: Partial<ExamSession> = {}): ExamSession => {
  let s = createSession("yki-large-2", 0, new Date(START), "sess-report");
  for (const [k, v] of Object.entries(answers)) s = writeAnswer(s, k, v, at(1));
  return { ...finishSession(s, at(60)), ...extra };
};
const report = (s: ExamSession, own: OwnMarks = {}, minutes = {}) => examReport(ITEMS, s, scoreAttempt(ITEMS, s).details, own, minutes);
const part = (r: ReturnType<typeof report>, skill: string) => r.parts.find(p => p.skill === skill)!;

test("points per part: only questions with a key count, a missing answer is a lost point, writing and speaking have none; nothing before the finish, no level or percentage", () => {
  const s = session({ r1: "0", r2: "1", r3: "0", r5: "Pihalla.", l1: "0", w1: "Hei!", s1: "Olin metsässä." });
  const r = report(s);
  assert.deepEqual([part(r, "reading").points, part(r, "reading").of, part(r, "reading").empty], [2, 4, 1]);   // r4 left empty
  assert.deepEqual([part(r, "listening").points, part(r, "listening").of], [1, 1]);
  assert.deepEqual([part(r, "writing").points, part(r, "writing").of, part(r, "writing").empty], [0, 0, 1]);
  assert.throws(() => examReport(ITEMS, { ...s, finishedAt: null }, [], {}), /before finishing/);
  assert.ok(!/level|percent|taso|рівень|%/i.test(JSON.stringify(r)));
});

test("a recording that never sounded on the device is left out of the points and is no weak spot", () => {
  const r = report(session({ l1: "1" }, { audio: { "listening-1": "failed" } }));
  assert.deepEqual([part(r, "listening").of, part(r, "listening").unheard], [0, 1]);
  assert.ok(!r.weak.some(w => w.skill === "listening"));
});

test("weak spots are kinds of question, the most missed first; the own marks add open answers, the task's points and the part's own look", () => {
  assert.deepEqual(["Miksi hän soittaa?", "Kuinka pitkä kävely riittää?", "Mitä mieltä kirjoittaja on?", "Miksi kielto ei kirjoittajan mielestä riitä?", "Miten aika varataan?"]
    .map(prompt => questionFocus({ kind: "choice", prompt })), ["reason", "detail", "opinion", "opinion", "content"]);
  assert.equal(questionFocus({ kind: "boolean", prompt: "Miksi" }), "statement");
  const s = session({ r1: "1", r2: "2", r3: "0", r4: "true", r5: "En tiedä.", l1: "0", w1: "Hei!", w2: "Minusta…", s1: "Olin metsässä." });
  assert.deepEqual(report(s).weak, [{ skill: "reading", focus: "reason", missed: 2, of: 2 }]);               // not yet looked at is not a miss
  const own = { r5: [false], w1: [true, false, false], w2: [true, true], writing: [false, null, null], s1: [true] };
  const r = report(s, own);
  assert.deepEqual(r.weak.map(w => [w.skill, w.focus, w.missed, w.of]), [["reading", "reason", 2, 2], ["writing", "points", 2, 5], ["writing", "linked", 1, 1], ["reading", "detail", 1, 2]]);
  assert.deepEqual(part(r, "writing").own, { yes: 3, of: 5, left: 0 });
  assert.deepEqual(part(report(s), "writing").own, { yes: 0, of: 5, left: 5 });
});

test("at most three things to do: first the tasks left empty, then the largest weak spot of each part, then the rest", () => {
  const s = session({ r1: "1", r2: "2", l1: "1", w1: "Hei!", w2: "Minusta…", s1: "Olin metsässä." });
  const r = report(s, { w1: [true, false, true] });
  assert.deepEqual(r.moves.map(m => [m.kind, m.skill]), [["empty", "reading"], ["focus", "listening"], ["focus", "writing"]]);
  assert.deepEqual(r.weak.map(w => [w.skill, w.focus]), [["reading", "reason"], ["listening", "content"], ["writing", "points"]]);
  const none = report(session({}));                                            // everything left empty: no kind of question is blamed, the parts with most of it are named
  assert.deepEqual([none.weak, none.moves.map(m => [m.kind, m.skill, (m as { count: number }).count])], [[], [["empty", "reading", 5], ["empty", "writing", 2], ["empty", "listening", 1]]]);
  const clean = report(session({ r1: "0", r2: "0", r3: "0", r4: "true", r5: "Pihalla.", l1: "0", w1: "a", w2: "b", s1: "c" }));
  assert.deepEqual([clean.weak, clean.moves], [[], []]);
});

test("the used part of a part's own time ends when the next part starts; a part that ran out is named", () => {
  let s = createSession("yki-large-2", 0, new Date(START), "sess-time", null, simulationChoices({ reading: 30, listening: 20 }));
  s = startPartClock(s, "reading", at(0)); s = startPartClock(s, "listening", at(24.5));
  s = finishSession(s, at(60));
  const r = report(s, {}, { reading: 30, listening: 20 });
  assert.deepEqual([part(r, "reading").usedMinutes, part(r, "listening").usedMinutes, part(r, "writing").usedMinutes], [25, 20, null]);
  assert.equal((r.moves[0] as { outOfTime: boolean }).outOfTime, false);                       // most empty tasks are in reading: there was time left
});

test("own marks: one per point of the task, damaged stored marks are dropped, a changed task starts again", () => {
  assert.deepEqual(ITEMS.map(ownPoints), [0, 0, 0, 0, 1, 0, 3, 2, 1]);
  let m = withOwnMark({}, "w1", 3, 1, true);
  assert.deepEqual(m, { w1: [null, true, null] });
  m = withOwnMark(m, "w1", 3, 0, false);
  assert.deepEqual(m.w1, [false, true, null]);
  assert.deepEqual(withOwnMark(m, "w1", 2, 0, true).w1, [true, null]);
  assert.throws(() => withOwnMark(m, "w1", 3, 3, true));
  assert.deepEqual(ownMarksOf({ a: [true], "b b": [true], c: "yes", d: [1], e: [] }), { a: [true] });
  assert.deepEqual(ownMarksOf(null), {});
});

test("the ready formats: times follow the size of the part and are ones the simulator offers; each recording twice, parts close, no way back in speaking", () => {
  assert.deepEqual([simulationMinutes("reading", { tasks: 12, words: 444, audioSeconds: 0, speakSeconds: 0 }), simulationMinutes("listening", { tasks: 13, words: 0, audioSeconds: 267, speakSeconds: 0 }),
    simulationMinutes("writing", { tasks: 3, words: 0, audioSeconds: 0, speakSeconds: 0 }), simulationMinutes("speaking", { tasks: 12, words: 0, audioSeconds: 0, speakSeconds: 690 })], [30, 20, 45, 20]);
  assert.equal(simulationMinutes("reading", { tasks: 28, words: 1250, audioSeconds: 0, speakSeconds: 0 }), 60);                // never more than an hour for a part
  assert.deepEqual(partVolume(ITEMS, "reading", () => null), { tasks: 5, words: 3, audioSeconds: 0, speakSeconds: 0 });            // one text, counted once
  assert.deepEqual(partVolume(ITEMS, "listening", () => 80), { tasks: 1, words: 0, audioSeconds: 80, speakSeconds: 0 });
  const c = simulationChoices({ reading: 30 }), rules = resolveExamRules(null, c);
  assert.ok(validPracticeChoices(c) && validPracticeChoices(simulationChoices(null)));
  assert.ok(!validPracticeChoices({ ...c, speakingForward: "yes" }));
  assert.deepEqual([rules.playsAllowed, rules.sectionLock, rules.speakingForward, rules.backAllowed], [2, true, true, true]);
  assert.deepEqual([backFrom(rules, "speaking"), backFrom(rules, "writing")], [false, true]);
  assert.ok(rules.rules.every(r => r.status === "practice"));                                                    // chosen conditions are never shown as confirmed
  const say = (items: ExamItem[]) => examInstructions({ items, rules, minutes: 0, windows: speakingWindows(null) });
  assert.ok(say(ITEMS).parts.find(p => p.skill === "speaking")!.lines.some(l => l.id === "speaking-forward"));
  assert.equal(say(ITEMS.slice(-1)).general.find(l => l.id === "back")!.fi, "Et voi palata edellisiin tehtäviin.");
});
