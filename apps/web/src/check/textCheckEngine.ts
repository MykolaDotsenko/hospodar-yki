/** The word lists (knowledge/dictionaries/fi, files of their own) and the rules together: loaded only when a text is checked. */
import { forbiddenWords, type CheckFinding, type LookedFor, type LookedWord, type ToldWord, type UsedWord } from "@hospodar/domain";
import { checkFinnish, FinnishLexicon, FormModel, linkFindings, lookWord, usualForms, wordCoder, wordFinder, type FormVocabulary } from "@hospodar/domain/finnish";
import classesUrl from "../../../../knowledge/dictionaries/fi/word-classes-v1.json?url";
import typesUrl from "../../../../knowledge/dictionaries/fi/inflection-types-v1.json?url";
import formWordsUrl from "../../../../knowledge/dictionaries/fi/form-words-v1.json?url";
import formWeightsUrl from "../../../../knowledge/dictionaries/fi/form-weights-v1.bin?url";

export interface CheckRequest { id: number; texts: string[]; spoken: boolean; /** Not a check: which words of the first text may not be used in «Поясни слово». */ told?: Pick<ToldWord, "word_fi" | "avoid" | "accept_fi">; /** Not a check: which of these dictionary words stand in each text. */ words?: LookedFor[]; /** Not a check: each text is one word to be looked up. */ look?: true }
export interface CheckReply { id: number; findings: CheckFinding[][] | null; forbidden?: string[]; used?: UsedWord[][]; looked?: LookedWord[] }

type Words = ConstructorParameters<typeof FinnishLexicon>[0];
const get = async <T>(url: string): Promise<T> => { const r = await fetch(url); if (!r.ok) throw new Error(`word list ${r.status}`); return await r.json() as T; };
let lexicon: Promise<FinnishLexicon> | null = null;
const load = async () => { const [c, t] = await Promise.all([get<Omit<Words, "words">>(classesUrl), get<Pick<Words, "words">>(typesUrl)]); return new FinnishLexicon({ ...c, words: t.words }); };
const words = () => lexicon ??= load().catch(e => { lexicon = null; throw e; });                 // a failed read is tried again with the next text
type Usual = (text: string, taken: readonly CheckFinding[]) => CheckFinding[];
let usual: Promise<Usual | null> | null = null;
/** «Що ще варто перевірити» is an addition: when its table cannot be read, the rules speak alone, and the next text tries again. */
const loadUsual = async (lex: FinnishLexicon): Promise<Usual> => {
  const [v, w] = await Promise.all([get<FormVocabulary>(formWordsUrl), fetch(formWeightsUrl).then(r => { if (!r.ok) throw new Error(`form weights ${r.status}`); return r.arrayBuffer(); })]);
  const model = new FormModel(w), code = wordCoder(v, lex);
  return (text, taken) => usualForms(text, lex, model, code, taken);
};
/** How long the marks of the rules wait for the table on a slow network; a table that comes later serves the next text. */
const PATIENCE = 4000;
const usualIn = (lex: FinnishLexicon) => usual ??= loadUsual(lex).catch(() => { usual = null; return null; });
export const runForbidden = async (text: string, told: Pick<ToldWord, "word_fi" | "avoid" | "accept_fi">): Promise<string[]> => forbiddenWords(text, told, await words());
export const runLook = async (forms: readonly string[]): Promise<LookedWord[]> => { const lex = await words(); return forms.map(f => lookWord(f, lex)); };
let finder: { lex: FinnishLexicon; find: ReturnType<typeof wordFinder> } | null = null;
export async function runUsed(texts: readonly string[], looked: readonly LookedFor[]): Promise<UsedWord[][]> {
  const lex = await words();
  if (finder?.lex !== lex) finder = { lex, find: wordFinder(lex) };
  return texts.map(t => finder!.find(t, looked));
}
export async function runCheck(texts: readonly string[], spoken: boolean): Promise<CheckFinding[][]> {
  const lex = await words(), ask = await Promise.race([usualIn(lex), new Promise<null>(r => setTimeout(r, PATIENCE, null))]);
  // how the thoughts hold together is read in written texts only: speech strings them with «ja» and «sitten», and may
  return texts.map(t => t.normalize("NFC")).map(t => {
    const found = checkFinnish(t, lex, { spoken });
    let more: CheckFinding[] = [];
    try { more = ask?.(t, spoken ? checkFinnish(t, lex) : found) ?? []; } catch { /* the rules stay */ }                  // in speech a relaxed form is not asked about
    return [...found, ...more, ...(spoken ? [] : linkFindings(t, lex))];
  });
}
