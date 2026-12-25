/**
 * The optional second step of «Звідки почати курс» (RANGE-01, domain startAdvice.ts): one short text and one short
 * recording easier or harder than the starting diagnostic. Loaded by this screen only, never an EXAM item and never a
 * reading or listening lesson: a learner meets them once, as a first answer.
 */
import { startAdvice, validateStartPacks, type DiagnosticReadingQuestion, type LearnerState, type StartAdvice, type StartPack, type StartPackId } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/diagnostics/start-step-v1.json";
import { baseline } from "./diagnostic.ts";
import { containerPool, knownUnits } from "./release.ts";

interface StoredQuestion { id: string; prompt_fi: string; options_fi: string[]; correct_index: number; why_uk: string }
export interface StoredText { id: string; pack: StartPackId; title_fi: string; text_fi: string; questions: StoredQuestion[] }
export interface StoredRecording { id: string; pack: StartPackId; title_fi: string; questions: StoredQuestion[]; path: string; transcript_path: string }
const { texts, lessons } = data as unknown as { texts: StoredText[]; lessons: StoredRecording[] };
knownUnits(...texts, ...lessons);

const questions = (qs: StoredQuestion[]): DiagnosticReadingQuestion[] =>
  qs.map(q => ({ id: q.id, prompt_fi: q.prompt_fi, options: q.options_fi, correct_index: q.correct_index, explanation_uk: q.why_uk }));
/** A pack is offered whole: a release build drops it when the editor withheld its text or its recording. */
const stored = containerPool(texts.map(text => ({ text, recording: lessons.find(l => l.pack === text.pack)! })), p => [p.text, p.recording]);
export const startPacks: readonly StartPack[] = stored.map(({ text, recording }) => ({ id: text.pack,
  text: { id: text.id, title_fi: text.title_fi, text_fi: text.text_fi, questions: questions(text.questions) },
  recording: { id: recording.id, title_fi: recording.title_fi, questions: questions(recording.questions) } }));
if (!validateStartPacks(startPacks)) throw new Error("start-step-v1.json has an invalid pack");
/** The stored units of a pack, for the note about proofreading. */
export const startUnits = (id: StartPackId): [StoredText, StoredRecording] => { const p = stored.find(x => x.text.pack === id)!; return [p.text, p.recording]; };

const audio = import.meta.glob("../../../../assets/audio/start/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const texts_ = import.meta.glob("../../../../assets/audio/start/*.txt", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const at = (files: Record<string, string>, path: string) => Object.entries(files).find(([k]) => k.endsWith(`/${path}`))?.[1] ?? null;
export const startMedia = (id: StartPackId) => { const [, r] = startUnits(id); return { audio: at(audio, r.path), transcript: at(texts_, r.transcript_path) }; };

export const adviceFor = (state: LearnerState): StartAdvice | null => startAdvice(state, baseline, startPacks);
