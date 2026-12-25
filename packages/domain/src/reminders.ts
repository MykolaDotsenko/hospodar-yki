/**
 * Reminders only for those who ask (LE-12, COG-12, PSY-08; MOT-03 keeps the default at none).
 *
 * The app sends nothing: it writes a calendar file with the learner's own days and time, and their own calendar reminds
 * them – or stops, when they delete the event there. The words ask for nothing and count nothing. Daytime only (no evening
 * marathon), and never without an end: the day before the exam, or eight weeks.
 */
export const REMINDER_FIRST = "07:00", REMINDER_LAST = "21:00", REMINDER_WEEKS = 8;
export const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;
export type Weekday = (typeof WEEKDAYS)[number];
export interface ReminderChoice { days: readonly Weekday[]; time: string; minutes: number }
export type ReminderProblem = "NO_DAYS" | "BAD_TIME" | "NIGHT" | "NOTHING_LEFT";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const plus = (iso: string, n: number) => new Date(day(iso).getTime() + n * 86_400_000).toISOString().slice(0, 10);
const weekday = (iso: string): Weekday => WEEKDAYS[(day(iso).getUTCDay() + 6) % 7]!;

export function reminderProblem(c: ReminderChoice): Exclude<ReminderProblem, "NOTHING_LEFT"> | null {
  if (!c.days.length) return "NO_DAYS";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.time)) return "BAD_TIME";
  return c.time < REMINDER_FIRST || c.time > REMINDER_LAST ? "NIGHT" : null;
}

/** The last day a reminder may come: the day before the exam while it is ahead, else eight weeks from today. */
export const reminderUntil = (today: string, exam?: string | null): string => exam && exam > today ? plus(exam, -1) : plus(today, REMINDER_WEEKS * 7);

/** The first chosen day from now on; null when none comes before the end. */
export function firstReminder(c: ReminderChoice, today: string, clock: string, until: string): string | null {
  for (let n = clock < c.time ? 0 : 1; n <= 7; n++) { const d = plus(today, n); if (d > until) return null; if (c.days.includes(weekday(d))) return d; }
  return null;
}

const text = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
/** A calendar line holds 75 bytes; a longer one goes on after a space (RFC 5545 §3.1), never in the middle of a letter. */
function fold(line: string): string {
  const out: string[] = []; let row = "", size = 0;
  for (const ch of line) {
    const code = ch.codePointAt(0)!, n = code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;   // UTF-8 bytes
    if (size + n > 74) { out.push(row); row = " "; size = 1; }
    row += ch; size += n;
  }
  return [...out, row].join("\r\n");
}

/**
 * The calendar file. The time is the clock time of wherever the learner is. The event keeps one name (UID) and a growing
 * number, so that a calendar which supports it replaces the earlier choice instead of adding a second one.
 */
export function reminderCalendar(c: ReminderChoice, at: { today: string; clock: string; now: Date; exam?: string | null; url: string }):
  { ok: true; ics: string; first: string; until: string } | { ok: false; reason: ReminderProblem } {
  const problem = reminderProblem(c);
  if (problem) return { ok: false, reason: problem };
  const until = reminderUntil(at.today, at.exam), first = firstReminder(c, at.today, at.clock, until);
  if (!first) return { ok: false, reason: "NOTHING_LEFT" };
  const plain = (iso: string) => iso.replaceAll("-", ""), stamp = at.now.toISOString().replace(/[-:]|\.\d+/g, "");
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Hospodar YKI//Reminders//UK", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", "UID:study-time@hospodar-yki", `SEQUENCE:${Math.floor(at.now.getTime() / 60_000) - 29_000_000}`, `DTSTAMP:${stamp}`,
    `DTSTART:${plain(first)}T${c.time.replace(":", "")}00`, `DURATION:PT${c.minutes}M`,
    `RRULE:FREQ=WEEKLY;BYDAY=${WEEKDAYS.filter(d => c.days.includes(d)).join(",")};UNTIL=${plain(until)}T235959`,
    `SUMMARY:${text(`Фінська: ${c.minutes} хвилин`)}`,
    `DESCRIPTION:${text("Твій час для фінської. Не сьогодні — теж гаразд: нічого не пропаде. Щоб нагадування зникли, видали цю подію з календаря.")}`,
    `URL:${at.url}`, "TRANSP:TRANSPARENT",
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${text("Час для фінської, якщо зручно")}`, "TRIGGER:PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"];
  return { ok: true, ics: lines.map(fold).join("\r\n") + "\r\n", first, until };
}
