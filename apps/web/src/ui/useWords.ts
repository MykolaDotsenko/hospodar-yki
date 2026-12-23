import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StoredWord, StoredWords, WordStore } from "../storage/wordStore.ts";

export interface Words { list: readonly StoredWord[]; byId: ReadonlyMap<string, StoredWord>; unreadable: number; loaded: boolean; failed: boolean; reload: () => Promise<void> }

/** The learner's own words, read once and again after every change (here or in another tab, when this one is shown again). */
export function useWords(store: WordStore): Words {
  const [words, setWords] = useState<StoredWords | null>(null);
  const [failed, setFailed] = useState(false);
  const turn = useRef(0);
  const reload = useCallback(async () => {
    const mine = ++turn.current;
    try { const w = await store.all(); if (mine === turn.current) { setWords(w); setFailed(false); } }
    catch { if (mine === turn.current) setFailed(true); }
  }, [store]);
  useEffect(() => {
    void reload();
    const seen = () => { if (document.visibilityState === "visible") void reload(); };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [reload]);
  const list = words?.words;
  return useMemo(() => ({ list: list ?? [], byId: new Map((list ?? []).map(w => [w.word.id, w])), unreadable: words?.unreadable ?? 0, loaded: words !== null, failed, reload }), [list, words, failed, reload]);
}
