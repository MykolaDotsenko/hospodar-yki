import { describe, expect, it } from "vitest";
import { advanceSound, blankState, completeSound, createSound, discoveryStatus, lengthLetters, lengthSkeleton, lengthSlips, normalizeFinnish, plusLocalDays, replaySound, restoreSoundDraft,
  soundAt, soundDraft, soundHeard, soundMissionResult, soundOutcomes, soundPairOf, soundPart, validateSoundSet, type SoundEvent, type SoundMode, type SoundSession, type SoundSet } from "../src/index.ts";
import bank from "../../../learning/exercises/b1/listening/sound-length-v1.json";

const sets = bank.sets as unknown as SoundSet[];
const set = sets[0]!;
const modes = ["discover", "check"] as const;
const play = (s: SoundSet, mode: SoundMode, events: SoundEvent[], preview = false): SoundSession =>
  events.reduce((x, e) => advanceSound(x, s, e), createSound(s, mode, { reviewerPreview: preview }));
const said = (s: SoundSet, mode: SoundMode, n: number) => soundPairOf(s, soundPart(s, mode).items[n]!)!.said;
const right = (s: SoundSet, n: number, mode: SoundMode = "discover"): SoundEvent => ({ type: "CHOOSE", heard: said(s, mode, n) });
const wrong = (s: SoundSet, n: number, mode: SoundMode = "discover"): SoundEvent => ({ type: "CHOOSE", heard: said(s, mode, n) === "short" ? "long" : "short" });
const next: SoundEvent = { type: "CONTINUE" };
const write = (answer: string): SoundEvent => ({ type: "SUBMIT_WRITTEN", answer });
const whole = (s: SoundSet, firstWrong = false): SoundEvent[] => [...s.items.flatMap((_, n) => [firstWrong && n === 0 ? wrong(s, n) : right(s, n), next]), write(s.dictation.text_fi), next, next];
const wholeCheck = (s: SoundSet): SoundEvent[] => [...s.delayed_check.items.map((_, n) => right(s, n, "check")), write(s.delayed_check.dictation.text_fi), next];

describe("long and short sounds (high-variability-phonetics, finnish-quantity-dual-track, phonemic-minimal-pairs)", () => {
  it("every set is valid: eight phrases, one written by ear, two said aloud, four new phrases a week later; no phrase twice", () => {
    expect(sets.length).toBeGreaterThanOrEqual(5);
    for (const s of sets) expect(validateSoundSet(s), s.id).toBe(true);
    expect(new Set(sets.map(s => s.id)).size).toBe(sets.length);
    const texts = sets.flatMap(s => modes.flatMap(m => [...soundPart(s, m).items, soundPart(s, m).dictation].map(i => i.text_fi)));
    expect(new Set(texts).size).toBe(texts.length);
  });
  it("neither word is right most of the time: always pressing one button never passes for hearing", () => {
    for (const s of sets) for (const m of modes) {
      const items = soundPart(s, m).items, long = items.filter((_, n) => said(s, m, n) === "long").length;
      expect(long / items.length, `${s.id} ${m}`).toBeGreaterThanOrEqual(.25); expect(long / items.length, `${s.id} ${m}`).toBeLessThanOrEqual(.75);
    }
    const all = sets.flatMap(s => modes.flatMap(m => soundPart(s, m).items.map((_, n) => said(s, m, n))));
    const long = all.filter(x => x === "long").length / all.length;
    expect(long).toBeGreaterThan(.4); expect(long).toBeLessThan(.6);
  });
  it("a set whose words differ in more than the length of a sound, or whose phrase lacks its word, is refused", () => {
    const bad = (change: (s: SoundSet) => void) => { const c = structuredClone(set); change(c); return validateSoundSet(c); };
    expect(bad(() => {})).toBe(true);
    expect(bad(s => { s.pairs[0]!.long_fi = s.pairs[0]!.long_fi + "s"; })).toBe(false);
    expect(bad(s => { s.items[0]!.target_fi = "talo"; })).toBe(false);
    expect(bad(s => { s.items[0]!.text_fi = `${s.items[0]!.text_fi} ${s.items[0]!.target_fi}`; })).toBe(false);   // which of the two is meant?
    expect(bad(s => { s.items.pop(); })).toBe(false);
    expect(bad(s => { s.say = [1, 1]; })).toBe(false);
    expect([lengthSkeleton("Siitä"), lengthSkeleton("tarkoittaa")]).toEqual(["sitä", "tarkoita"]);
  });
  it("the first answer is frozen and its key follows at once; the key of the check waits for the last answer", () => {
    let s = play(set, "discover", [wrong(set, 0)]);
    expect(s).toMatchObject({ phase: "key", answers: [{ correct: false }] });
    expect(soundAt(s)).toBe(0);
    expect(() => advanceSound(s, set, right(set, 0))).toThrow(/does not belong/);
    s = advanceSound(s, set, next);
    expect([s.phase, soundAt(s)]).toEqual(["listen", 1]);
    const c = play(set, "check", set.delayed_check.items.map((_, n) => right(set, n, "check")).slice(0, -1));
    expect(c.phase).toBe("listen");                                                   // no «key» phase in between
    expect(play(set, "check", wholeCheck(set)).phase).toBe("done");                   // and nothing to say aloud
    expect(() => advanceSound(s, sets[1]!, next)).toThrow(/another set/);
    expect(() => play(set, "discover", [{ type: "CHOOSE", heard: "medium" as never }])).toThrow(RangeError);
  });
  it("perception, spelling and speech stay apart: short and long are counted for themselves, speaking leaves no result", () => {
    const done = play(set, "discover", whole(set, true)), h = soundHeard(done);
    expect(h).toMatchObject({ right: 7, of: 8 });
    expect(h.short.of + h.long.of).toBe(8);
    expect(h[said(set, "discover", 0)]).toMatchObject({ right: h[said(set, "discover", 0)].of - 1 });
    const record = soundMissionResult(done, set, 5);
    expect(record).toMatchObject({ taskId: set.id, grammarTag: "ql run r:7/8 v:5 w:1", firstCorrect: false, repairCorrect: null, transferText: set.dictation.text_fi });
    expect(record.firstAnswer.split(" · ")).toHaveLength(8);
    expect(JSON.stringify(record)).not.toMatch(/say|speech|pron/i);
  });
  it("a written word is compared by its letters: only another length of a sound is named, never guessed at", () => {
    expect(lengthSlips("Tämä johtuu siitä", "tämä johtu sitä")).toEqual([{ said: "johtuu", written: "johtu" }, { said: "siitä", written: "sitä" }]);
    expect(lengthSlips("Tämä johtuu siitä", "Tämä johtuu siitä.")).toEqual([]);
    expect(lengthSlips("Tämä johtuu siitä", "Tämä johtuu tästä")).toEqual([]);         // another word is not a length mistake
    const upTo = whole(set).slice(0, 16);
    expect(play(set, "discover", [...upTo, write("jotain muuta")]).written).toMatchObject({ correct: false });
    expect(() => play(set, "discover", [...upTo, write("   ")])).toThrow("Empty answer");
  });
  it("only the letters that differ are marked, in both words", () => {
    const marked = (a: string, b: string) => lengthLetters(a, b).map(l => l.cue ? `[${l.text}]` : l.text).join("");
    expect([marked("siitä", "sitä"), marked("sitä", "siitä")]).toEqual(["s[ii]tä", "s[i]tä"]);
    expect([marked("Autoon", "auton"), marked("tarvitse", "tarvitsee")]).toEqual(["Aut[oo]n", "tarvits[e]"]);
    for (const p of sets.flatMap(s => s.pairs)) for (const [a, b] of [[p.short_fi, p.long_fi], [p.long_fi, p.short_fi]] as const) {
      expect(lengthLetters(a, b).map(l => l.text).join("")).toBe(a);
      expect(lengthLetters(a, b).some(l => l.cue), `${a}/${b}`).toBe(true);
    }
  });
  it("a finished run brings the set back in seven days however it went; the check closes it; a preview is never evidence", () => {
    const now = new Date("2026-12-22T09:00:00");
    const first = completeSound(blankState(), play(set, "discover", whole(set, true)), set, 5, now);
    expect(discoveryStatus(set, first, "2026-12-28").state).toBe("waiting");
    expect(first.cards[set.id]!.due).toBe(plusLocalDays(now, 7));
    expect(discoveryStatus(set, first, "2026-12-29").state).toBe("due");
    const both = completeSound(first, play(set, "check", wholeCheck(set)), set, 4, new Date("2026-12-29T09:00:00"));
    expect(discoveryStatus(set, both, "2026-12-29").state).toBe("done");
    expect(soundOutcomes(set.id, both.attempts)).toEqual({ run: { heard: { right: 7, of: 8 }, voices: 5, written: true }, check: { heard: { right: 4, of: 4 }, voices: 4, written: true } });
    expect(soundOutcomes("ql-other", both.attempts)).toEqual({ run: null, check: null });
    expect(() => soundMissionResult(play(set, "discover", whole(set), true), set, 5)).toThrow(/preview/);
    expect(() => soundMissionResult(play(set, "discover", whole(set).slice(0, -1)), set, 5)).toThrow(/not finished/);
  });
  it("an unfinished run is replayed from the learner's own steps; a changed or finished one is refused", () => {
    const events = whole(set).slice(0, 5), draft = soundDraft(set, "discover", 0, events, "auto", new Date("2026-12-22T09:00:00"))!;
    const back = restoreSoundDraft(JSON.parse(JSON.stringify(draft)), set, blankState(), "2026-12-22")!;
    expect(back.session).toEqual(play(set, "discover", events));
    expect(back.draft.value).toBe("auto");
    expect(soundDraft(set, "discover", 0, [], "")).toBeNull();
    expect(soundDraft(set, "discover", 0, whole(set), "")).toBeNull();
    const saved = completeSound(blankState(), play(set, "discover", whole(set)), set, 5, new Date("2026-12-22T09:00:00"));
    for (const [d, state] of [[draft, saved], [{ ...draft, mode: "check" }, blankState()], [{ ...draft, setId: "ql-x" }, blankState()], [{ ...draft, events: [{ type: "CHOOSE", heard: "x" }] }, blankState()], [null, blankState()]] as const)
      expect(restoreSoundDraft(d, set, state, "2026-12-22")).toBeNull();
    expect(replaySound(set, "discover", Array(40).fill(next))).toBeNull();
  });
  it("what is about to be asked is not given away: no phrase to come stands in the title, the focus or the rule", () => {
    const flat = (t: string) => ` ${normalizeFinnish(t).replace(/[^\p{L}-]+/gu, " ").trim()} `;
    for (const s of sets) for (const m of modes) for (const i of [...soundPart(s, m).items, soundPart(s, m).dictation])
      for (const t of [s.title_uk, s.focus_uk, s.rule_uk]) expect(flat(t).includes(flat(i.text_fi)), `${s.id}: «${i.text_fi}»`).toBe(false);
  });
});
