/**
 * «Свої слова в тексті» (methods chunk-learning, spaced-retrieval, yki-constructive-alignment; R8-16): the way from a word
 * recalled on a card to a word used in an own text. In one ESL study learners used about 13 % of the words they
 * recognised in a composition, and most of them once the words had been worked with before writing (Lee 2003); writing
 * sentences with words met a moment ago can hurt their learning (Barcroft 2004). So:
 *
 * Before   a few words of the learner's own dictionary are offered for the text at hand — only words already recalled on at
 *          least two days, never new ones, and first those not seen in the recent own texts. The learner sees the Ukrainian
 *          meaning and recalls the word; the Finnish is one tap away, whole (DEC-08). Using them is never a condition.
 * After    the words of the dictionary that stand in the saved text are named, in the form they have there. A form is
 *          recognised with the word list of the text check. What is not found is never called «not used»: a form with a
 *          slip, or one that is more often another word («voi»), is left out.
 * Nothing is scored and the schedule does not move: using a word freely is not the same as recalling it when asked.
 */
import type { FinnishLexicon, Reading } from "./finnishLexicon.ts";
import { wordReady, type StudyWord } from "./ownWords.ts";

/** Recalled on two separate days at least (the 1/3/7/14/30 steps). */
export const OFFER_FROM_STAGE = 2;
export const OFFER_SIZE = 5;
/** Fewer than this many words are no choice: the box is not shown. */
export const OFFER_LEAST = 3;

export type LookedFor = Pick<StudyWord, "key" | "fi" | "mark">;
/** A dictionary word found in a text: `form` as it stands there, and its whole sentence. */
export interface UsedWord { key: string; form: string; sentence: string }

/**
 * The words offered before a text: ready, recalled at least twice; those not seen in recent own texts first, then those of
 * the task's theme, then the least recently reviewed. The same task offers the same words.
 */
export function wordsToOffer<T extends Pick<StudyWord, "key" | "uk" | "card">>(words: readonly T[], recent: ReadonlySet<string>, ofTheme: (w: T) => boolean, size = OFFER_SIZE): T[] {
  const able = words.filter(w => wordReady(w) && w.card.stage >= OFFER_FROM_STAGE);
  if (able.length < OFFER_LEAST) return [];
  const order = (w: T) => (recent.has(w.key) ? 2 : 0) + (ofTheme(w) ? 0 : 1);
  return able.map(w => ({ w, o: order(w) })).sort((a, b) => a.o - b.o || a.w.card.lastReviewed.localeCompare(b.w.card.lastReviewed) || a.w.key.localeCompare(b.w.key))
    .slice(0, size).map(x => x.w);
}

/* ---- finding them in a text ---- */
const low = (s: string) => s.normalize("NFC").toLocaleLowerCase("fi-FI");
const tokensOf = (s: string): string[] => s.match(/\p{L}+(?:[-'’:]\p{L}+)*/gu) ?? [];
/** Words that only hold a place in «pelätä jotakin», «odottaa jotakuta/jotakin», «sopia (mistä?)», «pystyä tekemään». */
const PLACEHOLDER = /^(jo(ku|kin|nkun|nkin|takuta|takin|sta(kin|kusta)?|stakin|honkin|hunkin|llekin|llekulle|ltakin|ltakulta|llakin|llakulla|ssakin|nakin|ksikin)|jokin|mitä|mistä|mihin|missä|mille|miltä|millä|ketä|kenelle|keneltä|kenen|kenestä|keneen|mikä|minne|miten|tekemään|tekemästä|tekemällä)$/;
const plainLemma = (r: Reading) => low(r.lemma.replaceAll("|", ""));
/** So much more frequent must another word be before a form is taken for it and not for the learner's word. */
const RIVAL = 3, RIVAL_BASE = 10;

/** In running text nearly always «can», not butter; «burns» and «returns» look alike. */
const OFTEN_ANOTHER: ReadonlySet<string> = new Set(["voi", "palaa"]);
/** Words of their own that look like a form of «voida». */
const ONLY_ITSELF: ReadonlySet<string> = new Set(["voimassa", "voimaan"]);

interface Wanted { exact: ReadonlySet<string>; lemmas: ReadonlySet<string>; /** «kalustettu», «osaaminen»: a verb and which of its nominals. */ parts: ReadonlySet<string> }

/** Reads texts with one lexicon; the readings of a form are kept, so a dictionary of thousands is quick to look through. */
export function wordFinder(lex: Pick<FinnishLexicon, "read" | "rank">) {
  const read = new Map<string, { lemmas: readonly string[]; fixed: boolean; plural: readonly string[]; parts: readonly string[] }>();
  const at = (t: string) => {
    const have = read.get(t); if (have) return have;
    // «lupasi»: promised, and only then «your permission»
    const all = lex.read(t), bare = all.filter(r => !r.poss), some = bare.length ? bare : all;
    // «satamaan»: to the harbour, not a form of «sataa»
    const rs = some.some(r => r.cls === "noun" && !r.part) ? some.filter(r => r.part !== "ma" && r.tag !== "inf3.ill") : some;
    const got = { lemmas: [...new Set(rs.map(plainLemma))], fixed: rs.some(r => r.cls === "word" && plainLemma(r) === t), plural: [...new Set(rs.filter(r => r.tag === "pl.nom").map(plainLemma))],
      parts: [...new Set(rs.flatMap(r => r.part ? [`${plainLemma(r)}~${r.part}`] : []))] };
    read.set(t, got); return got;
  };
  const rank = (l: string) => lex.rank.get(l) ?? 6000;
  /** What counts as the word: any form of its dictionary form; «voimassa», «usein» only as they are; «juuret» as forms of «juuri». */
  const wanted = (word: string): Wanted => {
    const r = at(word);
    if (r.fixed || r.lemmas.length === 0) return { exact: new Set([word]), lemmas: new Set(), parts: new Set() };
    return { exact: new Set([word]), lemmas: new Set(r.lemmas.includes(word) ? [word] : r.plural), parts: new Set(r.lemmas.includes(word) ? [] : r.parts) };
  };
  const hit = (t: string, w: Wanted): boolean => {
    const { lemmas, parts, fixed } = at(t), mine = lemmas.filter(l => w.lemmas.has(l)), others = lemmas.filter(l => !w.lemmas.has(l));
    if (OFTEN_ANOTHER.has(t)) return false;
    if (w.exact.has(t)) return w.lemmas.size === 0 || others.every(o => rank(o) * RIVAL_BASE >= Math.min(...[...w.lemmas].map(rank)));
    if (fixed || ONLY_ITSELF.has(t)) return false;                                             // «voimassa», «kerran», «lopuksi» are words of their own
    if (parts.some(p => w.parts.has(p))) return true;
    if (mine.length === 0) return false;
    // «satama» is a harbour, not a form of «sataa»; but «ota» is «ottaa» and hardly ever the rare word «ota»
    const best = Math.min(...mine.map(rank));
    return others.every(o => rank(o) * RIVAL >= best && (o !== t || rank(o) >= best * RIVAL_BASE));
  };
  /** The words that stand in the text, each once, in the order of the text; a phrase only when all its words are in one sentence. */
  return (text: string, words: readonly LookedFor[]): UsedWord[] => {
    const sentences = text.normalize("NFC").split(/(?<=[.!?…])\s+|\n+/).map(s => ({ said: s.trim(), words: tokensOf(s).map(form => ({ form, t: low(form) })) })).filter(s => s.words.length > 0);
    const found: (UsedWord & { at: number })[] = [];
    for (const w of words) {
      const parts = tokensOf(low(w.fi)).filter((p, _, a) => a.length === 1 || !PLACEHOLDER.test(p)).map(p => wanted(p)), mark = low(w.mark);
      if (parts.length === 0) continue;
      if (parts.length === 1 && mark && !/\s/.test(mark) && mark !== low(w.fi) && parts[0]!.lemmas.size > 0) parts[0] = { ...parts[0]!, exact: new Set([...parts[0]!.exact, mark]) };
      let before = 0;
      for (const { said, words: s } of sentences) {
        const places = parts.map(p => s.findIndex(x => hit(x.t, p)));
        if (places.every(p => p >= 0) && new Set(places).size === places.length) {
          const [first, last] = [Math.min(...places), Math.max(...places)];
          // words of a phrase far apart belong to other phrases
          if (last - first <= parts.length + 2) { found.push({ key: w.key, at: before + first, form: s.slice(first, last + 1).map(x => x.form).join(" "), sentence: said }); break; }
        }
        before += s.length;
      }
    }
    return found.sort((a, b) => a.at - b.at).map(({ key, form, sentence }) => ({ key, form, sentence }));
  };
}
