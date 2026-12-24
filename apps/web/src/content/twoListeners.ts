/**
 * «Двом слухачам» (pragmatic-speech-acts, yki-constructive-alignment, task-repetition-transfer, spaced-retrieval; research/
 * yki №26 §7, item 12): original matters, each told to somebody close and to somebody who represents an office. The opening
 * line of both, the one question and the possible answers are read by one synthetic voice (scripts/render_brief_audio.py), and
 * the learner is told so. No matter is about what a rehearsal asks for (examForms.test.ts).
 */
import { validateListenerSet, type ListenerMatter, type ListenerSet, type LearnerState, type LocalDate } from "@hospodar/domain";
import manifest from "../../../../assets/audio/two-listeners/manifest.json";
import data from "../../../../learning/exercises/b1/exam-prep/two-listeners-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";
import { recordingOf } from "./readers.ts";

export const listenersAll: readonly ListenerSet[] = (data as unknown as { sets: ListenerSet[] }).sets;
if (!listenersAll.every(validateListenerSet)) throw new Error("two-listeners-v1.json has an invalid set");
export const listenerSets: readonly ListenerSet[] = learnerPool(listenersAll);
/** The matter to offer beside other speaking: one due today, else the next one not met yet. */
export const listenersNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(listenerSets, state, today);

const files = import.meta.glob("../../../../assets/audio/two-listeners/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const lines = new Map((manifest as unknown as { items: { id: string; path: string; duration_seconds: number }[] }).items.map(r => [r.id, recordingOf(r, files[`../../../../${r.path}`]!)]));
/** What is read aloud of a matter: the two opening lines, the question, and the possible answer to each. */
export type ListenerVoice = "opens-a" | "opens-b" | "ask" | "model-a" | "model-b" | "model-ask";
export const listenerAudio = (m: Pick<ListenerMatter, "id">, what: ListenerVoice): { src: string; seconds: number } => lines.get(`${m.id}-${what}`)!;
