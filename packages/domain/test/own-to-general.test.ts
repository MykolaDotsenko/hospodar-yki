import { describe, expect, it } from "vitest";
import { advanceGeneral, blankState, completeGeneral, createGeneral, discoveryStatus, GENERAL_ADDED, generalAt, generalDraft, generalItems, generalKeys, generalLeft, generalMissionResult, generalOutcomes, generalResult,
  lookAtGeneral, plusLocalDays, replayGeneral, restoreGeneralDraft, validateGeneralSet,
  type GeneralEvent, type GeneralInput, type GeneralMode, type GeneralSession, type GeneralSet } from "../src/index.ts";
import bank from "../../../learning/exercises/b1/exam-prep/from-own-to-general-v1.json";

const sets = bank.sets as unknown as GeneralSet[];
const by = (id: string) => sets.find(s => s.id === id)!;
const set = by("ge-voi");
const next: GeneralEvent = { type: "CONTINUE" };
const own: GeneralEvent = { type: "OWN", text: "Käyn puistossa joka päivä." };
const right = (s: GeneralSet) => s.pair.notice.flatMap((n, i) => n.right ? [i] : []);
const notice = (s: GeneralSet): GeneralEvent => ({ type: "NOTICE", picked: right(s) });
const say = (s: GeneralSet, mode: GeneralMode, at: number): GeneralEvent => ({ type: "ITEM", answer: generalItems(s, mode)[at]!.answer_fi });
const text: GeneralEvent = { type: "TEXT", text: "Käyn puistossa joka päivä. Siellä voi kävellä rauhassa." };
const play = (s: GeneralSet, mode: GeneralMode, events: GeneralEvent[], preview = false): GeneralSession => events.reduce((x, e) => advanceGeneral(x, s, e), createGeneral(s, mode, { reviewerPreview: preview }));
const start = (s: GeneralSet): GeneralEvent[] => [own, notice(s), next];
const whole = (s: GeneralSet): GeneralEvent[] => [...start(s), ...s.items.map((_, i) => say(s, "discover", i)), text, next];
const wholeCheck = (s: GeneralSet): GeneralEvent[] => [...s.delayed_check.items.map((_, i) => say(s, "check", i)), next, text, next];
const blank: GeneralInput = { text: "", picked: [] };
const every = sets.flatMap(s => [...s.items, ...s.delayed_check.items].map(i => ({ s, i })));

describe("«Від свого до загального»: the bank (yki-constructive-alignment, contrast-uk-fi)", () => {
  it("eight valid sets: 56 sentences said for everybody, and three questions each", () => {
    expect(sets).toHaveLength(8);
    for (const s of sets) expect(validateGeneralSet(s), s.id).toBe(true);
    expect(new Set(every.map(x => x.i.answer_fi)).size).toBe(56);
    expect(new Set(sets.flatMap(s => [s.pair.question_fi, s.own.task_fi, s.delayed_check.own.task_fi])).size).toBe(24);
  });
  it("the personal sentence itself is always told apart: it speaks of «me», and is not called wrong Finnish", () => {
    for (const { s, i } of every) expect(lookAtGeneral(i, i.from_fi).verdict, `${s.id}: ${i.from_fi}`).toBe("mine");
  });
  it("each possible text has an own example or opinion in it", () => {
    for (const s of sets) for (const t of [s.own, s.delayed_check.own])
      expect(t.model_fi, s.id).toMatch(/(?<!\p{L})(minusta|mielestäni|itse|minun|minä|minulla|minulle|meillä|meidän|oma\p{L}*|\p{L}+(ssani|llani|stani|ltani|lleni))(?!\p{L})/iu);
  });
  it("a set whose key stands in the text read before it, whose sentence keeps the learner in, or whose notices prove nothing is refused", () => {
    const bad = (change: (s: GeneralSet) => void) => { const c = structuredClone(set); change(c); return validateGeneralSet(c); };
    expect(bad(() => {})).toBe(true);
    expect(bad(s => { s.pair.wider_fi = `${s.pair.wider_fi} ${s.items[0]!.answer_fi}`; })).toBe(false);
    expect(bad(s => { s.own.model_fi = `${s.own.model_fi} ${s.delayed_check.items[0]!.answer_fi}`; }), "the first run must not show a key of the check").toBe(false);
    expect(bad(s => { s.items[0]!.mine_fi = ["voi"]; })).toBe(false);
    expect(bad(s => { s.items[0]!.verbs_fi = ["pitää"]; })).toBe(false);
    expect(bad(s => { s.items[0]!.accepted_fi = [s.items[0]!.from_fi]; })).toBe(false);
    expect(bad(s => { s.items[0]!.accepted_fi = ["(Kirjoja"]; })).toBe(false);
    expect(bad(s => { s.pair.notice[0]!.fi = "Tätä ei ole tekstissä."; })).toBe(false);
    expect(bad(s => { s.pair.notice.find(n => !n.right)!.right = true; })).toBe(false);
    expect(bad(s => { s.delayed_check.items[0] = structuredClone(s.items[0]!); })).toBe(false);
    expect(bad(s => { s.delayed_check.own.task_fi = s.own.task_fi; })).toBe(false);
    expect(() => createGeneral({ ...set, id: "x" }, "discover")).toThrow(TypeError);
  });
});

describe("«Від свого до загального»: what the app says about a sentence (M3-05, M3-07)", () => {
  const at = (id: string, n: number, answer: string) => lookAtGeneral(by(id).items[n]!, answer);
  it("every listed sentence is right whatever its capitals and stops; dots over ä and ö are named, not accepted", () => {
    for (const { i } of every) for (const k of generalKeys(i)) expect(lookAtGeneral(i, `${k.toUpperCase()}!`), k).toEqual({ verdict: "match" });
    expect(at("ge-voi", 2, "Taalla ei voi maksaa käteisellä")).toEqual({ verdict: "dots", words: ["taalla"] });
  });
  it("a sentence that still speaks of the learner is told apart from one that begins with the verb, as Ukrainian does", () => {
    expect(at("ge-voi", 0, "Voin lainata kirjoja ilmaiseksi")).toEqual({ verdict: "mine", words: ["voin"] });
    expect(at("ge-voi", 0, "Minä voi lainata kirjoja ilmaiseksi")).toEqual({ verdict: "mine", words: ["minä"] });
    expect(at("ge-voi", 0, "Voi lainata kirjoja ilmaiseksi")).toEqual({ verdict: "first" });
    expect(at("ge-voi", 0, "Kirjoja ilmaiseksi voi lainata")).toEqual({ verdict: "order" });
  });
  it("a word or two apart names the learner's own word and how many are missing, never the right one; an unlisted sentence is not called wrong", () => {
    expect(at("ge-voi", 0, "Kirjoja voi lainaa ilmaiseksi")).toEqual({ verdict: "near", words: ["lainaa"], missing: 0 });
    expect(at("ge-voi", 0, "Kirjoja voi lainata")).toEqual({ verdict: "near", missing: 1 });
    expect(at("ge-voi", 0, "Kirjastokortti ei maksa mitään")).toEqual({ verdict: "open" });
    expect(() => at("ge-voi", 0, " … ")).toThrow("Empty answer");
  });
});

describe("«Від свого до загального»: a run (own-first-attempt, writing-revision, spaced-retrieval)", () => {
  it("the own answer comes first, then the two texts, then the sentences; the first answers never change", () => {
    let s = createGeneral(set, "discover");
    expect(s.phase).toBe("own");
    expect(() => advanceGeneral(s, set, notice(set))).toThrow();
    expect(() => advanceGeneral(s, set, { type: "OWN", text: " . " })).toThrow("Empty answer");
    s = advanceGeneral(s, set, own);
    expect(() => advanceGeneral(s, set, { type: "NOTICE", picked: [0, 1] })).toThrow(TypeError);
    expect(() => advanceGeneral(s, set, { type: "NOTICE", picked: [0, 1, 1] })).toThrow(TypeError);
    const wrong = set.pair.notice.findIndex(n => !n.right);
    s = advanceGeneral(s, set, { type: "NOTICE", picked: [wrong, ...right(set).slice(1)] });
    expect(generalResult(s, set).noticed).toEqual({ right: GENERAL_ADDED - 1, of: GENERAL_ADDED });
    s = advanceGeneral(advanceGeneral(s, set, next), set, { type: "ITEM", answer: set.items[0]!.from_fi });
    expect([s.phase, generalAt(s)]).toEqual(["repair", 0]);
    s = advanceGeneral(s, set, { type: "REPAIR", answer: set.items[0]!.answer_fi });
    expect(s.phase).toBe("key");
    expect(s.answers[0]).toEqual({ answer: set.items[0]!.from_fi, verdict: "mine", repair: { answer: set.items[0]!.answer_fi, verdict: "match" } });
    expect(generalResult(s, set).said).toEqual({ right: 0, of: 1, open: 0 });
  });
  it("a right sentence leads straight on; one in another order shows the key to compare, without a second try", () => {
    const s = play(set, "discover", [...start(set), say(set, "discover", 0)]);
    expect([s.phase, generalAt(s)]).toEqual(["item", 1]);
    const other = play(set, "discover", [...start(set), { type: "ITEM", answer: "Kirjoja ilmaiseksi voi lainata" }]);
    expect([other.phase, other.answers[0]!.repair]).toEqual(["key", null]);
    expect(generalResult(other, set).said).toEqual({ right: 0, of: 1, open: 1 });
  });
  it("a sentence that never came out is asked once more before the text; one repaired or left to compare is not", () => {
    const events: GeneralEvent[] = [...start(set), { type: "ITEM", answer: "Kirjoja voi lainaa ilmaiseksi" }, { type: "SKIP" }, next,
      { type: "ITEM", answer: set.items[1]!.from_fi }, { type: "REPAIR", answer: set.items[1]!.answer_fi }, next, say(set, "discover", 2), say(set, "discover", 3)];
    let s = play(set, "discover", events);
    expect([s.phase, generalLeft(s), generalAt(s)]).toEqual(["again", [0], 0]);
    s = advanceGeneral(s, set, { type: "AGAIN", answer: "Kirjoja voi lainaa" });
    expect([s.phase, generalAt(s)]).toEqual(["again_key", 0]);
    expect(advanceGeneral(s, set, next).phase).toBe("text");
    expect(generalResult(s, set).said).toEqual({ right: 2, of: 4, open: 0 });
  });
  it("the own text has to change before it is laid beside a possible one (writing-revision)", () => {
    const s = play(set, "discover", whole(set).slice(0, -2));
    expect(s.phase).toBe("text");
    expect(() => advanceGeneral(s, set, { type: "TEXT", text: "käyn puistossa joka päivä" })).toThrow("Unchanged text");
    expect(advanceGeneral(s, set, text).phase).toBe("compare");
  });
  it("a finished run comes back in seven days with new sentences, no key before the last of them, and a new question (M3-04)", () => {
    const day = new Date("2026-12-07T09:00:00");
    let state = completeGeneral(blankState(), play(set, "discover", whole(set)), set, day);
    expect(state.attempts[0]).toMatchObject({ taskId: set.id, grammarTag: "ge run w:4/4 o:0 n:3/3", firstCorrect: true });
    expect(state.diagnostics.at(-1)).toMatchObject({ skill: "writing", taskId: "ge-voi-1", status: "ungraded" });
    expect(discoveryStatus(set, state, "2026-12-08").state).toBe("waiting");
    expect(discoveryStatus(set, state, plusLocalDays(day, 7)).state).toBe("due");
    const later = new Date("2026-12-14T09:00:00");
    let s = createGeneral(set, "check");
    expect(s.phase).toBe("item");
    s = advanceGeneral(s, set, { type: "ITEM", answer: "En tiedä" });
    expect(s.phase, "no key and no second try in between").toBe("item");
    state = completeGeneral(state, play(set, "check", wholeCheck(set)), set, later);
    expect(discoveryStatus(set, state, "2026-12-14").state).toBe("done");
    expect(generalOutcomes(set.id, state.attempts)).toEqual({ run: { said: { right: 4, of: 4, open: 0 }, noticed: { right: 3, of: 3 } }, check: { said: { right: 3, of: 3, open: 0 }, noticed: null } });
  });
  it("a reviewer's walk is never learner evidence, and an unfinished run gives no record", () => {
    expect(() => generalMissionResult(play(set, "discover", whole(set), true), set)).toThrow("preview");
    expect(() => generalMissionResult(play(set, "discover", start(set)), set)).toThrow("not finished");
  });
  it("every record tag fits the store, in every set and both runs", () => {
    for (const s of sets) for (const [mode, events] of [["discover", whole(s)], ["check", wholeCheck(s)]] as const) expect(generalMissionResult(play(s, mode, events), s).grammarTag.length).toBeLessThanOrEqual(50);
  });
});

describe("«Від свого до загального»: an unfinished run (COG-11)", () => {
  const state = blankState(), today = "2026-12-07" as const, at = new Date("2026-12-07T09:00:00");
  it("comes back at the same step with the typed words; the worst run still fits", () => {
    expect(generalDraft(set, "discover", 0, [], blank, at)).toBeNull();
    const d = generalDraft(set, "discover", 0, start(set), { ...blank, text: "Kirjoja vo" }, at)!;
    const back = restoreGeneralDraft(JSON.parse(JSON.stringify(d)), set, state, today)!;
    expect([back.session.phase, back.draft.input.text]).toEqual(["item", "Kirjoja vo"]);
    const worst: GeneralEvent[] = [...start(set), ...set.items.flatMap(() => [{ type: "ITEM", answer: "minä" }, { type: "SKIP" }, next] as GeneralEvent[]), ...set.items.flatMap(() => [{ type: "AGAIN", answer: "minä" }, next] as GeneralEvent[]), text, next];
    expect(replayGeneral(set, "discover", worst)?.phase).toBe("done");
  });
  it("a draft of another set, another run, a damaged one or one already saved is refused", () => {
    const d = generalDraft(set, "discover", 0, start(set), blank, at)!;
    for (const raw of [null, {}, { ...d, setId: "ge-pitaa" }, { ...d, mode: "check" }, { ...d, reviews: 1 }, { ...d, savedAt: "x" }, { ...d, input: { text: 5, picked: [] } }, { ...d, input: { text: "", picked: [9] } }, { ...d, events: [{ type: "X" }] }])
      expect(restoreGeneralDraft(raw, set, state, today)).toBeNull();
    expect(restoreGeneralDraft(d, set, state, today)).not.toBeNull();
  });
});
