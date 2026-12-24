import { describe, expect, it } from "vitest";
import { advanceViews, blankState, completeViews, createViews, discoveryStatus, emptyViewInput, longText, plusLocalDays, replayViews, restoreViewDraft, validateViewSet, viewDraft, viewFindings, viewMissed,
  viewMissionResult, viewOptions, viewOutcomes, viewPart, viewResult, viewSetProblems, viewText, viewToneAt, viewWords, viewWriter,
  type ViewEvent, type ViewMode, type ViewSession, type ViewSet, type ViewWho } from "../src/index.ts";
import bank from "../../../learning/exercises/b1/exam-prep/two-views-v1.json";

const sets = bank.sets as unknown as ViewSet[];
const set = sets.find(s => s.id === "kk-kassa")!;
const next: ViewEvent = { type: "CONTINUE" };
const keys = (s: ViewSet, mode: ViewMode): ViewWho[] => viewPart(s, mode).statements.map(x => x.answer);
const read = (s: ViewSet, mode: ViewMode = "discover"): ViewEvent => ({ type: "READ", answers: keys(s, mode) });
const own: ViewEvent = { type: "OWN", text: "Olen samaa mieltä Kirsin kanssa." };
const tone = (option = 0): ViewEvent => ({ type: "TONE", option });
const play = (s: ViewSet, mode: ViewMode, events: ViewEvent[], preview = false): ViewSession => events.reduce((x, e) => advanceViews(x, s, e), createViews(s, mode, { reviewerPreview: preview }));
const whole = (s: ViewSet): ViewEvent[] => [read(s), next, tone(), next, tone(), next, tone(), next, own, next];
const wholeCheck = (s: ViewSet): ViewEvent[] => [read(s, "check"), tone(), tone(), tone(), next, own, next];
const parts = sets.flatMap(s => [s.first, s.delayed_check].map(p => ({ s, p })));

describe("«Дві думки про одне»: the bank (yki-constructive-alignment, graduated-task-sequencing)", () => {
  it("six valid sets: 24 writers, 60 statements and 36 sentences with 18 small words", () => {
    for (const s of sets) expect(viewSetProblems(s), s.id).toEqual([]);
    expect(sets).toHaveLength(6);
    expect(new Set(parts.flatMap(x => [x.p.a.name_fi, x.p.b.name_fi])).size).toBe(24);
    expect(new Set(parts.flatMap(x => x.p.statements.map(q => q.fi))).size).toBe(60);
    expect(new Set(parts.flatMap(x => x.p.tones.map(t => t.sentence_fi))).size).toBe(36);
    expect(new Set(sets.flatMap(s => s.words.map(w => w.word_fi))).size).toBe(18);
  });
  it("two texts together are 130–220 words in the first run and 90–140 in the check", () => {
    for (const s of sets) {
      expect(viewWords(s.first), s.id).toBeGreaterThanOrEqual(130); expect(viewWords(s.first), s.id).toBeLessThanOrEqual(220);
      expect(viewWords(s.delayed_check), s.id).toBeGreaterThanOrEqual(90); expect(viewWords(s.delayed_check), s.id).toBeLessThanOrEqual(140);
    }
  });
  it("neither writer is the simple yes or no: each run has a thought both share; what nobody thinks cannot be found by elimination", () => {
    for (const { s, p } of parts) for (const who of ["a", "b", "both"] as const) expect(p.statements.filter(x => x.answer === who).length, `${s.id} ${who}`).toBeGreaterThan(0);
    for (const s of sets) expect(keys(s, "discover"), s.id).toContain("neither");
    const checks = sets.map(s => keys(s, "check")), four = checks.filter(k => new Set(k).size === 4).length;
    expect(four).toBeGreaterThan(0); expect(four).toBeLessThan(sets.length);
    // The first statement is not always the shared one, and no place always holds the same answer.
    for (const run of [sets.map(s => keys(s, "discover")), checks]) for (let i = 0; i < 4; i++) expect(new Set(run.map(k => k[i])).size, `place ${i + 1}`).toBeGreaterThanOrEqual(3);
  });
  it("the length of a meaning does not give the right one away (E03-G05), and the right one is not always shown first", () => {
    const all = sets.flatMap(s => (["discover", "check"] as const).flatMap(m => [0, 1, 2].map(i => viewOptions(s, m, i))));
    // By length the right one is the shortest, the middle and the longest about equally often.
    const place = [0, 0, 0];
    for (const o of all) { const right = o.find(x => x.index === 0)!.text_uk.length; place[o.filter(x => x.index !== 0 && x.text_uk.length < right).length]!++; }
    for (const n of place) { expect(n).toBeGreaterThanOrEqual(9); expect(n).toBeLessThanOrEqual(15); }
    for (const at of [0, 1, 2]) expect(all.filter(o => o[at]!.index === 0).length, `place ${at}`).toBeGreaterThan(5);
  });
  it("the same small word stands in both runs, in the sentence it is asked about", () => {
    const bare = (x: string) => x.toLowerCase().replace(/[^a-zäö]/g, "");
    for (const s of sets) s.words.forEach((w, i) => {
      const stem = w.word_fi.startsWith("-") ? null : bare(w.word_fi.split(/ …| \+/)[0]!.replace(/^(ei … |on )/, ""));
      for (const p of [s.first, s.delayed_check]) stem ? expect(bare(p.tones[i]!.mark_fi), s.id).toBe(stem) : expect(p.tones[i]!.mark_fi, s.id).toMatch(/(han|hän|kin)$/);
    });
  });
  it("a bank whose statement copies the text, quotes the wrong writer, or whose check repeats the first run is refused", () => {
    const bad = (change: (s: ViewSet) => void) => { const c = structuredClone(set); change(c); return validateViewSet(c); };
    expect(bad(() => {})).toBe(true);
    expect(bad(s => { s.first.statements[0]!.fi = "Olen vihainen, kun jokainen seisoo yksin ruudun edessä."; })).toBe(false);
    expect(bad(s => { s.first.statements[0]!.a_fi = s.first.statements[0]!.b_fi!; })).toBe(false);
    expect(bad(s => { delete s.first.statements[1]!.b_fi; })).toBe(false);
    expect(bad(s => { s.first.statements[3]!.answer = "a"; }), "nobody's thought is missing").toBe(false);
    expect(bad(s => { s.first.tones[0]!.mark_fi = "sentään"; })).toBe(false);
    expect(bad(s => { s.first.tones[0]!.options_uk[1] = s.first.tones[0]!.options_uk[0]!; })).toBe(false);
    expect(bad(s => { s.first.a.paragraphs_fi[0]!.push(s.first.a.paragraphs_fi[0]![0]!); })).toBe(false);
    expect(bad(s => { s.delayed_check.a.name_fi = s.first.a.name_fi; })).toBe(false);
    expect(bad(s => { s.words[0]!.example_fi = s.first.a.paragraphs_fi[0]![0]!; })).toBe(false);
    expect(() => createViews({ ...set, id: "x" }, "discover")).toThrow(TypeError);
  });
  it("each quoted sentence is found with its writer", () => {
    for (const { p } of parts) for (const t of p.tones) expect(longText(viewText(viewWriter(p, t.sentence_fi)!))).toContain(t.sentence_fi);
  });
});

describe("«Дві думки про одне»: one run (prompted-self-repair, LE-01)", () => {
  it("missed statements come once more before any key; the first answers never change", () => {
    const answers = keys(set, "discover"); answers[1] = "a"; answers[3] = "a";
    let s = play(set, "discover", [{ type: "READ", answers }]);
    expect([s.phase, viewMissed(s, set)]).toEqual(["look", [1, 3]]);
    // what was right stays right, whatever the second look sends for it
    s = advanceViews(s, set, { type: "LOOK", answers: ["b", "both", "a", "a", "b", "a"] });
    expect(s.phase).toBe("keys");
    expect(s.first).toEqual(answers);
    expect(s.second).toEqual(["a", "both", "b", "a", "a", "b"]);
    expect(viewResult(s, set).who).toEqual({ first: 4, second: 5, of: 6 });
    expect(viewFindings(s, set)).toEqual({ swapped: 0, half: 1, unsaid: 1, unseen: 0 });
  });
  it("nothing missed: straight to the keys; each small word is explained right after its sentence", () => {
    let s = play(set, "discover", [read(set)]);
    expect(s.phase).toBe("keys");
    s = [next, tone(2)].reduce((x, e) => advanceViews(x, set, e), s);
    expect([s.phase, viewToneAt(s)]).toEqual(["toned", 0]);
    s = advanceViews(s, set, next);
    expect([s.phase, viewToneAt(s)]).toEqual(["tone", 1]);
    expect(play(set, "discover", whole(set)).phase).toBe("done");
  });
  it("the check keeps every key back until the last answer and gives no second look", () => {
    const wrong: ViewWho[] = ["neither", "neither", "neither", "a"];
    let s = play(set, "check", [{ type: "READ", answers: wrong }]);
    expect(s.phase).toBe("tone");
    for (const at of [1, 2]) { s = advanceViews(s, set, tone(1)); expect([s.phase, viewToneAt(s)]).toEqual(["tone", at]); }
    s = advanceViews(s, set, tone());
    expect(s.phase).toBe("keys");
    expect(viewResult(s, set)).toEqual({ who: { first: 0, second: 0, of: 4 }, tone: { right: 1, of: 3 } });
    expect(advanceViews(s, set, next).phase).toBe("own");
  });
  it("incomplete answers, an empty text and a step out of turn are refused", () => {
    const s = createViews(set, "discover");
    expect(() => advanceViews(s, set, { type: "READ", answers: ["a"] })).toThrow(TypeError);
    expect(() => advanceViews(s, set, { type: "READ", answers: [...keys(set, "discover").slice(1), "c" as ViewWho] })).toThrow(TypeError);
    expect(() => advanceViews(s, set, next)).toThrow("does not belong");
    expect(() => play(set, "discover", [read(set), next, tone(3)])).toThrow(TypeError);
    expect(() => play(set, "discover", [...whole(set).slice(0, 8), { type: "OWN", text: " … " }])).toThrow("Empty answer");
    expect(() => advanceViews(s, sets[1]!, read(set))).toThrow("another set");
  });
});

describe("«Дві думки про одне»: what is kept (spaced-retrieval, GL-03)", () => {
  const now = new Date("2026-12-24T10:00:00"), week = new Date("2026-12-31T10:00:00");
  it("the first run brings the set back after seven days; both results stay apart; the own answer is ungraded", () => {
    const missed = keys(set, "discover"); missed[1] = "a";
    const first = play(set, "discover", [{ type: "READ", answers: missed }, { type: "LOOK", answers: keys(set, "discover") }, ...whole(set).slice(1)]);
    let state = completeViews(blankState(), first, set, now);
    expect(state.cards[set.id]!.due).toBe(plusLocalDays(now, 7));
    expect(state.attempts[0]).toMatchObject({ taskId: set.id, grammarTag: "kk run w:5>6/6 t:3/3", firstCorrect: false, repairCorrect: true });
    expect(state.attempts[0]!.grammarTag.length).toBeLessThanOrEqual(50);
    expect(discoveryStatus(set, state, "2026-12-25").state).toBe("waiting");
    state = completeViews(state, play(set, "check", wholeCheck(set)), set, week);
    expect(viewOutcomes(set.id, state.attempts)).toEqual({ run: { who: { first: 5, second: 6, of: 6 }, tone: { right: 3, of: 3 } }, check: { who: { first: 4, second: 4, of: 4 }, tone: { right: 3, of: 3 } } });
    expect(discoveryStatus(set, state, "2027-01-08").state).toBe("done");
    expect(state.diagnostics.filter(d => d.taskId.startsWith(set.id)).map(d => [d.skill, d.status])).toEqual([["writing", "ungraded"], ["writing", "ungraded"]]);
  });
  it("a preview or an unfinished run is never evidence", () => {
    expect(() => viewMissionResult(play(set, "discover", whole(set), true), set)).toThrow("preview");
    expect(() => viewMissionResult(play(set, "discover", whole(set).slice(0, -1)), set)).toThrow("not finished");
  });
  it("an unfinished run is replayed from the learner's own steps; a broken or outlived draft is refused", () => {
    const state = blankState(), blank = emptyViewInput(set.first), events = whole(set).slice(0, 3);
    expect(viewDraft(set, "discover", 0, [], blank)).toBeNull();
    expect(viewDraft(set, "discover", 0, [], { ...blank, who: ["a", null, null, null, null, null] })).not.toBeNull();
    const d = viewDraft(set, "discover", 0, events, { ...blank, option: 1 }, now)!;
    const back = restoreViewDraft(JSON.parse(JSON.stringify(d)), set, state, "2026-12-24")!;
    expect([back.session.phase, back.draft.input.option]).toEqual(["toned", 1]);
    expect(replayViews(set, "discover", [next])).toBeNull();
    for (const x of [{ ...d, setId: "kk-auto" }, { ...d, reviews: 1 }, { ...d, mode: "check" }, { ...d, input: { ...d.input, who: ["a"] } }, { ...d, events: [{ type: "X" }] }, null]) expect(restoreViewDraft(x, set, state, "2026-12-24")).toBeNull();
    expect(restoreViewDraft(d, set, completeViews(state, play(set, "discover", whole(set)), set, now), "2026-12-31"), "saved since").toBeNull();
  });
});
