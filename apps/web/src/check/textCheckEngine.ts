/** The word lists (knowledge/dictionaries/fi, files of their own) and the rules together: loaded only when a text is checked. */
import { forbiddenWords, type CheckFinding, type LookedFor, type ToldWord, type UsedWord } from "@hospodar/domain";
import { checkFinnish, FinnishLexicon, linkFindings, wordFinder } from "@hospodar/domain/finnish";
import classesUrl from "../../../../knowledge/dictionaries/fi/word-classes-v1.json?url";
import typesUrl from "../../../../knowledge/dictionaries/fi/inflection-types-v1.json?url";

export interface CheckRequest { id: number; texts: string[]; spoken: boolean; /** Not a check: which words of the first text may not be used in «Поясни слово». */ told?: Pick<ToldWord, "word_fi" | "avoid" | "accept_fi">; /** Not a check: which of these dictionary words stand in each text. */ words?: LookedFor[] }
export interface CheckReply { id: number; findings: CheckFinding[][] | null; forbidden?: string[]; used?: UsedWord[][] }

type Words = ConstructorParameters<typeof FinnishLexicon>[0];
const get = async <T>(url: string): Promise<T> => { const r = await fetch(url); if (!r.ok) throw new Error(`word list ${r.status}`); return await r.json() as T; };
let lexicon: Promise<FinnishLexicon> | null = null;
const load = async () => { const [c, t] = await Promise.all([get<Omit<Words, "words">>(classesUrl), get<Pick<Words, "words">>(typesUrl)]); return new FinnishLexicon({ ...c, words: t.words }); };
const words = () => lexicon ??= load().catch(e => { lexicon = null; throw e; });                 // a failed read is tried again with the next text
export const runForbidden = async (text: string, told: Pick<ToldWord, "word_fi" | "avoid" | "accept_fi">): Promise<string[]> => forbiddenWords(text, told, await words());
let finder: { lex: FinnishLexicon; find: ReturnType<typeof wordFinder> } | null = null;
export async function runUsed(texts: readonly string[], looked: readonly LookedFor[]): Promise<UsedWord[][]> {
  const lex = await words();
  if (finder?.lex !== lex) finder = { lex, find: wordFinder(lex) };
  return texts.map(t => finder!.find(t, looked));
}
export async function runCheck(texts: readonly string[], spoken: boolean): Promise<CheckFinding[][]> {
  const lex = await words();
  // how the thoughts hold together is read in written texts only: speech strings them with «ja» and «sitten», and may
  return texts.map(t => t.normalize("NFC")).map(t => [...checkFinnish(t, lex, { spoken }), ...(spoken ? [] : linkFindings(t, lex))]);
}
