import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RUN_ORDER, backFrom, buildFormItems, examInstructions, inRunOrder, listeningPace, listeningSeconds, listeningStepAt, pageAt, partStarted, resolveExamRules, runChoices, runPages, simulationChoices, speakingWindows, validPracticeChoices,
  type ExamBank, type ExamForm, type ExamItem, type ExamSkill } from "../src/index.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../../learning/exercises/b1/exam-patterns/${f}`, import.meta.url), "utf8"));
const forms = (read("exam-sets-v1.json").blueprints as ExamForm[]).filter(f => f.id.startsWith("yki-full-"));
const sets = forms.map((f, i) => buildFormItems(f, read(`full-sets/set-${String(i + 1).padStart(2, "0")}.json`) as ExamBank));
const run = inRunOrder(sets[0]!), rules = resolveExamRules(null, runChoices({ reading: 60, writing: 55 }));

describe("a run like the test day (EXAM-PILLAR-01/04, YKI-FID-02)", () => {
  it("exam run: reading and writing first, then the two parts of the language studio; no task is lost, and a text or a recording stands on one page with all its questions", () => {
    expect(sets).toHaveLength(10);
    for (const items of sets) {
      const ordered = inRunOrder(items), pages = runPages(ordered);
      expect([...new Set(ordered.map(i => i.skill))]).toEqual([...RUN_ORDER]);
      expect(ordered.map(i => i.id).sort()).toEqual(items.map(i => i.id).sort());
      expect(pages.flatMap(p => p.items)).toEqual(ordered);
      for (const k of RUN_ORDER) {
        const own = pages.filter(p => p.skill === k);
        expect(own.map(p => [p.n, p.of])).toEqual(own.map((_, i) => [i + 1, own.length]));
        if (k !== "speaking") expect(new Set(own.map(p => p.sourceId)).size).toBe(own.length);
      }
      expect(RUN_ORDER.map(k => pages.filter(p => p.skill === k).length)).toEqual([5, 3, 6, 12]);
    }
    const pages = runPages(run);
    expect(pageAt(pages, 0)).toBe(pages[0]);
    expect(pageAt(pages, pages[1]!.first + 1)).toBe(pages[1]);
    expect(pageAt(pages, run.length - 1)).toBe(pages.at(-1));
  });

  it("exam run: the listening steps leave time to read and to finish, grow with the questions, and a recording already begun is not heard again from the start", () => {
    const q = (kind: ExamItem["kind"], prompt: string, options?: string[]) => ({ kind, prompt, options });
    expect(listeningPace([q("choice", "Mihin aikaan kokous alkaa?", ["Kello yksi", "Kello kaksi", "Kello kolme"])])).toEqual({ read: 15, between: 10, answer: 15 });
    const small = listeningPace([q("boolean", "Matti on kotona.")]), open = listeningPace([q("text", "Miksi Matti on kotona?"), q("text", "Mitä hän tekee illalla?")]);
    expect(open.answer).toBeGreaterThan(small.answer);                                              // writing takes longer than choosing
    for (const items of sets) for (const p of runPages(items.filter(i => i.skill === "listening"))) {
      const pace = listeningPace(p.items);
      expect(pace.read).toBeGreaterThanOrEqual(15); expect(pace.read).toBeLessThanOrEqual(90);
      expect(pace.answer).toBeGreaterThanOrEqual(5 * p.items.length); expect(pace.answer).toBeLessThanOrEqual(120);
    }
    expect([0, 1, 2].map(listeningStepAt)).toEqual(["read", "between", "answer"]);
    const listening = run.filter(i => i.skill === "listening");
    expect(listeningSeconds(listening, () => 100) - listeningSeconds(listening, () => null)).toBe(6 * 2 * 100);   // every recording twice
  });

  it("exam run: its rules are practice rules — twice each, no pause, back only inside reading and writing — and the older ready format stays as it was", () => {
    expect(validPracticeChoices(runChoices({ reading: 60, writing: 55 }))).toBe(true);
    expect(validPracticeChoices({ ...runChoices({}), likeExam: "yes" })).toBe(false);
    expect(rules).toMatchObject({ likeExam: true, playsAllowed: 2, sectionLock: true });
    expect(RUN_ORDER.map(k => backFrom(rules, k))).toEqual([true, true, false, false]);
    expect(rules.rules.every(r => r.status === "practice")).toBe(true);                              // nothing here is shown as confirmed for 2027
    const old = resolveExamRules(null, simulationChoices({ reading: 30 }));
    expect([old.likeExam, backFrom(old, "listening")]).toEqual([false, true]);
    expect(partStarted({ partClock: {} } as never, "reading")).toBe(false);
  });

  it("exam run: the Finnish instructions say how it runs — start each part, recordings begin by themselves, answers end at the time — and never tell to press what is not there", () => {
    const make = (...skills: ExamSkill[]) => examInstructions({ items: skills.length ? run.filter(i => skills.includes(i.skill)) : run, rules, minutes: 0, windows: speakingWindows(null) });
    const text = (i: ReturnType<typeof make>) => [...i.general, ...i.parts.flatMap(p => p.lines)].map(l => l.fi).join(" ");
    expect(make().parts.map(p => p.skill)).toEqual([...RUN_ORDER]);
    for (const part of ["Aloitat jokaisen osan itse.", "Äänite alkaa itsestään.", "Kuulet jokaisen äänitteen kaksi kertaa.", "Nauhoitus alkaa merkkiäänestä ja päättyy itsestään", "Vastausta ei voi nauhoittaa uudelleen.", "Tekstin kaikki kysymykset ovat samalla sivulla."]) expect(text(make())).toContain(part);
    for (const items of [make(), make("listening"), make("speaking"), make("reading"), make("writing", "speaking")]) {
      expect(text(items)).not.toMatch(/Käynnistä|Kokeessa ei ole aikarajaa/);
      for (const l of [...items.general, ...items.parts.flatMap(p => p.lines)]) { expect(l.fi).toMatch(/^[^\u0400-\u04FF]+[.]$/); expect(l.uk).toMatch(/^[\u0400-\u04FF].*[.]$/); }
    }
    expect(text(make("speaking"))).toContain("Et voi palata edellisiin tehtäviin.");
    expect(text(make("reading"))).toContain("Voit palata osan edellisille sivuille");
    expect(text(make("listening"))).not.toContain("Voit palata");
  });
});
