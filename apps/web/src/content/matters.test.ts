import { describe, expect, it } from "vitest";
import { advanceMatter, blankState, completeMatter, createMatter, dealFates, dealNotes, dealPaths, plusLocalDays, sentenceOf, type Matter, type MatterEvent } from "@hospodar/domain";
import { dealLine } from "./dealAudio.ts";
import { dealsAll } from "./deals.ts";
import { dialogues } from "./dialogues.ts";
import { examBank, examBlueprints } from "./exam.ts";
import { matterNext, matters, mattersAll, matterVoice } from "./matters.ts";
import { places } from "./places.ts";
import { showsDraft } from "./release.ts";

const run = (m: Matter) => {
  const p = dealPaths(m.talk)[0]!, steps = p.steps.map(x => ({ node: x.node.id, way: x.way })), look: MatterEvent = { type: "LOOK", did: ["yes", "yes", "yes"] };
  const events: MatterEvent[] = [{ type: "BEGIN", way: "written" }, { type: "READ", fits: m.read.fits, breaks: m.read.offers.filter(o => o.id !== m.read.fits).map(o => m.read.others.find(q => q.offer === o.id)!.breaks) }, { type: "CONTINUE" },
    { type: "VOICE", answers: m.voice.details.map(d => d.answer_fi) }, { type: "CONTINUE" }, ...p.steps.flatMap(x => [{ type: "SAID", asked: 0, text: "Joo." }, ...(x.node.ways.length > 1 ? [{ type: "WAY", way: x.way }] : [])] as MatterEvent[]), { type: "HEARD", asked: 0 },
    { type: "FACTS", answers: dealNotes(m.talk, steps, p.end.id).map(n => n.note.answer_fi), fates: dealFates(m.talk, steps) }, { type: "CONTINUE" }, { type: "WRITE", text: "Hei, suunnitelma muuttui." }, { type: "CHOSE", way: 0 }, look, { type: "REPLY", text: "Hei, kiitos viestistä." }, look];
  return events.reduce((s, e) => advanceMatter(s, m, e), createMatter(m, "discover"));
};

describe("«Справа на 20 хвилин» in the app (IV-07, task-based)", () => {
  it("every matter is proofread, stands in its place under speaking, and is neither a rehearsal nor another talk of the app", () => {
    expect(matters.length).toBe(mattersAll.length);
    const elsewhere = [JSON.stringify([examBlueprints, examBank]), JSON.stringify(dialogues), JSON.stringify(dealsAll)];
    for (const m of matters) {
      expect(showsDraft(m.id), m.id).toBe(false);
      const q = places.find(p => p.id === m.place)!.quests.find(x => x.itemId === m.id);
      expect([q?.view, q?.part], m.id).toEqual(["matters", "speaking"]);
      const own = [m.voice.text_fi, m.change.text_fi, m.switch.text_fi, ...m.read.offers.map(o => o.text_fi), ...[...m.talk.nodes, ...m.talk.ends].map(n => n.partner_fi)].filter(t => t.split(" ").length > 5);
      for (const t of own) for (const other of elsewhere) expect(other, t).not.toContain(JSON.stringify(t).slice(1, -1));
      expect(`${m.title_uk} ${m.role_uk} ${m.goal_uk}`, m.id).not.toMatch(/театр|ресторан|столик|пральн|ключ|кемпінг|ветеринар|автошкол|музе|дитяч\S* сад/i);
    }
  });

  it("every one of the nine places has a matter of its own, and on every way through its talk the learner decides at least twice (task-based, LEARN-10)", () => {
    expect([...new Set(matters.map(m => m.place))].sort()).toEqual(places.map(p => p.id).sort());
    expect(new Set(matters.map(m => m.title_uk)).size).toBe(matters.length);
    for (const m of matters) for (const p of dealPaths(m.talk)) expect(p.steps.filter(s => s.node.ways.length > 1).length, m.id).toBeGreaterThanOrEqual(2);
  });

  it("the message and every line of the talk have their recording, and each exact thing of the message is found at its own sentence", () => {
    for (const m of matters) {
      const v = matterVoice(m);
      expect(v?.src, m.id).toBeTruthy();
      for (const d of m.voice.details) { const at = v.sentences[sentenceOf(m.voice, d.evidence_fi)]!; expect(at[1] - at[0], `${m.id} ${d.prompt_fi}`).toBeGreaterThan(0.5); expect(at[1]).toBeLessThanOrEqual(v.seconds + 0.1); }
      for (const l of [...m.talk.nodes, ...m.talk.ends]) expect(dealLine(m.talk, l.id)?.src, `${m.id} ${l.id}`).toBeTruthy();
    }
  });

  it("beside the dialogues stands one matter: one to be told today first, else the next new one, else nothing", () => {
    const day = new Date("2026-12-07T09:00:00");
    let state = blankState();
    expect(matterNext(state, "2026-12-07")).toEqual({ set: matters[0], due: false });
    state = completeMatter(state, run(matters[0]!), matters[0]!, day);
    expect(matterNext(state, "2026-12-08")).toEqual({ set: matters[1], due: false });
    expect(matterNext(state, plusLocalDays(day, 7))).toEqual({ set: matters[0], due: true });
    for (const m of matters.slice(1)) state = completeMatter(state, run(m), m, day);
    expect(matterNext(state, "2026-12-08")).toBeNull();
  });
});
