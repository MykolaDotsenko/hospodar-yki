import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { MaskedWord } from "@hospodar/domain";
import { countUk } from "./formatUk.ts";
import { focusQuietly } from "./stepStart.ts";

const LETTERS = ["літера", "літери", "літер"] as const;
/** The shown letters with a line for each hidden one; a screen reader hears the letters and how many there are in all. */
export const Masked = ({ words, lang }: { words: readonly MaskedWord[]; lang: "fi" | "uk" }) => <>{words.map((w, i) => <span key={i} className="hint-letters">
  <span aria-hidden="true" lang={lang}>{w.shown}{" _".repeat(w.hidden)}</span>
  <span className="visually-hidden"><span lang={lang}>{w.shown}</span>, усього {countUk(w.shown.length + w.hidden, LETTERS)}{i < words.length - 1 ? "; " : ""}</span></span>)}</>;
/** The place of a word that is left out. */
export const Gap = () => <span className="word-gap"><span aria-hidden="true">＿＿＿</span><span className="visually-hidden" lang="uk">пропуск</span></span>;

/** One hint: `name` says what it opens, because the learner decides knowing how much it gives. */
export interface HintItem { kind: string; name: string; body: ReactNode }

/**
 * Hints beside something that is being recalled (domain wordHints.ts, phraseHints.ts): one tap opens one hint, and the
 * button says which. The opened ones stay until the answer. The newest hint takes the focus, so it is read out and never
 * lies outside the screen.
 */
export function HintSteps({ hints, open, onOpen, disabled = false, testId }: { hints: readonly HintItem[]; open: number; onOpen: () => void; disabled?: boolean; testId: string }) {
  const newest = useRef<HTMLLIElement>(null), before = useRef(open), shown = hints.slice(0, open), next = hints[open];
  useLayoutEffect(() => {
    if (open > before.current && newest.current) { focusQuietly(newest.current); newest.current.scrollIntoView({ block: "nearest" }); }   // opened now, not put back from a kept draft
    before.current = open;
  }, [open]);
  if (!hints.length) return null;
  return (
    <div className="word-hints" data-testid={testId}>
      {shown.length > 0 && <ul aria-label="Відкриті підказки">{shown.map((h, i) => <li key={h.kind} data-hint={h.kind} ref={i === shown.length - 1 ? newest : undefined} tabIndex={-1}>
        <span className="hint-name">{h.name[0]!.toLocaleUpperCase("uk") + h.name.slice(1)}</span> <span className="hint-body">{h.body}</span></li>)}</ul>}
      {next && <button type="button" className="link-btn" disabled={disabled} onClick={onOpen}>{shown.length ? "Ще підказка" : "Підказка"}: {next.name}</button>}
    </div>
  );
}
