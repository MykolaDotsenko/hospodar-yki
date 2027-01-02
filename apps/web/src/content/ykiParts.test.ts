import { describe, expect, it } from "vitest";
import { pairOf, YKI_SKILLS } from "@hospodar/domain";
import audit from "../../../../research/yki/official-yki-deep-audit-v2.json";
import { examBlueprints, itemsFor } from "./exam.ts";
import { seriesItem } from "./reactionSeries.ts";
import { libraryTexts } from "./reading.ts";
import { taskById } from "./course.ts";
import { checkedOn, DAY_MARK, DAY_PAGE, dayBriefs, isPart, officialDays, partMark, partOfMark, partSteps, partTarget, PLAN_MARK, STEP_KINDS, ykiCitizen, ykiDay, ykiGeneral, ykiPart } from "./ykiParts.ts";

const examIds = new Set(examBlueprints.flatMap(b => itemsFor(b.id).map(i => i.id)));
describe("«Підготовка до YKI»: the four parts (yki-constructive-alignment, EXAM-PILLAR-04, LEARN-02)", () => {
  it("the exam days are exactly the dated OPH evidence: no day, part or registration date of our own", () => {
    const evidence = (audit as unknown as { calendar: { date: string; skills: string[]; registration_open: string; registration_close: string }[] }).calendar;
    expect(officialDays).toEqual(evidence.map(d => ({ date: d.date, parts: d.skills, registration_open: d.registration_open, registration_close: d.registration_close })));
    expect(officialDays.length).toBe(8);
    expect(checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("each part says in one line what it is and each exercise what the learner does; unhurried ones come first, then the clock, then level 4 (UIO-01, graduated-task-sequencing)", () => {
    for (const skill of YKI_SKILLS) {
      const text = ykiPart(skill)!;
      expect(text.glance_uk.length, skill).toBeLessThanOrEqual(110);
      for (const s of text.steps) { expect(s.do_uk, s.id).toMatch(/\.$/); expect(s.do_uk.length, s.id).toBeLessThanOrEqual(80); expect(s.do_uk, s.id).not.toBe(s.why_uk); }
      const rank = text.steps.map(s => s.level === 4 ? 2 : s.timed ? 1 : 0);
      expect(rank, skill).toEqual([...rank].sort());
    }
  });

  it("every part names confirmed facts with their source, what nobody knows, and at least three kinds of exercise that open", () => {
    expect(ykiGeneral).not.toBeNull();
    for (const skill of YKI_SKILLS) {
      const text = ykiPart(skill)!;
      expect(text.facts_uk.length, skill).toBeGreaterThanOrEqual(2);
      expect(text.watch_uk.length, skill).toBeGreaterThanOrEqual(2);
      expect(text.unknown_uk, skill).toMatch(/не (сказано|описано)/);
      for (const s of text.sources) expect(s.url).toMatch(/^https:\/\/(www\.oph\.fi|ykitesti\.solki\.jyu\.fi|jyx\.jyu\.fi)\//);
      expect(partSteps(skill).map(s => s.id), skill).toEqual(text.steps.map(s => s.id));          // each kind has tasks in this build
      expect(partSteps(skill).length, skill).toBeGreaterThanOrEqual(3);
      for (const step of partSteps(skill)) for (const t of step.tasks) {
        expect(examIds.has(t.id), `${t.id} is an exam item`).toBe(false);
        const to = partTarget(step.id, t.id);
        if (step.id === "series") expect(seriesItem(t.id)).toBeTruthy();
        else if (step.id === "library") expect(libraryTexts.some(x => x.id === t.id)).toBe(true);
        else expect(taskById(t.id), t.id).toMatchObject({ id: t.id, view: to.view });
      }
    }
    expect(new Set(YKI_SKILLS.flatMap(s => ykiPart(s)!.steps.map(x => x.id))).size).toBe(STEP_KINDS.length);     // none left over, none in two parts
  });

  it("the texts promise no level, score or result, and name a time only where they say it comes from the practice test", () => {
    const all = JSON.stringify([ykiGeneral, ykiDay, ykiCitizen, ...YKI_SKILLS.map(ykiPart)]);
    expect(all).not.toMatch(/гаранту|складеш|твій рівень|ти готов|прогноз/i);
    const strings: string[] = [];
    const walk = (v: unknown): void => { if (typeof v === "string") strings.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") Object.values(v).forEach(walk); };
    walk([ykiGeneral, ykiDay, ykiCitizen, ...YKI_SKILLS.map(ykiPart)]);
    const timed = strings.filter(x => /\d+\s*(хв|секунд)/i.test(x));
    expect(timed.length).toBeGreaterThanOrEqual(5);                                            // reading, listening (twice), writing, speaking
    for (const x of timed) expect(x, x).toMatch(/тренувальн(ому|ий|ого) тест/);
    for (const part of YKI_SKILLS.map(ykiPart)) expect(part!.sources.some(src => src.url === "https://www.oph.fi/fi/koulutus-ja-tutkinnot/ennen-yki-testia"), part!.id).toBe(true);
  });

  it("«День іспиту» is told from the official pages alone, dated, with what they do not say; its recordings are there", () => {
    const day = ykiDay!;
    expect(day.sections.map(x => x.id)).toEqual(["before", "bring", "rules", "after"]);
    for (const x of day.sections) expect(x.items_uk.length, x.id).toBeGreaterThanOrEqual(3);
    expect(day.checked_on >= checkedOn).toBe(true);
    for (const s of day.sources) expect(s.url).toMatch(/^https:\/\/(www\.oph\.fi|ykitesti\.solki\.jyu\.fi)\//);
    const bring = day.sections[1]!.items_uk.join(" ");
    for (const paper of ["passi", "henkilökortti", "oleskelulupakortti"]) expect(bring).toContain(paper);
    expect(bring).toMatch(/Водійські права[^.]*не підходять/);
    expect(day.unknown_uk).toMatch(/не сказано/);
    expect(dayBriefs?.id).toBe("br-examday");
    expect([partOfMark(DAY_MARK), isPart(DAY_PAGE)]).toEqual([null, false]);          // a page of its own, not a fifth part
  });

  it("for citizenship: the three pairs of the Migri page and no other, dated and sourced, with what the certificate does not replace", () => {
    const c = ykiCitizen!;
    expect(c.pairs.map(p => p.join("+")).sort()).toEqual(["listening+writing", "reading+speaking", "writing+speaking"]);
    for (const p of c.pairs) expect(p.some(s => s === "writing" || s === "speaking"), p.join()).toBe(true);
    expect(c.checked_on >= checkedOn).toBe(true);
    expect(c.sources[0]!.url).toMatch(/^https:\/\/migri\.fi\//);
    for (const s of c.sources) expect(s.url).toMatch(/^https:\/\/(migri\.fi|www\.oph\.fi)\//);
    expect(c.facts_uk.join(" ")).toMatch(/kansalaisuuskoe.*YKI його не замінює/);
    expect(c.unknown_uk).toMatch(/Вирішує Migri/);
    // Every official day with two parts is one of these pairs: the note beside it in the plan is never a guess.
    expect(officialDays.filter(d => d.parts.length === 2).map(d => [d.date, pairOf(c.pairs, d.parts) !== null])).toEqual([["2027-03-10", true], ["2027-05-12", true], ["2027-06-02", true]]);
  });

  it("the mark of a part leads back to it and to nothing else", () => {
    for (const s of YKI_SKILLS) expect(partOfMark(partMark(s))).toBe(s);
    for (const other of [null, "", "yki-", PLAN_MARK, "health-b1", "writing"]) expect(partOfMark(other)).toBeNull();
    expect([isPart("writing"), isPart("grammar"), isPart(null)]).toEqual([true, false, false]);
  });
});
