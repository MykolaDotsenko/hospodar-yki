import { coreLook, wordKey, type StudyWord } from "@hospodar/domain";
import { coreItems } from "../content/lexicon.ts";
import { readCoreWords } from "../storage/coreWords.ts";
import { countUk } from "./formatUk.ts";

/** What a row that leads to «Базові слова» says: how many words were looked at, and what became of them. Counts, never a share. */
export function CoreWordsNote({ words }: { words: readonly Pick<StudyWord, "fi">[] }) {
  const look = coreLook(coreItems, readCoreWords(), new Set(words.map(w => wordKey(w.fi)))), sum = (k: "new" | "known" | "learning" | "waiting") => look.reduce((n, g) => n + g[k], 0);
  const left = sum("new"), all = coreItems.length;
  if (left === all) return <>{countUk(all, ["слово", "слова", "слів"])}, по 15 за раз</>;
  return <>{[`перевірено ${all - left} з ${all}`, sum("known") > 0 && `знаєш: ${sum("known")}`, sum("learning") > 0 && `у словнику: ${sum("learning")}`, sum("waiting") > 0 && `ще не додано: ${sum("waiting")}`].filter(Boolean).join(" · ")}</>;
}
