import { describe, expect, it } from "vitest";
import { advanceExamTask, blankState, completeExamTask, createExamTask, ownSentences, plusLocalDays, taskPoints, type ExamTask, type ExamTaskEvent, type ExamTaskSet } from "@hospodar/domain";
import { examBank } from "./exam.ts";
import { basicWritingTasks, harderWritingTasks, TASK_KINDS, writingTaskNext, writingTasks, writingTasksAll } from "./examTasks.ts";
import { places } from "./places.ts";
import { showsDraft } from "./release.ts";
import { clinicItems } from "./writingClinic.ts";

const both = (s: ExamTaskSet): ExamTask[] => [s.task, s.delayed_check.task];
const instruction = (t: ExamTask) => t.parts.map(p => p.fi).join(" ");
const wordCount = (s: string) => s.match(/[\p{L}\p{N}]+/gu)!.length;
const run = (s: ExamTaskSet) => ([{ type: "READ", marked: taskPoints(s.task).map(p => p.part), to: s.task.to.answer }, { type: "CONTINUE" }, { type: "ANSWER", text: "Hei!" }, { type: "COVER", at: taskPoints(s.task).map(() => 0) },
  { type: "WEAK", reasons: [0, 1] }, { type: "TAKE", which: 0 }, { type: "SKIP" }] as ExamTaskEvent[]).reduce((x, e) => advanceExamTask(x, s, e), createExamTask(s, "discover"));

describe("«Від завдання до тексту» in the app (LEARN-11, yki-constructive-alignment, writing-revision)", () => {
  it("twenty proofread sets at B1 and twelve at B2.1: five and three of each kind, and every life theme, at both levels", () => {
    expect(writingTasks.length).toBe(writingTasksAll.length);
    expect(writingTasks).toEqual([...basicWritingTasks, ...harderWritingTasks]);                          // the harder ones come after the others
    for (const level of [basicWritingTasks, harderWritingTasks]) {
      for (const k of TASK_KINDS) expect(level.filter(s => s.kind === k.kind), k.kind).toHaveLength(level === basicWritingTasks ? 5 : 3);
      expect([...new Set(level.map(s => s.place))].sort()).toEqual(places.map(p => p.id).sort());
    }
    expect(basicWritingTasks.every(s => s.level === "B1")).toBe(true);
    for (const s of writingTasks) expect(showsDraft(s.id), s.id).toBe(false);
  });

  it("no instruction repeats a rehearsal or the writing workshop word for word, and none asks for a rehearsal's topic", () => {
    const known = `${JSON.stringify(examBank)} ${JSON.stringify(clinicItems)}`;
    for (const t of writingTasks.flatMap(both)) {
      for (const p of t.parts) if (p.fi.split(/\s+/).length > 4) expect(known, p.fi).not.toContain(p.fi);
      expect(instruction(t), t.id).not.toMatch(/matkalaukku|muovikass|nelipäiväi|neljän päivän työviik|bussipysäk|hotelli.{0,12}aamiai|hotellihuone|kamera[an]* lain|päiväkotipaik|löytökis/i);
    }
  });

  it("the addressee is not given away: the right answer stands in every place, and its length says nothing", () => {
    const all = writingTasks.flatMap(both);
    for (const i of [0, 1, 2]) expect(all.filter(t => t.to.answer === i).length, `place ${i}`).toBeGreaterThanOrEqual(6);
    const longest = all.filter(t => t.to.options_uk[t.to.answer]!.length === Math.max(...t.to.options_uk.map(o => o.length)));
    expect(longest.length).toBeLessThan(all.length * 0.5);
    expect(longest.length, "nor is the longest one always wrong").toBeGreaterThan(all.length * 0.2);
  });

  it("the stronger text does what it stands for: about as long as such a text is, in several sentences; the weaker one is shorter", () => {
    for (const s of writingTasks) {
      for (const t of both(s)) {
        const n = wordCount(t.model_fi), harder = harderWritingTasks.includes(s), [min, max] = s.kind === "opinion" ? (harder ? [95, 120] : [60, 100]) : harder ? [75, 110] : [40, 85];
        expect(n, t.id).toBeGreaterThanOrEqual(min); expect(n, t.id).toBeLessThanOrEqual(max);
        expect(ownSentences(t.model_fi).length, t.id).toBeGreaterThan(taskPoints(t).length);
      }
      expect(wordCount(s.compare.weaker_fi), s.id).toBeLessThan(wordCount(s.task.model_fi));
    }
  });

  it("B2.1: four things are asked, the weaker text does them all and is still short on reasons or tone, and three questions lead back to the own text (writing-revision, prompted-self-repair)", () => {
    for (const s of harderWritingTasks) {
      for (const t of both(s)) expect(taskPoints(t).length, t.id).toBe(t.parts.some(p => p.letter) ? 3 : 4);  // a letter brings its own three questions
      expect(s.compare.complete, s.id).toBe(true);
      expect(s.compare.checks_uk, s.id).toHaveLength(3);
      for (const c of s.compare.checks_uk!) expect(c, s.id).toMatch(/^Чи .+\?$/u);
      expect(ownSentences(s.compare.weaker_fi).length, s.id).toBeGreaterThan(taskPoints(s.task).length);
    }
    for (const s of basicWritingTasks) expect([s.compare.complete, s.compare.checks_uk], s.id).toEqual([undefined, undefined]);
  });

  it("beside the writing workshop stands one task: one due today first, else the next new one, else nothing; in its place it stands under writing", () => {
    const day = new Date("2026-12-07T09:00:00");
    let state = blankState();
    expect(writingTaskNext(state, "2026-12-07")).toEqual({ set: writingTasks[0], due: false });
    state = completeExamTask(state, run(writingTasks[0]!), writingTasks[0]!, day);
    expect(writingTaskNext(state, "2026-12-08")).toEqual({ set: writingTasks[1], due: false });
    expect(writingTaskNext(state, plusLocalDays(day, 7))).toEqual({ set: writingTasks[0], due: true });
    for (const s of writingTasks.slice(1)) state = completeExamTask(state, run(s), s, day);
    expect(writingTaskNext(state, "2026-12-08")).toBeNull();
    for (const s of writingTasks) {
      const p = places.find(x => x.id === s.place)!, q = p.quests.find(x => x.itemId === s.id);
      expect([q?.view, q?.part], s.id).toEqual(["tasktext", "writing"]);
      expect(JSON.stringify(p.scenario ?? null), s.id).not.toContain(`"${s.id}"`);
    }
  });
});
