/**
 * What the learner said about the core words («знаю» / «ще ні»), on this device only. Written at once after each word, so a
 * round left half way loses nothing; the newest stored record is read before each write, so two tabs do not overwrite each
 * other's words. Erased with LEARN data and part of the copy of all data. The words to learn live in «Мій словник».
 */
import { NO_CORE_ANSWERS, parseCoreRecord, parseDailyNew, withCoreAnswer, type CoreRecord, type DailyNew, type LocalDate } from "@hospodar/domain";

export const CORE_WORDS_KEY = "hospodar-yki:web:core-words:v1";

export function readCoreWords(): CoreRecord {
  try { const raw = localStorage.getItem(CORE_WORDS_KEY); return (raw && parseCoreRecord(JSON.parse(raw))) || NO_CORE_ANSWERS; }
  catch { return NO_CORE_ANSWERS; }
}

/** Throws when the browser refused the write or read back something else. */
export function saveCoreAnswer(id: string, known: boolean, at: LocalDate): CoreRecord {
  const next = withCoreAnswer(readCoreWords(), id, known, at), text = JSON.stringify(next);
  localStorage.setItem(CORE_WORDS_KEY, text);
  if (localStorage.getItem(CORE_WORDS_KEY) !== text) throw new Error("READBACK_MISMATCH");
  return next;
}

/** From a copy, only where nothing was said yet: an answer given here is never replaced. Throws when the write is refused; returns the way back. */
export function restoreCoreWords(record: CoreRecord): () => void {
  if (hasCoreWords()) throw Object.assign(new Error("NOT_EMPTY"), { code: "NOT_EMPTY" });
  const text = JSON.stringify(record);
  localStorage.setItem(CORE_WORDS_KEY, text);
  if (localStorage.getItem(CORE_WORDS_KEY) !== text) throw new Error("READBACK_MISMATCH");
  return () => localStorage.removeItem(CORE_WORDS_KEY);
}
export const hasCoreWords = () => Object.keys(readCoreWords().words).length > 0;

/** Throws when the record is still there afterwards. */
export function clearCoreWords(): void {
  localStorage.removeItem(CORE_WORDS_KEY);
  localStorage.removeItem(DAILY_NEW_KEY);
  if (localStorage.getItem(CORE_WORDS_KEY) !== null) throw new Error("DELETE_NOT_VERIFIED");
}

/** How many new words a day the learner chose (domain dailyWords.ts). A setting: nothing breaks when the browser keeps none. */
export const DAILY_NEW_KEY = "hospodar-yki:web:daily-new-words:v1";
export const readDailyNew = (): DailyNew => { try { return parseDailyNew(Number(localStorage.getItem(DAILY_NEW_KEY))); } catch { return parseDailyNew(null); } };
export const saveDailyNew = (n: DailyNew): void => { try { localStorage.setItem(DAILY_NEW_KEY, String(n)); } catch { /* the choice holds until the page closes */ } };
