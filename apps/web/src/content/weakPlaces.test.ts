import { describe, expect, it } from "vitest";
import { blankState, PART_LOOKS, partProgress, YKI_SKILLS, type LearnerState, type WeakSpot, type YkiSkill } from "@hospodar/domain";
import { listeningLessons } from "./listening.ts";
import { readingItems } from "./reading.ts";
import { HELP, focusUk } from "./weakHelp.ts";
import { focusOfQuestion, weakRows, weakTarget } from "./weakPlaces.ts";
import { partSteps, stepText } from "./ykiParts.ts";
import { prepMove, prepToday } from "./ykiToday.ts";

/** «Слабкі місця» of the preparation (yki-constructive-alignment, error-bottleneck-deliberate, EXAM-PILLAR-06, TZ-EXAM-16). */
const goals = { version: 1, goals: ["yki"], seen: "2027-01-01" } as unknown as Parameters<typeof prepMove>[1];
const sim = (day: string, ...focus: WeakSpot[]) => ({ finishedAt: `${day}T09:00:00.000Z`, focus });
const numbers: WeakSpot = { skill: "listening", focus: "detail", missed: 3, of: 5 };
const rows = (state: LearnerState, history: Parameters<typeof weakRows>[1], today: string) => weakRows(state, history, today, (s: YkiSkill) => partProgress(partSteps(s), state, new Set(), today));
/** First answers to a listening lesson, as the app saves them. */
const lesson = (state: LearnerState, id: string, at: string, right: (i: number) => boolean): LearnerState => ({ ...state, diagnostics: [...state.diagnostics,
  ...listeningLessons.find(l => l.id === id)!.questions.map((q, i) => ({ skill: "listening" as const, taskId: q.id, status: "scored" as const, correct: right(i), response: "x", completedAt: at }))] });

it("every weak place names exercises of its own part that exist, and has its words", () => {
  for (const skill of YKI_SKILLS) for (const focus of skill === "writing" || skill === "speaking" ? ["points" as const, ...PART_LOOKS[skill]] : ["statement", "reason", "detail", "opinion", "content"] as const) {
    const help = HELP[skill][focus]!;
    expect(help.kinds.length).toBeGreaterThan(0);
    for (const k of help.kinds) expect(partSteps(skill).map(s => s.id), `${skill} ${focus}`).toContain(k);
    expect(focusUk({ skill, focus }).length).toBeGreaterThan(3);
  }
});
it("questions of the exercises are read by the same rule as those of a simulation", () => {
  const kinds = new Set(listeningLessons.flatMap(l => l.questions.map(q => focusOfQuestion(q.id)?.focus)));
  expect([...kinds].sort()).toEqual(expect.arrayContaining(["content", "detail", "opinion", "reason"]));
  expect(readingItems.flatMap(i => i.questions).filter(q => q.type === "true_false").every(q => focusOfQuestion(q.id)?.focus === "statement")).toBe(true);
});

describe("the preparation goes by what cost points", () => {
  const state = blankState();
  it("a weak place of the simulation names the part, the exercise and a new task with such questions", () => {
    const [place] = rows(state, [sim("2027-01-04", numbers)], "2027-01-04");
    expect(place).toMatchObject({ skill: "listening", focus: "detail", state: "new", step: "briefs" });
    expect(weakTarget(place!, null, "2027-01-04")).toEqual({ view: "briefs", id: place!.task });
    const p = prepToday(state, goals, "2027-01-04", [sim("2027-01-04", numbers)]);
    expect([p.next, p.lead?.focus]).toEqual(["listening", "detail"]);
    expect(prepToday(state, goals, "2027-01-04", []).next).toBe("reading");                       // without it: the part with the least done
    expect(prepMove(state, goals, "2027-01-04", [sim("2027-01-04", numbers)])).toMatchObject({ skill: "listening", step: "briefs", because: "weak" });
  });
  it("a new lesson counts by its questions of that kind, rests the place for a week, and a second one a week later ends it", () => {
    const with2 = partSteps("listening").find(s => s.id === "lessons")!.tasks.map(t => t.id).filter(id => (listeningLessons.find(l => l.id === id)?.questions ?? []).filter(q => focusOfQuestion(q.id)?.focus === "detail").length >= 2);
    const [a, b] = with2 as [string, string], detail = (id: string) => (i: number) => focusOfQuestion(listeningLessons.find(l => l.id === id)!.questions[i]!.id)!.focus === "detail";
    const h = [sim("2027-01-04", numbers)], one = lesson(state, a, "2027-01-05T10:00:00.000Z", detail(a));
    expect(rows(one, h, "2027-01-06").find(w => w.focus === "detail")).toMatchObject({ state: "rests", returns: "2027-01-12" });
    expect(rows(one, h, "2027-01-12").find(w => w.focus === "detail")).toMatchObject({ state: "back", step: "briefs" });      // the other kind has its turn
    expect(rows(lesson(one, b, "2027-01-12T10:00:00.000Z", detail(b)), h, "2027-01-12").filter(w => w.from === "simulation")).toEqual([]);
    expect(rows(lesson(state, a, "2027-01-05T10:00:00.000Z", i => !detail(a)(i)), h, "2027-01-06").find(w => w.focus === "detail")).toMatchObject({ state: "new", done: 1 });
  });
  it("wrong first answers of the exercises alone show a weak place too, and a repeated answer never does", () => {
    const asked = listeningLessons.flatMap(l => l.questions).filter(q => focusOfQuestion(q.id)?.focus === "reason").slice(0, 5);
    const said = (status: "scored" | "ungraded") => ({ ...state, diagnostics: asked.map((q, i) => ({ skill: "listening" as const, taskId: q.id, status, correct: i < 2, response: "x", completedAt: `2027-01-04T10:0${i}:00.000Z` })) });
    expect(rows(said("scored"), null, "2027-01-04")).toMatchObject([{ skill: "listening", focus: "reason", from: "exercises", missed: 3, of: 5 }]);
    expect(rows(said("ungraded"), null, "2027-01-04")).toEqual([]);
  });
  it("in the last days before the exam a place offers nothing new and does not choose the part", () => {
    const near = { ...goals!, exam: { date: "2027-01-08", parts: [...YKI_SKILLS] } }, h = [sim("2027-01-04", numbers)];
    expect(prepToday(state, near, "2027-01-04", h).lead).toBeNull();
    expect(weakTarget(rows(state, h, "2027-01-04")[0]!, near.exam, "2027-01-04")).toBeNull();
  });
  it("a simulation without counts, or with damaged ones, changes nothing", () => {
    expect(rows(state, [{ finishedAt: "2027-01-04T09:00:00.000Z" }, { finishedAt: "2027-01-04T09:00:00.000Z", focus: "x" as never }], "2027-01-04")).toEqual([]);
  });
  it("the step a place opens has its words on the page", () => { for (const s of ["briefs", "lessons"]) expect(stepText("listening", s).title_uk).toBeTruthy(); });
});
