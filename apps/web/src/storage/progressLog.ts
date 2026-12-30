/**
 * The days and first results behind «Мій прогрес» (domain progressLevel.ts), on this device only. Derived from the learner's
 * progress and small; part of the copy of all data, erased with LEARN data. Every write is read back.
 */
import { NO_PROGRESS_LOG, parseProgressLog, type ProgressLog } from "@hospodar/domain";

export const PROGRESS_LOG_KEY = "hospodar-yki:web:progress-log:v1";

export function readProgressLog(): ProgressLog {
  try { const raw = localStorage.getItem(PROGRESS_LOG_KEY); return raw ? parseProgressLog(JSON.parse(raw)) : NO_PROGRESS_LOG; }
  catch { return NO_PROGRESS_LOG; }
}
/** Throws when the browser refused the write or read back something else. */
export function writeProgressLog(log: ProgressLog): void {
  const text = JSON.stringify(log);
  localStorage.setItem(PROGRESS_LOG_KEY, text);
  if (localStorage.getItem(PROGRESS_LOG_KEY) !== text) throw new Error("READBACK_MISMATCH");
}
/** One change to what is stored NOW, never to a copy a screen read earlier (a second tab). Nothing is written when nothing changed. */
export function updateProgressLog(change: (current: ProgressLog) => ProgressLog): ProgressLog {
  const now = readProgressLog(), next = change(now);
  if (next !== now) writeProgressLog(next);
  return next;
}
export const hasProgressLog = () => { const l = readProgressLog(); return Object.keys(l.texts).length > 0 || l.checks.length > 0 || l.open !== null; };
/** Throws when the log is still there afterwards. */
export function clearProgressLog(): void {
  localStorage.removeItem(PROGRESS_LOG_KEY);
  if (localStorage.getItem(PROGRESS_LOG_KEY) !== null) throw new Error("DELETE_NOT_VERIFIED");
}
