import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  admitExamForm, bankExampleAnswer, bankFamilyRows, bankModelAnswer, bankModelAnswers, buildFormItems, createSession, finishSession, formCoverage, formCoverageBlocks,
  inspectExamBank, scoreSession, writeAnswer, TOPIC_CHOICE_FI,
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
const DIR = "learning/exercises/b1/exam-patterns";
const file = read(`${DIR}/practice-forms-v2.json`);
const fullFiles = readdirSync(new URL(`${DIR}/full-sets/`, root)).sort().map((f: string) => read(`${DIR}/full-sets/${f}`));
const banks = [file, ...fullFiles] as ExamBank[];
const bank: ExamBank = { reading: banks.flatMap(b => b.reading), listening: banks.flatMap(b => b.listening), writing: banks.flatMap(b => b.writing), speaking: banks.flatMap(b => b.speaking) };
const forms = read(`${DIR}/exam-sets-v1.json`).blueprints as ExamForm[];
const minis = read("learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json").blueprints as { id: string; skill_blocks: { item_id: string; question_ids?: string[] }[] }[];
const mapping = [...(audit.family_mapping as FamilyMappingRow[]), ...bankFamilyRows(bank)];
const coverage = (f: ExamForm) => formCoverage({ ...f, skill_blocks: formCoverageBlocks(f, bank), claim: "practice_subset" }, taxonomy, mapping);
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const large = forms.find(f => f.id === "yki-large-all-families")!;
const middles = forms.filter(f => f.id.startsWith("yki-large-")), fulls = forms.filter(f => f.id.startsWith("yki-full-"));
const larges = [...middles, ...fulls];

describe("EXAM practice forms from the EXAM-only bank (TZ-EXAM-06/15, EXAM-PILLAR-02)", () => {
  it("exam bank: the stored bank and its forms have no structural defect; the file says it is practice, exam-only and synthetic-voiced", () => {
    expect(inspectExamBank(bank, forms, taxonomy)).toEqual([]);
    for (const f of [file, ...fullFiles]) {
      expect(f.not_official_yki).toBe(true);
      expect(f.exact_digital_format_verified).toBe(false);
      expect(f.audio.human).toBe(false);
      expect(f.audio.checked_by_ear).toBe(false);
    }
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

  it("exam coverage of the sets: families are derived from what an item is; all sets together cover the 13 task families; each large set alone covers 13 families, 9 topics and 6 functions; a full set covers the 13 families and says which topics it leaves out; a mini set stays a practice subset", () => {
    const rows = bankFamilyRows(bank);
    expect(rows.map(r => r.pattern_id).sort()).toEqual([...taxonomy.families].sort());
    expect([middles.length, fulls.length]).toEqual([3, 10]);
    for (const f of middles) {
      const big = coverage(f);
      expect(big.families.missing, f.id).toEqual([]);
      expect(big.topics.missing, f.id).toEqual([]);
      expect(big.functions.missing, f.id).toEqual([]);
      expect(big.complete, f.id).toBe(true);
      expect(admitExamForm({ ...f, skill_blocks: formCoverageBlocks(f, bank), claim: "full" }, taxonomy, mapping).ok, f.id).toBe(true);
    }
    const REPAIR = /et (?:kuule|saa selvää|tunne)|etkä (?:kuule|saa selvää|ymmärrä)|ymmärrät vain osan|kuulet vain/i;   // the person did not catch it: ask to repeat or explain (F06)
    for (const f of fulls) {
      const c = coverage(f);
      expect(c.families.missing, f.id).toEqual([]);
      expect(c.topics.present.length, f.id).toBeGreaterThanOrEqual(6);
      expect(c.functions.present, f.id).toEqual(expect.arrayContaining(["F01", "F02", "F03", "F04", "F05"]));
      const reactions = buildFormItems(f, bank).filter(i => i.skill === "speaking" && /Mitä sanot\?$/.test(i.prompt));
      expect(reactions, f.id).toHaveLength(5);
      expect(c.functions.present.includes("F06"), f.id).toBe(reactions.some(i => REPAIR.test(i.prompt)));
    }
    const ten = fulls.map(coverage);
    expect(new Set(ten.flatMap(c => c.topics.present)).size).toBe(9);
    expect(new Set(ten.flatMap(c => c.functions.present)).size).toBe(6);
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
    expect(bankIds.every(id => /^(ex[234]|full\d\d)-/.test(id))).toBe(true);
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

  it("a full set as the practice test is built: 33 reading questions on eight texts, 28 on six recordings, three writing tasks, a telling, two conversations of six turns, five situations and an opinion; the partner is heard and never read, a situation is read and heard; an opinion offers two topics with a possible answer for each (EXAM-PILLAR-02, TZ-EXAM-06)", () => {
    for (const f of fulls) {
      const items = buildFormItems(f, bank), of = (k: string) => items.filter(i => i.skill === k), sources = (k: string) => new Set(of(k).map(i => i.sourceId)).size;
      expect([of("reading").length, of("listening").length, sources("reading"), sources("listening"), of("writing").length], f.id).toEqual([33, 28, 8, 6, 3]);
      expect(of("speaking").map(i => i.taskKind), f.id).toEqual(["narrative", ...Array(12).fill("dialogue"), ...Array(5).fill("situations"), "opinion"]);
      expect(new Set(of("speaking").filter(i => i.taskKind === "dialogue").map(i => i.sourceId)).size, f.id).toBe(2);
      for (const i of of("speaking")) {
        expect(Boolean(i.line), i.id).toBe(i.taskKind === "dialogue");
        expect(Boolean(i.said), i.id).toBe(i.taskKind === "situations");
        if (i.line) { expect(i.prompt, i.id).not.toContain(i.line.text_fi); expect(i.passage).not.toContain(i.line.text_fi); expect(i.line.seconds).toBeGreaterThan(0); expect(i.line.origin).toBe("synthetic"); }
        if (i.said) { expect(i.said.seconds, i.id).toBeGreaterThan(0); expect(i.said.origin).toBe("synthetic"); }
        // the answer times seen in the practice test: 10–25 s for a turn of a conversation, 20–30 s for a situation
        if (i.taskKind === "dialogue") expect([10, 15, 20, 25], i.id).toContain(i.answerSeconds);
        else if (i.taskKind === "situations") expect([20, 25, 30], i.id).toContain(i.answerSeconds);
        else expect(i.answerSeconds, i.id).toBeUndefined();
      }
      const opinions = [of("writing").at(-1)!, of("speaking").at(-1)!];
      for (const i of [...of("writing"), ...of("speaking")]) {
        const two = opinions.includes(i);
        expect(Boolean(i.twoTopics), i.id).toBe(two);
        expect(bankModelAnswers(bank, i.id), i.id).toHaveLength(two ? 2 : 1);
        if (two) { expect(i.prompt.startsWith(TOPIC_CHOICE_FI[i.skill as "writing" | "speaking"]), i.id).toBe(true); expect(i.prompt, i.id).toMatch(/\n\nA\. [\s\S]+\n\nB\. /); }
        expect(bankModelAnswer(bank, i.id), i.id).toBe(bankModelAnswers(bank, i.id)[0]);
      }
      // the reading part opens with the short everyday texts and its three kinds of question are all there
      expect(of("reading").slice(0, 5).map(i => i.kind), f.id).toEqual(["boolean", "boolean", "boolean", "text", "text"]);                 // a notice with two statements, a message with a statement and a question, an advertisement with a question
    }
    expect(bankModelAnswer(bank, "ex2-w-muovikassit")).toBeNull();                        // the older bank has none, and none is made up
    expect(bankModelAnswer(bank, buildFormItems(fulls[0]!, bank)[0]!.id)).toBeNull();     // a question has a key, not a model answer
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
    const talk = (b: ExamBank) => b.speaking.find(s => s.turns?.[0]?.line_fi)!;
    expect(broken(b => { delete talk(b).turns![2]!.line_fi; delete talk(b).turns![2]!.path; })).toContain("every turn of a conversation or of a set of situations is heard, or none");
    expect(broken(b => { delete talk(b).turns![0]!.path; })).toContain("needs its words and its recording");
    expect(broken(b => { talk(b).turns![1]!.duration_seconds = 0; })).toContain("no measured length");
    // what the practice test added: a second topic only for an opinion and never the same one; a situation heard in its own words; an answer time a person can use
    const opinion = (b: ExamBank) => b.speaking.find(x => x.alternative)!, essay = (b: ExamBank) => b.writing.find(x => x.alternative)!;
    expect(broken(b => { opinion(b).alternative!.prompt_fi = opinion(b).prompt_fi; })).toContain("a second topic belongs to an opinion task");
    expect(broken(b => { essay(b).alternative!.prompt_fi = " "; })).toContain("a second topic belongs to an opinion task");
    expect(broken(b => { b.writing.find(x => x.kind !== "opinion")!.alternative = { prompt_fi: "Kirjoita jostain muusta." }; })).toContain("a second topic belongs to an opinion task");
    const said = (b: ExamBank) => b.speaking.find(x => x.kind === "situations" && x.turns?.[0]?.path)!;
    expect(broken(b => { said(b).turns![0]!.line_fi = "Hei!"; })).toContain("a situation is heard in its own words");
    expect(broken(b => { delete said(b).turns![3]!.path; })).toContain("every turn of a conversation or of a set of situations is heard, or none");
    expect(broken(b => { said(b).turns![1]!.answer_seconds = 300; })).toContain("answer time out of ra");
    expect(broken(b => { talk(b).turns![1]!.answer_seconds = 12.5; })).toContain("answer time out of ra");
    expect(broken(b => { b.listening.at(-1)!.speakers!.pop(); })).toContain("every segment needs its speaker");
    expect(broken(b => { b.reading[1]!.questions[0]!.id = b.reading[0]!.questions[0]!.id; })).toContain("id used twice");
  });
});
