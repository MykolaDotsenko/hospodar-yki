/**
 * Recorded example sentences of the app's own words (assets/audio/words, one synthetic voice; scripts/render_word_audio.py).
 * A recording belongs to a sentence, not to a word: a sentence the learner has changed has none, so what is heard and
 * what is written beside it can never differ. The file is named after the entry; CI checks it against the printed sentence.
 */
import notByEar from "../../../../assets/audio/words/not-by-ear.json";
import { markAt, type StudyWord } from "@hospodar/domain";
import { voicedEntries } from "./lexicon.ts";
import { livePhrase } from "./liveWords.ts";
import { readerName, readerSrc } from "./readers.ts";

const files = import.meta.glob("../../../../assets/audio/words/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const bySentence = new Map<string, string>();
for (const e of voicedEntries) { const url = readerSrc(`assets/audio/words/${e.ref}.ogg`) ?? files[`../../../../assets/audio/words/${e.ref}.ogg`]; if (url && !bySentence.has(e.sentence_fi)) bySentence.set(e.sentence_fi, url); }

/** Who reads the sentence: a named person, or null for the synthetic voice. */
export const sentenceReader = (sentence_fi: string): string | null => { const e = voicedEntries.find(x => x.sentence_fi === sentence_fi); return e ? readerName(`assets/audio/words/${e.ref}.ogg`) : null; };
export const sentenceAudio = (sentence_fi: string): string | null => bySentence.get(sentence_fi) ?? null;
/** Sentences in which a speech recogniser did not hear the word itself: they sound beside the answer, but ask nothing. */
const unclear = new Set(voicedEntries.filter(e => notByEar.items.includes(e.ref)).map(e => e.sentence_fi));
/** The word can be met by ear: in its own sentence, or in a phrase read by a native speaker. */
export const canHear = (w: Pick<StudyWord, "fi" | "sentence_fi" | "mark">): boolean => hearable(w) || livePhrase(w.fi) !== null;
/** The word can be met by ear: its sentence is recorded, the word stands in it, and it could be made out. */
export const hearable = (w: Pick<StudyWord, "sentence_fi" | "mark">): boolean =>
  sentenceAudio(w.sentence_fi) !== null && !unclear.has(w.sentence_fi) && markAt(w.sentence_fi, w.mark) !== null;
