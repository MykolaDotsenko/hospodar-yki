import { describe, expect, it } from "vitest";
import { PARTS_BUILD, PARTS_CHECK_BUILD, PARTS_CHECK_WORDS, PARTS_WORDS, advanceParts, blankState, buildSlip, checkBuild, completeParts, createParts, discoveryStatus, partsAt, partsDraft, partsMissionResult,
  partsOutcomes, partsResult, plusLocalDays, replayParts, restorePartsDraft, validatePartsSet, type PartsEvent, type PartsMode, type PartsSession, type PartsSet } from "../src/index.ts";
import bank from "../../../learning/exercises/b1/grammar/word-parts-v1.json";

const sets = bank.sets as unknown as PartsSet[];
const by = (id: string) => sets.find(s => s.id === id)!;
const set = by("wp-viimeinen");
const words = (s: PartsSet) => [...s.words, ...s.delayed_check.words];
const builds = (s: PartsSet) => [...s.build, ...s.delayed_check.build];
const next: PartsEvent = { type: "CONTINUE" };
const pick = (index: number): PartsEvent => ({ type: "CHOOSE", index });
const again = (index: number): PartsEvent => ({ type: "CHOOSE_AGAIN", index });
const build = (answer: string): PartsEvent => ({ type: "SUBMIT_BUILD", answer });
const repair = (answer: string): PartsEvent => ({ type: "SUBMIT_REPAIR", answer });
const own: PartsEvent = { type: "SUBMIT_OWN", answer: "Huoneessani on kirjahylly ja työpöytä." };
const play = (s: PartsSet, mode: PartsMode, events: PartsEvent[], preview = false): PartsSession => events.reduce((x, e) => advanceParts(x, s, e), createParts(s, mode, { reviewerPreview: preview }));
const whole = (s: PartsSet): PartsEvent[] => [...s.words.flatMap(w => [pick(w.correct_index), next]), ...s.build.flatMap(b => [build(b.answer_fi), next]), own];
const wholeCheck = (s: PartsSet): PartsEvent[] => [...s.delayed_check.words.map(w => pick(w.correct_index)), ...s.delayed_check.build.map(b => build(b.answer_fi)), next, own];
const wrong = (s: PartsSet, i: number) => (s.words[i]!.correct_index + 1) % 3;

describe("«З чого складене слово»: the bank (chunk-learning, productive-paraphrasing)", () => {
  it("every set is valid: five words and three to build, a week later three new words and two to build; no word is met in two sets", () => {
    expect(sets.length).toBeGreaterThanOrEqual(10);
    for (const s of sets) expect(validatePartsSet(s), s.id).toBe(true);
    const met = sets.flatMap(s => words(s).map(w => w.base_fi.toLowerCase()));
    expect(new Set(met).size).toBe(met.length);
    const sentences = sets.flatMap(s => [...words(s).map(w => w.text_fi), ...builds(s).map(b => b.prompt_fi)]);
    expect(new Set(sentences).size).toBe(sentences.length);
  });
  it("a first answer is never a copy: nothing still to be answered stands in the rule or a cue, and the check does not show a word it asks for later", () => {
    const bad = (change: (s: PartsSet) => void, of = set) => { const c = structuredClone(of); change(c); return validatePartsSet(c); };
    expect(bad(() => {})).toBe(true);
    expect(bad(s => { s.rule_uk += ` ${s.words[2]!.base_fi}`; })).toBe(false);
    expect(bad(s => { s.rule_uk += ` ${s.words[0]!.base_fi}`; })).toBe(true);                     // already answered when the rule comes
    expect(bad(s => { s.rule_uk += ` ${s.build[0]!.answer_fi}`; })).toBe(false);
    expect(bad(s => { s.cue_uk += ` ${s.delayed_check.words[1]!.base_fi}`; })).toBe(false);
    expect(bad(s => { s.build_cue_uk += ` ${s.delayed_check.build[0]!.answer_fi}`; })).toBe(false);
    expect(bad(s => { s.delayed_check.words[0]!.text_fi += ` ${s.delayed_check.build[0]!.answer_fi}`; })).toBe(false);
    expect(bad(s => { s.delayed_check.words[0] = s.words[0]!; })).toBe(false);
  });
  it("a set without its word in the sentence, with two gaps, a repeated option or a part that is the answer is refused", () => {
    const bad = (change: (s: PartsSet) => void) => { const c = structuredClone(set); change(c); return validatePartsSet(c); };
    expect(bad(s => { s.words[0]!.word_fi = "talo"; })).toBe(false);
    expect(bad(s => { s.words[0]!.options_uk[1] = s.words[0]!.options_uk[0]!; })).toBe(false);
    expect(bad(s => { s.words[0]!.correct_index = 3; })).toBe(false);
    expect(bad(s => { s.words[0]!.parts.pop(); })).toBe(false);
    expect(bad(s => { s.build[0]!.prompt_fi = "___ ja ___"; })).toBe(false);
    expect(bad(s => { s.build[0]!.from = [{ fi: s.build[0]!.answer_fi, uk: "x" }]; })).toBe(false);
    expect(bad(s => { s.words.pop(); })).toBe(false);
    expect(bad(s => { s.build_cue_uk = " "; })).toBe(false);
    expect(() => createParts({ ...set, id: "x" }, "discover")).toThrow(TypeError);
  });
  it("the key cannot be found by its place or its length: every place holds it, and it is the longest option in about a third of the words", () => {
    const all = sets.flatMap(words), at = [0, 1, 2].map(i => all.filter(w => w.correct_index === i).length);
    for (const n of at) expect(n / all.length).toBeGreaterThan(.2);
    const longest = all.filter(w => { const l = w.options_uk.map(o => o.length), k = l[w.correct_index]!; return l.filter(x => x >= k).length === 1; }).length;
    expect(longest / all.length).toBeLessThan(.45);
  });
  it("one set is about parts that mislead: the way of reading is a guess to be checked, not a promise (counter-evidence in research #26 §14)", () => {
    expect(by("wp-arvaus").rule_uk).toContain("не завжди кажуть правду");
    expect(by("wp-arvaus").cue_uk).toContain("речення");
  });
});

describe("one run", () => {
  it("the first choice is frozen; after a miss the parts bring one more choice, and only the first counts (prompted-self-repair)", () => {
    let s = play(set, "discover", [pick(wrong(set, 0))]);
    expect(s.phase).toBe("retry");
    expect(() => advanceParts(s, set, pick(set.words[0]!.correct_index))).toThrow();                  // the first answer never changes
    expect(() => advanceParts(s, set, again(wrong(set, 0)))).toThrow(RangeError);
    s = advanceParts(s, set, again(set.words[0]!.correct_index));
    expect(s.phase).toBe("word_key");
    expect(s.words[0]).toEqual({ index: wrong(set, 0), correct: false, again: { index: set.words[0]!.correct_index, correct: true } });
    s = [next, ...whole(set).slice(2)].reduce((x, e) => advanceParts(x, set, e), s);
    expect(s.phase).toBe("done");
    expect(partsResult(s)).toEqual({ words: { right: PARTS_WORDS - 1, of: PARTS_WORDS }, build: { right: PARTS_BUILD, of: PARTS_BUILD } });
  });
  it("a word built wrong is repaired once or skipped; the first try stays the result", () => {
    const start = whole(set).slice(0, PARTS_WORDS * 2);
    let s = play(set, "discover", [...start, build("takkitalvi")]);
    expect(s.phase).toBe("repair");
    expect(partsAt(s)).toBe(0);
    s = play(set, "discover", [...start, build("takkitalvi"), repair("talvitakki"), next, build("bussi aikataulu"), { type: "SKIP_REPAIR" }, next, build("kirjahylly"), next, own]);
    expect(s.build).toEqual([{ answer: "takkitalvi", correct: false, repair: { answer: "talvitakki", correct: true } }, { answer: "bussi aikataulu", correct: false, repair: { skipped: true } }, { answer: "kirjahylly", correct: true, repair: null }]);
    expect(partsResult(s).build).toEqual({ right: 1, of: 3 });
    expect(() => play(set, "discover", [...start, build("  ")])).toThrow("Empty answer");
  });
  it("the check gives no key, no parts and no second try before its last word", () => {
    const [a, b, c] = set.delayed_check.words;
    let s = play(set, "check", [pick((a!.correct_index + 1) % 3)]);
    expect(s.phase).toBe("word");
    s = [pick(b!.correct_index), pick(c!.correct_index)].reduce((x, e) => advanceParts(x, set, e), s);
    expect(s.phase).toBe("build");
    s = [build("väärä"), build(set.delayed_check.build[1]!.answer_fi)].reduce((x, e) => advanceParts(x, set, e), s);
    expect(s.phase).toBe("keys");
    expect(partsResult(s)).toEqual({ words: { right: 2, of: PARTS_CHECK_WORDS }, build: { right: 1, of: PARTS_CHECK_BUILD } });
    expect(advanceParts(advanceParts(s, set, next), set, own).phase).toBe("done");
  });
  it("a missed word gets the hint its letters allow, never the answer", () => {
    const loma = by("wp-pitka").build.find(b => b.answer_fi === "loma-asunto")!, sauna = by("wp-nen").build.find(b => b.answer_fi === "yhteissauna")!, takki = set.build[0]!;
    expect(["loma-asunto", "Loma-asunto.", "loma‑asunto", "loma – asunto"].map(a => checkBuild(loma, a))).toEqual([true, true, true, true]);
    expect(buildSlip(loma, "loma asunto")).toBe("apart");
    expect(buildSlip(loma, "lomaasunto")).toBe("hyphen");
    expect(buildSlip(takki, "talvi takki")).toBe("apart");
    expect(buildSlip(takki, "takkitalvi")).toBe("order");
    expect(buildSlip(by("wp-tekija").build.find(b => b.answer_fi === "käyttäjä")!, "kayttaja")).toBe("dots");
    expect(buildSlip(sauna, "yhteinen sauna")).toBe("two");
    expect(buildSlip(sauna, "yhteinensauna")).toBeNull();
    expect(buildSlip(takki, "talvitakki")).toBeNull();
    for (const s of sets) for (const b of builds(s)) for (const a of [b.answer_fi, ...b.accepted_alternatives_fi]) { expect(checkBuild(b, a), a).toBe(true); expect(buildSlip(b, a)).toBeNull(); }
  });
});

describe("saving (spaced-retrieval, REL)", () => {
  const day = new Date("2026-12-23T09:00:00"), later = plusLocalDays(day, 7);
  it("understanding and building stay two results in the record; the check opens after seven days and closes the set", () => {
    let state = completeParts(blankState(), play(set, "discover", [pick(wrong(set, 0)), again(set.words[0]!.correct_index), ...whole(set).slice(1)]), set, day);
    expect(state.attempts[0]!.grammarTag).toBe("wp run c:4/5 b:3/3");
    expect(state.attempts[0]!.transferText).toBe((own as { answer: string }).answer);
    expect(discoveryStatus(set, state, "2026-12-24")).toMatchObject({ state: "waiting", opens: later });
    expect(discoveryStatus(set, state, later).state).toBe("due");
    state = completeParts(state, play(set, "check", wholeCheck(set)), set, new Date(`${later}T09:00:00`));
    expect(partsOutcomes(set.id, state.attempts)).toEqual({ run: { words: { right: 4, of: 5 }, build: { right: 3, of: 3 } }, check: { words: { right: 3, of: 3 }, build: { right: 2, of: 2 } } });
    expect(discoveryStatus(set, state, later).state).toBe("done");
  });
  it("a preview or an unfinished run is never learner evidence", () => {
    expect(() => partsMissionResult(play(set, "discover", whole(set), true), set)).toThrow(TypeError);
    expect(() => partsMissionResult(play(set, "discover", whole(set).slice(0, -1)), set)).toThrow(TypeError);
    expect(() => partsMissionResult(play(set, "discover", whole(set)), by("wp-nen"))).toThrow(TypeError);
  });
  it("an unfinished run comes back at the same step with the text typed; a changed, foreign, finished or already saved one is refused", () => {
    const state = blankState(), events = whole(set).slice(0, 11), d = partsDraft(set, "discover", 0, events, "talvi", day)!;
    const kept = restorePartsDraft(JSON.parse(JSON.stringify(d)), set, state, "2026-12-23")!;
    expect(kept.session).toEqual(play(set, "discover", events));
    expect(kept.draft.value).toBe("talvi");
    for (const raw of [null, { ...d, setId: "wp-nen" }, { ...d, mode: "check" }, { ...d, reviews: 1 }, { ...d, events: [next] }, { ...d, events: [] }, { ...d, savedAt: "x" }, { ...d, value: 1 }]) expect(restorePartsDraft(raw, set, state, "2026-12-23")).toBeNull();
    expect(partsDraft(set, "discover", 0, whole(set), "", day)).toBeNull();
    expect(partsDraft(set, "discover", 0, [], "x", day)).toBeNull();
    expect(replayParts(set, "discover", [{ type: "NOPE" }])).toBeNull();
    const saved = completeParts(state, play(set, "discover", whole(set)), set, day);
    expect(restorePartsDraft(d, set, saved, "2026-12-23")).toBeNull();
  });
});
