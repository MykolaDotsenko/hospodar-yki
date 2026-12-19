import { useEffect, useRef } from "react";

/**
 * ä ö Ä Ö under a LEARN Finnish answer field (E07-G04, SD-G08; a fair first attempt). A keyed answer is matched exactly and
 * 46 of the 162 keys contain ä or ö, so a learner whose keyboard has no ä/ö (a Ukrainian + English layout on a computer)
 * would be marked wrong for a form they know but cannot type. Each button puts its letter at the field's cursor through
 * the field's own input path — the screen's state, its draft save and the field's maxLength see an ordinary edit — and the
 * field keeps the focus, so a phone keyboard stays open. The same four letters under every field, whatever the key: the
 * row says nothing about the answer. Never in the exam (the OPH 2027 editor is not verified, TZ-EXAM-12; the exam has its
 * own keyboard check). The learner can hide the row for the whole app (footer «Кнопки ä ö»); presentation only.
 */
export const FI_LETTERS = ["ä", "ö", "Ä", "Ö"] as const;

/** Insert text at the field's cursor as if typed; false, and nothing changed, when the field is closed or full. */
export function insertAtCaret(field: HTMLInputElement | HTMLTextAreaElement, text: string): boolean {
  if (field.disabled || field.readOnly) return false;
  const length = field.value.length;
  const start = field.selectionStart ?? length, end = field.selectionEnd ?? start;
  if (field.maxLength >= 0 && length - (end - start) + text.length > field.maxLength) return false;
  field.setRangeText(text, start, end, "end");
  field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
  return true;
}

export function FinnishLetters({ target, disabled = false }: { target: string; disabled?: boolean }) {
  const composing = useRef(false);
  useEffect(() => {                                   // an unfinished IME word in this field (Android, predictive text)
    const mark = (on: boolean) => (e: Event) => { if ((e.target as Element | null)?.id === target) composing.current = on; };
    const start = mark(true), end = mark(false);
    document.addEventListener("compositionstart", start, true);
    document.addEventListener("compositionend", end, true);
    return () => { document.removeEventListener("compositionstart", start, true); document.removeEventListener("compositionend", end, true); };
  }, [target]);
  const insert = (letter: string) => {
    const field = document.getElementById(target);
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
    if (composing.current) { field.blur(); composing.current = false; }   // the open word is committed first, never split
    const start = field.selectionStart, end = field.selectionEnd;         // the learner's own cursor, read before any focus
    if (document.activeElement !== field) {                               // a keyboard user returns to the text…
      field.focus({ preventScroll: true });
      if (start !== null && end !== null) field.setSelectionRange(start, end);   // …at the same place (no engine selects all)
    }
    insertAtCaret(field, letter);
  };
  return (
    <div className="fi-letters" role="group" aria-label="Фінські літери: вставити в поле" data-testid={`fi-letters-${target}`}>
      {FI_LETTERS.map(letter => (
        <button key={letter} type="button" disabled={disabled} title={`Вставити ${letter}`}
          onMouseDown={e => e.preventDefault()} onClick={() => insert(letter)}><span lang="fi">{letter}</span></button>
      ))}
    </div>
  );
}
