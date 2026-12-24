import { wordKey, type PlaceId, type StudyWord } from "@hospodar/domain";
import { themeWords } from "../content/lexicon.ts";
import { countUk } from "./formatUk.ts";

/** What the row «Слова теми» of a place says: how many words its ready set has and how many are in the dictionary already. */
export function ThemeWordsNote({ place, words }: { place: PlaceId; words: readonly Pick<StudyWord, "fi">[] }) {
  const set = themeWords(place), have = new Set(words.map(w => wordKey(w.fi))), mine = set.filter(e => have.has(wordKey(e.fi))).length;
  return <>{countUk(set.length, ["слово чи фраза", "слова й фрази", "слів і фраз"])} із реченнями{mine > 0 ? ` · у словнику: ${mine}` : " · обери, які вчити"}</>;
}
