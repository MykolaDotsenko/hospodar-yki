/**
 * Ukrainian number words for learner-facing labels: a clip length a learner can picture («24 с», «2 хв 24 с») instead of
 * «0.4 хв» with an English decimal point, and plural forms that agree with the number («2 питання», «5 питань»).
 */
import type { CheckArea, DueCheckDay } from "@hospodar/domain";

const rules = new Intl.PluralRules("uk");

/** «24 с», «1 хв», «2 хв 24 с». Rounded to whole seconds; negative or missing lengths read as 0 с. */
export function durationUk(seconds: number): string {
  const s = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const m = Math.floor(s / 60), r = s % 60;
  return m === 0 ? `${r} с` : r === 0 ? `${m} хв` : `${m} хв ${r} с`;
}

/** A file or storage size as a learner reads it: decimal comma, «ГБ» from 1024 МБ — «2,2 МБ», «23 МБ», «10 ГБ», never «10242 МБ». */
export function sizeUk(bytes: number): string {
  const mb = Math.max(0, Number.isFinite(bytes) ? bytes : 0) / 1024 / 1024;
  const [value, unit] = mb >= 1024 ? [mb / 1024, "ГБ"] : [mb, "МБ"];
  if (value > 0 && value < 0.05) return "менш як 0,1\u00a0МБ";
  return `${new Intl.NumberFormat("uk", { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value)}\u00a0${unit}`;
}

/** Ukrainian noun form for a count: forms = [one, few, many], e.g. ["питання", "питання", "питань"]. */
export function countUk(n: number, forms: readonly [one: string, few: string, many: string]): string {
  const c = rules.select(n);
  return `${n} ${c === "one" ? forms[0] : c === "few" ? forms[1] : forms[2]}`;
}

/** «1 день», «3 дні», «7 днів», «21 день» — a count of days as a learner says it, never «7 дн.». */
export const daysUk = (n: number) => countUk(n, ["день", "дні", "днів"]);

/** The first CEFR level or range in a note, written as the app writes ranges: «B1+-B2» → «B1+–B2», «A2 - B1» → «A2–B1».
 * null when the note names no level. */
export function levelRange(note: string): string | null {
  const m = /([ABC][12](?:\.[123])?\+?)(?:\s*[-–]\s*([ABC][12](?:\.[123])?\+?))?/.exec(note);
  return m ? (m[2] ? `${m[1]}–${m[2]}` : m[1]!) : null;
}

/**
 * A catalog's free-text level note («A1-A2 publisher stated / bridge into B1», «B1-estimate», «B1-B2: explicitly claimed
 * by creator») shown to a learner as the level and who gave it, in Ukrainian — never the editor's English note.
 * Without a recognisable level the note is left out rather than shown raw.
 */
export function levelUk(note: string): string {
  const level = levelRange(note);
  if (!level) return "рівень не вказано";
  const byAuthor = /publisher|creator/i.test(note) && !/editor estimate|publisher level unconfirmed/i.test(note);
  return `орієнтовно ${level} (${byAuthor ? "за словами автора" : "оцінка редакції"})`;
}

/** A calendar day as a learner in Finland or Ukraine writes it: «2026-12-21» → «21.12.2026». */
export const dateUk = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
const dayNo = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000;
/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export const daysBetween = (from: string, to: string) => dayNo(to) - dayNo(from);
/** «завтра (19.12.2026)», «через 3 дні (21.12.2026)» — a day the learner can plan for. */
export function whenUk(day: string, today: string): string {
  const n = daysBetween(today, day);
  return `${n === 1 ? "завтра" : `через ${daysUk(n)}`} (${dateUk(day)})`;
}

const AREA_UK: Record<CheckArea, string> = { reading: "читання", listening: "аудіювання", writing: "письмо", speaking: "говоріння", grammar: "граматика" };
/** «a», «a й b», «a, b і c»: «і» before a vowel, «й» otherwise (every listed word ends in a vowel). */
export function listUk(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? "";
  const last = words[words.length - 1]!;
  return `${words.slice(0, -1).join(", ")}${/^[аеєиіїоуюя]/i.test(last) ? " і " : " й "}${last}`;
}
/** Why a delayed check is due today: the day after the first answer and what is checked (domain dueCheckDays). */
export function checkDaysUk(days: readonly DueCheckDay[]): string {
  const what = (d: DueCheckDay) => listUk(d.areas.map(a => AREA_UK[a]));
  if (days.length === 0) return "";
  if (days.length === 1) return `настав ${days[0]!.day}-й день після початку практики — ${what(days[0]!)}`;
  return `настали дні перевірки після початку практики: ${days.map(d => `${d.day}-й — ${what(d)}`).join("; ")}`;
}

/** Why this part of the exam now (domain skillTurn.ts). `first`: it stands first in the turn, so «найменше» is true of it. */
export const turnUk = (t: { reason: string; days: number; right: number; of: number }, first = true): string =>
  t.reason === "never_practised" ? "з цієї навички ще немає жодної твоєї відповіді"
    : t.reason === "weaker" ? `тут більше помилок: з останніх ${t.of} перших відповідей правильних ${t.right}`
      : t.days === 0 ? "за останні чотири тижні тут не було жодного дня практики"
        : `${first ? "тут найменше днів практики" : "днів практики тут"} за останні чотири тижні: ${t.days}`;
