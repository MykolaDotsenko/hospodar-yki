import type { ReactNode } from "react";
import type { StudyWord, WordHint } from "@hospodar/domain";
import { livePhrase } from "../content/liveWords.ts";
import { VOICE_CREDIT } from "../content/soundAudio.ts";
import type { WordStore } from "../storage/wordStore.ts";
import { CreditLine } from "./CreditLine.tsx";
import { Gap, HintSteps, Masked } from "./HintSteps.tsx";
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
/** Hints beside a word of «Мій словник» that is being recalled (domain wordHints.ts). */
export function WordHints({ word, hints, open, onOpen, disabled, store, own, sentence }: {
  word: StudyWord; hints: readonly WordHint[]; open: number; onOpen: () => void; disabled: boolean;
  store: WordStore; own: { hasPicture: boolean; revision: number } | undefined; sentence: (s: { sentence_fi: string; mark: string }) => ReactNode;
}) {
  const body = (h: WordHint): ReactNode => {
    switch (h.kind) {
      case "cue": return h.text;
      case "own": return <span lang="fi">{h.fi}</span>;
      case "sentence": return <><span lang="fi">{sentence({ sentence_fi: h.fi, mark: h.mark })}</span>{livePhrase(word.fi)?.fi === h.fi && <CreditLine c={VOICE_CREDIT} />}</>;
      case "photo": return <WordPicture word={word} store={store} own={own} quiet />;
      case "meaning": return h.uk;
      case "gap": return <span lang="fi">{h.before}<Gap />{h.after}</span>;
      case "letter": case "half": return <Masked words={h.words} lang={h.lang} />;
      case "base": return <span lang="fi">{h.fi}</span>;
    }
  };
  return <HintSteps testId="word-hints" hints={hints.map(h => ({ kind: h.kind, name: nameOf(h), body: body(h) }))} open={open} onOpen={onOpen} disabled={disabled} />;
}
