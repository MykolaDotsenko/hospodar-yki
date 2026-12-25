import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildFormItems, examInstructions, instructionsDuring, partSizeFi, partSizeUk, resolveExamRules, speakingWindows, type ExamBank, type ExamForm, type ExamInstructions, type ExamItem, type ExamRules, type ExamSkill, type PracticeChoices } from "../src/index.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../../learning/exercises/b1/exam-patterns/${f}`, import.meta.url), "utf8"));
const forms = read("exam-sets-v1.json").blueprints as ExamForm[];
const items = buildFormItems(forms.find(f => f.id === "yki-large-3")!, read("practice-forms-v2.json") as ExamBank);
const fullItems = buildFormItems(forms.find(f => f.id === "yki-full-01")!, read("full-sets/set-01.json") as ExamBank);
const choices: PracticeChoices = { plays: "unlimited", backAllowed: true, reviewScreen: false, sectionLock: false };
const make = (o: { items?: ExamItem[]; choices?: Partial<PracticeChoices>; rules?: Partial<ExamRules>; minutes?: number } = {}) => examInstructions({
  items: o.items ?? items, rules: { ...resolveExamRules(null, { ...choices, ...o.choices }), ...o.rules }, minutes: o.minutes ?? 0, windows: speakingWindows(null) });
const all = (i: ExamInstructions) => [...i.general, ...i.parts.flatMap(p => p.lines)];
const fi = (i: ExamInstructions, id: string) => all(i).find(l => l.id === id)?.fi;
const only = (...skills: ExamSkill[]) => items.filter(i => skills.includes(i.skill));

describe("Finnish instructions before a rehearsal (EXAM-05, EXAM-PILLAR-04)", () => {
  it("exam instructions: every sentence is Finnish with its Ukrainian meaning, the first says the exam is unofficial, and no task or answer is given away", () => {
    const sets = [make(), make({ minutes: 60, choices: { plays: 1, backAllowed: false, reviewScreen: true, sectionLock: true, partMinutes: { reading: 20 } } }), make({ rules: { pauseSeek: false, pasteAllowed: false, counter: "words" } })];
    for (const set of sets) {
      expect(set.general[0]!.fi).toContain("epävirallinen harjoituskoe");
      expect(new Set(all(set).map(l => l.id)).size).toBe(all(set).length);
      for (const l of all(set)) {
        expect(l.fi, l.id).toMatch(/^[^\u0400-\u04FF]+[.]$/);
        expect(l.uk, l.id).toMatch(/^[\u0400-\u04FF].*[.]$/);
      }
      const text = all(set).map(l => l.fi).join(" ");
      for (const i of items) for (const secret of [i.prompt, i.heading, ...(i.options ?? [])]) if (secret && !["Oikein", "Väärin"].includes(secret)) expect(text).not.toContain(secret);
    }
  });

  it("exam instructions: the size and the parts are those of this attempt, in its order; a subtest names one part", () => {
    const full = make();
    expect(full.parts.map(p => p.skill)).toEqual(["reading", "listening", "writing", "speaking"]);
    expect(fi(full, "size")).toBe(`Kokeessa on neljä osaa ja yhteensä ${items.length} tehtävää.`);
    expect(full.parts.reduce((n, p) => n + p.tasks, 0)).toBe(items.length);
    const sub = make({ items: only("writing") }), n = only("writing").length;
    expect(sub.parts.map(p => p.skill)).toEqual(["writing"]);
    expect(fi(sub, "size")).toBe(`Kokeessa on yksi osa ja ${n} tehtävää.`);
    expect(partSizeFi(sub.parts[0]!)).toBe(`${n} tehtävää`);
    expect(fi(make({ items: only("speaking").slice(0, 1) }), "size")).toBe("Kokeessa on yksi osa ja yksi tehtävä.");
    expect(() => make({ items: [] })).toThrow();
  });

  it("exam instructions: time, moving back, listening and the end follow the rules the attempt really runs by", () => {
    const free = make();
    expect([fi(free, "no-time"), fi(free, "time") ?? fi(free, "time-end"), fi(free, "part-time"), fi(free, "pause"), fi(free, "review")]).toEqual(["Kokeessa ei ole aikarajaa.", undefined, undefined, undefined, undefined]);
    expect(fi(free, "back")).toBe("Voit palata edellisiin tehtäviin ja muuttaa vastauksiasi.");
    expect(fi(free, "listening-plays")).toContain("niin monta kertaa kuin haluat");
    expect(fi(free, "listening-pause")).toBeUndefined();

    const strict = make({ minutes: 60, choices: { plays: 1, backAllowed: false, reviewScreen: true, partMinutes: { reading: 20 } } });
    expect(fi(strict, "time")).toContain("Aikaa on 60 minuuttia");
    expect(fi(strict, "time-end")).toBe("Kun aika päättyy, vastauksia ei voi enää muuttaa.");
    const during = instructionsDuring(strict, "listening").map(l => l.id);            // inside a part: its own first, nothing that is over
    expect(during[0]).toBe("listening-what");
    expect(during).toEqual(expect.arrayContaining(["time-end", "back", "save"]));
    expect(during.filter(id => ["unofficial", "size", "time", "no-time", "reading-what"].includes(id))).toEqual([]);
    expect(fi(strict, "no-time")).toBeUndefined();
    expect(fi(strict, "part-time")).toContain("osa sulkeutuu");
    expect(fi(strict, "pause")).toBeDefined();                                       // the clock really runs on while away
    expect(fi(strict, "back")).toBe("Et voi palata edellisiin tehtäviin.");
    expect(fi(strict, "review")).toBeDefined();
    expect(fi(strict, "listening-plays")).toContain("vain yhden kerran");
    expect(fi(strict, "listening-pause")).toContain("et voi kelata");
    expect(strict.parts.map(partSizeFi)[0]).toMatch(/ · 20 minuuttia$/);
    expect(strict.parts.map(partSizeUk)[0]).toMatch(/ · 20 хвилин$/);

    expect(fi(make({ choices: { sectionLock: true } }), "back")).toContain("et voi enää palata edelliseen osaan");
    expect(fi(make({ items: only("reading"), choices: { sectionLock: true } }), "back")).toBe("Voit palata edellisiin tehtäviin ja muuttaa vastauksiasi.");
    expect(fi(make({ choices: { partMinutes: { reading: 20 } }, rules: { onExpiry: "submit" } }), "part-time")).toContain("koko koe päättyy");
    expect(fi(make({ items: only("reading"), choices: { partMinutes: { reading: 20 } } }), "part-time")).toContain("vastauksia ei voi enää muuttaa");
    expect(fi(make({ items: only("reading"), choices: { partMinutes: { writing: 20 } } }), "part-time")).toBeUndefined();   // a time of a part not in this attempt
  });

  it("exam instructions: a part explains only the ways of answering it has, and nothing unmarked is promised a mark", () => {
    const reading = only("reading"), choice = reading.filter(i => i.kind === "choice");
    const ids = (i: ExamInstructions) => i.parts[0]!.lines.map(l => l.id);
    expect(ids(make({ items: choice }))).toEqual(["reading-what", "reading-choice", "reading-clear"]);                  // a choice can be taken back, and the part says how
    expect(ids(make({ items: reading }))).toEqual(["reading-what", ...(["choice", "boolean", "clear", "text"] as const).filter(k => k === "clear" || reading.some(i => i.kind === k)).map(k => `reading-${k === "text" ? "open" : k}`)]);
    expect(ids(make({ items: reading.filter(i => i.kind === "text") }))).not.toContain("reading-clear");
    expect(fi(make({ items: choice }), "results")).toBe("Oikeat vastaukset näet vasta kokeen jälkeen.");
    expect(fi(make({ items: only("speaking") }), "results")).toBe("Ohjelma ei arvioi puhumista.");
    expect(fi(make(), "results")).toBe("Oikeat vastaukset näet vasta kokeen jälkeen. Ohjelma ei arvioi kirjoittamista eikä puhumista.");
    expect(fi(make({ rules: { spellcheck: true } }), "writing-spellcheck")).toBeUndefined();
    expect(fi(make({ rules: { counter: "words" } }), "writing-counter")).toContain("montako sanaa");
    expect(fi(make({ items: only("speaking").map(({ taskKind: _, ...i }) => i) }), "speaking-timed")).toContain("30 sekuntia aikaa valmistautua");
    // tasks of a known kind have their own times, shown with each task; a heard partner is announced only where there is one
    expect(fi(make(), "speaking-timed")).not.toMatch(/\d/);
    expect(fi(make(), "speaking-heard")).toBeUndefined();
    expect(fi(make({ items: fullItems }), "speaking-heard")).toContain("Keskustelussa kuulet");
  });
});
