/** E03-G02: every original task of the app says its genre, purpose and level, with its source; the simulation's labels stay with the simulation. */
import { blankState, addDiagnostic, readLabel } from "@hospodar/domain";
import { describe, expect, it } from "vitest";
import examRegister from "../../../../learning/exercises/b1/exam-patterns/exam-task-labels-v1.json";
import register from "../../../../learning/plans/task-labels-v1.json";
import { examBlueprints, itemsFor } from "./exam.ts";
import { examLabelOf } from "./examLabels.ts";
import { kindsOf, labelledTexts, nextOfKind } from "./kindTexts.ts";
import { reviewBanks } from "./reviewBanks.ts";
import { genresUk, labelledUnits, labelLine, labelOf } from "./taskLabels.ts";
import { taskById } from "./course.ts";

type Json = Record<string, unknown>;
const banks = register.banks as unknown as { bank: string; rights: string; units: Record<string, string> }[];
const skipped = register.not_labelled as unknown as { why: string; banks: string[] }[];
const sources = import.meta.glob("../**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
/** Ids of the texts inside a stored unit: a set of several recordings or texts is labelled text by text. */
const inner = (x: unknown): string[] => Array.isArray(x) ? x.flatMap(inner) : x && typeof x === "object" ? [...(typeof (x as Json).id === "string" ? [(x as Json).id as string] : []), ...Object.values(x).flatMap(inner)] : [];

describe("genre, purpose and level on every task (E03-G02)", () => {
  it("every unit of every task bank has a label, or its bank says why it has none; no label is left over", () => {
    const named = new Map(banks.map(b => [b.bank, b])), why = new Set(skipped.flatMap(s => s.banks));
    expect(skipped.every(s => s.why.length > 20)).toBe(true);
    const missing: string[] = [];
    for (const bank of reviewBanks) {
      const b = named.get(bank.id);
      expect(!!b !== why.has(bank.id), bank.id).toBe(true);                                               // exactly one of the two
      if (!b) continue;
      expect(b.rights.length, bank.id).toBeGreaterThan(10);
      const inBank = new Set(bank.units.flatMap(u => [u.id, ...inner(u.item)]));
      for (const u of bank.units) if (!(u.id in b.units) && !inner(u.item).some(id => id in b.units) && !u.file.includes("/themes/")) missing.push(`${bank.id}/${u.id}`);
      for (const id of Object.keys(b.units)) if (!inBank.has(id) && !inBank.has(id.replace(/-(notice|offers|voice)$/, ""))) missing.push(`stale ${bank.id}/${id}`);
    }
    expect(missing).toEqual([]);
    expect([...named.keys(), ...why].filter(id => !reviewBanks.some(b => b.id === id))).toEqual([]);
  });
  it("the level and the genre say the same as the task itself where it names them", () => {
    const wrong: string[] = [];
    const GENRE: Record<string, string> = { voicemail: "message", notice: "notice", news: "news", ad: "ad" };
    for (const bank of reviewBanks) for (const u of bank.units) {
      const label = labelOf(u.id), own = u.item.level ?? u.item.level_target;
      if (label && typeof own === "string" && /^[AB]\d/.test(own) && label.level !== own.replace("-", "–")) wrong.push(`${u.id}: ${label.level} ≠ ${own}`);
      if (bank.id === "short-recordings") for (const b of [...(u.item.briefs as Json[]), ...((u.item.delayed_check as Json).briefs as Json[])])
        if (labelOf(b.id as string)?.genre !== GENRE[b.genre as string]) wrong.push(`${String(b.id)}: ${labelOf(b.id as string)?.genre} ≠ ${String(b.genre)}`);
    }
    expect(wrong).toEqual([]);
  });
  it("before the answers a reading or listening task does not name its purpose: a question may ask for it", () => {
    const reading = labelledUnits.find(u => u.label.skill === "reading")!, writing = labelledUnits.find(u => u.label.skill === "writing")!;
    expect(labelLine(reading.id)).not.toContain("мета:");
    expect(labelLine(reading.id, true)).toContain("мета:");
    expect(labelLine(writing.id)).toContain("мета:");
    expect([labelLine("no-such-task"), genresUk(["no-such-task"])]).toEqual(["", ""]);
  });
  it("every task of the simulation is labelled in the exam-only file, and no LEARN module loads it", () => {
    const used = new Set(examBlueprints.flatMap(b => itemsFor(b.id).map(i => i.sourceId)));
    expect([...used].filter(id => !examLabelOf(id))).toEqual([]);
    expect(Object.values(examRegister.units).every(raw => readLabel(raw))).toBe(true);
    expect(Object.keys(examRegister.units).filter(id => labelOf(id))).toEqual([]);                         // no simulation task is named in the LEARN register
    const loads = (file: string) => Object.entries(sources).filter(([path, src]) => !path.includes(".test.") && src.includes(file)).map(([path]) => path.split("/").pop());
    expect(loads("exam-task-labels-v1.json\"").filter(f => f !== "reviewBanks.ts")).toEqual(["examLabels.ts"]);
    expect(loads("content/examLabels.ts")).toEqual(["ExamScreen.tsx"]);
  });
});

describe("«Які тексти даються важче»: from the labels to the next task (UX-05)", () => {
  it("every keyed reading and listening text can be counted; what has no key is not", () => {
    const counted = new Set(labelledTexts.map(t => t.id)), NO_KEY = ["themes", "audio-visual", "librivox", "video-questions"];
    const left = banks.filter(b => !NO_KEY.includes(b.bank)).flatMap(b => Object.entries(b.units).filter(([id, raw]) => /^(reading|listening) /.test(raw) && !counted.has(id)).map(([id]) => id));
    expect(left).toEqual(["b1-diagnostic-v1-listening"]);                                                  // a script kept for a future recording: nobody hears it
    expect(new Set(labelledTexts.map(t => t.id)).size).toBe(labelledTexts.length);
  });
  it("names the harder kind from real answers and offers tasks of that kind that are not done yet and open", () => {
    let state = blankState();
    const asked = labelledTexts.filter(t => t.label.skill === "reading" && t.record.from === "questions");
    const met = [...asked.filter(t => t.label.genre === "opinion").slice(0, 5), ...asked.filter(t => t.label.genre === "notice" && !t.id.endsWith("-notice")).slice(0, 5)];
    for (const t of met) for (const id of (t.record.from === "questions" ? t.record.ids : [])) state = addDiagnostic(state, { skill: "reading", taskId: id, status: "scored", correct: t.label.genre === "notice", response: "x" });
    expect(kindsOf(state, "reading").harder).toBe("opinion");
    const next = nextOfKind(state, "reading", "opinion");
    expect(next).toHaveLength(3);
    for (const t of next) { expect(taskById(t.id)).toMatchObject({ skill: "reading" }); expect(met.map(m => m.id)).not.toContain(t.id); }
  });
});
