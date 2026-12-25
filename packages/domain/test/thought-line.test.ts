/** «Хід думки» (yki-constructive-alignment, graduated-task-sequencing, prompted-self-repair, spaced-retrieval; research/yki/26 §7). */
import { describe, expect, it } from "vitest";
import bank from "../../../learning/exercises/b1/exam-prep/thought-line-v1.json";
import { advanceThought, completeThought, createThought, discoveryStatus, blankState, emptyThoughtInput, localDate, plusLocalDays, replayThought, restoreThoughtDraft, thoughtByKind, thoughtDraft, thoughtMarks,
  thoughtMissed, thoughtMissionResult, thoughtMoves, thoughtOutcomes, thoughtResult, thoughtSetProblems, thoughtWords, validateThoughtSet, type ThoughtEvent, type ThoughtMode, type ThoughtSet } from "../src/index.ts";

const sets = bank.sets as unknown as ThoughtSet[], set = sets[0]!, NOW = new Date("2026-12-24T10:00:00");
const keys = (mode: ThoughtMode, s = set) => (mode === "check" ? s.delayed_check : s.first).questions.map(q => q.correct_index);
const wrong = (xs: number[], ...at: number[]) => xs.map((x, i) => at.includes(i) ? (x + 1) % 3 : x);
const play = (mode: ThoughtMode, events: ThoughtEvent[], s = set) => events.reduce((x, e) => advanceThought(x, s, e), createThought(s, mode));
const GO: ThoughtEvent = { type: "CONTINUE" }, MAP = set.first.moves.map((_, i) => i);
const run = (first = keys("discover")): ThoughtEvent[] => [{ type: "READ", answers: first }, { type: "MAP", places: MAP }, ...(first.some((a, i) => a !== keys("discover")[i]) ? [{ type: "LOOK", answers: keys("discover") } as const] : []), GO, { type: "OWN", text: "Minusta näin on." }, GO];
const broken = (change: (s: ThoughtSet) => void) => { const s = structuredClone(set); change(s); return thoughtSetProblems(s); };

describe("thought line", () => {
  it("every authored set is whole: one question of each kind, evidence in the text, no option copied from it, a move for each paragraph", () => {
    expect(sets).toHaveLength(8);
    for (const s of sets) {
      expect(thoughtSetProblems(s), s.id).toEqual([]);
      expect(thoughtWords(s.first), s.id).toBeGreaterThanOrEqual(215); expect(thoughtWords(s.delayed_check), s.id).toBeGreaterThanOrEqual(155);
      expect([...thoughtMarks(s.first).values()].flat().sort(), s.id).toEqual([1, 2, 3, 4, 5]);
    }
    // The descriptions stand in another order than the paragraphs: in most sets not even three are where they belong.
    expect(sets.filter(s => thoughtMoves(s).filter((m, i) => m.index === i).length < 3).length).toBe(8);
    expect(sets.every(s => thoughtMoves(s).length === s.first.moves.length + 1)).toBe(true);
    expect(broken(s => { s.first.questions[0]!.kind = s.first.questions[1]!.kind; })).toEqual(["one question of each kind"]);
    expect(broken(s => { s.first.questions[0]!.evidence_fi = "Tätä ei ole."; })).toEqual(["question 1: the evidence is not in the text"]);
    expect(broken(s => { s.first.questions[0]!.options_fi[0] = s.first.paragraphs_fi[0]![0]!; })).toEqual(["question 1: copied from the text"]);
    expect(broken(s => { s.first.moves[0]!.cue_fi = "ei täällä"; })).toEqual(["map 1: the words are not in the paragraph once"]);
    expect(broken(s => { s.first.moves.pop(); })).toEqual(["map"]);
    expect(broken(s => { s.delayed_check.paragraphs_fi[0]![0] = s.first.paragraphs_fi[0]![0]!; })).toContain("the check repeats the first text");
    expect(validateThoughtSet(null as never)).toBe(false);
  });
  it("first answers are frozen: the map comes without a word about them, the second look reopens only the missed ones", () => {
    const first = wrong(keys("discover"), 1, 4), mapped = play("discover", [{ type: "READ", answers: first }]);
    expect(mapped.phase).toBe("map");
    const look = advanceThought(mapped, set, { type: "MAP", places: MAP });
    expect(look.phase).toBe("look"); expect(thoughtMissed(look, set)).toEqual([1, 4]);
    // An answer that was right cannot be spoilt, and a missed one may stay missed.
    const all = first.map((_, i) => i === 1 ? keys("discover")[1]! : i === 4 ? first[4]! : (first[i]! + 1) % 3), after = advanceThought(look, set, { type: "LOOK", answers: all });
    expect(after.first).toEqual(first); expect(thoughtResult(after, set)).toMatchObject({ first: 3, second: 4, of: 5, map: { right: 5, of: 5 } });
    expect(play("discover", [{ type: "READ", answers: keys("discover") }, { type: "MAP", places: MAP }]).phase).toBe("keys");
    expect(() => advanceThought(after, set, { type: "READ", answers: first })).toThrow();
    expect(() => advanceThought(mapped, set, { type: "MAP", places: [0, 0, 1, 2, 3] })).toThrow();
    expect(() => play("discover", [{ type: "READ", answers: [0, 1] }])).toThrow();
  });
  it("the check asks a new text at once and shows the keys after the last answer; there is no map and nothing to write", () => {
    const s = play("check", [{ type: "READ", answers: wrong(keys("check"), 0) }]);
    expect(s.phase).toBe("keys"); expect(advanceThought(s, set, GO).phase).toBe("done");
    expect(() => advanceThought(s, set, { type: "LOOK", answers: keys("check") })).toThrow();
  });
  it("saves the run with the kinds missed at first, the own answer as ungraded, and a new text after seven days", () => {
    const first = wrong(keys("discover"), 0, 3), state = completeThought(blankState(), play("discover", run(first)), set, NOW), missed = [0, 3].map(i => set.first.questions[i]!.kind).sort();
    expect(state.attempts[0]).toMatchObject({ taskId: set.id, firstCorrect: false, repairCorrect: true });
    expect(state.diagnostics[0]).toMatchObject({ skill: "writing", status: "ungraded", response: "Minusta näin on." });
    expect(state.cards[set.id]!.due).toBe(plusLocalDays(NOW, 7));
    expect([...thoughtOutcomes(set.id, state.attempts).run!.missed].sort()).toEqual(missed);
    const later = plusLocalDays(NOW, 7);
    expect(discoveryStatus(set, state, localDate(NOW)).state).toBe("waiting"); expect(discoveryStatus(set, state, later).state).toBe("due");
    const done = completeThought(state, play("check", [{ type: "READ", answers: keys("check") }, GO]), set, new Date(`${later}T10:00:00`));
    expect(done.diagnostics).toHaveLength(1); expect(discoveryStatus(set, done, later).state).toBe("done");
    expect(thoughtOutcomes(set.id, done.attempts)).toMatchObject({ run: { first: 3, second: 5 }, check: { first: 5, second: 5, map: null, missed: [] } });
    const by = thoughtByKind(done.attempts);
    expect(by.texts).toBe(2); for (const [k, n] of Object.entries(by.right)) expect(n, k).toBe(missed.includes(k as never) ? 1 : 2);
    expect(() => thoughtMissionResult({ ...play("discover", run()), preview: true }, set)).toThrow();
    expect(() => thoughtMissionResult(play("discover", run().slice(0, 3)), set)).toThrow();
  });
  it("an unfinished run is restored to the same step; a damaged or outdated draft is refused", () => {
    const state = blankState(), input = { ...emptyThoughtInput(set), answers: [1, null, null, null, null] }, today = localDate(NOW);
    expect(thoughtDraft(set, "discover", 0, [], emptyThoughtInput(set), NOW)).toBeNull();
    const d = thoughtDraft(set, "discover", 0, [], input, NOW)!, later = thoughtDraft(set, "discover", 0, run().slice(0, 1), input, NOW)!;
    expect(restoreThoughtDraft(JSON.parse(JSON.stringify(d)), set, state, today)!.draft.input).toEqual(input);
    expect(restoreThoughtDraft(later, set, state, today)!.session.phase).toBe("map");
    for (const bad of [{ ...d, setId: "ak-x" }, { ...d, reviews: 1 }, { ...d, mode: "check" }, { ...d, savedAt: "x" }, { ...d, input: { ...input, answers: [9, null, null, null, null] } }, { ...d, events: [GO] }, null]) expect(restoreThoughtDraft(bad, set, state, today)).toBeNull();
    expect(thoughtDraft(set, "discover", 0, run(), input, NOW)).toBeNull();
    expect(replayThought(set, "discover", Array(9).fill(GO))).toBeNull();
  });
});
