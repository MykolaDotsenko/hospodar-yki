import { describe, expect, it } from "vitest";
import { advanceExamTask, blankState, completeExamTask, createExamTask, ownSentences, plusLocalDays, taskPoints, type ExamTask, type ExamTaskEvent, type ExamTaskSet } from "@hospodar/domain";
import { examBank, examBlueprints } from "./exam.ts";
import { writingTasks } from "./examTasks.ts";
import { places } from "./places.ts";
import { showsDraft } from "./release.ts";
import { basicSpeakingTasks, harderSpeakingTasks, SPEAKING_KINDS, speakingTaskNext, speakingTasks, speakingTasksAll, taskAnswerAudio } from "./speakingTasks.ts";
import manifest from "../../../../assets/audio/task-answers/manifest.json";

const both = (s: ExamTaskSet): ExamTask[] => [s.task, s.delayed_check.task];
const instruction = (t: ExamTask) => t.parts.map(p => p.fi).join(" ");
const wordCount = (s: string) => s.match(/[\p{L}\p{N}]+/gu)!.length;
const run = (s: ExamTaskSet) => ([{ type: "READ", marked: taskPoints(s.task).map(p => p.part), to: s.task.to.answer }, { type: "CONTINUE" }, { type: "ANSWER", aloud: true }, { type: "COVER", at: taskPoints(s.task).map(() => 0) },
  { type: "WEAK", reasons: [0, 1] }, { type: "TAKE", which: 0 }, { type: "SKIP" }] as ExamTaskEvent[]).reduce((x, e) => advanceExamTask(x, s, e), createExamTask(s, "discover"));

describe("«Від завдання до відповіді» in the app (LEARN-10, yki-constructive-alignment, pre-task-planning)", () => {
  it("twenty proofread sets at B1 and twelve at B2.1: five and three of each kind that was hard in the 2011 data, and every life theme, at both levels", () => {
    expect(speakingTasks.length).toBe(speakingTasksAll.length);
    expect(speakingTasks).toEqual([...basicSpeakingTasks, ...harderSpeakingTasks]);                       // the harder ones come after the others
    for (const level of [basicSpeakingTasks, harderSpeakingTasks]) {
      for (const k of SPEAKING_KINDS) expect(level.filter(s => s.kind === k.kind), k.kind).toHaveLength(level === basicSpeakingTasks ? 5 : 3);
      expect([...new Set(level.map(s => s.place))].sort()).toEqual(places.map(p => p.id).sort());
    }
    expect(basicSpeakingTasks.every(s => s.level.startsWith("B1"))).toBe(true);
    for (const s of speakingTasks) expect(showsDraft(s.id), s.id).toBe(false);
  });

  it("no situation repeats a rehearsal or a writing task word for word, and none asks for a rehearsal's topic", () => {
    const known = `${JSON.stringify([examBlueprints, examBank])} ${JSON.stringify(writingTasks)}`;
    for (const t of speakingTasks.flatMap(both)) {
      for (const p of t.parts) if (p.fi.split(/\s+/).length > 4) expect(known, p.fi).not.toContain(p.fi);
      expect(instruction(t), t.id).not.toMatch(/pesukone|kesätyö|teatteri|äänikirj|sosiaalisen median|avaime|pöytävarau/i);
    }
  });

  it("the addressee is not given away: the right answer stands in every place, and its length says nothing", () => {
    const all = speakingTasks.flatMap(both);
    for (const i of [0, 1, 2]) expect(all.filter(t => t.to.answer === i).length, `place ${i}`).toBeGreaterThanOrEqual(6);
    const longest = all.filter(t => t.to.options_uk[t.to.answer]!.length === Math.max(...t.to.options_uk.map(o => o.length)));
    expect(longest.length).toBeLessThan(all.length * 0.5);
    expect(longest.length, "nor is the longest one always wrong").toBeGreaterThan(all.length * 0.2);
  });

  it("the addressee is not given away by its wording either: «й», «але», «без» stand in wrong answers as well, at both levels of both skills", () => {
    const joined = /(^|\s)(і|й|та|але|без)\s/;
    for (const bank of [writingTasks, speakingTasks]) for (const harder of [false, true]) {
      const all = bank.filter(s => (s.level === "B2.1") === harder).flatMap(both);
      const right = all.filter(t => joined.test(t.to.options_uk[t.to.answer]!)).length / all.length;
      const wrong = all.flatMap(t => t.to.options_uk.filter((o, i) => i !== t.to.answer && joined.test(o))).length / (all.length * 2);
      expect(right, `${bank[0]!.skill} ${harder}: ${right} : ${wrong}`).toBeLessThan(wrong * 2.3);
      // nor by whom it names first: a word that opens four right answers or more opens wrong ones as well
      const first = (o: string) => o.split(/[ ,]/)[0]!, wrongFirst = all.flatMap(t => t.to.options_uk.filter((_, i) => i !== t.to.answer).map(first));
      const rightFirst = all.map(t => first(t.to.options_uk[t.to.answer]!));
      for (const w of new Set(rightFirst)) if (rightFirst.filter(x => x === w).length > 3) expect(wrongFirst, w).toContain(w);
    }
  });

  it("the stronger answer can be said in one go: 40–70 words at B1, 70–95 at B2.1, in more sentences than there are asked things; the weaker one is shorter", () => {
    for (const s of speakingTasks) {
      for (const t of both(s)) {
        const n = wordCount(t.model_fi), [min, max] = harderSpeakingTasks.includes(s) ? [70, 95] : [40, 70];
        expect(n, t.id).toBeGreaterThanOrEqual(min); expect(n, t.id).toBeLessThanOrEqual(max);
        expect(ownSentences(t.model_fi).length, t.id).toBeGreaterThan(taskPoints(t).length);
      }
      expect(wordCount(s.compare.weaker_fi), s.id).toBeLessThan(wordCount(s.task.model_fi));
    }
  });

  it("B2.1: the weaker answer says everything asked and still loses on reasons or tone; three questions lead back to the own take (LEARN-10, prompted-self-repair)", () => {
    for (const s of harderSpeakingTasks) {
      for (const t of both(s)) expect(taskPoints(t).length, t.id).toBe(t.parts.some(p => p.letter) ? 3 : 4);  // what the other person says asks for something too
      expect(s.compare.complete, s.id).toBe(true);
      expect(s.compare.checks_uk, s.id).toHaveLength(3);
      for (const c of s.compare.checks_uk!) expect(c, s.id).toMatch(/^Чи .+\?$/u);
      expect(ownSentences(s.compare.weaker_fi).length, s.id).toBeGreaterThanOrEqual(taskPoints(s.task).length);
    }
    for (const s of basicSpeakingTasks) expect([s.compare.complete, s.compare.checks_uk], s.id).toEqual([undefined, undefined]);
  });

  it("every possible answer has one recording that can be said in a minute, by one synthetic voice that is named as such (its text: scripts/render_brief_audio.py --check)", () => {
    const rows = new Set(manifest.items.map(r => r.id)), all = speakingTasksAll.flatMap(both);
    expect([...rows].sort()).toEqual(all.map(t => t.id).sort());
    expect([manifest.synthetic, manifest.speakers, manifest.checked_by_ear]).toEqual([true, 1, false]);
    for (const t of all) {
      expect(taskAnswerAudio(t).src, t.id).toMatch(/\.ogg/);
      expect(taskAnswerAudio(t).seconds, t.id).toBeGreaterThan(12); expect(taskAnswerAudio(t).seconds, t.id).toBeLessThan(60);
    }
  });

  it("beside other speaking stands one situation: one due today first, else the next new one, else nothing; in its place it stands under speaking", () => {
    const day = new Date("2026-12-07T09:00:00");
    let state = blankState();
    expect(speakingTaskNext(state, "2026-12-07")).toEqual({ set: speakingTasks[0], due: false });
    state = completeExamTask(state, run(speakingTasks[0]!), speakingTasks[0]!, day);
    expect(speakingTaskNext(state, "2026-12-08")).toEqual({ set: speakingTasks[1], due: false });
    expect(speakingTaskNext(state, plusLocalDays(day, 7))).toEqual({ set: speakingTasks[0], due: true });
    for (const s of speakingTasks) {
      const p = places.find(x => x.id === s.place)!, q = p.quests.find(x => x.itemId === s.id);
      expect([q?.view, q?.part], s.id).toEqual(["taskspeak", "speaking"]);
    }
  });
});
