/** «П'ять ситуацій поспіль»: the reaction bank with its speech acts (single owners: learning/exercises/b1/high-yield). */
import { actPhraseCards, pickSeries, SERIES_SIZE, validatePracticeCard, validateSpeechAct, type PracticeCard, type SeriesItem, type SpeechAct } from "@hospodar/domain";
import reactions from "../../../../learning/exercises/b1/high-yield/speaking-reaction-bank.json";
import speechActs from "../../../../learning/exercises/b1/high-yield/speech-acts-v1.json";
import { builtFrom, learnerPool } from "./release.ts";

const acts = new Map(learnerPool((speechActs as unknown as { items: SpeechAct[] }).items).map(a => [a.act, a]));
for (const [name, a] of acts) if (!validateSpeechAct(a)) throw new Error(`speech act ${name} is invalid`);

/** Situations whose act is known: without its checks a situation cannot be looked back at, so it stays a single card. */
export const seriesItems: SeriesItem[] = learnerPool((reactions as unknown as { items: SeriesItem[] }).items).filter(i => acts.has(i.act));
export const seriesItem = (id: string) => seriesItems.find(i => i.id === id);
export const speechAct = (i: SeriesItem): SpeechAct => acts.get(i.act)!;
/** The act and its phrases beside a single reaction card's model (Practice). */
export const actOf = (cardId: string): SpeechAct | null => { const i = seriesItem(cardId); return i ? speechAct(i) : null; };
/** Review cards of every set phrase (served only once the learner has marked the phrase; content/words.ts). */
export const phraseCards: PracticeCard[] = [...acts.values()].flatMap(a => actPhraseCards(a).map(c => builtFrom(c, a)));
if (!phraseCards.every(c => validatePracticeCard(c))) throw new Error("a set phrase does not make a valid review card");
/** The series as a place to open («Практика», «Діалоги»): not a card id. */
export const SERIES_ID = "series";
export const seriesReady = seriesItems.length >= SERIES_SIZE;
export const nextSeries = (known: ReadonlySet<string>) => pickSeries(seriesItems, known);
