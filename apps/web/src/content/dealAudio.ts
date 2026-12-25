/**
 * Every line a partner says in a branching talk, one recording each: the talks of «Домовитися» and those inside «Справа на
 * 20 хвилин». One synthetic voice (scripts/render_brief_audio.py names the files); its --check fails CI when a line changes
 * without a new recording.
 */
import type { Deal } from "@hospodar/domain";
import deals from "../../../../assets/audio/deals/manifest.json";
import matters from "../../../../assets/audio/matters/manifest.json";
import { recordingOf } from "./readers.ts";

interface Row { id: string; path: string; duration_seconds: number; sentences: [number, number][] }
const files = import.meta.glob(["../../../../assets/audio/deals/*.ogg", "../../../../assets/audio/matters/*.ogg"], { query: "?url", import: "default", eager: true }) as Record<string, string>;
const lines = new Map([deals, matters].flatMap(m => (m as unknown as { items: Row[] }).items).map(r => [r.id, recordingOf(r, files[`../../../../${r.path}`]!)]));
/** The id of the recording of one line; the renderer names its files the same way. */
export const dealLineId = (d: Pick<Deal, "id">, line: string) => `${d.id}-${line}`;
export interface LineAudio { src: string; seconds: number; /** Where each sentence sounds, in seconds. */ sentences: readonly [number, number][] }
export const dealLine = (d: Pick<Deal, "id">, line: string): LineAudio => lines.get(dealLineId(d, line))!;
