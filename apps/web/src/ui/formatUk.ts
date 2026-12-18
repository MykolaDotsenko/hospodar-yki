/**
 * Ukrainian number words for learner-facing labels: a clip length a learner can picture («24 с», «2 хв 24 с») instead of
 * «0.4 хв» with an English decimal point, and plural forms that agree with the number («2 питання», «5 питань»).
 */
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
  if (value > 0 && value < 0.05) return "менш як 0,1 МБ";
  return `${new Intl.NumberFormat("uk", { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value)} ${unit}`;
}

/** Ukrainian noun form for a count: forms = [one, few, many], e.g. ["питання", "питання", "питань"]. */
export function countUk(n: number, forms: readonly [one: string, few: string, many: string]): string {
  const c = rules.select(n);
  return `${n} ${c === "one" ? forms[0] : c === "few" ? forms[1] : forms[2]}`;
}
