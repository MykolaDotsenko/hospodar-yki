/** «П'ять ситуацій поспіль»: the reaction bank with its speech acts (single owners: learning/exercises/b1/high-yield). */
import { pickSeries, SERIES_SIZE, validateSpeechAct, type SeriesItem, type SpeechAct } from "@hospodar/domain";
import reactions from "../../../../learning/exercises/b1/high-yield/speaking-reaction-bank.json";
import speechActs from "../../../../learning/exercises/b1/high-yield/speech-acts-v1.json";
import { learnerPool } from "./release.ts";

const acts = new Map(learnerPool((speechActs as unknown as { items: SpeechAct[] }).items).map(a => [a.act, a]));
for (const [name, a] of acts) if (!validateSpeechAct(a)) throw new Error(`speech act ${name} is invalid`);

/** Situations whose act is known: without its checks a situation cannot be looked back at, so it stays a single card. */
export const seriesItems: SeriesItem[] = learnerPool((reactions as unknown as { items: SeriesItem[] }).items).filter(i => acts.has(i.act));
export const seriesItem = (id: string) => seriesItems.find(i => i.id === id);
export const speechAct = (i: SeriesItem): SpeechAct => acts.get(i.act)!;
/** The act and its phrases beside a single reaction card's model (Practice). */
export const actOf = (cardId: string): SpeechAct | null => { const i = seriesItem(cardId); return i ? speechAct(i) : null; };
/** The series as a place to open («Практика», «Діалоги»): not a card id. */
export const SERIES_ID = "series";
export const seriesReady = seriesItems.length >= SERIES_SIZE;
export const nextSeries = (known: ReadonlySet<string>) => pickSeries(seriesItems, known);
