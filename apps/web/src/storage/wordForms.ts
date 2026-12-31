/**
 * The schedule of word forms («Форми слова», domain formDrill.ts), on this device only. Written and read back before the
 * key is shown; the newest stored record is read before each write, so two tabs keep each other's answers. Erased with
 * LEARN data, and part of the copy of all data: these are the learner's own answers and cannot be worked out again.
 */
import { NO_FORMS, parseFormRecord, withForm, type Card, type FormRecord } from "@hospodar/domain";

export const WORD_FORMS_KEY = "hospodar-yki:web:word-forms:v1";
export function readWordForms(): FormRecord {
  try { const raw = localStorage.getItem(WORD_FORMS_KEY); return (raw && parseFormRecord(JSON.parse(raw))) || NO_FORMS; } catch { return NO_FORMS; }
}
/** `before`: the card as it stood when the form was asked, so the learner's own word about the answer replaces the first judgement instead of adding a second one. Throws when the write is refused. */
export function saveWordForm(key: string, right: boolean, before: Card | undefined): FormRecord {
  const { [key]: _now, ...others } = readWordForms().forms;
  const next = withForm({ version: 1, forms: before ? { ...others, [key]: before } : others }, key, right), text = JSON.stringify(next);
  localStorage.setItem(WORD_FORMS_KEY, text);
  if (localStorage.getItem(WORD_FORMS_KEY) !== text) throw new Error("READBACK_MISMATCH");
  return next;
}
/** From a copy, only where no form is stored yet: a record made here is never replaced. Throws when the write is refused; returns the way back. */
export function restoreWordForms(record: FormRecord): () => void {
  if (hasWordForms()) throw Object.assign(new Error("NOT_EMPTY"), { code: "NOT_EMPTY" });
  const text = JSON.stringify(record);
  localStorage.setItem(WORD_FORMS_KEY, text);
  if (localStorage.getItem(WORD_FORMS_KEY) !== text) throw new Error("READBACK_MISMATCH");
  return () => localStorage.removeItem(WORD_FORMS_KEY);
}
export const hasWordForms = () => Object.keys(readWordForms().forms).length > 0;
/** Throws when the record is still there afterwards. */
export function clearWordForms(): void {
  localStorage.removeItem(WORD_FORMS_KEY);
  if (localStorage.getItem(WORD_FORMS_KEY) !== null) throw new Error("DELETE_NOT_VERIFIED");
}
