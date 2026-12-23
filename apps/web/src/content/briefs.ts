/**
 * «Коротко на слух» (yki-constructive-alignment, evidence-guided-listening, prompted-self-repair, spaced-retrieval; QL-07):
 * original voicemails, notices, news items and advertisements of 15–35 seconds, one set per life theme. Every recording is
 * one synthetic voice (scripts/render_brief_audio.py); its --check fails CI when a text changes without a new recording.
 */
import { validateBriefSet, type Brief, type BriefGenre, type BriefSet, type LearnerState, type LocalDate } from "@hospodar/domain";
import manifest from "../../../../assets/audio/short-recordings/manifest.json";
import data from "../../../../learning/exercises/b1/listening/short-recordings-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

export const briefAll: readonly BriefSet[] = (data as unknown as { sets: BriefSet[] }).sets;
if (!briefAll.every(validateBriefSet)) throw new Error("short-recordings-v1.json has an invalid set");
export const briefSets: readonly BriefSet[] = learnerPool(briefAll);
/** The set to offer beside other listening: a check due today, else the next one not met yet. */
export const briefsNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(briefSets, state, today);

interface Row { id: string; path: string; duration_seconds: number; sentences: [number, number][] }
const rows = (manifest as unknown as { items: Row[] }).items;
const files = import.meta.glob("../../../../assets/audio/short-recordings/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
export interface BriefAudio { src: string; seconds: number; /** Where each sentence of the text sounds, in seconds. */ sentences: readonly [number, number][] }
const audio = new Map(rows.map(r => [r.id, { src: files[`../../../../${r.path}`]!, seconds: r.duration_seconds, sentences: r.sentences }]));
export const briefAudio = (b: Pick<Brief, "id">): BriefAudio => audio.get(b.id)!;

export const GENRE_UK: Record<BriefGenre, string> = { voicemail: "голосове повідомлення", notice: "оголошення", news: "новина", ad: "реклама" };
