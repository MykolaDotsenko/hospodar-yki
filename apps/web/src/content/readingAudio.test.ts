import { describe, expect, it } from "vitest";
import manifest from "../../../../assets/audio/reading-library/manifest.json";
import { evidenceReadingItems, libraryAudio, libraryTexts } from "./reading.ts";

/**
 * Read-aloud recordings of the graded reading library (comprehensible-input: a graded audio library; extensive-reading:
 * an audio version of the texts). One synthetic voice, never presented as anything else.
 */
const sources = import.meta.glob(["../screens/ReadingScreen.tsx", "../screens/LibraryScreen.tsx", "./exam.ts", "../screens/ExamScreen.tsx"],
  { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const source = (name: string) => Object.entries(sources).find(([k]) => k.endsWith(name))![1];
const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))),
  b => b.toString(16).padStart(2, "0")).join("");
type Row = { id: string; level: string; duration_seconds: number; bytes: number; text_sha256: string };
const rows = (manifest as unknown as { items: Row[] }).items;

describe("read-aloud recordings of the library texts", () => {
  it("library read-aloud: every library text has a recording made from exactly its printed title and text", async () => {
    expect(libraryTexts.length).toBeGreaterThanOrEqual(40);
    for (const t of libraryTexts) {
      const a = libraryAudio(t.id);
      expect(a, t.id).not.toBeNull();
      expect(a!.url, t.id).toMatch(/\.ogg/);
      const row = rows.find(r => r.id === t.id)!;
      expect(row.text_sha256, t.id).toBe(await sha(`${t.title_fi}\n${t.text_fi}`));
      expect(row.level).toBe(t.level);
      // a speaking pace: neither a clipped file nor silence padded to length
      const pace = t.word_count / row.duration_seconds;
      expect(pace, t.id).toBeGreaterThan(1);
      expect(pace, t.id).toBeLessThan(3.2);
    }
  });

  it("library read-aloud: the manifest says what the recordings are — synthetic, one voice, not checked by ear", () => {
    const m = manifest as unknown as { synthetic: boolean; speakers: number; checked_by_ear: boolean; limits: string };
    expect(m.synthetic).toBe(true);
    expect(m.speakers).toBe(1);
    expect(m.checked_by_ear).toBe(false);
    expect(m.limits).toMatch(/not multi-talker/);
  });

  it("library read-aloud: wherever a recording is offered the screen names the synthetic voice and that nobody listened to it", () => {
    const reading = source("ReadingScreen.tsx");
    expect(reading).toContain("синтетичний голос, один диктор");
    expect(reading.match(/ніхто не прослуховував/g)!.length).toBeGreaterThanOrEqual(2);   // listen-first step and read-along
    expect(source("LibraryScreen.tsx")).toMatch(/Голос синтетичний, один диктор; записи ніхто не прослуховував/);
    for (const s of [reading, source("LibraryScreen.tsx")]) expect(s).not.toMatch(/живий голос|носі[йяї]|диктори/);
  });

  it("library read-aloud: only library texts have a recording, and the EXAM never loads one", () => {
    for (const i of evidenceReadingItems) expect(libraryAudio(i.id), i.id).toBeNull();
    expect(source("/exam.ts")).not.toContain("reading-library");
    expect(source("ExamScreen.tsx")).not.toContain("libraryAudio");
  });
});
