import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { advanceExamTask, blankState, completeExamTask, createExamTask, discoveryStatus, examTaskDraft, examTaskMissionResult, examTaskOutcomes, examTaskResult, ownSentences, plusLocalDays, reasonOrder, restoreExamTaskDraft, taskPoints, validateExamTaskSet,
  type ExamTask, type ExamTaskEvent, type ExamTaskInput, type ExamTaskMode, type ExamTaskSession, type ExamTaskSet, type ExamTaskSkill } from "../src/index.ts";

const task = (id: string): ExamTask => ({ id, title_uk: "Завдання", parts: [{ fi: "Ystäväsi tulee luoksesi." }, { fi: "Vastaa hänelle.", neutral: true }, { fi: "Kerro, miten hän pääsee perille.", point_uk: "поясни дорогу" },
  { fi: "Mitä otan mukaan?", point_uk: "порадь, що взяти", letter: true }, { fi: "Mitä me teemme?", point_uk: "розкажи про плани", letter: true }, { fi: "Nähdään!", letter: true }],
  to: { options_uk: ["подрузі", "установі", "усім"], answer: 0, why_uk: "Вона подруга." }, words: [{ fi: "perille", uk: "до місця" }], model_fi: "Hei! Tule bussilla. Ota takki. Käymme uimassa." });
const setOf = (skill: ExamTaskSkill): ExamTaskSet => { const id = skill === "writing" ? "yt-w-koe" : "yt-s-koe"; return { id, skill, kind: "reply", level: "B1", place: "travel", title_uk: "Відповідь", task: task(`${id}-1`),
  compare: { weaker_fi: "Hei! Tule vain.", reasons: [{ uk: "А", right: true, why_uk: "1" }, { uk: "Б", right: false, why_uk: "2" }, { uk: "В", right: true, why_uk: "3" }, { uk: "Г", right: false, why_uk: "4" }],
    take: [{ fi: "Tule bussilla.", uk: "дорога" }, { fi: "Ota takki.", uk: "порада" }, { fi: "Käymme uimassa.", uk: "план" }] }, delayed_check: { task: task(`${id}-2`) } }; };
const set = setOf("writing"), day = new Date("2026-12-07T09:00:00"), own = "Hei! Tule bussilla. Ota takki.";
const READ: ExamTaskEvent = { type: "READ", marked: [2, 3, 4], to: 0 };
const run = (events: ExamTaskEvent[], mode: ExamTaskMode = "discover", of = set): ExamTaskSession => events.reduce((s, e) => advanceExamTask(s, of, e), createExamTask(of, mode));
const upTo: ExamTaskEvent[] = [READ, { type: "CONTINUE" }, { type: "ANSWER", text: own }, { type: "COVER", at: [1, 2, -1] }];
const whole: ExamTaskEvent[] = [...upTo, { type: "ADD", text: `${own} Käymme saunassa.` }, { type: "COVER", at: [0, 0, 3] }, { type: "WEAK", reasons: [2, 0] }, { type: "TAKE", which: 1 }, { type: "AGAIN", text: "Uusi teksti." }];
const input: ExamTaskInput = { marked: [], to: null, text: "", at: [], reasons: [], take: null };

describe("«Від завдання до тексту» (LEARN-11, yki-constructive-alignment, writing-revision, prompted-self-repair)", () => {
  it("the task is read before anything is shown: found places, marks too many and the addressee are kept apart; a neutral place counts neither way", () => {
    const s = run([{ type: "READ", marked: [5, 1, 2], to: 1 }]);
    expect([s.phase, s.read]).toEqual(["key", { marked: [1, 2, 5], to: 1 }]);
    expect(examTaskResult(s, set).read).toEqual({ found: 1, of: 3, extra: 1, to: false });
    expect(taskPoints(set.task).map(p => p.part)).toEqual([2, 3, 4]);
    for (const bad of [{ type: "READ", marked: [], to: 0 }, { type: "READ", marked: [2, 2], to: 0 }, { type: "READ", marked: [9], to: 0 }, { type: "READ", marked: [2], to: 3 }, { type: "ANSWER", text: "x" }] as ExamTaskEvent[]) expect(() => run([bad])).toThrow();
    expect(() => advanceExamTask(s, set, READ)).toThrow();                                              // the first reading never changes
  });

  it("every asked thing is looked for in the own text; what is missing can be added once, and the first look stays", () => {
    const s = run(upTo);
    expect([s.phase, s.cover]).toEqual(["add", [1, 2, -1]]);
    const second = run(whole.slice(0, 6));
    expect([second.phase, second.cover, second.coverAgain, second.own!.text]).toEqual(["weak", [1, 2, -1], [null, null, 3], own]);
    expect(examTaskResult(second, set).covered).toEqual({ first: 2, last: 3, of: 3 });
    expect(run([...upTo, { type: "SKIP" }]).phase).toBe("weak");
    expect(run([...upTo.slice(0, 3), { type: "COVER", at: [0, 1, 2] }]).phase).toBe("weak");             // nothing missing: no extra step
    for (const at of [[0, 1], [0, 1, 3], [0, 1, -2]]) expect(() => run([...upTo.slice(0, 3), { type: "COVER", at }])).toThrow();
    expect(() => run([READ, { type: "CONTINUE" }, { type: "ANSWER", text: "  " }])).toThrow();
    expect(() => run([READ, { type: "CONTINUE" }, { type: "ANSWER", aloud: true }])).toThrow();          // a writing task is written
  });

  it("a weaker text is judged before the stronger one, one thing is taken, and the own text is revised; the check has none of it", () => {
    const s = run(whole);
    expect([s.phase, s.weak, s.take, s.again!.text, examTaskResult(s, set).weak]).toEqual(["done", [0, 2], 1, "Uusi teksti.", 2]);
    expect(() => run([...whole.slice(0, 6), { type: "WEAK", reasons: [0] }])).toThrow();
    expect(run([...whole.slice(0, 8), { type: "SKIP" }]).again).toBeNull();
    const c = run([READ, { type: "ANSWER", text: own }], "check");
    expect(c.phase).toBe("cover");
    expect(run([READ, { type: "ANSWER", text: own }, { type: "COVER", at: [0, 1, 2] }, { type: "CONTINUE" }], "check").phase).toBe("done");
    expect(run([READ, { type: "ANSWER", text: own }, { type: "COVER", at: [0, 1, -1] }, { type: "SKIP" }], "check").phase).toBe("model");
  });

  it("an answer said aloud is looked at by ear: said or not, with no sentences to point at", () => {
    const speak = setOf("speaking");
    const s = run([READ, { type: "CONTINUE" }, { type: "ANSWER", aloud: true }, { type: "COVER", at: [0, -1, 0] }, { type: "SKIP" }], "discover", speak);
    expect([s.phase, examTaskResult(s, speak).covered]).toEqual(["weak", { first: 2, last: 2, of: 3 }]);
    expect(() => run([READ, { type: "CONTINUE" }, { type: "ANSWER", aloud: true }, { type: "COVER", at: [1, 0, 0] }], "discover", speak)).toThrow();
  });

  it("sentences to point at: a line break ends one, a clock time, a date or an abbreviation does not", () => {
    expect(ownSentences("Hei Oona!\n\nTulen klo 17.30. Nähdään esim. torilla!  Sopiiko?\nT. Sasha")).toEqual(["Hei Oona!", "Tulen klo 17.30.", "Nähdään esim. torilla!", "Sopiiko?", "T. Sasha"]);
    expect(ownSentences("Juhlat ovat 14. maaliskuuta. Tervetuloa")).toEqual(["Juhlat ovat 14. maaliskuuta.", "Tervetuloa"]);
    expect(ownSentences("Tulen kello 18. Nähdään sitten")).toEqual(["Tulen kello 18.", "Nähdään sitten"]);
    expect(ownSentences(" \n ")).toEqual([]);
  });

  it("a saved run is one mission and one ungraded text; another task opens after seven days, and its result is kept apart", () => {
    const state = completeExamTask(blankState(), run(whole), set, day);
    expect(state.attempts[0]).toMatchObject({ taskId: set.id, grammarTag: "yt run r:3/3+0 a:1 c:2/3/3", firstCorrect: true, repairCorrect: null });
    expect(state.diagnostics[0]).toMatchObject({ skill: "writing", taskId: "yt-w-koe-1", status: "ungraded", response: own });
    expect([state.cards[set.id]!.due, discoveryStatus(set, state, "2026-12-08").state]).toEqual([plusLocalDays(day, 7), "waiting"]);
    const helped = completeExamTask(blankState(), run(whole.map(e => e.type === "ANSWER" ? { ...e, words: true } : e)), set, day);   // Finnish words of the own dictionary were open
    expect(helped.diagnostics.at(-1)!.response).toMatch(/^\[own text, own dictionary words shown\] /);
    expect(state.diagnostics.at(-1)!.response).not.toContain("dictionary");
    const later = completeExamTask(state, run([{ type: "READ", marked: [0, 2], to: 0 }, { type: "ANSWER", text: "Moi!" }, { type: "COVER", at: [0, -1, -1] }, { type: "SKIP" }, { type: "CONTINUE" }], "check"), set, new Date("2026-12-14T09:00:00"));
    expect(discoveryStatus(set, later, "2026-12-14")).toMatchObject({ state: "waiting", again: true });
    expect(examTaskOutcomes(set.id, later.attempts)).toEqual({ run: { read: { found: 3, of: 3, extra: 0, to: true }, covered: { first: 2, last: 3, of: 3 }, weak: null },
      check: { read: { found: 1, of: 3, extra: 1, to: true }, covered: { first: 1, last: 1, of: 3 }, weak: null } });
    expect(() => examTaskMissionResult(run(upTo), set)).toThrow();
    expect(() => completeExamTask(blankState(), whole.reduce((s, e) => advanceExamTask(s, set, e), createExamTask(set, "discover", { reviewerPreview: true })), set, day)).toThrow(/preview/);
  });

  it("an unfinished run comes back at the same place with its open text, and never on top of a run already saved", () => {
    expect(examTaskDraft(set, "discover", 0, [], input)).toBeNull();
    expect(examTaskDraft(set, "discover", 0, [], { ...input, marked: [2] })).not.toBeNull();
    const d = examTaskDraft(set, "discover", 0, upTo, { ...input, text: "Hei! Jatkan tätä" }, day)!;
    const back = restoreExamTaskDraft(JSON.parse(JSON.stringify(d)), set, blankState(), "2026-12-07")!;
    expect([back.session.phase, back.session.cover, back.draft.input.text]).toEqual(["add", [1, 2, -1], "Hei! Jatkan tätä"]);
    const saved = completeExamTask(blankState(), run(whole), set, day);
    expect(restoreExamTaskDraft(d, set, saved, "2026-12-07")).toBeNull();
    for (const bad of [null, { ...d, setId: "x" }, { ...d, input: { ...d.input, at: [-5] } }, { ...d, events: [{ type: "TAKE", which: 0 }] }, { ...d, reviews: 1 }]) expect(restoreExamTaskDraft(bad, set, blankState(), "2026-12-07")).toBeNull();
  });

  it("the four reasons are shown in a fixed order of their own: the right ones stand in every place, and not always side by side", () => {
    const right = ["writing", "speaking"].flatMap(skill => (JSON.parse(readFileSync(new URL(`../../../learning/exercises/b1/exam-prep/${skill}-tasks-v1.json`, import.meta.url), "utf8")) as { sets: ExamTaskSet[] }).sets).map(s => {
      const order = reasonOrder(s);
      expect([...order].sort()).toEqual([0, 1, 2, 3]);
      expect(reasonOrder(s)).toEqual(order);
      return order.flatMap((i, at) => s.compare.reasons[i]!.right ? [at] : []).join();
    });
    for (const at of [0, 1, 2, 3]) expect(right.filter(r => r.includes(String(at))).length / right.length, `place ${at}`).toBeGreaterThan(0.35);
    expect(new Set(right).size, "every pair of places occurs").toBe(6);
    expect(Math.max(...[...new Set(right)].map(r => right.filter(x => x === r).length)) / right.length).toBeLessThan(0.35);
  });

  it("the bank: every set is valid, and a broken one is refused", () => {
    const bank = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/exam-prep/writing-tasks-v1.json", import.meta.url), "utf8")) as { sets: ExamTaskSet[] };
    expect(bank.sets.filter(s => !validateExamTaskSet(s)).map(s => s.id)).toEqual([]);
    expect(bank.sets).toHaveLength(32);
    const broken = (f: (s: ExamTaskSet) => void) => { const s = structuredClone(set); f(s); return validateExamTaskSet(s); };
    expect(broken(() => {})).toBe(true);
    for (const f of [(s: ExamTaskSet) => { s.compare.reasons[1]!.right = true; }, (s: ExamTaskSet) => { s.compare.take[0]!.fi = "Ei tekstissä."; }, (s: ExamTaskSet) => { s.task.parts[2]!.neutral = true; },
      (s: ExamTaskSet) => { delete s.task.parts[2]!.point_uk; }, (s: ExamTaskSet) => { s.task.parts[0]!.fi = "Твоя подруга"; }, (s: ExamTaskSet) => { s.task.to.answer = 3; }, (s: ExamTaskSet) => { s.id = "yt-s-koe"; },
      (s: ExamTaskSet) => { s.compare.checks_uk = ["Чи є причина?"]; }, (s: ExamTaskSet) => { s.compare.complete = false as unknown as true; }]) expect(broken(f)).toBe(false);
    expect(broken(s => { s.compare.complete = true; s.compare.checks_uk = ["Чи є причина?", "Чи є приклад?", "Чи є інший бік?"]; })).toBe(true);
  });
});
