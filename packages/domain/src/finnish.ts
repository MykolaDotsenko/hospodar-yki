/** The offline check of Finnish text, apart from index.ts: its word lists are large, so only the worker of «Розбір тексту» loads them. */
export { checkFinnish, correctedText } from "./finnishCheck.ts";
export { FinnishLexicon } from "./finnishLexicon.ts";
export { FormModel, usualForms, wordCoder, type FormVocabulary } from "./finnishFormGuess.ts";
export { linkFindings } from "./textLinks.ts";
export { wordFinder } from "./usedWords.ts";
export { lookWord } from "./wordLook.ts";
