import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { MaskedWord, StudyWord, WordHint } from "@hospodar/domain";
import { livePhrase } from "../content/liveWords.ts";
import { VOICE_CREDIT } from "../content/soundAudio.ts";
import type { WordStore } from "../storage/wordStore.ts";
import { CreditLine } from "./CreditLine.tsx";
import { countUk } from "./formatUk.ts";
import { focusQuietly } from "./stepStart.ts";
import { WordPicture } from "./WordPicture.tsx";

/** What the next hint will open: the learner decides knowing how much it gives. */
const nameOf = (h: WordHint): string => {
  switch (h.kind) {
    case "cue": return "твоя асоціація";
    case "own": return "твоє речення";
    case "sentence": return "інше речення";
    case "photo": return "фото";
    case "meaning": return "значення";
    case "gap": return "речення з пропуском";
    case "letter": return h.lang === "uk" ? "перша літера значення" : "перша літера";
    case "half": return "половина слова";
    case "base": return "словникова форма";
  }
};
const LETTERS = ["літера", "літери", "літер"] as const;
/** The shown letters with a line for each hidden one; a screen reader hears the letters and how many there are in all. */
const Masked = ({ words, lang }: { words: readonly MaskedWord[]; lang: "fi" | "uk" }) => <>{words.map((w, i) => <span key={i} className="hint-letters">
  <span aria-hidden="true" lang={lang}>{w.shown}{" _".repeat(w.hidden)}</span>
  <span className="visually-hidden"><span lang={lang}>{w.shown}</span>, усього {countUk(w.shown.length + w.hidden, LETTERS)}{i < words.length - 1 ? "; " : ""}</span></span>)}</>;

/**
 * Hints beside a word that is being recalled (domain wordHints.ts): one tap opens one hint, and the button says which. The
 * opened ones stay until the answer. The newest hint takes the focus, so it is read out and never lies outside the screen.
 */
export function WordHints({ word, hints, open, onOpen, disabled, store, own, sentence }: {
  word: StudyWord; hints: readonly WordHint[]; open: number; onOpen: () => void; disabled: boolean;
  store: WordStore; own: { hasPicture: boolean; revision: number } | undefined; sentence: (s: { sentence_fi: string; mark: string }) => ReactNode;
}) {
  const newest = useRef<HTMLLIElement>(null), shown = hints.slice(0, open), next = hints[open];
  useLayoutEffect(() => { if (open > 0 && newest.current) { focusQuietly(newest.current); newest.current.scrollIntoView({ block: "nearest" }); } }, [open]);
  if (!hints.length) return null;
  const body = (h: WordHint): ReactNode => {
    switch (h.kind) {
      case "cue": return h.text;
      case "own": return <span lang="fi">{h.fi}</span>;
      case "sentence": return <><span lang="fi">{sentence({ sentence_fi: h.fi, mark: h.mark })}</span>{livePhrase(word.fi)?.fi === h.fi && <CreditLine c={VOICE_CREDIT} />}</>;
      case "photo": return <WordPicture word={word} store={store} own={own} quiet />;
      case "meaning": return h.uk;
      case "gap": return <span lang="fi">{h.before}<span className="word-gap"><span aria-hidden="true">＿＿＿</span><span className="visually-hidden" lang="uk">пропуск</span></span>{h.after}</span>;
      case "letter": case "half": return <Masked words={h.words} lang={h.lang} />;
      case "base": return <span lang="fi">{h.fi}</span>;
    }
  };
  return (
    <div className="word-hints" data-testid="word-hints">
      {shown.length > 0 && <ul aria-label="Відкриті підказки">{shown.map((h, i) => <li key={h.kind} data-hint={h.kind} ref={i === shown.length - 1 ? newest : undefined} tabIndex={-1}>
        <span className="hint-name">{nameOf(h)[0]!.toLocaleUpperCase("uk") + nameOf(h).slice(1)}</span> <span className="hint-body">{body(h)}</span></li>)}</ul>}
      {next && <button type="button" className="link-btn" disabled={disabled} onClick={onOpen}>{shown.length ? "Ще підказка" : "Підказка"}: {nameOf(next)}</button>}
    </div>
  );
}
