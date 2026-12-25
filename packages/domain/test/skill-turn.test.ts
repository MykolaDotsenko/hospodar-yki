import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, skillTurns, TURN_DAYS, type LearnerState, type YkiSkill } from "../src/index.ts";

const TODAY = "2026-12-25", day = (ago: number, h = 12) => new Date(new Date(`${TODAY}T00:00:00`).getTime() + (h - ago * 24) * 3_600_000);
const said = (s: LearnerState, skill: YkiSkill, id: string, ago: number, correct?: boolean, h = 12) =>
  addDiagnostic(s, correct === undefined ? { skill, taskId: id, status: "ungraded", response: "Hei" } : { skill, taskId: id, status: "scored", correct }, day(ago, h));
/** One answer in every part yesterday, so nothing is «never practised». */
const all = () => (["reading", "listening", "writing", "speaking"] as const).reduce((s, k, i) => said(s, k, `all-${k}`, 1, k === "reading" || k === "listening" ? true : undefined, 9 + i), blankState());
const checked = (s: LearnerState, skill: "reading" | "listening", right: number, of: number, ago = 2) =>
  Array.from({ length: of }).reduce<LearnerState>((st, _, i) => said(st, skill, `${skill}-${ago}-${i}`, ago, i < right), s);
const order = (s: LearnerState) => skillTurns(s, TODAY).map(t => t.skill);

describe("whose turn it is among the four parts (LEARN-01, AC-02, UX-06)", () => {
  it("a part never practised comes first; one known only by its archived day was practised", () => {
    expect(skillTurns(blankState(), TODAY).map(t => [t.skill, t.reason])).toEqual((["reading", "listening", "writing", "speaking"] as const).map(s => [s, "never_practised"]));
    const s = said(blankState(), "reading", "r", 1, true);
    expect(order(s)).toEqual(["listening", "writing", "speaking", "reading"]);
    expect(skillTurns({ ...s, archivedSkillStartDates: { listening: "2026-10-01" } }, TODAY)[0]!.skill).toBe("writing");
  });
  it("days of practice count, not answers: a recording with ten answers is one day, as a letter is", () => {
    let s = checked(all(), "listening", 10, 10, 1);
    s = said(said(s, "writing", "w2", 3), "writing", "w3", 5);
    const t = skillTurns(s, TODAY);
    expect(t.find(x => x.skill === "listening")!.days).toBe(1);
    expect(t.at(-1)).toMatchObject({ skill: "writing", days: 3 });
    expect(said(all(), "speaking", "old", TURN_DAYS + 1) && skillTurns(said(all(), "speaking", "old", TURN_DAYS + 1), TODAY).find(x => x.skill === "speaking")!.days).toBe(1);
  });
  it("a weaker part leads with its numbers, but only on enough checked answers and only below six in ten", () => {
    expect(skillTurns(checked(all(), "listening", 3, 9), TODAY)[0]).toMatchObject({ skill: "listening", reason: "weaker" });
    expect(skillTurns(checked(all(), "listening", 0, 6), TODAY).some(t => t.reason === "weaker")).toBe(false);
    expect(skillTurns(checked(all(), "listening", 7, 10), TODAY).some(t => t.reason === "weaker")).toBe(false);
  });
  it("writing and speaking are never called weaker, and a weaker part takes every second turn at most", () => {
    let s = checked(checked(all(), "reading", 1, 10), "listening", 1, 10);
    expect(["reading", "listening"]).toContain(order(s)[0]);
    s = said(s, "reading", "again", 0, false);
    expect(skillTurns(s, TODAY).some(t => t.reason === "weaker")).toBe(false);
    expect(["writing", "speaking"]).toContain(order(s)[0]);
    s = said(s, "writing", "letter", 0, undefined, 13);
    expect(skillTurns(s, TODAY)[0]!.reason).toBe("weaker");
    expect(skillTurns(s, TODAY).filter(t => t.reason === "weaker").every(t => t.skill === "reading" || t.skill === "listening")).toBe(true);
  });
  it("only the parts the learner takes; nothing in it is a level", () => {
    expect(skillTurns(all(), TODAY, ["writing", "speaking"]).map(t => t.skill)).toEqual(["writing", "speaking"]);
    expect(JSON.stringify(skillTurns(all(), TODAY))).not.toMatch(/level|score|cefr|percent/i);
  });
});
