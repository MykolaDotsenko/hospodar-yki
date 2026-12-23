/**
 * «Розкажи, як було» (yki-constructive-alignment, explicit-context-grammar, task-repetition-transfer, pre-task-planning,
 * contrast-uk-fi, spaced-retrieval): original stories people tell about something that happened, one set per life theme.
 * One synthetic voice tells them all (scripts/render_brief_audio.py); its --check fails CI when a text changes without a
 * new recording. No topic is one of the exam rehearsals (toldStories.test.ts).
 */
import { validateToldSet, type LearnerState, type LocalDate, type ToldSet, type ToldStory } from "@hospodar/domain";
import manifest from "../../../../assets/audio/told-stories/manifest.json";
import data from "../../../../learning/exercises/b1/speaking/told-stories-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";

const bank = data as unknown as { frames: { fi: string; uk: string }[]; sets: ToldSet[] };
export const toldAll: readonly ToldSet[] = bank.sets;
if (!toldAll.every(validateToldSet)) throw new Error("told-stories-v1.json has an invalid set");
export const toldSets: readonly ToldSet[] = learnerPool(toldAll);
/** Ready phrases for the learner's own story: at hand in the first run, never in the check. */
export const TOLD_FRAMES = bank.frames;
/** The set to offer beside other speaking: a check due today, else the next one not met yet. */
export const toldNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(toldSets, state, today);

interface Row { id: string; path: string; duration_seconds: number; sentences: [number, number][] }
const rows = (manifest as unknown as { items: Row[] }).items;
const files = import.meta.glob("../../../../assets/audio/told-stories/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
export interface StoryAudio { src: string; seconds: number; /** Where each sentence of the story sounds, in seconds. */ sentences: readonly [number, number][] }
const audio = new Map(rows.map(r => [r.id, { src: files[`../../../../${r.path}`]!, seconds: r.duration_seconds, sentences: r.sentences }]));
export const storyAudio = (s: Pick<ToldStory, "id">): StoryAudio => audio.get(s.id)!;
