import { describe, expect, it } from "vitest";
import { advanceCall, blankState, CALL_TURNS, completeCall, createCall, plusLocalDays, type CallEvent, type CallSet, type PhoneCall } from "@hospodar/domain";
import { courseTask, courseUnits } from "./course.ts";
import { dialogues } from "./dialogues.ts";
import { examBank, examBlueprints } from "./exam.ts";
import { CALL_FRAMES, callLine, callNext, callsAll, callSets } from "./phoneCalls.ts";
import { places } from "./places.ts";
import { showsDraft } from "./release.ts";

const both = (s: CallSet): PhoneCall[] => [s.call, s.delayed_check.call];
const run = (s: CallSet) => ([{ type: "DIAL", way: "aloud" }, ...Array.from({ length: CALL_TURNS }, () => ({ type: "SAID", asked: 0 })), { type: "NOTES", answers: s.call.notes.map(n => n.answer_fi) },
  { type: "LOOK", did: s.call.turns.map(() => "yes") }, { type: "CONTINUE" }, { type: "SKIP_AGAIN" }] as CallEvent[]).reduce((x, e) => advanceCall(x, s, e), createCall(s, "discover"));

describe("«Розмова телефоном» in the app (LEARN-10, negotiation-repair-dialogues, yki-constructive-alignment)", () => {
  it("one proofread set for each life theme; no call is one of the rehearsals or of the written dialogues", () => {
    expect(callSets.length).toBe(callsAll.length);
    expect(callSets.map(s => s.place).sort()).toEqual(places.map(p => p.id).sort());
    const exam = JSON.stringify([examBlueprints, examBank]), read = JSON.stringify(dialogues);
    for (const s of callSets) {
      expect(showsDraft(s.id), s.id).toBe(false);
      for (const c of both(s)) for (const t of c.turns.slice(1)) for (const other of [exam, read]) expect(other, t.partner_fi).not.toContain(t.partner_fi);
    }
    // What the rehearsals ask to talk about on the phone or face to face stays unseen here.
    for (const c of callSets.flatMap(both)) expect(`${c.title_uk} ${c.situation_uk} ${c.goal_uk}`, c.id).not.toMatch(/театр|ресторан|столик|пральн|ключ/i);
  });

  it("every line of the partner is one short recording; a whole call takes the partner less than a minute and a half", () => {
    for (const c of callSets.flatMap(both)) {
      const seconds = c.turns.map((_, i) => { const l = callLine(c, i); expect(l?.src, `${c.id} ${i + 1}`).toBeTruthy(); return l.seconds; });
      expect(Math.max(...seconds), c.id).toBeLessThan(20);
      expect(seconds.reduce((a, b) => a + b, 0), c.id).toBeLessThan(90);
    }
  });

  it("pre-task-planning: the course of the talk is Ukrainian, starts with who is calling and ends with a goodbye; a longer answer has a longer window", () => {
    for (const c of callSets.flatMap(both)) {
      expect(c.turns[0]!.cue_uk, c.id).toMatch(/^Привітайся/);
      expect(c.turns.at(-1)!.cue_uk, c.id).toMatch(/попрощайся/);
      expect(c.turns.at(-1)!.model_fi, c.id).toMatch(/kiitos/i);
      for (const t of c.turns) expect(t.model_fi.split(/\s+/).length / t.seconds, `${c.id}: ${t.model_fi}`).toBeLessThan(1.4);      // the possible answer fits the window without hurry
    }
    expect(CALL_FRAMES.map(f => f.fi).join(" ")).toMatch(/voisitko toistaa/);
  });

  it("beside the dialogues stands one call: one due today first, else the next new one, else nothing; the B1+ units of the course hold one each", () => {
    const day = new Date("2026-12-07T09:00:00");
    let state = blankState();
    expect(callNext(state, "2026-12-07")).toEqual({ set: callSets[0], due: false });
    state = completeCall(state, run(callSets[0]!), callSets[0]!, day);
    expect(callNext(state, "2026-12-08")).toEqual({ set: callSets[1], due: false });
    expect(callNext(state, plusLocalDays(day, 7))).toEqual({ set: callSets[0], due: true });
    for (const s of callSets.slice(1)) state = completeCall(state, run(s), s, day);
    expect(callNext(state, "2026-12-08")).toBeNull();
    for (const s of callSets) {
      const unit = courseUnits.find(u => u.steps.some(st => st.kind === "speaking" && st.tasks.some(t => t.id === s.id)));
      expect([unit?.place, unit?.stage, courseTask(s.id).view], s.id).toEqual([s.place, "b1plus", "calls"]);
    }
  });

  it("in its place of «Моє господарство» a set of calls stands under speaking and is never a step of the big task", () => {
    for (const s of callSets) {
      const p = places.find(x => x.id === s.place)!, q = p.quests.find(x => x.itemId === s.id);
      expect([q?.view, q?.part], s.id).toEqual(["calls", "speaking"]);
      expect(JSON.stringify(p.scenario ?? null), s.id).not.toContain(`"${s.id}"`);
    }
  });
});
