import { describe, expect, it } from "vitest";
import { blankState, type LearnerState, type LocalDate } from "@hospodar/domain";
import { briefSets } from "./briefs.ts";
import { heardAll, kindMove, kindsDue, listOf, recordings, skillKinds, type Kind, type Strand } from "./skillKinds.ts";

const STRANDS: Strand[] = ["reading", "listening", "writing", "speaking", "grammar"], all = () => true, today = "2026-12-30" as LocalDate;
const kinds = (s: Strand, state: LearnerState = blankState()): Kind[] => skillKinds(s, state, all, today).flatMap(g => g.kinds);

describe("the kinds of exercise on a skill page (UX-05, UIO-01, LEARN-02)", () => {
  it("every kind stands once on its page, says what the learner does in one short line, and leads somewhere", () => {
    for (const s of STRANDS) {
      const of = kinds(s);
      expect(new Set(of.map(k => k.id)).size, s).toBe(of.length);
      expect(new Set(of.map(k => k.title_uk)).size, s).toBe(of.length);
      for (const k of of) {
        expect(k.what_uk.length, k.id).toBeLessThanOrEqual(110);
        expect(k.done, k.id).toBe(0);
        expect(k.levels, k.id).toMatch(/^$|^[ABC][\d.]+\+?(–[ABC][\d.]+\+?)?$/);           // «A2.2–B1+», never three levels in a row
        if (k.at?.startsWith("list:")) expect(listOf(k.at)).not.toBeNull();
      }
    }
    expect(STRANDS.map(s => kinds(s).length)).toEqual([7, 15, 8, 13, 5]);
  });
  it("a recording met only in a delayed check counts as heard: the row, its count and the offer say the same (LE-01, GL-03)", () => {
    const first = kinds("listening").find(k => k.id === "recordings")!.next!, lesson = recordings.find(l => l.id === first.id)!;
    const state: LearnerState = { ...blankState(), diagnostics: lesson.questions.map(q => ({ skill: "listening", taskId: `d7-${q.id}`, status: "scored", correct: false, response: "0", completedAt: "2026-12-20T10:00:00.000Z" })) };
    expect(heardAll(lesson, blankState())).toBe(false);
    expect(heardAll(lesson, state)).toBe(true);
    const after = kinds("listening", state).find(k => k.id === "recordings")!;
    expect(after.done).toBe(1);
    expect(after.next!.id).not.toBe(first.id);
  });
  it("a new learner starts with something easier than B2.1, and never with a clock, a twenty-minute case or a list of links", () => {
    for (const s of STRANDS) {
      const m = kindMove(skillKinds(s, blankState(), all, today))!;
      expect(m.because, s).toBe("start");
      expect(["timed", "matters", "media", "external"], s).not.toContain(m.kind.id);
      expect(m.kind.next?.level ?? "", s).not.toMatch(/^B2/);
    }
  });
  it("what came back today goes first; with nothing back the kind met least is next, not the first in the list again", () => {
    const set = briefSets[0]!, met = (day: string): LearnerState => ({ ...blankState(), cards: { [set.id]: { stage: 1, due: day, reviews: 1, failures: 0, lastCorrect: true, lastReviewed: "2026-12-22" } } } as unknown as LearnerState);
    const back = skillKinds("listening", met("2026-12-29"), all, today), wait = skillKinds("listening", met("2027-01-05"), all, today);
    expect(kindsDue(back)).toBe(1);
    expect(kindMove(back)).toMatchObject({ because: "back", kind: { id: "briefs", next: { id: set.id } } });
    expect(kindsDue(wait)).toBe(0);
    expect(kindMove(wait)!.because).toBe("next");
    expect(kindMove(wait)!.kind.id).not.toBe("briefs");
  });
  it("a screen that holds nothing in this build has no row, and an empty skill offers nothing", () => {
    expect(skillKinds("listening", blankState(), v => v !== "briefs", today).flatMap(g => g.kinds).some(k => k.id === "briefs")).toBe(false);
    expect(kindMove(skillKinds("reading", blankState(), () => false, today))).toBeNull();
  });
});
