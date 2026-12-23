import { describe, expect, it } from "vitest";
import { advanceVoiceRun, blankState, completeVoiceRun, createVoiceRun, discoveryStatus, plusLocalDays, replayVoiceRun, restoreVoiceDraft, validateVoiceSet, voiceAt, voiceCounts, voiceDraft,
  voiceGapParts, voiceItems, voiceMissionResult, voiceOutcomes, type VoiceEvent, type VoiceMode, type VoiceSession, type VoiceSet } from "../src/index.ts";
import bank from "../../../learning/exercises/b1/listening/voice-sentences-v1.json";

const sets = bank.sets as unknown as VoiceSet[], set = sets[0]!;
const modes = ["discover", "check"] as const;
const next: VoiceEvent = { type: "CONTINUE" };
const right = (n: number, mode: VoiceMode = "discover"): VoiceEvent => ({ type: "CHOOSE", option: voiceItems(set, mode)[n]!.correct_index });
const wrong = (n: number, mode: VoiceMode = "discover"): VoiceEvent => ({ type: "CHOOSE", option: (voiceItems(set, mode)[n]!.correct_index + 1) % 3 });
const write = (n: number, mode: VoiceMode = "discover"): VoiceEvent => ({ type: "SUBMIT_GAP", answer: voiceItems(set, mode)[n]!.gap_fi });
const play = (mode: VoiceMode, events: VoiceEvent[], preview = false): VoiceSession => events.reduce((x, e) => advanceVoiceRun(x, set, e), createVoiceRun(set, mode, { reviewerPreview: preview }));
const whole = (firstWrong = false): VoiceEvent[] => [...set.items.flatMap((_, n) => [firstWrong && n === 0 ? wrong(n) : right(n), write(n), next]), next];
const wholeCheck = (): VoiceEvent[] => [...set.delayed_check.items.flatMap((_, n) => [right(n, "check"), write(n, "check")]), next];

describe("one sentence in two voices (high-variability-phonetics, shadowing)", () => {
  it("every set is valid: four sentences, two said aloud, two new ones a week later; no sentence twice", () => {
    expect(sets.length).toBeGreaterThanOrEqual(6);
    for (const s of sets) expect(validateVoiceSet(s), s.id).toBe(true);
    const texts = sets.flatMap(s => modes.flatMap(m => voiceItems(s, m).map(i => i.text_fi)));
    expect(new Set(texts).size).toBe(texts.length);
  });
  it("no place among the options is right much more often than the others, and the right answer is not simply the longest", () => {
    const all = sets.flatMap(s => modes.flatMap(m => voiceItems(s, m)));
    for (const k of [0, 1, 2]) {
      const share = all.filter(i => i.correct_index === k).length / all.length;
      expect(share, `place ${k}`).toBeGreaterThan(.25); expect(share, `place ${k}`).toBeLessThan(.42);
    }
    const longest = all.filter(i => i.options_fi.every((o, k) => k === i.correct_index || o.length < i.options_fi[i.correct_index]!.length)).length / all.length;
    expect(longest).toBeLessThan(.5);
  });
  it("a set whose missing words are not in the sentence once, or stand in the question, is refused", () => {
    const bad = (change: (s: VoiceSet) => void) => { const c = structuredClone(set); change(c); return validateVoiceSet(c); };
    expect(bad(() => {})).toBe(true);
    expect(bad(s => { s.items[0]!.gap_fi = "ei tässä"; })).toBe(false);
    expect(bad(s => { s.items[0]!.question_fi = `Onko ${s.items[0]!.gap_fi} oikein?`; })).toBe(false);
    expect(bad(s => { s.items[0]!.options_fi[0] = s.items[0]!.gap_fi; })).toBe(false);
    expect(bad(s => { s.items[0]!.gap_fi = "suositeltavaa ostaa"; s.items[0]!.options_fi[0] = "Suositeltavia lippuja."; })).toBe(false);   // another form of the same word gives it away
    expect(bad(s => { s.items[0]!.correct_index = 3; })).toBe(false);
    expect(bad(s => { s.items.pop(); })).toBe(false);
    expect(bad(s => { s.say = [1, 1]; })).toBe(false);
    const [a, b] = voiceGapParts(set.items[0]!);
    expect(a + set.items[0]!.gap_fi + b).toBe(set.items[0]!.text_fi);
  });
  it("the choice and the words are frozen, then the key; in the check both sentences come before any key", () => {
    let s = play("discover", [wrong(0)]);
    expect(s).toMatchObject({ phase: "gap", answers: [{ correct: false, gap: null }] });
    expect(() => advanceVoiceRun(s, set, right(0))).toThrow(/does not belong/);
    expect(() => advanceVoiceRun(s, set, { type: "SUBMIT_GAP", answer: "  " })).toThrow(/Empty/);
    s = advanceVoiceRun(s, set, write(0));
    expect([s.phase, voiceAt(s), s.answers[0]!.gap!.correct]).toEqual(["key", 0, true]);
    expect([advanceVoiceRun(s, set, next).phase, voiceAt(advanceVoiceRun(s, set, next))]).toEqual(["listen", 1]);
    expect(play("check", wholeCheck().slice(0, 2)).phase).toBe("listen");
    expect(play("check", wholeCheck().slice(0, 4)).phase).toBe("keys");
    expect(play("check", wholeCheck()).phase).toBe("done");
    expect(play("discover", whole().slice(0, -1)).phase).toBe("say");
    expect(() => advanceVoiceRun(s, sets[1]!, next)).toThrow(/another set/);
    expect(() => play("discover", [{ type: "CHOOSE", option: 7 }])).toThrow(RangeError);
  });
  it("the missing words count only as said: case and the final stop do not matter, a letter does", () => {
    const g = set.items[0]!.gap_fi, gap = (answer: string) => play("discover", [right(0), { type: "SUBMIT_GAP", answer }]).answers[0]!.gap!.correct;
    expect(gap(` ${g.toUpperCase()}. `)).toBe(true);
    expect(gap(g.slice(0, -1))).toBe(false);
    expect(gap(`${g} ${g}`)).toBe(false);
  });
  it("meaning and words are counted apart, speaking leaves no result, and a preview is never learner evidence", () => {
    const done = play("discover", whole(true));
    expect(voiceCounts(done)).toEqual({ meaning: { right: 3, of: 4 }, gaps: { right: 4, of: 4 } });
    expect(voiceMissionResult(done, set, 6)).toMatchObject({ taskId: set.id, grammarTag: "vx run m:3/4 g:4/4 v:6", firstCorrect: false, repairCorrect: null });
    expect(() => voiceMissionResult(play("discover", whole(), true), set, 6)).toThrow(/preview/);
    expect(() => voiceMissionResult(play("discover", whole().slice(0, -1)), set, 6)).toThrow(/not finished/);
  });
  it("the first run opens the check after seven days; the check ends the set; both outcomes stay readable", () => {
    const day = new Date("2026-12-23T10:00:00"), week = new Date("2026-12-30T10:00:00");
    let state = completeVoiceRun(blankState(), play("discover", whole(true)), set, 6, day);
    expect(state.cards[set.id]!.due).toBe(plusLocalDays(day, 7));
    expect(discoveryStatus(set, state, "2026-12-29").state).toBe("waiting");
    expect(discoveryStatus(set, state, "2026-12-30").state).toBe("due");
    state = completeVoiceRun(state, play("check", wholeCheck()), set, 4, week);
    expect(discoveryStatus(set, state, "2026-12-30").state).toBe("done");
    expect(voiceOutcomes(set.id, state.attempts)).toEqual({ run: { meaning: { right: 3, of: 4 }, gaps: { right: 4, of: 4 } }, check: { meaning: { right: 2, of: 2 }, gaps: { right: 2, of: 2 } } });
  });
  it("an unfinished run resumes at its step with the frozen answers; a draft of a saved run, or a damaged one, is refused", () => {
    const d = voiceDraft(set, "discover", 0, [wrong(0)], "muut")!;
    const back = restoreVoiceDraft(JSON.parse(JSON.stringify(d)), set, blankState())!;
    expect(back.session).toMatchObject({ phase: "gap", answers: [{ correct: false }] });
    expect(back.draft.value).toBe("muut");
    expect(voiceDraft(set, "discover", 0, [], "")).toBeNull();
    const saved = completeVoiceRun(blankState(), play("discover", whole()), set, 6);
    expect(restoreVoiceDraft(d, set, saved)).toBeNull();
    expect(restoreVoiceDraft({ ...d, events: [{ type: "SKIP" }] }, set, blankState())).toBeNull();
    expect(replayVoiceRun(set, "discover", [write(0)])).toBeNull();
  });
});
