import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { modelOpen, pickSeries, restoreSeriesDraft, SERIES_SIZE, SeriesError, seriesEvidence, seriesReducer, startSeries, validateSpeechAct, weakest,
  type SeriesEvent, type SeriesItem, type SeriesRun, type SpeechAct } from "../src/index.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));
const bank: SeriesItem[] = read("learning/exercises/b1/high-yield/speaking-reaction-bank.json").items;
const acts: SpeechAct[] = read("learning/exercises/b1/high-yield/speech-acts-v1.json").items;
const go = (run: SeriesRun, ...events: SeriesEvent[]) => events.reduce(seriesReducer, run);
const ids = ["a", "b", "c"];
const answers = (n: number): SeriesEvent[] => Array.from({ length: n }, () => ({ type: "ANSWER" }));

describe("five situations in a row (pragmatic-speech-acts, yki-constructive-alignment)", () => {
  it("series of situations: every situation names a known speech act; every act has three checks, three phrases and situations of its own; every YKI theme has at least four", () => {
    const known = new Set(acts.map(a => a.act));
    for (const a of acts) expect(validateSpeechAct(a), a.id).toBe(true);
    expect(known.size).toBe(acts.length);
    for (const i of bank) expect(known.has(i.act), i.id).toBe(true);
    for (const a of known) expect(bank.filter(i => i.act === a).length, a).toBeGreaterThanOrEqual(1);
    for (const t of ["identity", "housing", "services", "culture", "travel", "health", "work", "environment", "society"]) expect(bank.filter(i => i.domain === t).length, t).toBeGreaterThanOrEqual(4);
  });

  it("series of situations: five different acts and themes, new situations first; after every situation has been met the bank still gives a full series", () => {
    const known = new Set<string>();
    const met = new Set<string>();
    for (let k = 0; k < Math.floor(bank.length / SERIES_SIZE); k++) {
      const s = pickSeries(bank, known);
      expect(s).toHaveLength(SERIES_SIZE);
      if (k < 6) expect(new Set(s.map(i => i.act)).size, `series ${k + 1}`).toBe(SERIES_SIZE);
      if (k < 4) expect(new Set(s.map(i => i.domain)).size, `series ${k + 1}`).toBe(SERIES_SIZE);
      for (const i of s) { expect(met.has(i.id), `series ${k + 1}: ${i.id} again`).toBe(false); met.add(i.id); known.add(i.id); }
    }
    for (const i of bank) known.add(i.id);
    expect(pickSeries(bank, known)).toHaveLength(SERIES_SIZE);
    expect(pickSeries(bank, known)).toEqual(pickSeries(bank, known));
  });

  it("series of situations: no model before the own answer has been checked; a situation passed over keeps its model hidden until it is answered calmly", () => {
    let run = startSeries(ids, "aloud");
    expect(run.turns.some(modelOpen)).toBe(false);
    expect(() => go(run, { type: "CHECK", moves: [0] })).toThrow(SeriesError);                    // looking back only after the last one
    run = go(run, { type: "ANSWER" }, { type: "PASS" }, { type: "ANSWER" });
    expect(run).toMatchObject({ phase: "review", at: 0 });
    expect(run.turns.some(modelOpen)).toBe(false);
    expect(() => go(run, { type: "NEXT" })).toThrow(SeriesError);                                  // the own check comes first
    run = go(run, { type: "CHECK", moves: [2, 0] });
    expect(run.turns[0]!.moves).toEqual([0, 2]);
    expect(modelOpen(run.turns[0]!)).toBe(true);
    run = go(run, { type: "NEXT" });
    expect(modelOpen(run.turns[1]!)).toBe(false);
    expect(() => go(run, { type: "CHECK", moves: [] })).toThrow(SeriesError);
    expect(modelOpen(go(run, { type: "ANSWER" }, { type: "CHECK", moves: [1] }).turns[1]!)).toBe(true);
    expect(go(run, { type: "NEXT" }).turns[1]).toEqual({ id: "b", answered: false, text: "", moves: null });
  });

  it("series of situations: the act with the fewest moves is offered again in a new situation; another one may be chosen before answering", () => {
    const run = go(startSeries(ids, "aloud"), ...answers(3), { type: "CHECK", moves: [0, 1, 2] }, { type: "NEXT" }, { type: "CHECK", moves: [1] }, { type: "NEXT" }, { type: "CHECK", moves: [0, 1] }, { type: "NEXT" });
    expect(run.phase).toBe("again");
    expect(run.again!.id).toBe("b");
    expect(weakest(run).id).toBe("b");
    expect(go(run, { type: "CHOOSE", id: "c" }).again!.id).toBe("c");
    expect(() => go(run, { type: "ANSWER" }, { type: "CHOOSE", id: "c" })).toThrow(SeriesError);
    expect(() => go(run, { type: "ANSWER" }, { type: "FINISH" })).toThrow(SeriesError);
    expect(go(run, { type: "FINISH" }).phase).toBe("done");                                       // enough for today
  });

  it("series of situations: evidence is ungraded and uses the card's own ids; passed situations leave none; a written answer needs words", () => {
    const done = go(startSeries(ids, "written"), { type: "ANSWER", text: " Kiitos, mutta en pääse. " }, { type: "PASS" }, { type: "ANSWER", text: "Anteeksi!" },
      { type: "CHECK", moves: [0, 1] }, { type: "NEXT" }, { type: "NEXT" }, { type: "CHECK", moves: [0] }, { type: "NEXT" }, { type: "ANSWER", text: "Voi anteeksi, tulen heti." }, { type: "CHECK", moves: [0, 2] }, { type: "FINISH" });
    const rows = seriesEvidence(done, id => id === "c");
    expect(rows.map(r => r.taskId)).toEqual(["a", "c", "c-transfer"]);
    for (const r of rows) { expect(r).toMatchObject({ skill: "speaking", status: "ungraded" }); expect(r).not.toHaveProperty("correct"); }
    expect(rows[0]!.response).toBe("[series of situations; in writing; own check of the act: 2 of 3] Kiitos, mutta en pääse.");
    expect(rows[1]!.response).toContain("met before");
    expect(() => go(startSeries(ids, "written"), { type: "ANSWER", text: "  " })).toThrow(SeriesError);
    const none = go(startSeries(ids, "aloud"), { type: "PASS" }, { type: "PASS" }, { type: "PASS" }, { type: "NEXT" }, { type: "NEXT" }, { type: "NEXT" });
    expect(none.phase).toBe("done");
    expect(seriesEvidence(none, () => false)).toEqual([]);
    expect(() => seriesEvidence(startSeries(ids, "aloud"), () => false)).toThrow(SeriesError);
  });

  it("series of situations: an unfinished one is replayed step by step; foreign or changed data is refused whole", () => {
    const events: SeriesEvent[] = [{ type: "ANSWER", text: "Hei!" }, { type: "PASS" }];
    const draft = { ids, mode: "written", events, value: "Olen", savedAt: "2026-12-22T10:00:00.000Z" };
    const got = restoreSeriesDraft(draft, id => ids.includes(id))!;
    expect(got.run).toMatchObject({ phase: "speak", at: 2 });
    expect(got.value).toBe("Olen");
    for (const bad of [null, {}, { ...draft, mode: "x" }, { ...draft, events: [{ type: "FINISH" }] }, { ...draft, events: [{ type: "CHECK", moves: [9] }] }, { ...draft, ids: ["a", "a"] }])
      expect(restoreSeriesDraft(bad, id => ids.includes(id))).toBeNull();
    expect(restoreSeriesDraft(draft, id => id !== "b")).toBeNull();
  });
});
