import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { advanceMatter, blankState, completeMatter, createMatter, dealFates, dealNode, dealNotes, dealPaths, EMPTY_MATTER_INPUT, matterDraft, matterOutcomes, matterProblems, matterResult, matterStep, plusLocalDays, replayMatter, restoreMatterDraft,
  type Matter, type MatterEvent, type MatterSession } from "../src/index.ts";

const bank = (JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/scenarios/matters-v1.json", import.meta.url), "utf8")) as { items: Matter[] }).items;
const m = bank[0]!, yes = { type: "LOOK", did: ["yes", "yes", "partly"] } as MatterEvent;
const key = (x: Matter) => ({ type: "READ", fits: x.read.fits, breaks: x.read.offers.filter(o => o.id !== x.read.fits).map(o => x.read.others.find(q => q.offer === o.id)!.breaks) }) as MatterEvent;
const talk = (x: Matter, n = 0): { events: MatterEvent[]; facts: MatterEvent } => {
  const p = dealPaths(x.talk)[n]!, steps = p.steps.map(s => ({ node: s.node.id, way: s.way }));
  return { events: [...p.steps.flatMap(s => [{ type: "SAID", asked: 0, text: "Joo." }, ...(s.node.ways.length > 1 ? [{ type: "WAY", way: s.way }] : [])] as MatterEvent[]), { type: "HEARD", asked: 0 }],
    facts: { type: "FACTS", answers: dealNotes(x.talk, steps, p.end.id).map(a => a.note.answer_fi), fates: dealFates(x.talk, steps) } };
};
const all = (x: Matter, n = 0, way: "aloud" | "written" = "written"): MatterEvent[] => { const t = talk(x, n); return [{ type: "BEGIN", way }, key(x), { type: "CONTINUE" }, { type: "VOICE", answers: x.voice.details.map(d => d.answer_fi) }, { type: "CONTINUE" },
  ...t.events, t.facts, { type: "CONTINUE" }, { type: "WRITE", text: "Hei Riitta, meitä onkin enemmän." }, { type: "CHOSE", way: 0 }, yes, { type: "REPLY", text: "Hei Mikko, kiitos viestistä." }, yes]; };
const run = (x: Matter, events: MatterEvent[], mode: "discover" | "check" = "discover"): MatterSession => events.reduce((s, e) => advanceMatter(s, x, e), createMatter(x, mode));

describe("«Справа на 20 хвилин» (task-based, information-gap-decisions, negotiation-repair-dialogues, IV-07)", () => {
  it("every matter of the bank holds together: one card for the offers and the talk, one offer that suits, one broken row for each other, keys that stand in the texts", () => {
    expect(bank.length).toBeGreaterThanOrEqual(4);
    for (const x of bank) expect(matterProblems(x), x.id).toEqual([]);
    expect(new Set(bank.map(x => x.place)).size).toBe(bank.length);
    const broken = structuredClone(m); broken.read.others[0]!.breaks = broken.read.others[1]!.breaks;
    expect(matterProblems(broken)).toContain("one offer suits, the two others break one row each");
    const other = structuredClone(m); other.talk.card = other.talk.card.slice(1);
    expect(matterProblems(other)).toContain("the talk has the same card");
  });

  it("the steps follow one another on every way through the talk, and nothing of the next step is there before the own answer", () => {
    for (const x of bank) for (let n = 0; n < dealPaths(x.talk).length; n++) {
      const s = run(x, all(x, n)), r = matterResult(s, x);
      expect([s.phase, r.read, r.voice], `${x.id} ${n}`).toEqual(["done", { right: 3, of: 3 }, { right: 2, of: 2 }]);
      expect([r.notes.right, r.card.right, r.did], `${x.id} ${n}`).toEqual([r.notes.of, x.card.length, { right: 4, of: 6 }]);
    }
    let s = createMatter(m, "discover");
    expect(() => advanceMatter(s, m, { type: "WRITE", text: "Hei, tämä on liian aikaisin." })).toThrow(/does not belong/);
    s = advanceMatter(s, m, { type: "BEGIN", way: "written" });
    s = advanceMatter(s, m, { type: "READ", fits: "b", breaks: ["food", "budget"] });
    expect(s.read!.right).toEqual([false, false, true]);                                             // «c» was turned down for the right reason
    expect(() => advanceMatter(s, m, key(m))).toThrow(/does not belong/);                            // the first answer stays
    expect([matterStep("read"), matterStep("facts"), matterStep("replyLook"), matterStep("done")]).toEqual([0, 2, 4, null]);
  });

  it("a miss in the voice message hears its place again and counts by its first answer; a message that was read is not counted as heard", () => {
    const start: MatterEvent[] = [{ type: "BEGIN", way: "aloud" }, key(m), { type: "CONTINUE" }];
    let s = run(m, [...start, { type: "VOICE", answers: [m.voice.details[0]!.answer_fi, "18"] }]);
    expect(s.phase).toBe("voiceAgain");
    s = advanceMatter(s, m, { type: "VOICE_AGAIN", answers: [null, "16"] });
    expect([s.phase, s.voice!.againRight, matterResult(s, m).voice]).toEqual(["voiceKey", [null, true], { right: 1, of: 2 }]);
    s = run(m, [...start, { type: "VOICE", answers: ["", ""], read: true }]);
    expect([s.phase, matterResult(s, m).voice]).toEqual(["voiceKey", { right: 0, of: 0 }]);
  });

  it("the way of the change is asked only after the own text; the text cannot be empty, and what is said aloud keeps no text", () => {
    const before = all(m, 0, "aloud").slice(0, -5), s = run(m, before);
    expect(s.phase).toBe("write");
    expect(() => advanceMatter(s, m, { type: "WRITE", text: "Hei" })).toThrow(/few words/);
    expect(() => advanceMatter(s, m, { type: "CHOSE", way: 0 })).toThrow(/does not belong/);
    const done = run(m, all(m, 0, "aloud"));
    expect([done.reply, done.talk!.said.every(x => x.text === "")]).toEqual(["", true]);
    expect(() => run(m, [...all(m).slice(0, -2), { type: "REPLY", text: "" }])).toThrow(/few words/);
  });

  it("the record: read and heard once as first answers, own speech and texts ungraded; after seven days the matter is told from memory", () => {
    const day = new Date("2026-12-07T09:00:00"), s = run(m, all(m)), after = completeMatter(blankState(), s, m, day);
    expect(after.diagnostics.map(d => [d.taskId, d.skill, d.status, d.correct])).toEqual([
      ["mt-outing-offers", "reading", "scored", true], ["mt-outing-voice", "listening", "scored", true], ["mt-outing-1", "speaking", "ungraded", undefined],
      ["mt-outing-change", "writing", "ungraded", undefined], ["mt-outing-reply", "writing", "ungraded", undefined]]);
    expect(after.cards[m.id]!.due).toBe(plusLocalDays(day, 7));
    expect(matterOutcomes(m.id, after.attempts)).toEqual({ run: matterResult(s, m), told: null });
    const later = run(m, [{ type: "BEGIN", way: "aloud" }, { type: "TELL" }, yes], "check");
    const end = completeMatter(after, later, m, new Date("2026-12-14T09:00:00"));
    expect(end.diagnostics.at(-1)).toMatchObject({ taskId: "mt-outing-told", skill: "speaking", status: "ungraded" });
    expect(matterOutcomes(m.id, end.attempts).told).toEqual({ right: 2, of: 3 });
    expect(JSON.stringify(end)).not.toMatch(/B1|B2|YKI|taso/);                                      // no level is made of it
  });

  it("an unfinished matter comes back at the same place in every step; a changed or foreign draft is refused", () => {
    const events = all(m), state = blankState(), today = "2026-12-07" as const;
    for (let n = 1; n < events.length; n++) {
      const d = matterDraft(m, "discover", 0, events.slice(0, n), { ...EMPTY_MATTER_INPUT, text: "Hei Rii" });
      const back = restoreMatterDraft(JSON.parse(JSON.stringify(d)), m, state, today);
      expect(back?.session, `after ${n}`).toEqual(run(m, events.slice(0, n)));
      expect(back?.draft.input.text).toBe("Hei Rii");
    }
    expect(matterDraft(m, "discover", 0, events, EMPTY_MATTER_INPUT)).toBeNull();
    const d = matterDraft(m, "discover", 0, events.slice(0, 4), EMPTY_MATTER_INPUT)!;
    expect(restoreMatterDraft(d, bank[1]!, state, today)).toBeNull();
    expect(restoreMatterDraft({ ...d, reviews: 1 }, m, state, today)).toBeNull();
    expect(restoreMatterDraft({ ...d, input: { ...d.input, notes: ["18"] } }, m, state, today)?.draft.input.heard).toBeUndefined();   // a note never says that the message sounded
    expect(restoreMatterDraft({ ...d, input: { ...d.input, heard: true } }, m, state, today)?.draft.input.heard).toBe(true);
    expect(replayMatter(m, "discover", [...events.slice(0, 2), { type: "FACTS" }])).toBeNull();
    expect(dealNode(m.talk, "a")).toBeTruthy();
  });
});
