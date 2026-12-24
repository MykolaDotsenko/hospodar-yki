import { describe, expect, it } from "vitest";
import { addDiagnostic, advanceTwice, blankState, completeTwice, createTwice, plusLocalDays, twiceOf, type TwiceClaim, type TwiceItem, type TwiceListen, type TwiceSet } from "@hospodar/domain";
import { examBank, examBlueprints } from "./exam.ts";
import { heardTwice, TWICE_KIND, twiceAll, twiceLesson, twiceMet, twiceNext, twicePlace, twiceRecording, twiceSets } from "./listenTwice.ts";
import { earOffer } from "./nextByEar.ts";
import { places } from "./places.ts";
import { showsDraft } from "./release.ts";

const both = (s: TwiceSet): TwiceListen[] => [s.listen, s.delayed_check.listen];
const all = twiceAll.flatMap(both), claims = all.flatMap(l => l.items.filter((i): i is TwiceClaim => i.kind === "claim").map(i => ({ l, i })));
const words = (s: string) => s.toLocaleLowerCase("fi").match(/[\p{L}\p{N}]+/gu) ?? [];
const done = (state: ReturnType<typeof blankState>, s: TwiceSet, mode: "discover" | "check", at: Date) => {
  const l = twiceOf(s, mode), answers = l.items.map(i => i.kind === "claim" ? i.holds : "x");
  const run = [{ type: "FIRST" as const, answers, unsure: [] }, { type: "SECOND" as const, answers }, { type: "LOOK" as const, looks: l.items.map(i => i.kind === "open" ? "yes" as const : null) }]
    .reduce((x, e) => advanceTwice(x, s, e), createTwice(s, mode));
  return completeTwice(state, run, s, at);
};

describe("«Послухати двічі» in the app (yki-constructive-alignment, evidence-guided-listening; QL-07)", () => {
  it("twelve proofread sets of real voices, six stories and six conversations, 24 different recordings, each in a life theme", () => {
    expect(twiceSets.length).toBe(twiceAll.length);
    for (const k of Object.keys(TWICE_KIND)) expect(twiceSets.filter(s => s.kind === k), k).toHaveLength(6);
    expect(new Set(all.map(l => l.lesson)).size).toBe(24);
    for (const s of twiceSets) { expect(showsDraft(s.id), s.id).toBe(false); expect(places.some(p => p.id === s.place), s.id).toBe(true); }
    for (const s of twiceSets) for (const l of both(s)) expect(twiceLesson(l)!.narrators_type, l.id).toMatch(/^human/);
  });

  it("a passage is short enough to be heard twice, begins and ends with a whole line, and has explained words and a credit", () => {
    for (const l of all) {
      const r = twiceRecording(l), seconds = r.span[1] - r.span[0];
      expect(seconds, l.id).toBeGreaterThanOrEqual(30); expect(seconds, l.id).toBeLessThanOrEqual(120);
      if (l.span) { expect(r.lines[0]!.from, l.id).toBeCloseTo(l.span[0], 1); expect(r.lines.at(-1)!.to, l.id).toBeCloseTo(l.span[1], 1); }
      expect(r.glosses?.length ?? 0, l.id).toBeGreaterThan(0);
      expect(r.credit?.licence, l.id).toMatch(/^CC BY/);
      expect(r.src, l.id).toMatch(/\.mp3/);
    }
  });

  it("the questions follow the recording, and each has its place in it", () => {
    for (const l of all) {
      const { text, span } = twiceRecording(l), at = l.items.map(i => text.indexOf(i.evidence_fi));
      expect(at.every(x => x >= 0), l.id).toBe(true);
      expect([...at].sort((a, b) => a - b), l.id).toEqual(at);
      for (const i of l.items) { const p = twicePlace(l, i.evidence_fi)!; expect(p[0], i.fi).toBeGreaterThanOrEqual(span[0] - .01); expect(p[1], i.fi).toBeLessThanOrEqual(span[1] + .01); }
    }
  });

  it("nothing gives a statement away: true and false are about even, neither is longer, and a true one does not copy the recording", () => {
    const yes = claims.filter(c => c.i.holds), no = claims.filter(c => !c.i.holds), mean = (x: typeof claims) => x.reduce((n, c) => n + words(c.i.fi).length, 0) / x.length;
    expect(yes.length / claims.length).toBeGreaterThan(.4); expect(yes.length / claims.length).toBeLessThan(.6);
    expect(Math.abs(mean(yes) - mean(no))).toBeLessThan(1);
    for (const c of yes) {
      const said = ` ${words(twiceRecording(c.l).text).join(" ")} `, w = words(c.i.fi);
      expect(said.includes(` ${w.join(" ")} `), c.i.fi).toBe(false);
      for (let k = 0; k + 5 <= w.length; k++) expect(said.includes(` ${w.slice(k, k + 5).join(" ")} `), c.i.fi).toBe(false);
    }
    // Words like «vain», «aina» or «kaikki» must not mark the false ones.
    const strong = (c: (typeof claims)[number]) => /(?<!\p{L})(vain|aina|kaikki|kukaan|koskaan|pelkkää|aivan)(?!\p{L})/iu.test(c.i.fi);
    expect(no.filter(strong).length).toBeLessThanOrEqual(no.length * .2);
  });

  it("no question repeats one of the recording's own lesson or of a rehearsal, and none answers another", () => {
    const exams = JSON.stringify([examBlueprints, examBank]);
    for (const l of all) {
      const old = twiceLesson(l)!.questions.map(q => words(q.prompt_fi).join(" "));
      for (const i of l.items) { expect(old, i.fi).not.toContain(words(i.fi).join(" ")); expect(exams, i.fi).not.toContain(i.fi); }
      for (const o of l.items) if (o.kind === "open") {
        const answer = words(o.answer_fi).join(" ");
        for (const x of l.items as TwiceItem[]) if (x !== o) expect(` ${words(x.fi).join(" ")} `.includes(` ${answer} `), `${x.fi} tells ${o.answer_fi}`).toBe(false);
      }
    }
  });

  it("a recording known from its lesson makes the run a repeat, and a recording heard here makes its lesson one (LE-01); the next one by ear is still unheard", () => {
    const set = twiceSets[0]!, lesson = twiceLesson(set.listen)!, day = new Date("2026-12-07T09:00:00"), blank = blankState();
    expect(twiceMet(blank, set, "discover")).toBe(false);
    expect(twiceMet(addDiagnostic(blank, { skill: "listening", taskId: lesson.questions[0]!.id, status: "scored", correct: true }), set, "discover")).toBe(true);
    const one = done(blank, set, "discover", day);
    expect([heardTwice(blank, lesson.id), heardTwice(one, lesson.id), heardTwice(one, set.delayed_check.listen.lesson)]).toEqual([false, true, false]);
    expect(heardTwice(done(one, set, "check", new Date("2026-12-14T09:00:00")), set.delayed_check.listen.lesson)).toBe(true);
    for (const p of places) expect(earOffer({ topic: p.id, level: set.level }, one)?.lesson.id).not.toBe(lesson.id);
    expect(twiceNext(blank)).toMatchObject({ set: { id: set.id }, due: false });
    expect(twiceNext(one, plusLocalDays(day, 7))).toMatchObject({ set: { id: set.id }, due: true });
  });
});
