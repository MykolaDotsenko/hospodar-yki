import { describe, expect, it } from "vitest";
import { advanceListeners, blankState, completeListeners, createListeners, LISTENER_CHOICES, plusLocalDays, saysSina, saysTe, type ListenerEvent, type ListenerMatter, type ListenerSet } from "@hospodar/domain";
import manifest from "../../../../assets/audio/two-listeners/manifest.json";
import { examBank, examBlueprints } from "./exam.ts";
import { formChecksDue } from "./formChecks.ts";
import { places } from "./places.ts";
import { showsDraft } from "./release.ts";
import { listenerAudio, listenersAll, listenerSets, listenersNext, type ListenerVoice } from "./twoListeners.ts";
import { partSteps, partTarget } from "./ykiParts.ts";

const both = (s: ListenerSet): ListenerMatter[] => [s.main, s.delayed_check.matter];
const matters = listenerSets.flatMap(both);
const spoken = (m: ListenerMatter): [ListenerVoice, string][] => [["opens-a", m.a.opens_fi], ["opens-b", m.b.opens_fi], ["ask", m.ask.fi], ["model-a", m.models.a_fi], ["model-b", m.models.b_fi], ["model-ask", m.models.ask_fi]];
const run = (s: ListenerSet) => ([{ type: "SAY", aloud: true }, { type: "SAY", aloud: true }, { type: "REPLY", aloud: true, read: false }, { type: "LOOK", there: [true, true, true] }, { type: "SORT", to: s.main.lines.map(l => l.to) },
  { type: "CONTINUE" }, { type: "SKIP" }] as ListenerEvent[]).reduce((x, e) => advanceListeners(x, s, e), createListeners(s, "discover"));

describe("«Двом слухачам» in the app (pragmatic-speech-acts, yki-constructive-alignment, task-repetition-transfer)", () => {
  it("six proofread sets, B1+ and B2.1, each in its own life theme, reach learners", () => {
    expect(listenerSets.length).toBe(listenersAll.length); expect(listenerSets).toHaveLength(6);
    for (const s of listenerSets) expect(showsDraft(s.id), s.id).toBe(false);
    expect(new Set(listenerSets.map(s => s.place)).size).toBe(6);
    for (const s of listenerSets) expect(places.map(p => p.id)).toContain(s.place);
    expect([...new Set(listenerSets.map(s => s.level))].sort()).toEqual(["B1+", "B2.1"]);
  });

  it("every spoken line has its own recording, named synthetic", () => {
    const by = new Map(manifest.items.map(r => [r.id, r]));
    for (const m of matters) for (const [what] of spoken(m)) {
      expect(by.get(`${m.id}-${what}`)?.text_sha256, `${m.id} ${what}`).toBeTruthy();                       // that it is this very text: render_brief_audio.py --check
      expect(listenerAudio(m, what).src, `${m.id} ${what}`).toBeTruthy(); expect(listenerAudio(m, what).seconds).toBeGreaterThan(0.8);
    }
    expect(manifest.items).toHaveLength(matters.length * 6);
    expect(JSON.stringify(manifest)).toMatch(/One synthetic voice speaks for every listener/);
  });

  it("the way of address is heard in the opening line and kept in the possible answer, so the key rests on what the learner was given", () => {
    for (const m of matters) {
      expect(saysSina(m.a.opens_fi) && !saysTe(m.a.opens_fi), m.id).toBe(true);
      expect(saysTe(m.b.opens_fi) && !saysSina(m.b.opens_fi), m.id).toBe(true);
      expect([saysSina(m.models.a_fi), saysTe(m.models.a_fi)], m.id).toEqual([true, false]);
      expect([saysTe(m.models.b_fi), saysSina(m.models.b_fi)], m.id).toEqual([true, false]);
      // a line for both addresses nobody: otherwise it would belong to one of them
      for (const l of m.lines.filter(x => x.to === "both")) expect(saysTe(l.fi) || saysSina(l.fi), l.fi).toBe(false);
    }
  });

  it("no answer to the lines can be guessed from their number or order (E03-G05)", () => {
    const lines = matters.flatMap(m => m.lines);
    for (const c of LISTENER_CHOICES) expect(lines.filter(l => l.to === c).length / lines.length, c).toBeLessThanOrEqual(0.4);
    const counts = matters.map(m => LISTENER_CHOICES.map(c => m.lines.filter(l => l.to === c).length).join());
    expect(counts.filter(c => c !== "2,2,2").length).toBeGreaterThanOrEqual(matters.length / 2);
    expect(new Set(matters.map(m => m.lines.map(l => l.to).join())).size).toBe(matters.length);
    for (const m of matters) for (const l of m.lines.filter(x => x.to !== "a")) expect(l.fi, m.id).not.toBe(m.b.opens_fi);
  });

  it("no matter is met in a rehearsal (EXAM-02)", () => {
    const exam = JSON.stringify([examBlueprints, examBank]);
    for (const m of matters) for (const [, fi] of spoken(m)) expect(exam, m.id).not.toContain(fi);
    for (const m of matters) expect(exam, m.id).not.toContain(m.situation_fi);
  });

  it("the level-4 step of the speaking page opens it, and a week later the new matter is offered (graduated-task-sequencing, spaced-retrieval)", () => {
    const step = partSteps("speaking").find(s => s.id === "listeners")!, set = listenerSets[0]!, day = new Date("2026-12-07T09:00:00"), later = plusLocalDays(day, 7);
    expect(step.level).toBe(4); expect(partTarget("listeners", set.id)).toEqual({ view: "listeners", id: set.id });
    let state = blankState();
    expect(listenersNext(state, "2026-12-07")).toEqual({ set, due: false });
    state = completeListeners(state, run(set), set, day);
    expect(listenersNext(state, "2026-12-08")).toEqual({ set: listenerSets[1], due: false });
    expect(listenersNext(state, later)).toEqual({ set, due: true });
    expect(formChecksDue(state, later)).toMatchObject([{ id: set.id, view: "listeners" }]);
  });
});
