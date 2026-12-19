/**
 * Echo player cues (method shadowing, docs/29 stage 5) for licensed human recordings of the media library: phrase
 * boundaries found automatically at pauses (scripts/build_echo_cues.py), not checked by ear — the player says so.
 * A recording gets the player only when it is an admitted open recording and its cues pass the domain check; a
 * broken manifest drops the player, never guesses a boundary.
 */
import { validEchoCues, type EchoCue } from "@hospodar/domain";
import echoManifest from "../../../../assets/audio/echo/cues.json";
import { everydayRecordings } from "./media.ts";

type EchoItem = { id: string; path: string; sha256: string; duration_seconds: number; cues: unknown };
const manifest = echoManifest as unknown as { boundaries_reviewed: boolean; items: EchoItem[] };

/** False until an editor has listened to every boundary (then the «not checked» note goes). */
export const ECHO_BOUNDARIES_REVIEWED = manifest.boundaries_reviewed === true;
/** Recording id → its phrases. */
export const echoCues: ReadonlyMap<string, readonly EchoCue[]> = new Map(manifest.items.flatMap(it =>
  everydayRecordings.some(r => r.id === it.id && r.path === it.path) && validEchoCues(it.cues, it.duration_seconds)
    ? [[it.id, it.cues as EchoCue[]] as const] : []));
