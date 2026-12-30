import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { OFFER_FROM_STAGE, OFFER_LEAST, wordReady, wordsToOffer, type StudyWord } from "@hospodar/domain";
import { usedIn } from "../check/textCheck.ts";
import { freeTexts } from "../content/ownTextLabels.ts";
import { afterPress } from "./afterPress.ts";
import { OwnTextsContext, OwnWordsContext } from "./ownTextsContext.ts";

/**
 * Before an own text (chunk-learning, spaced-retrieval, yki-constructive-alignment): a few words of the learner's own dictionary
 * to use in it. Closed and optional; the meaning first, the Finnish word one tap away and whole (DEC-08). Nothing is stored;
 * `onShown` lets the task note that Finnish words were open. Never in a new situation, a check, a timed training or the exam.
 */
export function WordsForText({ place = null, onShown }: { place?: string | null; onShown?: () => void }) {
  const words = useContext(OwnWordsContext), state = useContext(OwnTextsContext);
  const [offer, setOffer] = useState<readonly StudyWord[] | null>(null), [shown, setShown] = useState<readonly string[]>([]);
  const asked = useRef(false), live = useRef(true), revealed = useRef<HTMLElement>(null);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => { if (shown.length > 0) revealed.current?.focus(); }, [shown]);
  const enough = useMemo(() => words.filter(w => wordReady(w) && w.card.stage >= OFFER_FROM_STAGE).length >= OFFER_LEAST, [words]);
  if (!enough && !offer) return null;
  async function open() {
    if (asked.current) return;
    asked.current = true;
    const used = usedIn(state ? freeTexts(state) : [], words).then(found => new Set(found.flat().map(u => u.key)), () => new Set<string>());
    const themes = import("../content/lexicon.ts").then(m => (w: StudyWord) => place !== null && m.lookUp(w.fi)?.place === place, () => () => false);
    const [recent, ofTheme] = await Promise.all([used, themes]);
    afterPress(() => { if (live.current) setOffer(wordsToOffer(words, recent, ofTheme)); });
  }
  return (
    <details className="why words-for-text" data-testid="words-for-text" onToggle={e => { if (e.currentTarget.open) void open(); }}>
      <summary>Ужити слова з мого словника</summary>
      <p>Згадай ці слова фінською і вживи ті, що сюди пасують. Усі вживати не треба.</p>
      {offer === null ? <p role="status">Добираю слова…</p> : <ul className="skill-lines">
        {offer.map(w => <li key={w.key}><span>{w.uk}</span>{shown.includes(w.key)
          ? <strong lang="fi" tabIndex={-1} {...(w.key === shown.at(-1) ? { ref: revealed } : {})}>{w.fi}</strong>
          : <button type="button" className="link-btn" onClick={() => { onShown?.(); setShown(s => [...s, w.key]); }}>Показати<span className="visually-hidden"> фінською: {w.uk}</span></button>}</li>)}
      </ul>}
    </details>
  );
}
