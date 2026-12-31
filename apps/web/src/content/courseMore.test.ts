import { addDiagnostic, advancePath, blankState, completePath, courseMoves, createPath, nearRefs, type LearnerState } from "@hospodar/domain";
import { describe, expect, it } from "vitest";
import { courseTask, courseUnits, moveTasks, taskById } from "./course.ts";
import { courseKit, firstScore, isExtra, levelStep, moreFor, nearForms } from "./courseMore.ts";
import { examBank, examBlueprints } from "./exam.ts";
import { nearBank, nearSets } from "./grammarPath.ts";
import { labelledTexts } from "./kindTexts.ts";
import { nearNames } from "./nearSets.ts";
import { listeningLessons } from "./listening.ts";
import plan from "../../../../learning/plans/course-more-v1.json";

const steps = courseUnits.flatMap(u => u.steps.map(s => ({ u, s })));
const tasksOf = (...kinds: string[]) => steps.filter(x => kinds.includes(x.s.kind)).flatMap(x => x.s.tasks.map(t => t.id));
const at = (m: number) => new Date(Date.UTC(2026, 11, 26, 8, m)).toISOString();

describe("RANGE-02 one more task of the same kind: what the course can offer", () => {
  it("every reading and listening task of the course has a free one of the same skill that is not harder; no offer is a step of the course or an exam task", () => {
    const exam = JSON.stringify([examBlueprints, examBank]);
    for (const id of tasksOf("reading", "listening")) {
      const spare = courseKit.spare(id).filter(s => s.harder <= 0);
      expect(spare.length, id).toBeGreaterThan(0);
      for (const s of spare) {
        expect(isExtra(s.task.id), `${id} → ${s.task.id}`).toBe(true);
        expect(courseTask(s.task.id).skill, `${id} → ${s.task.id}`).toBe(courseTask(id).skill);
        expect(exam).not.toContain(`"${s.task.id}"`);
      }
    }
    for (const t of labelledTexts) expect(levelStep(t.label.level), `${t.id}: ${t.label.level}`).not.toBeNull();
  });

  it("every grammar set of the course has near tasks, all of them real", () => {
    const forms = tasksOf("form");
    for (const [id, near] of Object.entries(nearForms)) {
      expect(forms, id).toContain(id);
      expect(near.length, id).toBeGreaterThan(0);
      expect(new Set(near).size, id).toBe(near.length);
      for (const x of near) { expect(taskById(x), `${id} → ${x}`).not.toBeNull(); expect(isExtra(x), `${id} → ${x}`).toBe(true); }
      expect(courseKit.spare(id).map(s => s.task.id)).toEqual([...near]);
    }
    expect([...Object.keys(nearForms), ...plan.none].sort(), "each grammar set of the course is decided: with near tasks or without").toEqual([...forms].sort());
    expect(plan.none).toEqual([]);
    for (const id of tasksOf("phrases", "speaking", "writing")) expect(courseKit.spare(id), id).toEqual([]);
  });

  it("counts the first answers only: questions of a text or recording, the words of a form set; nothing for what has no key", () => {
    const unit = courseUnits.find(u => u.id === "course-b1-identity")!, reading = unit.steps[0]!.tasks[0]!, form = unit.steps.find(s => s.kind === "form")!.tasks[0]!;
    const row = (taskId: string, correct: boolean | null, m: number) => ({ schemaVersion: 1, taskId, skill: "reading", status: correct === null ? "ungraded" : "scored", ...(correct === null ? {} : { correct }), completedAt: at(m) });
    const record = labelledTexts.find(t => t.id === reading.id)!.record as { from: "questions"; ids: string[] };
    const read = (first: boolean[]): LearnerState => ({ ...structuredClone(blankState()), diagnostics: [
      ...record.ids.map((id, i) => row(id, first[i] ?? true, i)), row(reading.evidence, null, 9)] }) as unknown as LearnerState;
    expect(firstScore(reading.id, blankState() as LearnerState)).toBeNull();
    const poor = read(record.ids.map(() => false)), good = read(record.ids.map(() => true));
    expect(firstScore(reading.id, poor)).toEqual({ right: 0, of: record.ids.length });
    expect(moreFor(unit, good)).toBeNull();
    const more = moreFor(unit, poor)!;
    expect(more).toMatchObject({ after: { id: reading.id }, step: 0, easier: true });
    const [move, next] = courseMoves(courseUnits, poor, { at: unit.id }, "2026-12-26", courseKit);
    expect(moveTasks(move!, poor).map(t => t.id)).toEqual([more.task.id]);
    expect(next).toMatchObject({ kind: "step", step: 1 });
    const set = { ...structuredClone(blankState()), attempts: [{ taskId: form.id, grammarTag: "si run c:3/6 ear:1", firstCorrect: false, completedAt: at(1) }] } as unknown as LearnerState;
    if (form.id.startsWith("si-")) expect(firstScore(form.id, set)).toEqual({ right: 3, of: 7 });
    for (const id of tasksOf("phrases", "speaking", "writing")) expect(firstScore(id, poor), id).toBeNull();
  });

  it("after every recording of the course answered badly the unit offers one more, with the answers saved one by one as the screen saves them; the second go is offered nothing", () => {
    let seen = 0;
    for (const { u, s } of steps.filter(x => x.s.kind === "listening")) for (const t of s.tasks) {
      const lesson = listeningLessons.find(l => l.id === t.id);
      if (!lesson) continue;                                                                        // two voices, fast speech: one record a run
      const wrong = (state: LearnerState, minute: number) => lesson.questions.reduce((st, q, i) =>
        addDiagnostic(st, { skill: "listening", taskId: q.id, status: "scored", correct: false }, new Date(Date.parse(at(minute)) + 4 * i)), state);
      const once = wrong(blankState(), 1);
      expect(moreFor(u, once), t.id).toMatchObject({ after: { id: t.id }, score: { right: 0, of: lesson.questions.length } });
      expect(moreFor(u, wrong(once, 40)), t.id).toBeNull();
      seen++;
    }
    expect(seen).toBeGreaterThanOrEqual(30);
  });

  it("a set with nothing near in the bank has six sentences of its own: offered after a bad run of that very set, not after a good one, and not again once done", () => {
    expect(nearSets.map(s => [s.id, s.after, s.title_uk])).toEqual(nearNames.map(s => [s.id, s.after, s.title_uk]));   // the light index is the bank
    const tags: Record<string, [string, string]> = { si: ["si run c:1/6 ear:0", "si run c:6/6 ear:0"], st: ["st run w:1/6 s:0", "st run w:6/6 s:0"], li: ["li run w:1/6 o:0", "li run w:6/6 o:0"] };
    for (const set of nearSets) {
      expect(nearForms[set.after], set.id).toEqual([set.id]);
      const unit = courseUnits.find(u => u.steps.some(s => s.tasks.some(t => t.id === set.after)))!, title = courseTask(set.after).title;
      expect(set.title_uk, set.id).not.toBe(title);
      const tag = tags[set.after.slice(0, 2)];
      if (!tag) continue;
      const ran = (right: boolean): LearnerState => ({ ...structuredClone(blankState()), attempts: [{ taskId: set.after, grammarTag: tag[Number(right)], firstCorrect: right, completedAt: at(1) }] }) as unknown as LearnerState;
      expect(moreFor(unit, ran(false)), set.id).toMatchObject({ after: { id: set.after }, task: { id: set.id }, easier: false });
      let run = createPath(set.id, "near", nearRefs(set), nearBank);
      for (let n = 0; run.phase !== "done" && n < 40; n++) run = advancePath(run, nearBank, run.phase === "item" ? { type: "ANSWER", answer: set.items[run.answers.length]!.answer_fi } : { type: "CONTINUE" });
      expect(moreFor(unit, completePath(ran(false), run, new Date(at(20)))), set.id).toBeNull();
    }
  });

  it("speaking in general and phrases of a letter are counted too: what the app cannot judge is left out of the count", () => {
    const ran = (id: string, tag: string) => ({ ...structuredClone(blankState()), attempts: [{ taskId: id, grammarTag: tag, firstCorrect: false, completedAt: at(1) }] }) as unknown as LearnerState;
    expect(firstScore("ge-voi", ran("ge-voi", "ge run w:2/6 o:1 n:2/3"))).toEqual({ right: 2, of: 5 });
    expect(firstScore("ge-voi", ran("ge-voi", "ge run w:0/6 o:6 n:2/3"))).toBeNull();
    expect(firstScore("lp-toinen-puoli", ran("lp-toinen-puoli", "lp run s:4/6 w:3/8"))).toEqual({ right: 3, of: 8 });
  });

  it("the easiest stage has recordings to spare too", () => {
    const beginner = listeningLessons.filter(l => l.id.startsWith("a21-") && isExtra(l.id));
    expect(beginner.length).toBeGreaterThanOrEqual(4);
  });
});
