import { describe, expect, it } from "vitest";
import manifest from "../../../../assets/audio/human/readers/manifest.json";
import { recordingOf, voicedBy, voiceNote } from "./readers.ts";

const row = { path: "assets/audio/phone-calls/pc-identity-1-r1.ogg", duration_seconds: 4.75, sentences: [[0, 3], [3.5, 4.75]] as [number, number][] };
const take = { replaces: row.path, path: "assets/audio/human/readers/r1/phone-calls/pc-identity-1-r1.ogg", reader: "Testi Lukija", duration_seconds: 5.2, sentences: [[0, 3.4], [3.9, 5.2]] as [number, number][] };

describe("texts read by people instead of the synthetic voice (scripts/recording_kit.py)", () => {
  it("a person's take is played with its own length and sentence places; without one the synthetic recording stays", () => {
    expect(voicedBy(row, "synthetic.ogg", null)).toEqual({ src: "synthetic.ogg", seconds: 4.75, sentences: row.sentences });
    expect(voicedBy(row, "synthetic.ogg", { row: take, src: "human.ogg" })).toEqual({ src: "human.ogg", seconds: 5.2, sentences: take.sentences });
    if (!manifest.items.length) expect(recordingOf(row, "synthetic.ogg").src).toBe("synthetic.ogg");
  });

  it("the screen says who reads: nobody yet, some of the recordings, or all of them — and never calls a synthetic voice a person", () => {
    const say = (takes: { replaces: string; reader: string }[], total: number) => voiceNote(takes, "phone-calls", total, "Один синтетичний голос.");
    expect(say([], 2)).toBe("Один синтетичний голос.");
    expect(say([{ replaces: "assets/audio/told-stories/x.ogg", reader: "Testi Lukija" }], 2)).toBe("Один синтетичний голос.");   // another folder
    expect(say([take], 2)).toBe("Частину записів читають люди: Testi Lukija (CC BY 4.0). Решту озвучує синтетичний голос; на слух її ніхто не перевіряв.");
    expect(say([take, { replaces: "assets/audio/phone-calls/b.ogg", reader: "Toinen Lukija" }], 2)).toBe("Записи читають люди: Testi Lukija, Toinen Lukija (CC BY 4.0).");
  });

  it("every take names its reader, licence and consent", () => {
    for (const i of manifest.items as unknown as { reader: string; licence: string; consented_on: string }[]) { expect(i.reader.trim()).not.toBe(""); expect(i.licence).toBe("CC BY 4.0"); expect(i.consented_on).toMatch(/^\d{4}-\d{2}-\d{2}$/); }
  });
});
