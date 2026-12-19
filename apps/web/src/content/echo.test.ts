/**
 * Echo player data (method shadowing): every phrase list belongs to the exact bytes of a licensed HUMAN open recording
 * (sha256), passes the domain check, is used by the app, and never touches an EXAM recording.
 */
// @ts-expect-error vitest runs in Node; the browser tsconfig deliberately has no Node types
import { createHash } from "node:crypto";
// @ts-expect-error vitest runs in Node; the browser tsconfig deliberately has no Node types
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validEchoCues } from "@hospodar/domain";
import echoManifest from "../../../../assets/audio/echo/cues.json";
import library from "../../../../assets/audio/library.json";
import listening from "../../../../learning/exercises/b1/audio-long/lessons.json";
import { ECHO_BOUNDARIES_REVIEWED, echoCues } from "./echo.ts";

const root = new URL("../../../../", import.meta.url);
type Item = { id: string; path: string; sha256: string; duration_seconds: number; cues: unknown };
const items = (echoManifest as unknown as { boundaries_reviewed: boolean; items: Item[] }).items;
const entries = (library as unknown as { entries: { id: string; path: string; actual_human?: boolean; synthetic?: boolean; license?: string }[] }).entries;

describe("echo player phrases on licensed human recordings", () => {
  it("every phrase list matches the exact recording bytes, a human open recording, and passes the check; boundaries are honestly unreviewed", () => {
    expect(items.length).toBeGreaterThanOrEqual(2);
    for (const it of items) {
      const bytes = readFileSync(new URL(it.path, root));
      expect(createHash("sha256").update(bytes).digest("hex"), it.id).toBe(it.sha256);           // re-cut audio needs new cues
      const e = entries.find(x => x.path === it.path);
      expect(e?.actual_human, it.id).toBe(true);
      expect(e?.synthetic, it.id).not.toBe(true);
      expect(e?.license, it.id).toMatch(/^(CC-BY|PD)/);
      expect(validEchoCues(it.cues, it.duration_seconds), it.id).toBe(true);
      expect(echoCues.get(it.id), it.id).toEqual(it.cues);                                        // the app uses every list
    }
    expect((echoManifest as { boundaries_reviewed: boolean }).boundaries_reviewed).toBe(false);
    expect(ECHO_BOUNDARIES_REVIEWED).toBe(false);
  });
  it("never an EXAM recording: no synthetic exam track, no long-lesson audio", () => {
    const examPaths = new Set(JSON.stringify(listening).match(/assets\/audio\/[^"]+\.(?:ogg|mp3)/g) ?? []);
    for (const it of items) {
      expect(it.path.startsWith("assets/audio/open/"), it.id).toBe(true);
      expect(examPaths.has(it.path), it.id).toBe(false);
    }
  });
});
