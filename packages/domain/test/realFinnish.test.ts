import { describe, expect, it } from "vitest";
import { advanceReal, blankState, checkGap, completeReal, createReal, discoveryStatus, plusLocalDays, realAt, realDraft, realMissionResult, realOutcomes, realResult, restoreRealDraft, validateRealTheme,
  type RealEvent, type RealPiece, type RealTheme } from "../src/index.ts";

const piece = (n: number, kind: "read" | "hear"): RealPiece => ({ id: `rf-home-${n}`, kind, genre_uk: "блог", title_uk: "Дача", source_id: `s${n}`, text_fi: "Eilen ajoin yksin mökille. Aamulla nukuin kymmeneen.", glosses: [{ term: "mökille", base_uk: "mökki — дача" }],
  questions: [{ prompt_fi: "Kenen kanssa?", options_fi: ["Yksin", "Äidin", "Isän"], correct_index: 0, evidence_fi: "ajoin yksin", why_uk: "Сам." }, { prompt_fi: "Mihin asti?", options_fi: ["Yhdeksään", "Kymmeneen", "Iltaan"], correct_index: 1, evidence_fi: "nukuin kymmeneen", why_uk: "До десятої." }]
    .map((q, i) => kind === "hear" ? { ...q, span: [i * 3, i * 3 + 2] as [number, number] } : q) });
const gap = { piece_id: "rf-home-1", before_fi: "Eilen ajoin yksin ", answer_fi: "mökille", after_fi: ".", base_fi: "mökki", hint_uk: "на дачу", accepted_fi: ["mökillemme"], why_uk: "Куди?" };
const theme: RealTheme = { id: "rf-home", level: "B1", place: "housing", title_uk: "Дім", pieces: [piece(1, "read"), piece(2, "hear"), piece(3, "read"), piece(4, "hear"), piece(5, "read")], gaps: [gap, gap, gap, gap, gap], delayed_check: { pieces: [piece(6, "read"), piece(7, "hear")] } };
const right: RealEvent = { type: "ANSWER", picks: [0, 1] }, on: RealEvent = { type: "CONTINUE" }, day = new Date("2026-12-07T09:00:00");
const words = ["mökille", "Mökille", "mökin", "", "mökillemme"];
const run = (events: RealEvent[], mode: "discover" | "check" = "discover") => events.reduce((s, e) => advanceReal(s, theme, e), createReal(theme, mode));
const five: RealEvent[] = [{ type: "ANSWER", picks: [1, 1] }, { type: "ANSWER_AGAIN", picks: [0, null] }, on, { type: "ANSWER", picks: [0, 2] }, { type: "SKIP_AGAIN" }, on, right, on, right, on, right, on];

describe("«Справжня фінська»", () => {
  it("own answers first: a miss is answered once more, then comes the key, and the first answer never changes (evidence-guided-listening, prompted-self-repair)", () => {
    expect(run([right]).phase).toBe("key");
    const missed = run([{ type: "ANSWER", picks: [1, 1] }]);
    expect(missed.phase).toBe("again");
    expect(() => advanceReal(missed, theme, { type: "ANSWER_AGAIN", picks: [1, null] })).toThrow();                       // the same option again
    expect(() => advanceReal(missed, theme, { type: "ANSWER_AGAIN", picks: [0, 0] })).toThrow();                          // a question already right
    const again = advanceReal(missed, theme, { type: "ANSWER_AGAIN", picks: [0, null] });
    expect(again).toMatchObject({ phase: "key", answers: [{ first: [1, 1], right: [false, true], again: [0, null] }] });
    expect(() => advanceReal(again, theme, right)).toThrow();
    expect(() => advanceReal(createReal(theme, "discover"), theme, { type: "ANSWER", picks: [0] })).toThrow();
    expect(realAt(again)).toBe(0);
    expect(realAt(advanceReal(again, theme, on))).toBe(1);
  });

  it("reading, listening and forms are three results of first answers, and the record says them apart (LE-01)", () => {
    const done = run([...five, { type: "WRITE", words }, on]);
    expect(done.phase).toBe("done");
    expect(realResult(done, theme)).toMatchObject({ read: { right: 5, of: 6 }, hear: { right: 3, of: 4 }, gaps: { right: 3, of: 5 } });
    expect(realMissionResult(done, theme)).toMatchObject({ taskId: "rf-home", grammarTag: "rf run p:1,1,2,2,2 g:3/5", firstCorrect: false });
    expect(() => realMissionResult(run(five), theme)).toThrow();
    expect(() => realMissionResult({ ...done, preview: true }, theme)).toThrow();
    expect([checkGap(gap, " MÖKILLE "), checkGap(gap, "mokille"), checkGap(gap, "")]).toEqual([true, false, false]);
  });

  it("the theme comes back after seven days with a new text and a new recording, both answered before any key (spaced-retrieval)", () => {
    const state = completeReal(blankState(), run([...five, { type: "WRITE", words }, on]), theme, day);
    expect(discoveryStatus(theme, state, plusLocalDays(day, 6)).state).toBe("waiting");
    expect(discoveryStatus(theme, state, plusLocalDays(day, 7)).state).toBe("due");
    const first = run([{ type: "ANSWER", picks: [1, 1] }], "check");
    expect(first.phase).toBe("piece");
    const check = advanceReal(first, theme, right);
    expect(check.phase).toBe("keys");
    const later = completeReal(state, advanceReal(check, theme, on), theme, new Date("2026-12-14T09:00:00"));
    expect(realOutcomes("rf-home", later.attempts)).toMatchObject({ run: { gaps: { right: 3, of: 5 } }, check: { read: { right: 1, of: 2 }, hear: { right: 2, of: 2 }, gaps: { of: 0 } } });
    expect(discoveryStatus(theme, later, "2026-12-15")).toMatchObject({ state: "waiting", again: true });
  });

  it("an unfinished run is replayed step by step; a draft of a run already saved is refused (REL)", () => {
    const events = five.slice(0, 4), input = { picks: [null, 2], words: [] };
    const draft = realDraft(theme, "discover", 0, events, input, day)!;
    expect(restoreRealDraft(JSON.parse(JSON.stringify(draft)), theme, blankState())?.session.phase).toBe("again");
    expect(realDraft(theme, "discover", 0, [], { picks: [null, null], words: [] }, day)).toBeNull();
    expect(restoreRealDraft({ ...draft, reviews: 1 }, theme, blankState())).toBeNull();
    expect(restoreRealDraft({ ...draft, events: [on] }, theme, blankState())).toBeNull();
    expect(restoreRealDraft({ ...draft, input: { picks: [5], words: [] } }, theme, blankState())).toBeNull();
    // A chosen option never says that the recording sounded; only the mark set by the player does.
    expect(restoreRealDraft(draft, theme, blankState())?.draft.input.heard).toBeUndefined();
    expect(restoreRealDraft(realDraft(theme, "discover", 0, events, { ...input, heard: true }, day), theme, blankState())?.draft.input.heard).toBe(true);
    expect(restoreRealDraft({ ...draft, input: { ...input, heard: "yes" } }, theme, blankState())).toBeNull();
  });

  it("a theme without proof in its own piece, with two of one kind in a row or without a place to hear is refused", () => {
    expect(validateRealTheme(theme)).toBe(true);
    const bad = (f: (t: RealTheme) => void) => { const t = structuredClone(theme); f(t); return validateRealTheme(t); };
    expect(bad(t => { t.pieces[0]!.questions[0]!.evidence_fi = "ajoin kaksin"; })).toBe(false);
    expect(bad(t => { delete t.pieces[1]!.questions[0]!.span; })).toBe(false);
    expect(bad(t => { t.pieces[1]!.kind = "read"; })).toBe(false);
    expect(bad(t => { t.pieces[2]!.source_id = "s1"; })).toBe(false);
    expect(bad(t => { t.gaps[0]!.piece_id = "rf-home-2"; })).toBe(false);
    expect(bad(t => { t.delayed_check.pieces[1] = { ...piece(7, "read") }; })).toBe(false);
  });
});
