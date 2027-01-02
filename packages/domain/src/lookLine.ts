/** The line typed into «Знайти слово», apart from wordLook.ts: the page needs it before the word lists are read. */
/** So many words of a pasted line are looked at. */
export const LOOK_WORDS = 24;
export const LOOK_LENGTH = 300;
/** The words of a typed or pasted line, in their order, each once. */
export const lineWords = (line: string): string[] => [...new Set((line.normalize("NFC").slice(0, LOOK_LENGTH).match(/\p{L}+(?:[-'’]\p{L}+)*/gu) ?? []).map(w => w.toLocaleLowerCase("fi-FI")))].slice(0, LOOK_WORDS);
