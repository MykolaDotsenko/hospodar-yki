/**
 * What the learner said about the core words («знаю» / «ще ні»), on this device only. Written at once after each word, so a
 * round left half way loses nothing; the newest stored record is read before each write, so two tabs do not overwrite each
 * other's words. Erased with LEARN data. The words to learn live in «Мій словник», which is part of the data copy.
 */
import { NO_CORE_ANSWERS, parseCoreRecord, withCoreAnswer, type CoreRecord, type LocalDate } from "@hospodar/domain";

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

export const hasCoreWords = () => Object.keys(readCoreWords().words).length > 0;

/** Throws when the record is still there afterwards. */
export function clearCoreWords(): void {
  localStorage.removeItem(CORE_WORDS_KEY);
  if (localStorage.getItem(CORE_WORDS_KEY) !== null) throw new Error("DELETE_NOT_VERIFIED");
}
