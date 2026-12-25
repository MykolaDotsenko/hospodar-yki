import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, dueCheckDays, HISTORY_LIMIT, leftOpen, skillPracticeCounts, skillTotals, skillTurns, todayPlan, type TodayInput, type SkillTurn } from "../src/index.ts";
const turns = (days: Record<"reading" | "listening" | "writing" | "speaking", number>): SkillTurn[] => (Object.entries(days) as [SkillTurn["skill"], number][]).sort((a, b) => a[1] - b[1])
  .map(([skill, n]) => ({ skill, reason: n ? "least_practised" : "never_practised", days: n, right: 0, of: 0 }));

const base: TodayInput = { delayedDue: 0, phrasesDue: 0, grammarDue: 0, hasAnyEvidence: true, turns: turns({ reading: 4, listening: 4, writing: 4, speaking: 4 }) };

describe("today: one recommended next step with a visible reason (UIO-01, UIO-08, R06)", () => {
  it("a brand-new learner is sent to the short starting diagnostic, with exactly one action", () => {
    expect(todayPlan({ ...base, hasAnyEvidence: false, turns: turns({ reading: 0, listening: 0, writing: 0, speaking: 0 }) }))
      .toEqual([{ kind: "diagnostic", reason: "start_here", count: 0, skill: null }]);
  });
  it("order follows the evidence: delayed check, then missed phrases, then scheduled grammar; at most three actions", () => {
    const plan = todayPlan({ ...base, delayedDue: 2, phrasesDue: 3, grammarDue: 1 });
    expect(plan.map(a => [a.kind, a.reason, a.count])).toEqual([["delayed_check", "due_today", 2], ["phrase_review", "missed_last_time", 3], ["grammar_review", "scheduled_today", 1]]);
    expect(todayPlan({ ...base, phrasesDue: 1 })[0]).toMatchObject({ kind: "phrase_review" });
    expect(todayPlan({ ...base, delayedDue: 1, wordsDue: 4, phrasesDue: 1 }).map(a => [a.kind, a.count])).toEqual([["delayed_check", 1], ["word_review", 4], ["phrase_review", 1]]);
    expect(todayPlan({ ...base, wordsDue: 0 }).map(a => a.kind)).toEqual(["skill_practice"]);
  });
  it("a form worked out a week ago comes back before own recalls, course returns and anything new: new sentences while the rule is a week old", () => {
    const plan = todayPlan({ ...base, formChecksDue: 2, recallsDue: 1, course: { returnsDue: 1, hasStep: true } });
    expect(plan.map(a => [a.kind, a.reason, a.count])).toEqual([["form_check", "week_later", 2], ["own_recall", "named_day", 1], ["course_return", "week_later", 1]]);
    expect(todayPlan({ ...base, grammarDue: 1, formChecksDue: 1 }).map(a => a.kind)).toEqual(["grammar_review", "form_check", "skill_practice"]);
    expect(todayPlan({ ...base, formChecksDue: 0 }).map(a => a.kind)).toEqual(["skill_practice"]);
  });
  it("another photo of a place described a week ago comes after own recalls and before anything new (IV-REQ-06)", () => {
    const plan = todayPlan({ ...base, recallsDue: 1, photoRepeatsDue: 2, course: { returnsDue: 1, hasStep: true } });
    expect(plan.map(a => [a.kind, a.reason, a.count])).toEqual([["own_recall", "named_day", 1], ["photo_repeat", "week_later", 2], ["course_return", "week_later", 1]]);
    expect(todayPlan({ ...base, photoRepeatsDue: 0 }).map(a => a.kind)).toEqual(["skill_practice"]);
  });
  it("with nothing due: a never-practised skill first (fixed order), otherwise the least practised one — four skills get equal opportunity", () => {
    expect(todayPlan({ ...base, turns: turns({ reading: 5, listening: 0, writing: 0, speaking: 2 }) })[0]).toMatchObject({ kind: "skill_practice", reason: "never_practised", count: 0, skill: "listening" });
    expect(todayPlan({ ...base, turns: turns({ reading: 5, listening: 3, writing: 7, speaking: 3 }) })[0]).toMatchObject({ kind: "skill_practice", reason: "least_practised", count: 3, skill: "listening" });
  });
  it("MODE-02 with two or three skills chosen, the one of them whose turn it is comes next with its own reason, before the exam step and after everything due", () => {
    const now = turns({ reading: 3, listening: 0, writing: 2, speaking: 5 }), mix = ["reading", "writing"] as const;
    const [first] = todayPlan({ ...base, turns: now, mix });
    expect(first).toMatchObject({ kind: "skill_practice", skill: now.find(t => t.skill === "reading" || t.skill === "writing")!.skill });
    expect(todayPlan({ ...base, turns: now, mix: null })[0]).toMatchObject({ skill: "listening" });
    expect(todayPlan({ ...base, turns: now, mix, parts: ["speaking"] })[0]!.skill).toBe(first!.skill);
    expect(todayPlan({ ...base, turns: now, mix, delayedDue: 1, prep: { leads: false } }).map(a => a.kind)).toEqual(["delayed_check", "skill_practice", "prep_step"]);
  });
  it("a chosen skill focus replaces the never/least-practised pick for new practice; due reviews still come first and a brand-new learner still starts with the diagnostic (MODE-05, LEARN-03, AC-09)", () => {
    const now = turns({ reading: 5, listening: 0, writing: 7, speaking: 3 });
    expect(todayPlan({ ...base, turns: now, focus: "writing" })[0]).toMatchObject({ kind: "skill_practice", reason: "chosen_focus", count: 0, skill: "writing" });
    expect(todayPlan({ ...base, turns: now, focus: null })[0]).toMatchObject({ kind: "skill_practice", reason: "never_practised", count: 0, skill: "listening" });   // back to all four: the next step follows at once
    expect(todayPlan({ ...base, turns: now, focus: "grammar" as never })[0]).toMatchObject({ reason: "never_practised" });                                     // not a skill: ignored
    expect(todayPlan({ ...base, turns: now, delayedDue: 1, focus: "writing" }).map(a => a.kind)).toEqual(["delayed_check", "skill_practice"]);
    expect(todayPlan({ ...base, hasAnyEvidence: false, turns: turns({ reading: 0, listening: 0, writing: 0, speaking: 0 }), focus: "speaking" }))
      .toEqual([{ kind: "diagnostic", reason: "start_here", count: 0, skill: null }]);
  });
  it("a lesson left in the middle comes back before anything new and after everything whose day has come, and stays reachable on a full day (COG-11, AC-19)", () => {
    const unfinished = { diagnostic: false };
    expect(todayPlan({ ...base, unfinished }).map(a => [a.kind, a.reason])).toEqual([["resume", "left_open"], ["skill_practice", "least_practised"]]);
    expect(todayPlan({ ...base, unfinished, wordsDue: 3, course: { returnsDue: 0, hasStep: true } }).map(a => a.kind)).toEqual(["word_review", "resume", "course_step"]);
    expect(todayPlan({ ...base, unfinished, delayedDue: 1, wordsDue: 3, phrasesDue: 1, grammarDue: 2 }).map(a => a.kind)).toEqual(["delayed_check", "word_review", "resume"]);
    // The starting diagnostic left in the middle is one step, not two.
    expect(todayPlan({ ...base, hasAnyEvidence: false, unfinished: { diagnostic: true } }).map(a => a.kind)).toEqual(["resume"]);
    expect(todayPlan({ ...base, hasAnyEvidence: false, unfinished }).map(a => a.kind)).toEqual(["resume", "diagnostic"]);
  });
  it("only the latest lesson of the last seven days counts as left open: Home is not a pile of debts (MOT-04)", () => {
    const now = new Date("2026-12-25T10:00:00Z"), at = (id: string, savedAt: string) => ({ id, savedAt });
    const drafts = [at("a", "2026-12-20T10:00:00Z"), at("b", "2026-12-24T09:00:00Z"), at("c", "2026-12-01T10:00:00Z"), at("d", "not a date")];
    expect(leftOpen(drafts, now)?.id).toBe("b");
    expect(leftOpen([drafts[2]!, drafts[3]!], now)).toBeNull();
    expect(leftOpen([], now)).toBeNull();
  });
  it("the learner's own exam preparation leads new work while its week is open, stands behind the course or the focus afterwards, and never comes before reviews or the starting diagnostic", () => {
    const course = { returnsDue: 0, hasStep: true }, leads = { leads: true }, later = { leads: false };
    expect(todayPlan({ ...base, prep: leads, course }).map(a => [a.kind, a.reason])).toEqual([["prep_step", "exam_day"], ["course_step", "chosen_course"]]);
    expect(todayPlan({ ...base, prep: later, course }).map(a => a.kind)).toEqual(["course_step", "prep_step"]);
    expect(todayPlan({ ...base, prep: later, focus: "writing" }).map(a => a.kind)).toEqual(["skill_practice", "prep_step"]);
    expect(todayPlan({ ...base, prep: leads }).map(a => a.kind)).toEqual(["prep_step"]);                       // instead of a second, vaguer «practise reading»
    expect(todayPlan({ ...base, prep: leads, delayedDue: 1 }).map(a => a.kind)).toEqual(["delayed_check", "prep_step"]);
    expect(todayPlan({ ...base, prep: leads, hasAnyEvidence: false }).map(a => a.kind)).toEqual(["diagnostic", "prep_step"]);
  });
  it("is deterministic and never produces a level, percentage or readiness claim; bad counts are treated as zero", () => {
    const input = { ...base, delayedDue: -1, phrasesDue: Number.NaN, grammarDue: 1.5 };
    expect(todayPlan(input)).toEqual(todayPlan(structuredClone(input)));
    expect(todayPlan(input)[0]!.kind).toBe("skill_practice");
    expect(JSON.stringify(todayPlan({ ...base, delayedDue: 1 }))).not.toMatch(/level|percent|ready|grade|b1/i);
  });
  it("practice counts ignore delayed checks, so a delayed check never makes a skill look practised", () => {
    let s = addDiagnostic(blankState(), { skill: "reading", taskId: "r-1", status: "scored", correct: true });
    s = addDiagnostic(s, { skill: "reading", taskId: "d7-r-9", status: "scored", correct: false });
    s = addDiagnostic(s, { skill: "speaking", taskId: "d14-x", status: "ungraded", response: "x" });
    expect(skillPracticeCounts(s)).toEqual({ reading: 1, listening: 0, writing: 0, speaking: 0 });
  });
  it("MOT-04 answers that left the recent history still count: a skill trained weeks ago is never «never practised», and its totals keep the known first outcomes", () => {
    // Day 1: speaking and two keyed listening answers; then 120 newer reading answers push them out of the recent history.
    let s = addDiagnostic(blankState(), { skill: "speaking", taskId: "dlg-1-roleplay", status: "ungraded", response: "Hei!" }, new Date("2026-11-01T10:00:00Z"));
    s = addDiagnostic(s, { skill: "listening", taskId: "ls-1-q1", status: "scored", correct: true, response: "0" }, new Date("2026-11-01T10:05:00Z"));
    s = addDiagnostic(s, { skill: "listening", taskId: "ls-1-q2", status: "scored", correct: false, response: "1" }, new Date("2026-11-01T10:06:00Z"));
    s = addDiagnostic(s, { skill: "listening", taskId: "d7-ls-9-q1", status: "scored", correct: true, response: "0" }, new Date("2026-11-08T10:00:00Z"));
    for (let i = 0; i < HISTORY_LIMIT; i++) s = addDiagnostic(s, { skill: "reading", taskId: `rd-${i}`, status: "scored", correct: i % 2 === 0, response: "0" }, new Date("2026-11-15T10:00:00Z"));
    expect(s.diagnostics.some(d => d.skill !== "reading")).toBe(false);                   // all gone from the recent history
    const t = skillTotals(s);
    expect(t.speaking).toEqual({ scored: 0, correct: 0, ungraded: 1, older: 1, practised: true });
    expect(t.listening).toEqual({ scored: 2, correct: 1, ungraded: 0, older: 2, practised: true });   // the d7 check is not practice
    expect(t.reading).toMatchObject({ scored: HISTORY_LIMIT, correct: HISTORY_LIMIT / 2, older: 0 });
    expect(t.writing.practised).toBe(false);
    expect(skillPracticeCounts(s)).toEqual({ reading: HISTORY_LIMIT, listening: 2, writing: 0, speaking: 1 });
    const plan = todayPlan({ ...base, hasAnyEvidence: true, turns: skillTurns(s, "2026-12-25") });
    expect(plan[0]).toMatchObject({ kind: "skill_practice", reason: "never_practised", skill: "writing" });   // not speaking or listening
    // A legacy archive kept only the day: still practised, counted as one, never «never practised».
    const legacy = { ...blankState(), archivedDiagnosticIds: ["old-1"], archivedSkillStartDates: { speaking: "2026-10-01" } };
    expect(skillTotals(legacy).speaking).toEqual({ scored: 0, correct: 0, ungraded: 0, older: 0, practised: true });
    expect(skillPracticeCounts(legacy).speaking).toBe(1);
  });
});

describe("why a delayed check is due today names the day and what is checked (UIO-08)", () => {
  const skill = (s: "reading" | "listening" | "writing" | "speaking", day: number | null) => ({ skill: s, due: day ? { day } : null });
  it("groups open checks by day, skills in order and grammar last; closed ones are left out", () => {
    expect(dueCheckDays([skill("speaking", 7), skill("reading", 7), skill("writing", 14), skill("listening", null)],
      [{ due: { day: 7 } }, { due: null }, { due: { day: 7 } }]))
      .toEqual([{ day: 7, areas: ["reading", "speaking", "grammar"] }, { day: 14, areas: ["writing"] }]);
  });
  it("nothing open → nothing to name", () => {
    expect(dueCheckDays([skill("reading", null)], [{ due: null }])).toEqual([]);
    expect(dueCheckDays([], [])).toEqual([]);
  });
});
