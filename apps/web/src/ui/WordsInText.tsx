import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { wordReady, type StudyWord, type UsedWord } from "@hospodar/domain";
import { usedIn } from "../check/textCheck.ts";
import { afterPress } from "./afterPress.ts";
import { countUk } from "./formatUk.ts";
import { OwnWordsContext } from "./ownTextsContext.ts";
import { useWhenSeen } from "./whenSeen.ts";

/** More names than this make the line a list nobody reads. */
const NAMED = 8;
/** Fewer words than this are an answer, not a text. */
const TEXT_LEAST = 6;

/** The dictionary words found in each text; null while the texts are read or when they cannot be (then nothing is said). */
export function useUsedWords(texts: readonly string[], looked: readonly StudyWord[], draw: (show: () => void) => void = show => show()): readonly UsedWord[][] | null {
  const key = JSON.stringify([texts, looked.map(w => w.key)]), [got, setGot] = useState<{ key: string; used: UsedWord[][] } | null>(null);
  useEffect(() => {
    if (texts.length === 0 || looked.length === 0) return;
    let live = true;
    void usedIn(texts, looked).then(used => draw(() => afterPress(() => { if (live) setGot({ key, used }); })), () => undefined);
    return () => { live = false; };
  }, [key]);
  return got?.key === key ? got.used : null;
}

/**
 * After an own text is saved (chunk-learning, spaced-retrieval): which words of the learner's dictionary stand in it, in the
 * form they have there. It says only what it found: no count of what is missing, no score, and the schedule does not move.
 */
export function WordsInText({ texts }: { texts: readonly string[] }) {
  const all = useContext(OwnWordsContext), ready = useMemo(() => all.filter(wordReady), [all]), place = useRef<HTMLDivElement>(null);
  const own = [...new Set(texts.map(t => t.trim()).filter(t => (t.match(/\p{L}+/gu) ?? []).length >= TEXT_LEAST))];
  const found = useUsedWords(own, ready, useWhenSeen(place));
  const fi = useMemo(() => new Map(all.map(w => [w.key, w.fi])), [all]), seen = new Set<string>();
  // «ruoka» marked in two texts is one word here
  const used = (found ?? []).flat().filter(u => { const k = (fi.get(u.key) ?? u.key).toLocaleLowerCase("fi"); return !seen.has(k) && !!seen.add(k); });
  if (used.length === 0) return <div ref={place} />;
  return (
    <div ref={place} data-testid="words-in-text">
      <p><strong>Слова з твого словника {own.length > 1 ? "в цих текстах" : "в цьому тексті"}:</strong>{" "}
        {used.slice(0, NAMED).map((u, i) => { const base = fi.get(u.key)!; return (
          <span key={u.key}>{i > 0 && ", "}<span lang="fi">{u.form}</span>{base.toLocaleLowerCase("fi") !== u.form.toLocaleLowerCase("fi") && <span className="muted"> (<span lang="fi">{base}</span>)</span>}</span>); })}
        {used.length > NAMED && <> і ще {countUk(used.length - NAMED, ["слово", "слова", "слів"])}</>}.</p>
    </div>
  );
}
