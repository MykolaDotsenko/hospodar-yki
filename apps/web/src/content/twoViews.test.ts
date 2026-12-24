import { describe, expect, it } from "vitest";
import { advanceViews, blankState, completeViews, createViews, plusLocalDays, viewPart, type ViewEvent, type ViewSet } from "@hospodar/domain";
import { examBank, examBlueprints } from "./exam.ts";
import { formChecksDue } from "./formChecks.ts";
import { longTexts } from "./longTexts.ts";
import { showsDraft } from "./release.ts";
import { viewAbout, viewsAll, viewSets, viewsNext } from "./twoViews.ts";
import { partSteps, partTarget } from "./ykiParts.ts";

const run = (s: ViewSet) => ([{ type: "READ", answers: viewPart(s, "discover").statements.map(x => x.answer) }, { type: "CONTINUE" },
  ...s.words.flatMap(() => [{ type: "TONE", option: 0 }, { type: "CONTINUE" }]), { type: "OWN", text: s.first.own.model_fi }, { type: "CONTINUE" }] as ViewEvent[]).reduce((x, e) => advanceViews(x, s, e), createViews(s, "discover"));
const parts = viewSets.flatMap(s => [s.first, s.delayed_check]);

describe("«Дві думки про одне» in the app (yki-constructive-alignment, graduated-task-sequencing)", () => {
  it("every set is proofread and reaches learners", () => {
    expect(viewSets.length).toBe(viewsAll.length); expect(viewsAll).toHaveLength(6);
    for (const s of viewSets) expect(showsDraft(s.id), s.id).toBe(false);
  });
  it("no question belongs to a rehearsal or to a long text (EXAM-02, holdout-item-bank-and-calibration)", () => {
    const exam = JSON.stringify([examBlueprints, examBank]), long = JSON.stringify(longTexts);
    for (const p of parts) for (const q of [p.question_fi, p.own.task_fi, p.a.title_fi, p.b.title_fi]) {
      if (q.split(/\s+/).length > 3) { expect(exam).not.toContain(q); expect(long).not.toContain(q); }   // «Koirat ovat tervetulleita» is a phrase, not a task
      expect(q, q).not.toMatch(/matkalaukku|muovikass|nelipäiväi|neljän päivän työviik|bussipysäk|hotelli|kamera|päiväkoti|löytökis|teatteri|sosiaali|kesätyö|äänikirj|kahvitau|pesukone|yöllä/i);
    }
  });
  it("the simpler sets come first; each says how much there is to read", () => {
    const levels = viewSets.map(s => s.level);
    expect([...levels].sort()).toEqual(levels); expect(new Set(levels)).toEqual(new Set(["B1+", "B2.1"]));
    for (const p of parts) { expect(viewAbout(p) % 10).toBe(0); expect(viewAbout(p)).toBeGreaterThan(80); expect(viewAbout(p)).toBeLessThan(220); }
  });
  it("the level-4 step of the reading page opens it, and a week later the check is offered (spaced-retrieval)", () => {
    const step = partSteps("reading").find(s => s.id === "views")!, set = viewSets[0]!, day = new Date("2026-12-07T09:00:00"), later = plusLocalDays(day, 7);
    expect(step.level).toBe(4); expect(partTarget("views", set.id)).toEqual({ view: "views", id: set.id });
    let state = blankState();
    expect(viewsNext(state, "2026-12-07")).toEqual({ set, due: false });
    state = completeViews(state, run(set), set, day);
    expect(viewsNext(state, "2026-12-08")).toEqual({ set: viewSets[1], due: false });
    expect(viewsNext(state, later)).toEqual({ set, due: true });
    expect(formChecksDue(state, later)).toMatchObject([{ id: set.id, view: "views" }]);
    for (const s of viewSets.slice(1)) state = completeViews(state, run(s), s, day);
    expect(viewsNext(state, "2026-12-08")).toBeNull();
  });
});
