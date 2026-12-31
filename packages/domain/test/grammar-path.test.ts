import { describe, expect, it } from "vitest";
import { advancePath, blankState, checkRefs, completePath, createPath, keysAtEnd, lessonRefs, checkIsNew, nearRefs, validNearSet, mixDue, mixId, nextRule, pathAt, pathDraft, pathLeft, pathMissed, pathResult, plusLocalDays, probeId, probeRefs, refItem, replayPath,
  restorePathDraft, ruleBank, ruleItemRight, ruleMet, ruleOutcomes, ruleProbe, ruleSlip, rulesDue, ruleStatus, validateRule, warmUpRefs, RULE_RETURNS, WARM_UP, WARM_UP_ID,
  type CheckRun, type GrammarRule, type LearnerState, type NearSet, type PathEvent, type PathKind, type PathSession, type RuleGroup, type RuleItem, type RuleLevel } from "../src/index.ts";

const DAY = (iso: string) => new Date(`${iso}T09:00:00+02:00`);
const item = (rule: string, part: string, n: number): RuleItem => part === "lesson" && n < 3
  ? { kind: "choose", prompt_fi: `Lause ${rule} ${part} ${n} ___.`, answer_fi: "talossa", options_fi: ["talossa", "taloon", "talosta"], uk: "Переклад.", why_uk: "Чому.", slips: [{ fi: "taloon", uk: "Куди?" }, { fi: "talosta", uk: "Звідки?" }] }
  : { kind: "write", prompt_fi: `Lause ${rule} ${part} ${n} ___.`, answer_fi: "pöydällä", accept_fi: ["pöydän päällä"], word_fi: "pöytä", uk: "Переклад.", why_uk: "Чому.", slips: [{ fi: "pöydälle", uk: "Так відповідають на питання куди." }] };
const items = (rule: string, part: string, n: number) => Array.from({ length: n }, (_, i) => item(rule, part, i));
const make = (id: string, level: RuleLevel, group: RuleGroup): GrammarRule => ({
  id, level, group, title_uk: "Назва", can_uk: "Сказати, де", examples: [1, 2, 3].map(n => ({ fi: `Olen talossa ${n}.`, mark_fi: "talossa", uk: "Я в домі." })),
  guess: { ask_uk: "Що спільне?", options_uk: ["а", "б", "в"], answer: 1, why_uk: "Бо б." }, rule_uk: ["Перше.", "Друге."], table: { head_uk: ["Слово", "Форма"], rows: [["a", "b"], ["c", "d"], ["e", "f"]] },
  contrast_uk: "Інакше.", trap_uk: "Тут.", lesson: items(id, "lesson", 10), mix: items(id, "mix", 3), check: items(id, "check", 5), check_later: items(id, "later", 5),
  again: items(id, "again", 10), own_uk: "Напиши.", own_later_uk: "Напиши інше.", model_fi: "Olen talossa.", model_later_fi: "Olin talossa.",
});
const rules = [make("gs-aa", "A1.3", "case"), make("gs-bb", "A1.3", "person"), make("gs-cc", "A2.1", "case"), make("gs-dd", "A2.1", "tense")];
const bank = ruleBank(rules), [aa, bb, cc] = rules as [GrammarRule, GrammarRule, GrammarRule];
const key = (s: PathSession) => refItem(s.refs[pathAt(s)]!, bank).answer_fi;
/** Walks a run to its end; `wrong` = indexes answered wrongly the first time (repaired unless `stuck`). */
function walk(s: PathSession, wrong: readonly number[] = [], stuck = false): { s: PathSession; events: PathEvent[] } {
  const events: PathEvent[] = [], send = (e: PathEvent) => { s = advancePath(s, bank, e); events.push(e); };
  for (let n = 0; s.phase !== "done" && n < 100; n++) {
    if (s.phase === "guess") send({ type: "GUESS", option: 0 });
    else if (s.phase === "item") send({ type: "ANSWER", answer: wrong.includes(s.answers.length) ? "xyz" : key(s) });
    else if (s.phase === "repair") send(stuck ? { type: "SKIP_REPAIR" } : { type: "REPAIR", answer: key(s) });
    else if (s.phase === "again") send({ type: "AGAIN", answer: stuck ? "xyz" : key(s) });
    else if (s.phase === "own") send({ type: "OWN", answer: "Oma lause." });
    else send({ type: "CONTINUE" });
  }
  return { s, events };
}
const learn = (r: GrammarRule, state: LearnerState) => createPath(r.id, "learn", lessonRefs(r, rules, state), bank);
const study = (state: LearnerState, r: GrammarRule, day: string, wrong: number[] = []) => completePath(state, walk(learn(r, state), wrong).s, DAY(day));
const check = (state: LearnerState, r: GrammarRule, run: CheckRun, day: string, wrong: number[] = []) => completePath(state, walk(createPath(r.id, run, checkRefs(r, run, state.cards[r.id]!.reviews), bank), wrong).s, DAY(day));

describe("«Граматика крок за кроком» (explicit-context-grammar, contrast-uk-fi, interleaving-grammar, spaced-retrieval)", () => {
  it("a rule is complete: three examples, 10 + 3 + 5 + 5 different sentences, and every wrong option explains itself", () => {
    expect(rules.every(validateRule)).toBe(true);
    expect(validateRule({ ...aa, check: aa.check.slice(1) })).toBe(false);
    expect(validateRule({ ...aa, check: [aa.lesson[4]!, ...aa.check.slice(1)] })).toBe(false);                     // a check may not repeat a practised sentence
    expect(validateRule({ ...aa, lesson: [{ ...aa.lesson[0]!, slips: [] }, ...aa.lesson.slice(1)] })).toBe(false);
    expect(validateRule({ ...aa, mix: [{ ...aa.mix[0]!, slips: [{ fi: "pöydän päällä", uk: "Ні." }] }, ...aa.mix.slice(1)] })).toBe(false);   // an accepted answer is no slip
  });

  it("the own guess comes before the rule and is frozen; the first answer is frozen; the key comes only after a repair or giving up", () => {
    let s = learn(aa, blankState());
    expect(s.phase).toBe("guess");
    expect(() => advancePath(s, bank, { type: "CONTINUE" })).toThrow();
    s = advancePath(s, bank, { type: "GUESS", option: 2 });
    expect([s.phase, s.guess]).toEqual(["rule", 2]);
    expect(() => advancePath(s, bank, { type: "GUESS", option: 1 })).toThrow();
    s = advancePath(s, bank, { type: "CONTINUE" });
    expect(() => advancePath(s, bank, { type: "ANSWER", answer: "  " })).toThrow();
    s = advancePath(s, bank, { type: "ANSWER", answer: "taloon" });
    expect(s.phase).toBe("repair");
    s = advancePath(s, bank, { type: "REPAIR", answer: "talossa" });
    expect(s.phase).toBe("key");
    expect(s.answers[0]).toEqual({ answer: "taloon", correct: false, repair: { answer: "talossa", correct: true } });
    expect(pathResult(s).right).toBe(0);                                                                            // a repair is never counted as a first answer
  });

  it("a sentence that never came out right returns after the others, at most twice; a repaired one does not return", () => {
    const stuck = walk(learn(aa, blankState()), [3, 5], true).s;
    expect(stuck.again.map(a => a.at)).toEqual([3, 5, 3, 5]);
    expect(stuck.again).toHaveLength(2 * RULE_RETURNS);
    expect(pathLeft(stuck)).toEqual([]);
    expect(walk(learn(aa, blankState()), [3, 5]).s.again).toEqual([]);
  });

  it("what a wrong answer says: a listed slip, only the dots, the dictionary form, or nothing named; never the key", () => {
    const i = aa.lesson[4]!;
    expect(ruleItemRight(i, " Pöydän päällä ")).toBe(true);
    expect(ruleSlip(i, "pöydälle")).toEqual({ kind: "listed", note: i.slips[0]!.uk });
    expect(ruleSlip(i, "poydalla")).toEqual({ kind: "dots" });
    expect(ruleSlip(i, "pöytä")).toEqual({ kind: "lemma" });
    expect(ruleSlip(i, "kala")).toEqual({ kind: "other" });
    expect(ruleSlip(i, "pöydällä")).toBeNull();
  });

  it("the checks and the short check of a level hold every key back until the last sentence", () => {
    expect((["learn", "mix"] as PathKind[]).map(keysAtEnd)).toEqual([false, false]);
    for (const s0 of [createPath(aa.id, "check", checkRefs(aa, "check"), bank), createPath(probeId("A1.3"), "probe", probeRefs("A1.3", rules), bank)]) {
      let s = s0;
      while (s.phase === "item") s = advancePath(s, bank, { type: "ANSWER", answer: "xyz" });
      expect([s.phase, s.answers.length]).toEqual(["keys", s.refs.length]);
      expect(s.answers.every(a => a.repair === null)).toBe(true);
    }
  });

  it("the next check opens after 7 days with new sentences and the second after 30; a weak check returns in a week instead", () => {
    let state = study(blankState(), aa, "2026-12-01");
    expect(ruleStatus(aa, state, "2026-12-07")).toEqual({ state: "waiting", run: "check", opens: "2026-12-08" });
    expect(rulesDue(rules, state, "2026-12-08").map(r => r.id)).toEqual(["gs-aa"]);
    expect(nextRule(rules, state, "2026-12-08")?.id).toBe("gs-aa");
    expect(nextRule(rules, state, "2026-12-02")?.id).toBe("gs-bb");
    const steady = check(state, aa, "check", "2026-12-08", [0]), weak = check(state, aa, "check", "2026-12-08", [0, 1]);
    expect(steady.cards[aa.id]!.due).toBe(plusLocalDays(DAY("2026-12-08"), 30));
    expect(weak.cards[aa.id]!.due).toBe(plusLocalDays(DAY("2026-12-08"), 7));
    state = check(steady, aa, "later", "2027-01-08", [1]);
    expect(ruleStatus(aa, state, "2027-01-08")).toEqual({ state: "done" });
    expect(ruleOutcomes(aa.id, state.attempts)).toEqual({ run: { right: 10, of: 10 }, d7: { right: 4, of: 5 }, d30: { right: 4, of: 5 } });
  });

  it("a rule returns until four of five came out right after a month: never done because a third run took place, always with sentences not met while there are any", () => {
    let state = check(study(blankState(), aa, "2026-12-01"), aa, "check", "2026-12-08");
    state = check(state, aa, "later", "2027-01-07", [0, 1]);                                                        // weak after a month: this used to end the rule
    expect(ruleStatus(aa, state, "2027-01-08")).toEqual({ state: "waiting", run: "again", opens: "2027-01-14" });
    expect(rulesDue(rules, state, "2027-01-14").map(r => r.id)).toEqual(["gs-aa"]);
    expect(checkRefs(aa, "again", 3).map(x => [x.part, x.at])).toEqual([0, 1, 2, 3, 4].map(n => ["again", n]));
    state = check(state, aa, "again", "2027-01-14", [2]);                                                           // good after a week: a month's pause still has to show it
    expect(ruleStatus(aa, state, "2027-01-15")).toEqual({ state: "waiting", run: "again", opens: "2027-02-13" });
    expect(checkRefs(aa, "again", 4).map(x => [x.part, x.at])).toEqual([5, 6, 7, 8, 9].map(n => ["again", n]));
    expect(ruleStatus(aa, check(state, aa, "again", "2027-02-13", [4]), "2027-02-13")).toEqual({ state: "done" });
    const weak = check(state, aa, "again", "2027-02-13", [0, 1, 2]);
    expect(ruleStatus(aa, weak, "2027-02-14")).toMatchObject({ state: "waiting", opens: "2027-02-20" });            // no last chance: it goes on
    expect([3, 4, 5, 6, 7].map(n => checkRefs(aa, "again", n)[0]!.part)).toEqual(["again", "again", "check", "check_later", "again"]);
    expect([3, 4, 5].map(n => checkIsNew(aa, "again", n))).toEqual([true, true, false]);
    const { again: _none, ...old } = aa;
    expect([validateRule(old), checkRefs(old, "again", 3)[0]!.part, checkIsNew(old, "again", 3)]).toEqual([true, "check", false]);
    expect(ruleOutcomes(aa.id, weak.attempts).again).toEqual({ right: 2, of: 5 });
  });

  it("a good second check only a week after a weak first one does not end the rule yet", () => {
    const state = check(check(study(blankState(), aa, "2026-12-01"), aa, "check", "2026-12-08", [0, 1]), aa, "later", "2026-12-15");
    expect(ruleStatus(aa, state, "2026-12-15")).toEqual({ state: "waiting", run: "again", opens: "2027-01-14" });
  });

  it("records from before the returns: a third run without a mistake stays done, one with mistakes comes back", () => {
    const state = check(study(blankState(), aa, "2026-12-01"), aa, "check", "2026-12-08"), card = state.cards[aa.id]!;
    const old = (lastCorrect: boolean) => ({ ...state, cards: { [aa.id]: { ...card, reviews: 3, stage: lastCorrect ? 3 : 0, lastCorrect, lastReviewed: "2027-01-07", due: "2027-01-08" } } });
    expect(ruleStatus(aa, old(true), "2027-01-10")).toEqual({ state: "done" });
    expect(ruleStatus(aa, old(false), "2027-01-10")).toMatchObject({ state: "due", run: "again" });
  });

  it("what a check missed stands among other rules the next day; a clean check leaves the mixed practice as it was", () => {
    const state = study(study(blankState(), aa, "2026-12-01"), bb, "2026-12-01"), gx = mixId(aa.id);
    expect(check(state, aa, "check", "2026-12-08").cards[gx]).toEqual(state.cards[gx]);
    expect(check(state, aa, "check", "2026-12-08", [3]).cards[gx]).toMatchObject({ lastCorrect: false, stage: 0, due: "2026-12-09" });
  });

  it("a near set is six sentences with the learner's own repair before each key; it moves no rule", () => {
    const set: NearSet = { id: "gn-koe", after: "si-koe", level: "B1", title_uk: "Назва", rule_uk: "Правило.", items: items("gn-koe", "lesson", 6) }, near = new Map([[set.id, set]]);
    expect(validNearSet(set)).toBe(true);
    expect(validNearSet({ ...set, items: set.items.slice(1) })).toBe(false);
    let s = createPath(set.id, "near", nearRefs(set), near);
    s = advancePath(s, near, { type: "ANSWER", answer: "taloon" });
    expect(s.phase).toBe("repair");
    s = advancePath(s, near, { type: "REPAIR", answer: "talossa" });
    for (let n = 0; s.phase !== "done" && n < 40; n++) s = advancePath(s, near, s.phase === "item" ? { type: "ANSWER", answer: refItem(s.refs[pathAt(s)]!, near).answer_fi } : { type: "CONTINUE" });
    const next = completePath(blankState(), s, DAY("2026-12-01"));
    expect(next.attempts[0]).toMatchObject({ taskId: "gn-koe", grammarTag: "gs near w:5/6", firstCorrect: false });
    expect(Object.keys(next.cards)).toEqual(["gn-koe"]);
  });

  it("three sentences of earlier rules stand at the end of a new rule and move only the schedule of their own rule", () => {
    let state = study(blankState(), aa, "2026-12-01");
    expect(lessonRefs(aa, rules, blankState())).toHaveLength(10);
    state = study(state, bb, "2026-12-02");
    const refs = lessonRefs(cc, rules, state);
    expect(refs.slice(10).map(r => [r.rule, r.part])).toEqual([["gs-aa", "mix"], ["gs-bb", "mix"]]);
    const s = walk(learn(cc, state), [10]).s, next = completePath(state, s, DAY("2026-12-03"));
    expect(pathResult(s)).toEqual({ right: 10, of: 10, mixed: 1, mixedOf: 2 });
    expect(pathMissed(s)).toEqual(["gs-aa"]);
    expect([next.cards[mixId("gs-aa")]!.lastCorrect, next.cards[mixId("gs-bb")]!.lastCorrect]).toEqual([false, true]);
    expect(next.cards["gs-aa"]).toEqual(state.cards["gs-aa"]);
  });

  it("«Впереміш» starts with two known rules, puts similar rules side by side and never uses a sentence of a coming check", () => {
    let state = study(blankState(), aa, "2026-12-01");
    expect(warmUpRefs(rules, state, "2026-12-02")).toEqual([]);
    state = study(state, cc, "2026-12-01");
    state = study(state, bb, "2026-12-01");
    const refs = warmUpRefs(rules, state, "2026-12-02");
    expect(refs).toHaveLength(WARM_UP);
    expect(refs).toEqual(warmUpRefs(rules, state, "2026-12-02"));                                                 // a reload changes nothing
    expect(new Set(refs.map(r => JSON.stringify(r))).size).toBe(WARM_UP);
    expect(refs.every(r => r.part === "mix" || (r.part === "lesson" && refItem(r, bank).kind === "write"))).toBe(true);
    const two = new Set(refs.map(r => r.rule));
    expect(two.has("gs-aa")).toBe(two.has("gs-cc"));                                                               // one group: together or not at all
    const s = walk(createPath(WARM_UP_ID, "mix", refs, bank), [0]).s, next = completePath(state, s, DAY("2026-12-02"));
    expect(next.cards[mixId(refs[0]!.rule)]!.lastCorrect).toBe(false);
    expect(mixDue(rules, next, "2026-12-03").map(r => r.id)).toContain(refs[0]!.rule);                              // what went wrong comes back the next day
  });

  it("the short check says where to start and locks nothing: a rule right there is passed over by the next step, but stays open", () => {
    const s = walk(createPath(probeId("A1.3"), "probe", probeRefs("A1.3", rules), bank), [1]).s, state = completePath(blankState(), s, DAY("2026-12-01"));
    expect([ruleProbe(aa, state), ruleProbe(bb, state), ruleProbe(cc, state)]).toEqual(["right", "wrong", null]);
    expect(nextRule(rules, state, "2026-12-01")?.id).toBe("gs-bb");
    expect([ruleMet(aa, state), ruleMet(bb, state)]).toEqual([true, false]);
    expect(ruleStatus(aa, state, "2026-12-01")).toEqual({ state: "new" });
  });

  it("a rule guessed right in the short check but missed in its lesson comes back in the mixed practice the next day, as a mistake", () => {
    const probed = completePath(blankState(), walk(createPath(probeId("A1.3"), "probe", probeRefs("A1.3", rules), bank)).s, DAY("2026-12-01"));
    expect(probed.cards[mixId(aa.id)]).toMatchObject({ stage: 1, failures: 0 });
    expect(study(probed, aa, "2026-12-02", [0, 1, 2]).cards[mixId(aa.id)]).toMatchObject({ stage: 0, failures: 1, lastCorrect: false, due: "2026-12-03" });
    expect(study(probed, aa, "2026-12-02").cards[mixId(aa.id)]).toMatchObject({ stage: 2, failures: 0, lastCorrect: true, due: "2026-12-05" });
    expect(study(blankState(), aa, "2026-12-02", [0]).cards[mixId(aa.id)]).toMatchObject({ lastCorrect: false, due: "2026-12-03" });
  });

  it("an unfinished run is replayed from its events; another kind, a saved run or a changed event is refused", () => {
    const s0 = learn(aa, blankState()), events: PathEvent[] = [{ type: "GUESS", option: 0 }, { type: "CONTINUE" }, { type: "ANSWER", answer: "taloon" }];
    const s = replayPath(aa.id, "learn", s0.refs, events, bank)!, d = pathDraft(s, 0, events, "tal")!;
    expect(restorePathDraft(JSON.parse(JSON.stringify(d)), aa.id, "learn", 0, bank)).toEqual({ draft: d, session: s });
    expect(restorePathDraft(d, aa.id, "learn", 1, bank)).toBeNull();
    expect(restorePathDraft(d, aa.id, "check", 0, bank)).toBeNull();
    expect(restorePathDraft({ ...d, events: [{ type: "CONTINUE" }] }, aa.id, "learn", 0, bank)).toBeNull();
    expect(restorePathDraft({ ...d, refs: [{ rule: "gs-none", part: "mix", at: 0 }] }, aa.id, "learn", 0, bank)).toBeNull();
    expect(pathDraft(s0, 0, [], "")).toBeNull();
    expect(() => completePath(blankState(), s)).toThrow();
  });
});
