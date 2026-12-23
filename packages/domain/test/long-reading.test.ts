import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { advanceLongReading, blankState, completeLongReading, glossMarks, longChoices, longCorrect, longCounts, longDraft, longEvidence, longEvidenceOf, longKey, longMissed, longParts, longRepairAt,
  longText, longTextProblems, longTrap, longTrapProfile, longWordCount, noLongPicks, PLACE_IDS, placeOfTheme, restoreLongDraft, startLongReading, validateLongText,
  type LongAnswer, type LongEvent, type LongQuestion, type LongText } from "../src/index.ts";

const bank = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/long-texts/long-texts-v1.json", import.meta.url), "utf8")) as { items: LongText[] };
const text = bank.items[0]!;
const keys = (t: LongText): LongAnswer[] => t.questions.map(longKey);
/** A wrong answer to a question with a key. */
const miss = (q: LongQuestion): LongAnswer => q.type === "choice" ? q.options.findIndex(o => o.trap !== undefined) : !(q as { answer: boolean }).answer;
const withMisses = (t: LongText, at: number[]): LongAnswer[] => t.questions.map((q, i) => at.includes(i) ? miss(q) : longKey(q));
const run = (t: LongText, evs: LongEvent[]) => evs.reduce((s, e) => advanceLongReading(s, t, e), startLongReading(t));
/** Finds the right sentence and the key for one missed question. */
const repairRight = (t: LongText, i: number): LongEvent => { const q = t.questions[i]!; return { type: "REPAIR", unit: longEvidence(t, q)!.unit, choice: q.type === "choice" ? longKey(q) as number : null }; };
const now = new Date("2026-12-23T10:00:00");

describe("«Довгі тексти»: the bank", () => {
  it("twelve texts of nine life themes, longer than any other LEARN text, each with six questions whose key stands in one line of the text", () => {
    expect(bank.items).toHaveLength(12);
    for (const t of bank.items) {
      expect(longTextProblems(t), t.id).toEqual([]);
      expect(longWordCount(t), t.id).toBeGreaterThanOrEqual(220);
      expect(placeOfTheme(t.theme), t.id).not.toBeNull();
      expect(t.questions.some(q => q.kind === "main"), t.id).toBe(true);
      expect(t.questions.some(q => q.kind === "inference" || q.kind === "opinion"), t.id).toBe(true);
      expect(glossMarks(longText(t), t.glosses), t.id).not.toBeNull();
    }
    expect(new Set(bank.items.map(t => placeOfTheme(t.theme)))).toEqual(new Set(PLACE_IDS));
    expect(new Set(bank.items.map(t => t.genre)).size).toBeGreaterThanOrEqual(8);
    const said = bank.items.flatMap(t => t.questions).filter(q => q.type === "true_false").map(q => longKey(q));
    expect(said.filter(Boolean)).toHaveLength(6);                                                   // half of the statements are true
  });
  it("no button is a safe guess: the shown place of the key and the length of the options give nothing away", () => {
    const choice = bank.items.flatMap(t => t.questions).filter(q => q.type === "choice");
    const places = choice.map(q => longChoices(q)!.findIndex(c => c.value === longKey(q)));
    for (const p of [0, 1, 2]) expect(places.filter(x => x === p).length, `place ${p}`).toBeLessThan(choice.length / 2);
    const lengths = choice.map(q => { const l = q.type === "choice" ? q.options.map(o => o.text_fi.length) : []; const key = l.splice(longKey(q) as number, 1)[0]!; return { longest: key > Math.max(...l), shortest: key < Math.min(...l) }; });
    expect(lengths.filter(x => x.longest).length).toBeLessThan(choice.length / 3);
    expect(lengths.filter(x => x.shortest).length).toBeLessThan(choice.length / 3);
  });
  it("a broken text is refused: evidence in no line or in two, two right options, a lone line, a wrong word count", () => {
    const but = (change: (t: LongText) => void) => { const c = structuredClone(text); change(c); return validateLongText(c); };
    expect(but(() => {})).toBe(true);
    expect(but(t => { t.questions[0]!.evidence_fi = "tätä ei lue missään"; })).toBe(false);
    expect(but(t => { t.questions[0]!.evidence_fi = "e"; })).toBe(false);
    expect(but(t => { t.questions[1]!.evidence_fi = t.questions[0]!.evidence_fi; })).toBe(false);
    expect(but(t => { const q = t.questions[0]!; if (q.type === "choice") delete q.options[1]!.trap; })).toBe(false);
    expect(but(t => { t.word_count += 1; })).toBe(false);
    expect(but(t => { t.is_official_exam = true; })).toBe(false);
    expect(but(t => { t.questions.reverse(); })).toBe(false);
  });
  it("every printed line and table cell knows its place in the whole text, so a word is marked where it stands", () => {
    for (const t of bank.items) for (const p of longParts(t)) for (const l of p.lines) {
      expect(longText(t).slice(l.start, l.start + l.text.length), t.id).toBe(l.text);
      for (const c of l.cells ?? []) expect(longText(t).slice(c.start, c.start + c.text.length)).toBe(c.text);
    }
  });
});

describe("«Довгі тексти»: a run", () => {
  it("all answers are frozen together; an unanswered choice stops it, an empty open answer does not", () => {
    const s = startLongReading(text), full = keys(text);
    expect(() => advanceLongReading(s, text, { type: "ANSWER", answers: full.map((a, i) => i === 1 ? null : a) })).toThrow();
    expect(() => advanceLongReading(s, text, { type: "ANSWER", answers: full.slice(1) })).toThrow();
    const done = advanceLongReading(s, text, { type: "ANSWER", answers: full.map((a, i) => i === 5 ? null : a) });
    expect(done.phase).toBe("review");
    expect(advanceLongReading(done, text, { type: "CONTINUE" }).phase).toBe("own");                 // nothing to compare
    expect(() => advanceLongReading(done, text, { type: "ANSWER", answers: full })).toThrow();
  });
  it("each miss is repaired in its own part of the text: the deciding sentence and another option, then the key; the first answer stays", () => {
    const first = withMisses(text, [0, 3]);
    let s = run(text, [{ type: "ANSWER", answers: first }]);
    expect([s.phase, longRepairAt(s, text), longMissed(s, text)]).toEqual(["repair", 0, [0, 3]]);
    const where = longEvidence(text, text.questions[0]!)!;
    expect(where.near.length).toBeGreaterThan(1);
    expect(() => advanceLongReading(s, text, { type: "REPAIR", unit: where.unit, choice: first[0] as number })).toThrow();   // the same answer again is no repair
    expect(() => advanceLongReading(s, text, { type: "REPAIR", unit: 999, choice: 0 })).toThrow();
    expect(() => advanceLongReading(s, text, { type: "CONTINUE" })).toThrow();                       // the key is not reached without an own try
    s = advanceLongReading(s, text, { type: "REPAIR", unit: where.near.find(n => n.unit !== where.unit)!.unit, choice: longKey(text.questions[0]!) as number });
    expect([s.phase, longRepairAt(s, text), s.repairs[0]]).toEqual(["repair_key", 0, { question: 0, unit: expect.any(Number), found: false, choice: 0, correct: true }]);
    s = advanceLongReading(s, text, { type: "CONTINUE" });
    expect(longRepairAt(s, text)).toBe(3);
    s = [repairRight(text, 3), { type: "CONTINUE" } as LongEvent].reduce((x, e) => advanceLongReading(x, text, e), s);
    expect([s.phase, s.repairs[1]!.found, s.repairs[1]!.correct]).toEqual(["review", true, null]);
    expect(s.answers).toEqual(first);
    expect(longCounts(s, text)).toEqual({ right: 3, of: 5, missed: 2, repaired: 2 });
    expect(() => advanceLongReading(s, text, { type: "CONTINUE" })).toThrow();                       // the open answer is compared first
    s = [{ type: "JUDGE", judgement: "partly" } as LongEvent, { type: "CONTINUE" } as LongEvent].reduce((x, e) => advanceLongReading(x, text, e), s);
    expect(() => advanceLongReading(s, text, { type: "OWN", text: "  " })).toThrow();
    expect(advanceLongReading(s, text, { type: "OWN", text: "Hei! Asun B-rapussa." }).phase).toBe("done");
  });
  const finish = (t: LongText, missed: number[]) => run(t, [{ type: "ANSWER", answers: withMisses(t, missed) },
    ...missed.flatMap(i => [repairRight(t, i), { type: "CONTINUE" } as LongEvent]), { type: "JUDGE", judgement: "same" }, { type: "CONTINUE" }, { type: "OWN", text: "Hei! Tulen perjantaina." }]);
  it("only the first answers are scored, a second try and the own text never; a text read again is practice", () => {
    const s = finish(text, [0]), ev = longEvidenceOf(s, text);
    expect(ev.map(e => e.status)).toEqual(["scored", "scored", "scored", "scored", "scored", "ungraded", "ungraded"]);
    expect(ev[0]!.correct).toBe(false);
    expect(ev.at(-1)).toMatchObject({ skill: "writing", taskId: `${text.id}-transfer`, status: "ungraded" });
    const once = completeLongReading(blankState(), s, text, now), again = completeLongReading(once, finish(text, []), text, now);
    expect(once.diagnostics.filter(d => d.status === "scored")).toHaveLength(5);
    expect(again.diagnostics.filter(d => d.status === "scored")).toHaveLength(5);
    expect(again.diagnostics.filter(d => d.taskId === text.questions[0]!.id).map(d => d.correct)).toEqual([false, undefined]);
    expect(() => longEvidenceOf(startLongReading(text), text)).toThrow();
  });
  it("the trap that misleads most is named from three own first misses of one kind, and never on a tie", () => {
    const wrong = bank.items.flatMap(t => t.questions.flatMap(q => q.type === "choice" ? q.options.flatMap(o => o.trap ? [{ id: q.id, trap: o.trap, text: o.text_fi }] : []) : []));
    const rows = (trap: string, n: number) => wrong.filter(w => w.trap === trap).slice(0, n).map(w => ({ skill: "reading" as const, taskId: w.id, status: "scored" as const, correct: false, response: w.text, completedAt: now.toISOString() }));
    expect(longTrapProfile(rows("word", 2), bank.items)).toBeNull();
    expect(longTrapProfile([...rows("word", 3), ...rows("opposite", 1)], bank.items)).toEqual({ trap: "word", count: 3, of: 4 });
    expect(longTrapProfile([...rows("word", 3), ...rows("opposite", 3)], bank.items)).toBeNull();
    expect(longTrapProfile(rows("word", 3).map(d => ({ ...d, correct: true })), bank.items)).toBeNull();
    const q = text.questions[0]!;
    expect([longCorrect(q, miss(q)), longTrap(q, miss(q)), longTrap(q, longKey(q))]).toEqual([false, q.type === "choice" ? q.options[miss(q) as number]!.trap : null, null]);
  });
  it("an unfinished reading comes back with its choices and typed text; a finished, foreign or broken draft is refused", () => {
    const picks = noLongPicks(text); picks[0] = 1; picks[5] = "Koska";
    const kept = longDraft(text, [], picks, "", now)!;
    expect(restoreLongDraft(JSON.parse(JSON.stringify(kept)), text, blankState())?.draft.picks).toEqual(picks);
    expect(longDraft(text, [], noLongPicks(text), "", now)).toBeNull();
    const evs: LongEvent[] = [{ type: "ANSWER", answers: withMisses(text, [2]) }], mid = longDraft(text, evs, noLongPicks(text), "", now)!;
    expect(restoreLongDraft(mid, text, blankState())?.session.phase).toBe("repair");
    expect(restoreLongDraft(mid, bank.items[1]!, blankState())).toBeNull();
    expect(restoreLongDraft({ ...mid, events: [{ type: "CONTINUE" }] }, text, blankState())).toBeNull();
    expect(restoreLongDraft({ ...kept, picks: [7, null, null, null, null, null] }, text, blankState())).toBeNull();
    expect(restoreLongDraft(mid, text, completeLongReading(blankState(), finish(text, []), text, new Date(now.getTime() + 60_000)))).toBeNull();
  });
});
