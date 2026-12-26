import { useRef, useState } from "react";
import { shownChoices, type ExamItem, type ExamRules } from "@hospodar/domain";

/** The two ways to answer on an exam sheet: one choice, or the learner's own text. No key, no hint, no writing aid. */
export function ChoiceField({ item, answer, onAnswer, disabled, n }: { item: ExamItem; answer: string; onAnswer: (v: string) => void; disabled: boolean; /** Its number on a page with several questions. */ n?: number }) {
  const box = useRef<HTMLFieldSetElement>(null);
  return (
    <fieldset className="choices-set" ref={box} tabIndex={-1} disabled={disabled}>
      <legend lang="fi">{n !== undefined && `${n}. `}{item.prompt}</legend>
      {/* A fixed per-item order (the authored items put the key first in 6 of 10 choice items; never third); the answer
          keeps the option's place in the file, so checkpoints and scoring do not move. Oikein / Väärin keep their order. */}
      {shownChoices(item.id, item.options!).map(({ index, text_fi }) => {
        const val = item.kind === "boolean" ? (index === 0 ? "true" : "false") : String(index);
        return <label key={`${item.id}-${index}`} className="radio"><input type="radio" name={`ex-${item.id}`} checked={answer === val} onChange={() => onAnswer(val)} /> <span lang="fi">{text_fi}</span></label>;
      })}
      {/* As in the practice tests of the Finnish National Agency for Education: a choice can be taken back, and the question is then unanswered again.
          The button goes with the choice, so the focus is put on the question it belonged to. */}
      {answer !== "" && <button type="button" className="link-btn clear-choice" lang="fi" onClick={() => { box.current?.focus({ preventScroll: true }); onAnswer(""); }}>Tyhjennä valinta</button>}
    </fieldset>
  );
}

/** Where an answer is typed: exact Unicode, no writing aids; the words stay in the editor until the composition ends. */
export function AnswerField({ item, answer, onAnswer, onComposeStart, onComposeEnd, disabled, rules, label, rows }: {
  item: ExamItem; answer: string; onAnswer: (v: string) => void; rules: ExamRules; disabled: boolean; label: string; rows?: number;
  onComposeStart?: () => void; onComposeEnd?: (v: string) => void;
}) {
  // Keep IME interim text *only* in the editor. It is not a submitted answer and must not
  // be autosaved. The final exact Unicode string is sent on compositionend (or blur fallback).
  const composing = useRef(false);
  const [compositionDraft, setCompositionDraft] = useState<string | null>(null);
  const completeComposition = (value: string) => {
    if (!composing.current) return;
    composing.current = false;
    setCompositionDraft(null);
    onComposeEnd?.(value);
  };
  return (<>
    <label className="field" htmlFor={`ex-${item.id}`} lang="fi">{label}</label>
    {/* Exam discipline (EXAM-PILLAR-04, TZ-EXAM-12): no spellcheck, autocorrect, autocomplete, browser translation or
        writing-assistant extensions — the text is the learner's own. Exact Unicode and IME composition are kept. */}
    <textarea id={`ex-${item.id}`} className="answer" lang="fi" rows={rows ?? (item.skill === "writing" ? 8 : 4)}
      spellCheck={item.skill === "writing" && rules.spellcheck} autoCorrect="off" autoCapitalize="off" autoComplete="off" translate="no"
      onPaste={item.skill === "writing" && !rules.pasteAllowed ? e => e.preventDefault() : undefined}
      data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
      maxLength={12000} value={compositionDraft ?? answer} disabled={disabled}
      onChange={e => composing.current ? setCompositionDraft(e.currentTarget.value) : onAnswer(e.currentTarget.value)}
      onCompositionStart={e => { if (item.skill !== "writing") return; composing.current = true;
        setCompositionDraft(e.currentTarget.value); onComposeStart?.(); }}
      onCompositionEnd={e => completeComposition(e.currentTarget.value)}
      onBlur={e => completeComposition(e.currentTarget.value)} />
    {item.skill === "writing" && rules.counter !== "none" && (
      <p className="muted" aria-live="off" data-testid="exam-counter" lang="fi">{rules.counter === "words"
        ? `Sanoja: ${(compositionDraft ?? answer).trim().split(/\s+/).filter(Boolean).length}`
        : `Merkkejä: ${[...(compositionDraft ?? answer)].length}`}</p>
    )}
  </>);
}
