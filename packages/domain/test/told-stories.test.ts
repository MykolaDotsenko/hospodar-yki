import { describe, expect, it } from "vitest";
import { advanceTold, blankState, checkTense, completeTold, createTold, discoveryStatus, outOfPlace, plusLocalDays, restoreToldDraft, tenseSlip, toldDraft, toldMissionResult, toldOrder, toldOutcomes, toldResult,
  validateToldSet, type PastTense, type TenseGap, type TimeSense, type ToldEvent, type ToldSet } from "../src/index.ts";

const gap = (id: string, sense: TimeSense, forms: [string, string, string] = ["asui", "on asunut", "oli asunut"], accepted_fi: string[] = []): TenseGap => ({ id, sense, context_uk: "Він живе тут і тепер.", before_fi: "Samir ", after_fi: " täällä vuoden.",
  verb_fi: "asua", forms_fi: { imperfekti: forms[0], perfekti: forms[1], pluskvamperfekti: forms[2] }, accepted_fi, why_uk: "Триває." });
const set: ToldSet = { id: "ta-housing", level: "B1", place: "housing", title_uk: "Двері", own_fi: "Kerro.", own_uk: "Розкажи.", again_uk: "Ще раз.",
  story: { id: "ta-housing-story", teller_fi: "Samir", situation_uk: "Самір розповідає.", text_fi: "Eilen ovi meni kiinni. Avaimet olivat jääneet pöydälle. Soitin Pekalle. Pekka tuli. Sitten join kahvia.", translation_uk: "Учора двері зачинилися.",
    events: [{ fi: "Avaimet jäävät.", evidence_fi: "Avaimet olivat jääneet pöydälle" }, { fi: "Ovi menee kiinni.", evidence_fi: "ovi meni kiinni" }, { fi: "Samir soittaa.", evidence_fi: "Soitin Pekalle" }, { fi: "Pekka tulee.", evidence_fi: "Pekka tuli" }, { fi: "Samir juo kahvia.", evidence_fi: "join kahvia" }],
    shown: [3, 1, 4, 0, 2], links_fi: ["Eilen", "olivat jääneet", "Sitten"] },
  tenses: [gap("t1", "still"), gap("t2", "before"), gap("t3", "closed"), gap("t4", "so_far")], delayed_check: { tenses: [gap("d1", "then"), gap("d2", "before"), gap("d3", "not_yet")], own_fi: "Kerro lisää.", own_uk: "Розкажи ще." } };
const key = (g: TenseGap) => g.forms_fi[({ still: "perfekti", so_far: "perfekti", not_yet: "perfekti", then: "imperfekti", closed: "imperfekti", before: "pluskvamperfekti" } satisfies Record<TimeSense, PastTense>)[g.sense]];
const keys = set.tenses.map(key), time = [0, 1, 2, 3, 4], on: ToldEvent = { type: "CONTINUE" }, day = new Date("2026-12-07T09:00:00");
const run = (events: ToldEvent[], mode: "discover" | "check" = "discover") => events.reduce((s, e) => advanceTold(s, set, e), createTold(set, mode));
const whole: ToldEvent[] = [{ type: "ORDER", order: time }, on, { type: "TENSES", answers: keys }, on, { type: "PLAN", plan: ["kesällä"] }, { type: "TELL", answer: "Kesällä kadotin avaimet." }, { type: "SKIP_AGAIN" }];

describe("«Розкажи, як було» (yki-constructive-alignment, explicit-context-grammar, task-repetition-transfer)", () => {
  it("the meaning of the sentence decides the tense: two sets of words for the same verb take different keys, and the form may stand alone or in its sentence", () => {
    const now = gap("a", "still"), past = gap("b", "closed"), earlier = gap("c", "before", undefined, ["oli silloin asunut"]);
    expect([checkTense(now, "on asunut"), checkTense(now, "asui"), checkTense(past, "asui"), checkTense(past, "on asunut")]).toEqual([true, false, true, false]);
    for (const x of ["On asunut.", " on  asunut ", "Samir on asunut täällä vuoden.", "Samir on asunut täällä vuoden"]) expect(checkTense(now, x), x).toBe(true);
    expect(checkTense(earlier, "oli silloin asunut")).toBe(true);
    // «already» is no other form: read once, beside a compound past, when the sentence has none of its own
    for (const x of ["on jo asunut", "on asunut jo", "Samir on jo asunut täällä vuoden."]) expect(checkTense(now, x), x).toBe(true);
    expect(tenseSlip(now, "oli jo asunut")).toBe("pluskvamperfekti");
    for (const [g, x] of [[now, "on jo jo asunut"], [now, "jo on asunut"], [{ ...now, after_fi: " täällä jo vuoden." }, "on jo asunut"], [gap("n", "not_yet", ["ei asunut", "ei ole asunut", "ei ollut asunut"]), "ei ole jo asunut"], [past, "asui jo"]] as const) expect(checkTense(g, x), x).toBe(false);
    expect(checkTense(now, "")).toBe(false);
  });

  it("a miss is described by the learner's own form: which past tense it is, the auxiliary, the main verb or only the dots — never the key", () => {
    const g = gap("a", "still", ["näki", "on nähnyt", "oli nähnyt"]);
    expect(["näki", "oli nähnyt", "ovat nähnyt", "nähnyt", "on näki", "on nahnyt", "katsoo", "", "on nähnyt"].map(x => tenseSlip(g, x))).toEqual(["imperfekti", "pluskvamperfekti", "aux", "aux", "main", "dots", null, "empty", null]);
    const no = gap("n", "not_yet", ["ei nähnyt", "ei ole nähnyt", "ei ollut nähnyt"]);
    expect(["ei nähnyt", "on nähnyt", "ei ole nähty"].map(x => tenseSlip(no, x))).toEqual(["imperfekti", "aux", "main"]);
    // an imperfekti has no auxiliary, so a shared last word says nothing there
    expect(tenseSlip(gap("p", "then", ["ei nähnyt", "ei ole nähnyt", "ei ollut nähnyt"]), "ovat nähnyt")).toBeNull();
  });

  it("the story goes back in time, and a wrong order names the fewest events to move, first of all the one told out of its turn", () => {
    expect(toldOrder(set.story)).toEqual([1, 0, 2, 3, 4]);
    expect(outOfPlace(time, set.story)).toEqual([]);
    expect(outOfPlace([1, 0, 2, 3, 4], set.story)).toEqual([0]);                                  // told in this order: the trap itself
    expect(outOfPlace([0, 1, 2, 4, 3], set.story)).toHaveLength(1);
    expect(outOfPlace([4, 3, 2, 1, 0], set.story)).toHaveLength(4);
  });

  it("first answers are frozen; a miss may be answered once more, and only what was missed is asked again", () => {
    let s = run([{ type: "ORDER", order: [1, 0, 2, 3, 4] }]);
    expect(s.phase).toBe("orderAgain");
    expect(() => advanceTold(s, set, { type: "ORDER_AGAIN", order: [1, 0, 2, 3, 4] })).toThrow();   // the same order is no second try
    expect(() => advanceTold(s, set, { type: "ORDER", order: time })).toThrow();
    s = advanceTold(s, set, { type: "ORDER_AGAIN", order: time });
    expect(s.order).toEqual({ first: [1, 0, 2, 3, 4], right: false, again: time, againRight: true });
    s = advanceTold(advanceTold(s, set, on), set, { type: "TENSES", answers: [keys[0]!, "asui", keys[2]!, ""] });
    expect([s.phase, s.tenses!.right]).toEqual(["tensesAgain", [true, false, true, false]]);
    s = advanceTold(s, set, { type: "TENSES_AGAIN", answers: ["asui", keys[1]!, "x", keys[3]!] });
    expect(s.tenses!.again).toEqual([null, keys[1], null, keys[3]]);
    expect(s.tenses!.againRight).toEqual([null, true, null, true]);
    expect(toldResult(s)).toEqual({ order: false, tenses: { right: 2, of: 4 } });                   // the second try is not counted
    for (const bad of [[0, 1, 2, 3], [0, 0, 1, 2, 3], [0, 1, 2, 3, 5]]) expect(() => run([{ type: "ORDER", order: bad }])).toThrow();
  });

  it("the own story is told aloud or written, once more for another listener if wanted, and it is never scored", () => {
    const told = run(whole.slice(0, 5));
    expect(told.plan).toEqual(["kesällä", "", "", ""]);
    expect(() => advanceTold(told, set, { type: "TELL", answer: "  " })).toThrow();
    const once = advanceTold(told, set, { type: "TELL", answer: "", aloud: true });
    expect(once.phase).toBe("again");
    const twice = advanceTold(once, set, { type: "TELL", answer: "Lyhyesti: avaimet katosivat." });
    expect([twice.phase, twice.told, twice.toldAgain]).toEqual(["done", { answer: "", aloud: true }, { answer: "Lyhyesti: avaimet katosivat.", aloud: false }]);
    expect(toldMissionResult(twice, set)).toMatchObject({ taskId: "ta-housing", grammarTag: "ta run o:1 t:4/4", firstCorrect: true, transferText: "[said aloud]", repairCorrect: null });
    expect(() => toldMissionResult({ ...twice, preview: true }, set)).toThrow();
  });

  it("after seven days a new own story comes first, without a plan, then three new sentences; both runs stay readable", () => {
    let state = completeTold(blankState(), run(whole), set, day);
    expect(discoveryStatus(set, state, "2026-12-08")).toEqual({ state: "waiting", opens: plusLocalDays(day, 7) });
    const later = new Date("2026-12-14T09:00:00"), check = createTold(set, "check");
    expect(check.phase).toBe("tell");
    const mid = advanceTold(check, set, { type: "TELL", answer: "Löysin kissan." });
    expect(mid.phase).toBe("tenses");
    const done = advanceTold(mid, set, { type: "TENSES", answers: ["asui", "asui", "on asunut"] });
    expect([done.phase, toldResult(done)]).toEqual(["done", { order: null, tenses: { right: 2, of: 3 } }]);
    state = completeTold(state, done, set, later);
    expect(discoveryStatus(set, state, "2026-12-14")).toMatchObject({ state: "waiting", again: true });
    expect(toldOutcomes(set.id, state.attempts)).toEqual({ run: { order: true, tenses: { right: 4, of: 4 }, told: "Kesällä kadotin avaimet." }, check: { order: null, tenses: { right: 2, of: 3 }, told: "Löysin kissan." } });
  });

  it("an unfinished run comes back with what was written, and a draft of a saved run or of another shape is refused", () => {
    const state = blankState(), input = { order: [], tenses: ["on asunut", "", "", ""], plan: [], told: "" };
    expect(toldDraft(set, "discover", 0, [], { order: [], tenses: [], plan: [], told: " " }, day)).toBeNull();
    const d = toldDraft(set, "discover", 0, whole.slice(0, 2), input, day)!;
    const back = restoreToldDraft(JSON.parse(JSON.stringify(d)), set, state, "2026-12-07")!;
    expect([back.session.phase, back.draft.input.tenses[0]]).toEqual(["tenses", "on asunut"]);
    expect(toldDraft(set, "discover", 0, whole, input, day)).toBeNull();
    expect(back.draft.input.heard).toBeUndefined();                                      // an order never says that the story sounded
    expect(restoreToldDraft(toldDraft(set, "discover", 0, whole.slice(0, 2), { ...input, heard: true }, day), set, state, "2026-12-07")?.draft.input.heard).toBe(true);
    for (const bad of [{ ...d, setId: "ta-work" }, { ...d, reviews: 1 }, { ...d, mode: "check" }, { ...d, input: { ...input, order: [1, 1] } }, { ...d, input: { ...input, order: [7] } }, { ...d, events: [on] }, { ...d, events: [{ type: "GRADE" }] }, null, 5])
      expect(restoreToldDraft(bad, set, state, "2026-12-07")).toBeNull();
    expect(restoreToldDraft(d, set, completeTold(state, run(whole), set, day), "2026-12-07")).toBeNull();
  });

  it("a set is refused when the telling or the screen gives the order away, or when one tense would answer a whole run", () => {
    expect(validateToldSet(set)).toBe(true);
    const story = (x: Partial<ToldSet["story"]>) => ({ ...set, story: { ...set.story, ...x } });
    expect(validateToldSet(story({ shown: time }))).toBe(false);
    expect(validateToldSet(story({ shown: [1, 0, 2, 3, 4] }))).toBe(false);
    expect(validateToldSet(story({ events: [1, 0, 2, 3, 4].map(i => set.story.events[i]!) }))).toBe(false);   // told as it happened
    expect(validateToldSet(story({ events: set.story.events.map((e, i) => i ? e : { ...e, evidence_fi: "jääneet pöydälle. Soitin" }) }))).toBe(false);
    expect(validateToldSet({ ...set, tenses: set.tenses.map((g, i) => ({ ...gap(g.id, i ? "still" : "then") })) })).toBe(false);
    expect(validateToldSet({ ...set, tenses: [gap("t1", "still", undefined, ["asui"]), ...set.tenses.slice(1)] })).toBe(false);
    expect(validateToldSet({ ...set, delayed_check: { ...set.delayed_check, own_fi: set.own_fi } })).toBe(false);
  });
});
