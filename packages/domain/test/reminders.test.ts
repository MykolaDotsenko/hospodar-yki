import { describe, expect, it } from "vitest";
import { firstReminder, reminderCalendar, reminderProblem, reminderUntil, type ReminderChoice } from "../src/index.ts";

const now = new Date("2026-12-25T10:00:00Z"), at = { today: "2026-12-25", clock: "12:00", now, url: "https://x.test/app/" };   // a Friday
const choice: ReminderChoice = { days: ["WE", "MO"], time: "18:30", minutes: 20 };
const lines = (ics: string) => ics.replace(/\r\n /g, "").split("\r\n");

describe("reminders only for those who ask", () => {
  it("LE-12 the calendar file has the learner's own days, time and length, and always an end: the day before the exam, else eight weeks", () => {
    const r = reminderCalendar(choice, at);
    if (!r.ok) throw new Error(r.reason);
    expect([r.first, r.until]).toEqual(["2026-12-28", "2027-02-19"]);
    expect(lines(r.ics)).toEqual(expect.arrayContaining(["DTSTART:20261228T183000", "DURATION:PT20M", "RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270219T235959", "SUMMARY:Фінська: 20 хвилин", "TRIGGER:PT0M"]));
    const exam = reminderCalendar(choice, { ...at, exam: "2027-01-16" });
    expect(exam.ok && exam.until).toBe("2027-01-15");
    expect(reminderUntil("2027-01-17", "2027-01-16")).toBe("2027-03-14");                          // the exam is over
    expect(reminderCalendar({ ...choice, days: ["TU"] }, { ...at, exam: "2026-12-28" })).toEqual({ ok: false, reason: "NOTHING_LEFT" });
  });
  it("LE-12 today counts only while its time is still ahead", () => {
    const friday = { ...choice, days: ["FR" as const] };
    expect(firstReminder(friday, "2026-12-25", "12:00", "2027-02-19")).toBe("2026-12-25");
    expect(firstReminder(friday, "2026-12-25", "18:30", "2027-02-19")).toBe("2027-01-01");
  });
  it("COG-12/PSY-08 no reminder in the night, none without a day; the words count nothing and press nobody", () => {
    expect(["06:59", "07:00", "21:00", "21:01", "00:30"].map(time => reminderProblem({ ...choice, time }))).toEqual(["NIGHT", null, null, "NIGHT", "NIGHT"]);
    expect(reminderProblem({ ...choice, days: [] })).toBe("NO_DAYS");
    expect(["", "7:00", "25:00"].map(time => reminderProblem({ ...choice, time }))).toEqual(["BAD_TIME", "BAD_TIME", "BAD_TIME"]);
    const r = reminderCalendar(choice, at);
    expect(r.ok && r.ics).toMatch(/теж гаразд/);
    expect(r.ok && lines(r.ics).join("\n")).not.toMatch(/серія|поспіль|втрат|не забудь|мусиш|треба|пропусти/i);
  });
  it("LE-12 every line is a calendar line: 75 bytes at most, no letter cut in two, commas and semicolons escaped", () => {
    const r = reminderCalendar(choice, at);
    if (!r.ok) throw new Error(r.reason);
    const raw = r.ics.split("\r\n");
    expect(raw.pop()).toBe("");
    for (const l of raw) expect(encodeURIComponent(l).replace(/%[0-9A-F]{2}/g, "x").length, l).toBeLessThanOrEqual(75);
    expect(r.ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(lines(r.ics).find(l => l.startsWith("DESCRIPTION:Твій"))).toBe("DESCRIPTION:Твій час для фінської. Не сьогодні — теж гаразд: нічого не пропаде. Щоб нагадування зникли\\, видали цю подію з календаря.");
    const later = reminderCalendar(choice, { ...at, now: new Date(now.getTime() + 60_000) });
    const seq = (x: typeof r | typeof later) => x.ok ? Number(/SEQUENCE:(\d+)/.exec(x.ics)![1]) : NaN;
    expect(seq(later)).toBe(seq(r) + 1);                                                           // a newer choice replaces the older event
    expect(seq(r)).toBeGreaterThan(0);
  });
});
