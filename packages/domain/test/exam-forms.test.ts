import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  admitExamForm, bankExampleAnswer, bankFamilyRows, buildFormItems, createSession, finishSession, formCoverage, formCoverageBlocks,
  inspectExamBank, scoreSession, writeAnswer,
  type CoverageTaxonomy, type ExamBank, type ExamForm, type FamilyMappingRow,
} from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const patterns = read("research/yki/yki-official-patterns-v2.json");
const audit = read("research/yki/e03-construct-task-coverage-audit-2026-10.json");
const taxonomy: CoverageTaxonomy = {
  families: patterns.patterns.map((p: { id: string }) => p.id),
  topics: patterns.topic_taxonomy.map((t: { id: string }) => t.id),
  functions: patterns.communication_functions.map((f: { id: string }) => f.id),
};
const file = read("learning/exercises/b1/exam-patterns/practice-forms-v2.json");
const bank = file as ExamBank;
const forms = file.blueprints as ExamForm[];
const minis = read("learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json").blueprints as { id: string; skill_blocks: { item_id: string; question_ids?: string[] }[] }[];
const mapping = [...(audit.family_mapping as FamilyMappingRow[]), ...bankFamilyRows(bank)];
const coverage = (f: ExamForm) => formCoverage({ ...f, skill_blocks: formCoverageBlocks(f, bank), claim: "practice_subset" }, taxonomy, mapping);
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const large = forms.find(f => f.id === "yki-large-all-families")!;
const larges = forms.filter(f => f.id.startsWith("yki-large-"));

describe("EXAM practice forms from the EXAM-only bank (TZ-EXAM-06/15, EXAM-PILLAR-02)", () => {
  it("exam bank: the stored bank and its forms have no structural defect; the file says it is practice, exam-only and synthetic-voiced", () => {
    expect(inspectExamBank(bank, forms, taxonomy)).toEqual([]);
    expect(file.not_official_yki).toBe(true);
    expect(file.exact_digital_format_verified).toBe(false);
    expect(file.audio.human).toBe(false);
    expect(file.audio.checked_by_ear).toBe(false);
    expect(bank.listening.every(l => l.synthetic_audio === true)).toBe(true);
  });

  it("exam forms: parts stay contiguous in exam order; listening asks true/false and open questions too; a dialogue is one recorded turn per item under one source; no key is missing and none leaks into an open item", () => {
    for (const f of forms) {
      const items = buildFormItems(f, bank);
      const order = items.map(i => i.skill).filter((s, i, a) => i === 0 || a[i - 1] !== s);
      expect(order, f.id).toEqual(["reading", "listening", "writing", "speaking"]);
      for (const i of items) {
        if (i.kind === "choice") { expect(i.options).toHaveLength(3); expect([0, 1, 2]).toContain(i.correct); }
        if (i.kind === "boolean") { expect(i.options).toEqual(["Oikein", "Väärin"]); expect(["true", "false"]).toContain(i.correct); }
        if (i.kind === "text") { expect(i.correct, i.id).toBeUndefined(); expect(i.options, i.id).toBeUndefined(); }
        if (i.skill === "listening") { expect(i.audioPath).toMatch(/^assets\/audio\/exam\/b1\/.+\.ogg$/); expect(i.audioOrigin).toBe("synthetic"); expect(i.passage).toBeUndefined(); }
        if (i.skill === "reading") expect(i.passage).toBeTruthy();
      }
    }
    const items = buildFormItems(large, bank);
    expect(new Set(items.filter(i => i.skill === "listening").map(i => i.kind))).toEqual(new Set(["choice", "boolean", "text"]));
    const dialogue = items.filter(i => i.sourceId === "ex2-s-poytavaraus");
    expect(dialogue).toHaveLength(4);
    expect(new Set(dialogue.map(i => i.passage)).size).toBe(1);            // the situation stays in view at every turn
    expect(dialogue.every(i => i.prompt.startsWith("Työntekijä: "))).toBe(true);
    expect(items.filter(i => i.skill === "writing")).toHaveLength(3);
    expect(items.filter(i => i.sourceId === "ex2-s-ensimmainen-vuosi")).toHaveLength(1);
  });

  it("exam coverage of the sets: families are derived from what an item is; all sets together cover the 13 task families; each large set alone covers 13 families, 9 topics and 6 functions; a mini set stays a practice subset", () => {
    const rows = bankFamilyRows(bank);
    expect(rows.map(r => r.pattern_id).sort()).toEqual([...taxonomy.families].sort());
    expect(larges).toHaveLength(3);
    for (const f of larges) {
      const big = coverage(f);
      expect(big.families.missing, f.id).toEqual([]);
      expect(big.topics.missing, f.id).toEqual([]);
      expect(big.functions.missing, f.id).toEqual([]);
      expect(big.complete, f.id).toBe(true);
      expect(admitExamForm({ ...f, skill_blocks: formCoverageBlocks(f, bank), claim: "full" }, taxonomy, mapping).ok, f.id).toBe(true);
    }
    for (const f of forms.filter(x => !larges.includes(x))) {
      const c = coverage(f);
      expect(c.complete, f.id).toBe(false);
      expect(c.families.present, f.id).toEqual(expect.arrayContaining(["LISTENING_MCQ", "LISTENING_TF", "LISTENING_OPEN", "READING_MCQ", "READING_TF", "READING_OPEN"]));
      expect(admitExamForm({ ...f, skill_blocks: formCoverageBlocks(f, bank), claim: "full" }, taxonomy, mapping).ok, f.id).toBe(false);
    }
    const present = new Set([...forms.map(coverage), ...minis.map(m => formCoverage({ ...m, claim: "practice_subset" }, taxonomy, mapping))].flatMap(c => c.families.present));
    expect([...present].sort()).toEqual([...taxonomy.families].sort());
    // without the large sets the minis still reach every family: C–E bring listening true/false and open, a personal message, a narrative and a dialogue
    const minisOnly = new Set([...forms.filter(x => !larges.includes(x)).map(coverage), ...minis.map(m => formCoverage({ ...m, claim: "practice_subset" }, taxonomy, mapping))].flatMap(c => c.families.present));
    expect([...minisOnly].sort()).toEqual([...taxonomy.families].sort());
  });

  it("exam bank ids never meet the mini sets: an item is in exactly one form, and no id is shared with the sets built from LEARN-side files", () => {
    const used = forms.flatMap(f => f.skill_blocks.map(b => b.item_id));
    expect(new Set(used).size).toBe(used.length);
    const miniIds = new Set(minis.flatMap(m => m.skill_blocks.flatMap(b => [b.item_id, ...(b.question_ids ?? [])])));
    const bankIds = [...bank.reading, ...bank.listening].flatMap(u => [u.id, ...u.questions.map(q => q.id)])
      .concat(bank.writing.map(w => w.id), bank.speaking.flatMap(s => [s.id, ...(s.turns ?? []).map(t => t.id)]));
    expect(bankIds.every(id => /^ex[234]-/.test(id))).toBe(true);
    expect(bankIds.filter(id => miniIds.has(id))).toEqual([]);
  });

  it("no button is a safe guess in the bank: the place of the key is spread over the three options, and the longest option is the key no more often than half the time (EXAM-09, QL-07)", () => {
    for (const f of forms) {
      const choices = buildFormItems(f, bank).filter(i => i.kind === "choice");
      const longest = choices.filter(i => { const n = i.options!.map(o => o.length), k = n[Number(i.correct)]!; return n.every((x, j) => j === Number(i.correct) || x < k); });
      expect(longest.length, `${f.id}: the key is the longest option`).toBeLessThanOrEqual(choices.length / 2);
      if (!larges.includes(f)) continue;                                              // four questions of a mini set are too few to spread
      for (const place of [0, 1, 2]) expect(choices.filter(i => Number(i.correct) === place).length, `${f.id}: key in place ${place}`).toBeGreaterThanOrEqual(2);
      const tf = buildFormItems(f, bank).filter(i => i.kind === "boolean");
      for (const v of ["true", "false"]) expect(tf.filter(i => i.correct === v).length, `${f.id}: ${v}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("open listening and reading answers are never scored; the example answer exists only for open questions", () => {
    const items = buildFormItems(large, bank);
    const open = items.find(i => i.skill === "listening" && i.kind === "text")!;
    const choice = items.find(i => i.skill === "listening" && i.kind === "choice")!;
    let s = createSession(large.id, 0, new Date("2026-12-21T10:00:00Z"), "s-forms");
    s = writeAnswer(s, open.id, "Varttia vaille kaksi.");
    s = writeAnswer(s, choice.id, String(choice.correct));
    const r = scoreSession(items, finishSession(s));
    expect(r.details.find(d => d.id === open.id)!.status).toBe("ungraded");
    expect(r.details.find(d => d.id === choice.id)!.status).toBe("correct");
    expect(r.bySkill.listening).toMatchObject({ correct: 1, objective: 1, ungraded: 1 });
    expect(r.officialGrade).toBeNull();
    expect(bankExampleAnswer(bank, open.id)).toBeTruthy();
    expect(bankExampleAnswer(bank, choice.id)).toBeNull();
    expect(bankExampleAnswer(bank, "ex2-w-muovikassit")).toBeNull();
  });

  it("inspectExamBank refuses what would mislead an attempt: a key outside its options, a repeated option, an open question without an example, an item in two forms, an unused item, a form without a skill, an unknown topic", () => {
    const broken = (edit: (b: ExamBank, f: ExamForm[]) => void) => { const b = clone(bank), f = clone(forms); edit(b, f); return inspectExamBank(b, f, taxonomy).join(" | "); };
    const choice = (b: ExamBank) => b.reading[0]!.questions.find(q => q.type === "single_choice")!;
    expect(broken(b => { choice(b).correct_index = 3; })).toContain("key outside the options");
    expect(broken(b => { const q = choice(b); q.options_fi![1] = q.options_fi![0]!; })).toContain("repeated option");
    expect(broken(b => { delete b.listening[0]!.questions.find(q => q.type === "open")!.model_answer_fi; })).toContain("needs an example answer");
    expect(broken(b => { delete (b.listening[0]!.questions.find(q => q.type === "true_false") as { answer?: boolean }).answer; })).toContain("boolean key");
    expect(broken((_b, f) => { f[0]!.skill_blocks.push({ ...f[1]!.skill_blocks[0]! }); })).toContain("used by");
    expect(broken((_b, f) => { f[0]!.skill_blocks = f[0]!.skill_blocks.filter(x => x.skill !== "speaking"); })).toMatch(/has no speaking block.*in the bank but in no form/);
    expect(broken((_b, f) => { f[0]!.topic_ids = ["T99"]; })).toContain("topics missing or unknown");
    expect(broken(b => { b.speaking.find(s => s.kind === "dialogue")!.turns = []; })).toContain("needs at least three turns");
    expect(broken(b => { b.listening[0]!.segments_fi = []; })).toContain("no script");
    expect(broken(b => { b.reading[1]!.questions[0]!.id = b.reading[0]!.questions[0]!.id; })).toContain("id used twice");
  });
});
