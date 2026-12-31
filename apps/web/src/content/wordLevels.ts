/**
 * Every ready word by stage and by type (R8-16, LEARN-02): knowledge/dictionaries/b1/word-levels-v1.json names the words,
 * this module joins them to the entries of the dictionary. The stage is an editor's estimate of when a word is worth
 * learning, not an official list; the phrases take theirs from their own bank. Loaded with the dictionary only.
 */
import { blend, COURSE_STAGES, coreStatus, wordKey, type CoreRecord, type CourseStageId, type DrillWord, type FormPart, type FormSlot, type PlaceId } from "@hospodar/domain";
import levels from "../../../../knowledge/dictionaries/b1/word-levels-v1.json";
import chunks from "../../../../knowledge/dictionaries/b1/contextual-chunks-v1.json";
import rektio from "../../../../knowledge/dictionaries/b1/rektio-v1.json";
import { FORM_VARIANTS } from "./formVariants.ts";
import { formItems, voicedEntries, type LexiconEntry } from "./lexicon.ts";

export const WORD_TYPES = ["verb", "noun", "adjective", "adverb", "small", "link", "phrase"] as const;
export type WordType = (typeof WORD_TYPES)[number];
/** Names of the types and what is worth watching when a word of the type is learned. */
export const TYPE_UK: Record<WordType, { title: string; one: string; tip: string }> = {
  verb: { title: "Дієслова", one: "дієслово", tip: "Учи одразу три форми й питання, яке дієслово ставить: від нього залежить відмінок наступного слова." },
  noun: { title: "Іменники", one: "іменник", tip: "Учи разом із партитивом: із нього видно основу, а сам він потрібен після чисел, заперечення й багатьох дієслів." },
  adjective: { title: "Прикметники", one: "прикметник", tip: "Прикметник стоїть у тій самій формі, що й іменник. Учи його парою з іменником із речення." },
  adverb: { title: "Прислівники", one: "прислівник", tip: "Вони не змінюються. Зверни увагу на місце в реченні: частота й час часто стоять одразу після дієслова." },
  small: { title: "Малі слова", one: "мале слово", tip: "Займенники, прийменники й частки є майже в кожному реченні. Самого перекладу мало, тому вчи їх цілим реченням." },
  link: { title: "Слова, що зв'язують думки", one: "слово для зв'язку", tip: "З ними з двох коротких речень виходить одне. Візьми одне слово й одразу склади з ним своє речення." },
  phrase: { title: "Фрази", one: "фраза", tip: "Учи цілком, як одне слово: тоді вона приходить у розмові готовою." },
};

const PHRASE_STAGE: Record<string, CourseStageId> = { "A1.3-A2.1": "a13", "A2.2-B1": "a22", "A2.2-B1+": "b1", "B2.1": "b21" };
const byRef = new Map(voicedEntries.map(e => [e.ref, e]));
const cells = (() => {
  const seen = new Set<string>(), once = (e: LexiconEntry) => { const k = wordKey(e.fi); return !seen.has(k) && !!seen.add(k); };
  const stages = levels.stages as Record<CourseStageId, Record<Exclude<WordType, "phrase">, string[]>>;
  const hinted = [...(chunks as { items: { id: string; level_hint: string }[] }).items, ...(rektio as { items: { id: string; level_hint: string }[] }).items];
  return Object.fromEntries(COURSE_STAGES.map(s => [s, Object.fromEntries(WORD_TYPES.map(t => [t,
    (t === "phrase" ? hinted.filter(i => PHRASE_STAGE[i.level_hint] === s).map(i => i.id) : stages[s][t]).flatMap(id => byRef.get(id) ?? []).filter(once)]))])) as Record<CourseStageId, Record<WordType, LexiconEntry[]>>;
})();
/** The words of one stage and type, the more frequent ones first. */
export const wordsOf = (stage: CourseStageId, type: WordType): readonly LexiconEntry[] => cells[stage][type];
/** Every word of a stage, all types side by side; nouns of the learner's own places first among the nouns. Phrases have cards of their own. */
export const wordsOfStage = (stage: CourseStageId, goals: readonly PlaceId[] = []): LexiconEntry[] =>
  blend(WORD_TYPES.filter(t => t !== "phrase").map(t => { const all = cells[stage][t], mine = (e: LexiconEntry) => !!e.place && goals.includes(e.place); return [...all.filter(mine), ...all.filter(e => !mine(e))]; }));
/** The daily portion while the guide leads: the words of its stage, then of the later ones, then what was left before it. */
export const wordsFrom = (stage: CourseStageId, goals: readonly PlaceId[] = []): LexiconEntry[] => {
  const at = COURSE_STAGES.indexOf(stage);
  return [...COURSE_STAGES.slice(at), ...COURSE_STAGES.slice(0, at)].flatMap(s => wordsOfStage(s, goals));
};

export interface WordCount { of: number; mine: number; known: number }
/** How many of these words the learner has in the dictionary, and how many they said they know already. */
export function countWords(entries: readonly LexiconEntry[], record: CoreRecord, mine: ReadonlySet<string>): WordCount {
  const said = entries.map(e => coreStatus({ id: e.ref, word_fi: e.fi }, record, mine));
  return { of: entries.length, mine: said.filter(x => x === "learning").length, known: said.filter(x => x === "known").length };
}

const PART: Partial<Record<string, FormPart>> = { verb: "verb", noun: "noun", adjective: "adjective" };
const drills = new Map(formItems.flatMap(i => { const part = PART[i.pos], forms = (i.forms_fi ?? "").split(", ").filter(Boolean);
  return part && forms.length > 1 ? [[wordKey(i.word_fi), { id: i.id, fi: i.word_fi, uk: i.meaning_uk, part, forms, ...(FORM_VARIANTS[i.id] ? { other: FORM_VARIANTS[i.id]! } : {}) } satisfies DrillWord] as const] : []; }));
export const drillWord = (fi: string): DrillWord | null => drills.get(wordKey(fi)) ?? null;
export type { FormSlot };
