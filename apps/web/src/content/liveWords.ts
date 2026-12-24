import bank from "../../../../knowledge/dictionaries/b1/live-phrases-v1.json";
import { wordKey } from "@hospodar/domain";
import { learnerPool } from "./release.ts";
import { voicesOf } from "./soundAudio.ts";

/**
 * The words of the app's sets inside short phrases read by native speakers (Google FLEURS, CC BY 4.0): one phrase per word,
 * in the form the phrase needs. The ready sentences of the dictionary are read by one synthetic voice; here the same word
 * is met in another sentence and another, living voice (high-variability-phonetics, evidence-guided-listening).
 */
export interface LivePhrase { id: string; fi: string; uk: string; mark: string; src: string; other: string | null }
interface Row { id: string; text_fi: string; text_uk: string; words: { word_fi: string; mark_fi: string }[] }
export const liveRows: readonly Row[] = learnerPool(bank.items as readonly Row[]);
const byWord = new Map<string, LivePhrase>();
for (const row of liveRows) {
  const [first, second] = voicesOf(row.id);
  if (first) for (const w of row.words) byWord.set(wordKey(w.word_fi), { id: row.id, fi: row.text_fi, uk: row.text_uk, mark: w.mark_fi, src: first.src, other: second?.src ?? null });
}
/** A native speaker's phrase with this dictionary word, or null. */
export const livePhrase = (fi: string): LivePhrase | null => byWord.get(wordKey(fi)) ?? null;
export const liveWordCount = byWord.size;
