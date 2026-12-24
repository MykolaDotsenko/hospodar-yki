/**
 * «Розмова телефоном» (LEARN-10, negotiation-repair-dialogues, yki-constructive-alignment, pre-task-planning,
 * evidence-guided-listening, spaced-retrieval): original phone calls, two for each life theme. Every line of the partner is
 * one recording by one synthetic voice (scripts/render_brief_audio.py); its --check fails CI when a line changes without a
 * new recording. No call is one of the exam rehearsals (phoneCalls.test.ts).
 */
import { validateCallSet, type CallSet, type LearnerState, type LocalDate, type PhoneCall } from "@hospodar/domain";
import manifest from "../../../../assets/audio/phone-calls/manifest.json";
import data from "../../../../learning/exercises/b1/speaking/phone-calls-v1.json";
import { nextSet } from "./nextSet.ts";
import { learnerPool } from "./release.ts";
import { recordingOf } from "./readers.ts";

const bank = data as unknown as { frames: { fi: string; uk: string }[]; stall: { fi: string; uk: string }; sets: CallSet[] };
export const callsAll: readonly CallSet[] = bank.sets;
if (!callsAll.every(validateCallSet)) throw new Error("phone-calls-v1.json has an invalid set");
export const callSets: readonly CallSet[] = learnerPool(callsAll);
/** Ready phrases for the telephone: at hand before the first call, never before the second. */
export const CALL_FRAMES = [...bank.frames, bank.stall];
/** What to say while the answer is not ready yet: offered once an own answer has started late. */
export const CALL_STALL = bank.stall;
/** The call to offer beside other speaking: one due today, else the next one not met yet. */
export const callNext = (state: Pick<LearnerState, "cards">, today?: LocalDate) => nextSet(callSets, state, today);

const files = import.meta.glob("../../../../assets/audio/phone-calls/*.ogg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const lines = new Map((manifest as unknown as { items: { id: string; path: string; duration_seconds: number }[] }).items.map(r => [r.id, recordingOf(r, files[`../../../../${r.path}`]!)]));
/** The id of the recording of one line; the renderer names its files the same way. */
export const lineId = (call: Pick<PhoneCall, "id">, turn: number) => `${call.id}-r${turn + 1}`;
export const callLine = (call: Pick<PhoneCall, "id">, turn: number): { src: string; seconds: number } => lines.get(lineId(call, turn))!;
