/**
 * The banks of «Цілі речення» and «Чи тримається основа» (explicit-context-grammar, spaced-retrieval, contrast-uk-fi,
 * unseen-diagnostics): original sentences, proofread by an AI language editor and checked against the app's inflection
 * rules (wholeSentences.test.ts). Loaded only by their own screen; the names for other screens: sentenceSets.ts.
 */
import { gapSentence, validBaseStage, validSentenceSet, type BaseStage, type BaseWord, type SentenceRun, type SentenceSet } from "@hospodar/domain";
import setData from "../../../../learning/exercises/grammar/sentences/whole-sentences-v1.json";
import baseData from "../../../../learning/exercises/grammar/sentences/base-check-v1.json";
import { pathBank, rulesAll } from "./grammarPath.ts";
import { coreItems } from "./lexicon.ts";
import { learnerPool } from "./release.ts";
import { hearable, sentenceAudio } from "./wordAudio.ts";

const known = new Set(rulesAll.map(r => r.id));
export const sentenceSetsAll: readonly SentenceSet[] = (setData as unknown as { sets: SentenceSet[] }).sets;
export const baseStagesAll: readonly BaseStage[] = (baseData as unknown as { stages: BaseStage[] }).stages;
const broken = sentenceSetsAll.find(s => !validSentenceSet(s, known)) ?? baseStagesAll.find(s => !validBaseStage(s, known));
if (broken) throw new Error(`An invalid set of whole sentences: ${broken.id}`);
export const sentenceSets: readonly SentenceSet[] = learnerPool(sentenceSetsAll);
export const baseStages: readonly BaseStage[] = learnerPool(baseStagesAll);
export const ruleTitle = (id: string): string => pathBank.get(id)?.title_uk ?? id;

const files = import.meta.glob("../../../../assets/audio/sentences/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
/** The recording of a set's sentence, named by its place in the bank (scripts/render_sentence_audio.py). */
export const setVoice = (set: Pick<SentenceSet, "id">, run: SentenceRun, at: number): string | null => files[`../../../../assets/audio/sentences/${set.id}-${run === "train" ? "t" : "f"}${String(at + 1).padStart(2, "0")}.ogg`] ?? null;
export const baseVoice = (stage: Pick<BaseStage, "id">, form: number, at: number): string | null => files[`../../../../assets/audio/sentences/${stage.id}-${form + 1}-${String(at + 1).padStart(2, "0")}.ogg`] ?? null;

/** Which groups of «Базові слова» (the most frequent first) a stage asks from. */
export const BASE_WORD_GROUPS: Readonly<Record<string, readonly number[]>> = { "gb-a": [1, 2, 3, 4], "gb-b": [5, 6, 7, 8], "gb-c": [9, 10, 11, 12] };
const wordsOfBase = new Map(coreItems.map(i => [i.id, { key: i.id, group: i.group, fi: i.word_fi, uk: i.meaning_uk, sentence_fi: i.sentence_fi, mark: i.mark_fi, sentence_uk: i.sentence_uk }]));
export const baseWord = (key: string): BaseWord | undefined => wordsOfBase.get(key);
/** One written word in a sentence that says enough around it. */
export const basePool = (stage: string): BaseWord[] => [...wordsOfBase.values()].filter(w => BASE_WORD_GROUPS[stage]?.includes(w.group) && /^\p{L}{3,}$/u.test(w.mark) && gapSentence(w) !== null);
export const baseHeardSrc = (w: Pick<BaseWord, "sentence_fi">): string | null => sentenceAudio(w.sentence_fi);
export const canBeHeard = (w: BaseWord): boolean => hearable(w);
