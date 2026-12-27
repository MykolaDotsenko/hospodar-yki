import { describe, expect, it } from "vitest";
import { hearingSteps, runPages, inRunOrder, RUN_CUES, spokenFi, talkCues, type RunCue } from "@hospodar/domain";
import manifest from "../../../../assets/audio/exam-voice/manifest.json";
import spokenScreen from "../screens/ExamSpoken.tsx?raw";
import { examBlueprints, itemsFor } from "./exam.ts";
import { hearingPartsFor } from "./examHearing.ts";
import { cueClip, voiceLines, voiceOf } from "./examVoice.ts";
import { everySentence } from "./examVoiceList.ts";

describe("the voice of the simulation (EXAM-05, EXAM-PILLAR-04)", () => {
  it("every sentence an attempt can show before it starts, and every sentence that leads listening and speaking, has a recording of exactly these words", () => {
    const all = [...everySentence()];
    expect(all.length).toBeGreaterThan(150);
    expect(all.filter(s => !voiceOf(s))).toEqual([]);
    expect(voiceLines.map(l => l.shown_fi).filter(s => !all.includes(s))).toEqual([]);          // nothing is recorded that no attempt shows
    for (const l of voiceLines) expect(l.text_fi).toBe(spokenFi(l.shown_fi));
  }, 60_000);

  it("each command of the voice is used by a set, and the plan of a part counts about as much time for them as they take", () => {
    const used = new Set<RunCue>(["name-start", "next-page", "name-end", "over"]), seconds: number[] = [];
    for (const b of examBlueprints) {
      const items = inRunOrder(itemsFor(b.id)), turns = items.filter(i => i.skill === "speaking");
      for (const p of runPages(items.filter(i => i.skill === "listening"))) for (const s of hearingSteps(p.items, hearingPartsFor(p.sourceId, p.items.map(i => i.id)))) for (const c of s.cue ?? []) { used.add(c); seconds.push(cueClip(c)!.seconds); }
      for (const t of turns) for (const m of ["read", "prepare", "sound", "answer"] as const) talkCues(turns, t, m).forEach(c => used.add(c));
    }
    expect([...used].sort()).toEqual(Object.keys(RUN_CUES).sort());
    const mean = seconds.reduce((a, b) => a + b, 0) / seconds.length;
    expect(mean).toBeGreaterThan(1); expect(mean).toBeLessThan(2.2);                            // CUE_SECONDS
  });

  it("one synthetic voice, not checked by ear, and the screen says that the voice is synthetic", () => {
    expect([manifest.synthetic, manifest.speakers, manifest.checked_by_ear]).toEqual([true, 1, false]);
    expect(spokenScreen).toContain("Ohjeet lukee synteettinen ääni.");
  });
});
