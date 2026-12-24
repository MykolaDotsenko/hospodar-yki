import { describe, expect, it } from "vitest";
import { advanceFast, blankState, completeFast, createFast, fastClips, fastStops, heardCount, plusLocalDays, saidLine, standardLine, type FastEvent, type FastSet } from "@hospodar/domain";
import { examBank, examBlueprints } from "./exam.ts";
import { FAST_NOTE_UK, fastAll, fastNext, fastRecording, fastSets } from "./fastSpeech.ts";
import { formChecksDue } from "./formChecks.ts";
import { showsDraft } from "./release.ts";
import { partSteps, partTarget } from "./ykiParts.ts";

const clips = fastSets.flatMap(s => [...fastClips(s, "discover"), ...fastClips(s, "check")]), stops = clips.flatMap(c => c.stops), questions = clips.flatMap(c => c.questions);
const run = (s: FastSet) => {
  const key = s.main.questions.map(q => q.correct_index), all = fastStops(s, "discover");
  return ([{ type: "ANSWER", options: key }, ...all.flatMap((x, i) => [{ type: "WRITE", text: saidLine(x.stop) }, { type: "CONTINUE" }, ...(i === 3 ? [{ type: "ANSWER", options: key }, { type: "CONTINUE" }] : [])])] as FastEvent[]).reduce((x, e) => advanceFast(x, s, e), createFast(s, "discover"));
};

describe("«Швидка розмовна фінська» in the app (evidence-guided-listening, yki-constructive-alignment, kirja-puhe)", () => {
  it("every set is proofread, has all its recordings with credit and licence, and reaches learners", () => {
    expect(fastSets.length).toBe(fastAll.length); expect(fastAll).toHaveLength(6);
    for (const s of fastSets) expect(showsDraft(s.id), s.id).toBe(false);
    for (const c of clips) {
      const r = fastRecording(c);
      expect(r.src, c.id).toBeTruthy(); expect(r.credit.licence).toMatch(/^CC BY(-SA)? 4\.0$/); expect(r.credit.source).toMatch(/^https:\/\/aoe\.fi\//);
      expect(r.credit.licenceUrl).toMatch(/^https:\/\/creativecommons\.org\/licenses\/by(-sa)?\/4\.0\/$/);
    }
    expect(new Set(clips.map(c => c.audio)).size).toBe(clips.length);                                    // no passage is met twice
    expect(FAST_NOTE_UK).toContain("на слух текст ніхто не звіряв");                                     // the learner is told where the text comes from
  });
  it("a line written as said, or in standard Finnish, is a full line at every stop; one missing word is seen", () => {
    for (const s of stops) {
      expect(heardCount(s.words, saidLine(s)), saidLine(s)).toBe(s.words.length);
      expect(heardCount(s.words, standardLine(s)), standardLine(s)).toBe(s.words.length);
      expect(heardCount(s.words, s.words.slice(1).map(w => w.said_fi).join(" ")), saidLine(s)).toBeLessThan(s.words.length);
    }
  });
  it("a stop is a phrase of ordinary speech, not one word: from its start to the pause a few seconds", () => {
    for (const s of stops) { expect(s.words.length).toBeGreaterThanOrEqual(3); expect(s.to - s.from).toBeLessThanOrEqual(9); }
    const spoken = stops.filter(s => saidLine(s) !== standardLine(s)).length / stops.length;
    expect(spoken).toBeGreaterThan(0.5);                                                                // most of them hold a form that is written otherwise
  });
  it("the key stands in every place about equally often, and no question repeats a rehearsal (E03-G05, EXAM-02)", () => {
    const exam = JSON.stringify([examBlueprints, examBank]);
    for (const k of [0, 1, 2]) expect(questions.filter(q => q.correct_index === k).length / questions.length).toBeLessThanOrEqual(0.45);
    for (const q of questions) expect(exam).not.toContain(q.fi);
    for (const s of fastSets) for (const c of [s.main, s.delayed_check.clip]) for (const q of c.questions)
      expect(`${s.title_uk} ${s.focus_uk} ${c.scene_uk}`, q.fi).not.toContain(q.options_fi[q.correct_index]!);
  });
  it("the level-4 step of the listening page opens it, and a week later the new passage is offered (spaced-retrieval)", () => {
    const step = partSteps("listening").find(s => s.id === "fast")!, set = fastSets[0]!, day = new Date("2026-12-07T09:00:00"), later = plusLocalDays(day, 7);
    expect(step.level).toBe(4); expect(partTarget("fast", set.id)).toEqual({ view: "fast", id: set.id });
    let state = blankState();
    expect(fastNext(state, "2026-12-07")).toEqual({ set, due: false });
    state = completeFast(state, run(set), set, day);
    expect(fastNext(state, "2026-12-08")).toEqual({ set: fastSets[1], due: false });
    expect(fastNext(state, later)).toEqual({ set, due: true });
    expect(formChecksDue(state, later)).toMatchObject([{ id: set.id, view: "fast" }]);
    for (const s of fastSets.slice(1)) state = completeFast(state, run(s), s, day);
    expect(fastNext(state, "2026-12-08")).toBeNull();
  });
});
