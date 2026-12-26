import { describe, expect, it } from "vitest";
import { createSession, examReport, finishSession, isTaskChanged, taskPinOf, pinTasks, scoreAttempt, settleTasks, taskStamp, tasksOfAttempt, tasksUnknown, type ExamItem, type ExamSession } from "../src/index.ts";

const choice = (id: string, options: string[], correct = 0, prompt = `Mitä ${id}?`): ExamItem => ({ id, skill: "reading", kind: "choice", sourceId: "t", prompt, options, correct });
const essay: ExamItem = { id: "w1", skill: "writing", kind: "text", sourceId: "w1", prompt: "Kirjoita viesti.", requiredPoints: ["aika"] };
const before = [choice("q1", ["kotona", "töissä", "koulussa"], 1), choice("q2", ["tänään", "huomenna", "ylihuomenna"], 0), essay];
/** The update turned the options of q1 round and left the rest as it was. */
const after = [choice("q1", ["koulussa", "kotona", "töissä"], 2), before[1]!, { ...essay, prompt: "Kirjoita lyhyt viesti." }];
const T0 = new Date("2026-12-25T10:00:00Z");
const running = (answers: Record<string, string>): ExamSession => ({ ...pinTasks(createSession("yki-mini-test", 0, T0, "sess-pin"), before), answers });

describe("an attempt keeps what its answers belong to (UC-09, EXAM-10)", () => {
  it("a choice whose question changed is taken out of a running attempt, never shown as another option; own texts and other choices stay", () => {
    const { session, dropped } = settleTasks(running({ q1: "1", q2: "0", w1: "Hei! Tulen huomenna." }), after);
    expect(dropped).toEqual(["q1"]);
    expect(session.answers).toEqual({ q2: "0", w1: "Hei! Tulen huomenna." });
    expect(taskPinOf(session)).toMatchObject({ dropped: ["q1"], stamps: { q1: taskStamp(after[0]!) } });
    // answered again after the update: the new choice belongs to the new question
    const again = settleTasks({ ...session, answers: { ...session.answers, q1: "2" } }, after);
    expect(again.dropped).toEqual([]);
    expect(scoreAttempt(after, finishSession({ ...session, answers: { ...session.answers, q1: "2" } }, T0)).bySkill.reading).toMatchObject({ correct: 2, objective: 2 });
  });
  it("nothing changed: the very same session comes back, so nothing is saved", () => {
    const s = running({ q1: "1" });
    expect(settleTasks(s, before).session).toBe(s);
  });
  it("a corrected key or a corrected letter in the text does not take the answer away", () => {
    const s = running({ q1: "1" });
    expect(settleTasks(s, [{ ...before[0]!, correct: 2, passage: "Korjattu teksti." }, ...before.slice(1)]).dropped).toEqual([]);
  });
  it("a finished attempt is not rewritten: the changed choice is not counted as right or wrong and has no key beside it", () => {
    const done = finishSession(running({ q1: "1", q2: "1" }), T0);
    expect(settleTasks(done, after).session).toBe(done);
    expect(isTaskChanged(done, after[0]!)).toBe(true);
    const r = scoreAttempt(after, done);
    expect(r.bySkill.reading).toEqual({ correct: 0, objective: 1, ungraded: 0, unanswered: 0, changed: 1 });
    expect(r.details[0]).toEqual({ id: "q1", skill: "reading", status: "changed" });
    const part = examReport(after, done, r.details, {}).parts.find(p => p.skill === "reading")!;
    expect([part.points, part.of, part.changed, part.empty]).toEqual([0, 1, 1, 0]);
    expect(scoreAttempt(before, done).bySkill.reading).toEqual({ correct: 1, objective: 2, ungraded: 0, unanswered: 0 });   // that day's points
  });
  it("an attempt from before the stamps: nothing is taken out and the app says it cannot know, also after it has been stamped", () => {
    const { tasks: _, ...old } = running({ q1: "1" });
    expect(tasksUnknown(old, after)).toBe(true);
    const { session, dropped } = settleTasks(old, after);
    expect([dropped, session.answers]).toEqual([[], { q1: "1" }]);
    expect(tasksUnknown(finishSession(session, T0), after)).toBe(true);
    expect(tasksUnknown(settleTasks({ ...old, answers: { w1: "Hei!" } }, after).session, after)).toBe(false);   // no choice, nothing to doubt
  });
  it("a shorter set never leaves the attempt past its last task; damaged stamps count as none", () => {
    expect(settleTasks({ ...running({}), index: 2 }, before.slice(0, 2)).session.index).toBe(1);
    expect(taskPinOf({ ...running({}), tasks: "x" as never })).toBeNull();
    expect(taskPinOf({ ...running({}), tasks: { stamps: { q1: 7, q2: "zz" } } as never })).toEqual({ stamps: {} });
  });
  it("a set that grew during a pause: the attempt keeps the tasks it began with, stands on the same task and saves nothing (EXAM-10)", () => {
    const added = choice("q0", ["a", "b"]), later = { ...essay, id: "w2", sourceId: "w2" };
    const grown = [added, ...before, later];                                       // one task before the place, one after it
    const s = { ...running({ q1: "1" }), index: 2 };                               // on the writing task
    const own = tasksOfAttempt(s, grown);
    expect(own.map(i => i.id)).toEqual(["q1", "q2", "w1"]);
    expect(settleTasks(s, [...own]).session).toBe(s);                              // nothing to save, nothing moved
    expect(own[s.index]!.id).toBe("w1");
    expect(grown[s.index]!.id).toBe("q2");                                         // by the number alone it would have been another task
    const done = finishSession(s, T0);
    expect(scoreAttempt([...tasksOfAttempt(done, grown)], done).bySkill.reading).toMatchObject({ correct: 1, unanswered: 1 });   // q2 only
    expect(scoreAttempt(grown, done).bySkill.reading).toMatchObject({ unanswered: 2 });           // with the added q0 it would have been two
  });
  it("an attempt without stamps takes the tasks as they are; when none of its tasks is left, also", () => {
    const { tasks: _none, ...bare } = running({});
    expect(tasksOfAttempt(bare as ExamSession, after)).toBe(after);
    expect(tasksOfAttempt(running({}), [choice("z1", ["a", "b"])])).toHaveLength(1);
  });
  it("a task taken out before the place: the attempt moves with the task it stood on; when that one is gone, to the next one left", () => {
    expect(settleTasks({ ...running({}), index: 2 }, before.slice(1)).session.index).toBe(1);        // still on w1
    expect(settleTasks({ ...running({}), index: 1 }, [before[0]!, before[2]!]).session.index).toBe(1); // q2 is gone: on to w1
    expect(settleTasks({ ...running({}), index: 2 }, before.slice(0, 2)).session.index).toBe(1);      // the last one is gone: the one before it
  });
  it("the stamp tells nothing about the key", () => {
    expect(taskStamp({ ...before[0]!, correct: 0 } as ExamItem)).toBe(taskStamp({ ...before[0]!, correct: 2 } as ExamItem));
  });
});
