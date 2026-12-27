import { Fragment, type ReactNode } from "react";
import type { PracticeHint } from "@hospodar/domain";
import { Gap, HintSteps, Masked } from "./HintSteps.tsx";

const nameOf = (h: PracticeHint): string => {
  switch (h.kind) {
    case "cue": return "твоя асоціація";
    case "context": return "речення з пропуском";
    case "verb": return "дієслово";
    case "base": return "словникова форма";
    case "parts": return "з чого складене слово";
    case "letter": return h.words.length > 1 ? (h.lang === "uk" ? "перші літери значення" : "перші літери") : h.lang === "uk" ? "перша літера значення" : "перша літера";
    case "half": return h.words.length > 1 ? "половина кожного слова" : "половина слова";
  }
};
const bodyOf = (h: PracticeHint): ReactNode => {
  switch (h.kind) {
    case "cue": return h.text;
    case "context": return <span lang="fi">{h.parts.map((p, i) => <Fragment key={i}>{i > 0 && <Gap />}{p}</Fragment>)}</span>;
    case "verb": case "base": return <span lang="fi">{h.fi}</span>;
    case "parts": return <span lang="fi">{h.fi.join(" + ")}</span>;
    case "letter": case "half": return <Masked words={h.words} lang={h.lang} />;
  }
};
/** Hints beside a phrase, a verb with its case or a marked word in «Практика» (domain phraseHints.ts). */
export const PracticeHints = ({ hints, open, onOpen }: { hints: readonly PracticeHint[]; open: number; onOpen: () => void }) =>
  <HintSteps testId="practice-hints" hints={hints.map(h => ({ kind: h.kind, name: nameOf(h), body: bodyOf(h) }))} open={open} onOpen={onOpen} />;
