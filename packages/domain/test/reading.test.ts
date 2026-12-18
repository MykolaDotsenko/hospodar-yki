import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, evidenceSpans, glossRuns, keepFirstAttempts, skillSummary, learnReadingPool, READING_GLOSS_MAX, readingEvidence, readingReducer, readingView, startReading, validateReadingItem,
  ReadingError, type ReadingEvent, type ReadingItem, type ReadingSession } from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const items: ReadingItem[] = JSON.parse(readFileSync(new URL("learning/exercises/b1/contextual/reading-pack-v1.json", root), "utf8")).items;
const blueprints = JSON.parse(readFileSync(new URL("learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json", root), "utf8")).blueprints;
const pool = learnReadingPool(items, blueprints);
const I = pool[0]!;
const run = (events: ReadingEvent[], s: ReadingSession = startReading(I)) => events.reduce((x, e) => readingReducer(x, I, e), s);
const answers = (): ReadingEvent[] => I.questions.map(q => ({ type: "ANSWER", questionId: q.id,
  value: q.type === "single_choice" ? String(q.correct_index) : q.type === "true_false" ? String(!q.answer) : "Lyhyt harjoitus." }));

describe("interactive reading: evidence span only after answering (IV-REQ-05, IV-AC-05)", () => {
  it("all 9 real texts are valid with exactly-once, non-overlapping evidence spans", () => {
    expect(items).toHaveLength(9);
    for (const i of items) { expect(validateReadingItem(i)).toBe(true); expect(evidenceSpans(i)).toHaveLength(i.questions.length); }
    expect(validateReadingItem({ ...I, questions: [{ ...I.questions[0]!, evidence_fi: "ei ole tekstissä" }] })).toBe(false);
  });
  it("EXAM-11: texts used by an EXAM blueprint never enter the LEARN pool", () => {
    const examIds = blueprints.flatMap((b: { skill_blocks: { skill: string; item_id: string }[] }) => b.skill_blocks.filter(x => x.skill === "reading").map(x => x.item_id));
    expect(examIds.length).toBeGreaterThan(0);
    expect(pool.some(i => examIds.includes(i.id))).toBe(false);
    expect(pool).toHaveLength(items.length - new Set(examIds).size);
  });
  it("while answering: no key, no model answer, no highlight; first answer frozen; invalid/empty refused", () => {
    const s = startReading(I);
    const v = readingView(s, I);
    expect([v.results, v.segments.length, v.segments[0]!.questionNumber]).toEqual([null, 1, null]);
    expect(JSON.stringify(v.question)).not.toMatch(/correct_index|model_answer|evidence/);
    expect(() => readingReducer(s, I, { type: "ANSWER", questionId: I.questions[0]!.id, value: " " })).toThrow(ReadingError);
    const a = readingReducer(s, I, answers()[0]!);
    expect(() => readingReducer(a, I, answers()[0]!)).toThrow(ReadingError);
  });
  it("feedback reveals keys and highlights exactly each evidence span with its question number", () => {
    const fb = run(answers());
    const v = readingView(fb, I);
    expect(v.segments.map(x => x.text).join("")).toBe(I.text_fi);
    const marked = v.segments.filter(x => x.questionNumber !== null);
    expect(marked.map(x => x.text).sort()).toEqual(I.questions.map(q => q.evidence_fi).sort());
    expect(v.results!.map(r => r.correct)).toEqual(I.questions.map(q => q.type === "open" ? null : q.type === "single_choice"));
  });
  it("feedback names the learner's own choice beside the key, in Finnish as it was on screen", () => {
    const v = readingView(run(answers()), I);
    for (const [i, q] of I.questions.entries()) {
      const r = v.results![i]!;
      if (q.type === "single_choice") expect(r.chosen_fi).toBe(q.options_fi![q.correct_index!]);
      else if (q.type === "true_false") expect([r.chosen_fi, r.key_fi]).toEqual(q.answer ? ["Väärin", "Oikein"] : ["Oikein", "Väärin"]);
      else expect(r.chosen_fi).toBe("Lyhyt harjoitus.");
    }
    const mc = I.questions.find(q => q.type === "single_choice")!;
    const wrong = String((mc.correct_index! + 1) % mc.options_fi!.length);
    const other = run(I.questions.map(q => ({ type: "ANSWER" as const, questionId: q.id, value: q.id === mc.id ? wrong : q.type === "true_false" ? "true" : "Jotain." })));
    const r = readingView(other, I).results!.find(x => x.id === mc.id)!;
    expect([r.correct, r.chosen_fi]).toEqual([false, mc.options_fi![Number(wrong)]]);
    expect(r.chosen_fi).not.toBe(r.key_fi);
  });
  it("a reading draft can be discarded only before the keys: after them a restart would score answers given with the keys known", () => {
    expect(readingView(startReading(I), I).discardable).toBe(true);
    expect(readingView(run(answers().slice(0, 1)), I).discardable).toBe(true);   // mid-questions: no key seen yet
    const fb = run(answers());
    expect(readingView(fb, I).discardable).toBe(false);
    const open = I.questions.find(q => q.type === "open")!;
    const tr = run([{ type: "JUDGE", questionId: open.id, judgement: "partly" }, { type: "TO_TRANSFER", kind: "writing" }], fb);
    expect(readingView(tr, I).discardable).toBe(false);
  });
  it("transfer needs the open answer judged first, hides the text, and evidence is honest", () => {
    const fb = run(answers());
    expect(() => readingReducer(fb, I, { type: "TO_TRANSFER", kind: "writing" })).toThrow(/Compare/);
    const open = I.questions.find(q => q.type === "open")!;
    const tr = run([{ type: "JUDGE", questionId: open.id, judgement: "partly" }, { type: "TO_TRANSFER", kind: "speaking" }], fb);
    expect(readingView(tr, I)).toMatchObject({ showText: false, transfer_fi: I.speaking_transfer_fi });
    const done = readingReducer(tr, I, { type: "SUBMIT_TRANSFER", text: "Tuletko kanssani kielikahvilaan?" });
    const ev = readingEvidence(done, I);
    expect(ev.filter(e => e.status === "scored").map(e => [e.taskId, (e as { correct: boolean }).correct]))
      .toEqual(I.questions.filter(q => q.type !== "open").map(q => [q.id, q.type === "single_choice"]));
    expect(ev.find(e => e.taskId === open.id)).toMatchObject({ status: "ungraded", response: expect.stringContaining("self-judged partly") });
    expect(ev.at(-1)).toMatchObject({ skill: "speaking", status: "ungraded" });
    let st = blankState();
    for (const e of ev) st = addDiagnostic(st, e);
    expect(st.diagnostics).toHaveLength(I.questions.length + 1);
  });
});

describe("a text read again is practice, not a second first attempt (LE-01, IV-REQ-03)", () => {
  const finished = () => {
    const open = I.questions.find(q => q.type === "open")!;
    return run([...answers(), { type: "JUDGE", questionId: open.id, judgement: "same" }, { type: "TO_TRANSFER", kind: "writing" },
      { type: "SUBMIT_TRANSFER", text: "Tulen kielikahvilaan." }]);
  };
  it("the second run's keyed answers are kept as ungraded practice with the match noted; checked-answer counts stay first exposures", () => {
    let st = blankState();
    for (const e of keepFirstAttempts(st, readingEvidence(finished(), I))) st = addDiagnostic(st, e);
    const once = skillSummary(st).reading;
    const keyed = I.questions.filter(q => q.type !== "open");
    expect(once.scored).toBe(keyed.length);
    const again = keepFirstAttempts(st, readingEvidence(finished(), I));
    expect(again.filter(e => e.status === "scored")).toEqual([]);
    for (const q of keyed) expect(again.find(e => e.taskId === q.id)).toEqual({ skill: "reading", taskId: q.id, status: "ungraded",
      response: expect.stringMatching(/^\[repeat: answered before with its key shown; matched the key: (yes|no)\]/) });
    expect(again.find(e => e.taskId === keyed[0]!.id)!.response).toContain("matched the key: yes");     // single choice answered right
    expect(again.find(e => e.taskId === keyed[1]!.id)!.response).toContain("matched the key: no");      // true/false answered wrong
    for (const e of again) st = addDiagnostic(st, e);
    expect(skillSummary(st).reading.scored).toBe(once.scored);                                          // not 2× the first exposures
    expect(skillSummary(st).reading.correct).toBe(once.correct);
  });
  it("an item known only from the archive is still a repeat; a new item and every ungraded entry pass unchanged", () => {
    const archivedOnly = { ...blankState(), archivedDiagnosticIds: [I.questions[0]!.id] };
    const ev = readingEvidence(finished(), I);
    const out = keepFirstAttempts(archivedOnly, ev);
    expect(out[0]).toMatchObject({ status: "ungraded" });
    expect(out.slice(1)).toEqual(ev.slice(1));
    expect(keepFirstAttempts(blankState(), ev)).toEqual(ev);
  });
});

describe("word gloss on demand in reading (method glosses, IV2-01, IV2-AC-14)", () => {
  const bank = JSON.parse(readFileSync(new URL("learning/exercises/b1/contextual/reading-glosses-v1.json", root), "utf8")).items as
    { reading_item_id: string; glosses: NonNullable<ReadingItem["glosses"]>; quality_status: string }[];
  const withG = (i: ReadingItem): ReadingItem => ({ ...i, glosses: bank.find(b => b.reading_item_id === i.id)!.glosses });

  it("every real gloss marks a whole word of its own text once, at most 8 per text, a Ukrainian meaning; drafts stay S2-pending", () => {
    expect(bank.map(b => b.reading_item_id).sort()).toEqual(items.map(i => i.id).sort());
    for (const b of bank) {
      const item = withG(items.find(i => i.id === b.reading_item_id)!);
      expect(validateReadingItem(item), b.reading_item_id).toBe(true);
      expect(b.glosses.length).toBeLessThanOrEqual(READING_GLOSS_MAX);
      expect(b.quality_status).toBe("pending_S2_teacher_review");
      const runs = glossRuns(item.text_fi, b.glosses)!;
      expect(runs.map(r => r.text).join("")).toBe(item.text_fi);                                  // the text is unchanged
      expect(runs.filter(r => r.term).map(r => r.term).sort()).toEqual(b.glosses.map(g => g.term_fi).sort());
    }
    const base = withG(I);
    expect(validateReadingItem({ ...base, glosses: [{ term_fi: "kahvi", gloss_uk: "кава" }] })).toBe(false);       // only inside «kielikahvila»: not a whole word
    expect(validateReadingItem({ ...base, glosses: [{ term_fi: "kokoontuu", gloss_uk: "kokoontua" }] })).toBe(false); // a Finnish «meaning»
    expect(validateReadingItem({ ...base, glosses: [...base.glosses!, ...base.glosses!.slice(0, 1)] })).toBe(false); // the same word twice
    expect(validateReadingItem({ ...base, glosses: Array.from({ length: 9 }, () => base.glosses![0]!) })).toBe(false);
  });

  it("a gloss opened before an answer makes that and every later objective answer supported and ungraded; earlier answers stay scored", () => {
    const G = withG(I);
    const rG = (events: ReadingEvent[]) => events.reduce((x, e) => readingReducer(x, G, e), startReading(G));
    const [a1, ...rest] = G.questions.map(q => ({ type: "ANSWER" as const, questionId: q.id,
      value: q.type === "single_choice" ? String(q.correct_index) : q.type === "true_false" ? String(q.answer) : "Lyhyt harjoitus." }));
    const term = G.glosses![0]!.term_fi;
    let s = rG([a1!, { type: "GLOSS", term }, { type: "GLOSS", term }, ...rest]);
    expect(s.glossFrom).toBe(1);
    expect(s.glossed).toEqual([term]);                                                            // once, however often opened
    expect(readingView(s, G).supportedFrom).toBe(2);
    for (const q of G.questions) if (q.type === "open") s = readingReducer(s, G, { type: "JUDGE", questionId: q.id, judgement: "same" });
    s = readingReducer(readingReducer(s, G, { type: "TO_TRANSFER", kind: "writing" }), G, { type: "SUBMIT_TRANSFER", text: "Tulen mukaan." });
    const ev = readingEvidence(s, G);
    const objective = G.questions.map((q, i) => ({ q, i, e: ev.find(e => e.taskId === q.id)! })).filter(x => x.q.type !== "open");
    for (const { i, e } of objective) {
      if (i < 1) expect(e.status, `question ${i + 1}`).toBe("scored");
      else { expect(e.status, `question ${i + 1}`).toBe("ungraded"); expect(String((e as { response?: string }).response)).toMatch(/^supported:gloss/); }
    }
    expect(ev.filter(e => e.status === "scored").every(e => "correct" in e)).toBe(true);
    expect(() => readingReducer(s, G, { type: "GLOSS", term })).toThrow(ReadingError);             // done: no glosses
  });

  it("a gloss after all answers supports nothing; an unknown word or a text without glosses refuses it; the transfer has no text and no gloss", () => {
    const G = withG(I);
    let s = answers().reduce((x, e) => readingReducer(x, G, e), startReading(G));
    s = readingReducer(s, G, { type: "GLOSS", term: G.glosses![1]!.term_fi });
    expect(s.glossFrom).toBeUndefined();
    expect(readingView(s, G).supportedFrom).toBeNull();
    expect(() => readingReducer(startReading(G), G, { type: "GLOSS", term: "kahvi" })).toThrow(ReadingError);
    expect(() => readingReducer(startReading(I), I, { type: "GLOSS", term: G.glosses![0]!.term_fi })).toThrow(ReadingError);
    for (const q of G.questions) if (q.type === "open") s = readingReducer(s, G, { type: "JUDGE", questionId: q.id, judgement: "same" });
    s = readingReducer(s, G, { type: "TO_TRANSFER", kind: "speaking" });
    expect(readingView(s, G).glosses).toBeNull();
    expect(() => readingReducer(s, G, { type: "GLOSS", term: G.glosses![0]!.term_fi })).toThrow(ReadingError);
  });
});
