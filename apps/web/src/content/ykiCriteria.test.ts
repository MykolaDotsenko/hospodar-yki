import { describe, expect, it } from "vitest";
import { FLOW_RELATIONS } from "./ownFlow.ts";
import { linkAll } from "./linkIdeas.ts";
import { YKI_CRITERIA } from "./ykiCriteria.ts";

describe("the learner's own look by the published criteria (R4-01, R4-02)", () => {
  it("writing and speaking have questions of their own, the task first, and each says what both levels expect", () => {
    const { writing, speaking } = YKI_CRITERIA, ids = (m: typeof writing) => m.points.map(p => p.id);
    expect(ids(writing)).toEqual(["task", "linked", "reader", "words", "forms"]);
    expect(ids(speaking)).toEqual(["task", "linked", "fluent", "listener", "words", "sound", "forms"]);
    for (const m of [writing, speaking]) {
      expect(m.source).toMatch(/^https:\/\/www\.oph\.fi\/.+_arviointikriteerit\.pdf$/);
      for (const p of m.points) {
        expect(p.three_uk, p.id).not.toBe(p.four_uk);
        for (const t of [p.ask_uk, p.three_uk, p.four_uk, p.no_uk]) expect(t.length, `${p.id}: ${t}`).toBeGreaterThan(20);
        expect(`${p.ask_uk} ${p.no_uk}`, p.id).not.toMatch(/рівень|рівн[іяю]|бал/i);       // the questions and the advice name no level
      }
    }
    expect(writing.points.map(p => p.ask_uk).filter(q => speaking.points.some(p => p.ask_uk === q))).toHaveLength(1);
  });
  it("every relation between two sentences has its words and an example that uses one of them, or says that nothing need change; its practice set exists", () => {
    for (const r of FLOW_RELATIONS) {
      if (r.example) expect(r.words_fi.some(w => r.example!.fi.toLowerCase().includes(w)), r.id).toBe(true); else expect(r.words_fi, r.id).toEqual([]);
      if (r.set) expect(linkAll.some(s => s.id === r.set), r.id).toBe(true);
    }
    expect(FLOW_RELATIONS.at(-1)!.tip_uk).toContain("нічого не змінюй");
  });
});
