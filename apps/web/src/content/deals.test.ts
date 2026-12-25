import { describe, expect, it } from "vitest";
import { advanceDeal, blankState, completeDeal, createDeal, dealFates, dealNotes, dealPaths, plusLocalDays, type Deal, type DealEvent, type DealSet } from "@hospodar/domain";
import { courseTask, courseUnits } from "./course.ts";
import { DEAL_FRAMES, dealLine, dealNext, dealsAll, dealSets } from "./deals.ts";
import { dialogues } from "./dialogues.ts";
import { examBank, examBlueprints } from "./exam.ts";
import { callsAll } from "./phoneCalls.ts";
import { places } from "./places.ts";
import { showsDraft } from "./release.ts";

const both = (s: DealSet): Deal[] => [s.talk, s.delayed_check.talk];
const run = (s: DealSet) => {
  const d = s.talk, path = dealPaths(d)[0]!, steps = path.steps.map(x => ({ node: x.node.id, way: x.way }));
  const events: DealEvent[] = [{ type: "BEGIN", way: "aloud" }, ...path.steps.flatMap(x => [{ type: "SAID", asked: 0 }, ...(x.node.ways.length > 1 ? [{ type: "WAY", way: x.way }] : [])] as DealEvent[]), { type: "HEARD", asked: 0 },
    { type: "NOTES", answers: dealNotes(d, steps, path.end.id).map(n => n.note.answer_fi) }, { type: "CARD", fates: dealFates(d, steps) }, { type: "LOOK", did: steps.map(() => "yes") }, { type: "CONTINUE" }];
  return events.reduce((x, e) => advanceDeal(x, d, e), createDeal(d));
};

describe("«Домовитися» in the app (IV-07, information-gap-decisions, negotiation-repair-dialogues)", () => {
  it("one proofread set for each life theme; no talk is one of the rehearsals, of the calls or of the written dialogues", () => {
    expect(dealSets.length).toBe(dealsAll.length);
    expect(dealSets.map(s => s.place).sort()).toEqual(places.map(p => p.id).sort());
    const elsewhere = [JSON.stringify([examBlueprints, examBank]), JSON.stringify(dialogues), JSON.stringify(callsAll)];
    for (const s of dealSets) {
      expect(showsDraft(s.id), s.id).toBe(false);
      for (const d of both(s)) for (const n of [...d.nodes, ...d.ends]) if (n.partner_fi.split(" ").length > 5) for (const other of elsewhere) expect(other, n.partner_fi).not.toContain(n.partner_fi);
    }
    // What the rehearsals ask to talk about on the phone or face to face stays unseen here (EXAM-02).
    for (const d of dealSets.flatMap(both)) expect(`${d.title_uk} ${d.situation_uk} ${d.goal_uk}`, d.id).not.toMatch(/театр|ресторан|столик|пральн|ключ|кемпінг|ветеринар|автошкол|музе|письмов\S+ ст[іо]л|квіт\S* магазин|Оулу|дитяч\S* сад/i);
  });

  it("no screen before the answer tells what could be said: neither the ways nor the own card stand in the partner's lines or in what the learner is asked to do", () => {
    for (const d of dealSets.flatMap(both)) for (const n of d.nodes) for (const w of n.ways) {
      if (w.label_uk) expect(n.cue_uk.toLowerCase(), `${d.id} ${n.id}`).not.toContain(w.label_uk.toLowerCase());
      expect(n.partner_fi, `${d.id} ${n.id}`).not.toContain(w.model_fi);
    }
  });

  it("every line of every way is one short recording; on no way does the partner speak for more than a minute and a half", () => {
    for (const d of dealSets.flatMap(both)) {
      const seconds = new Map([...d.nodes, ...d.ends].map(l => { const r = dealLine(d, l.id); expect(r?.src, `${d.id} ${l.id}`).toBeTruthy(); return [l.id, r.seconds]; }));
      expect(Math.max(...seconds.values()), d.id).toBeLessThan(20);
      for (const p of dealPaths(d)) expect([...p.steps.map(s => s.node.id), p.end.id].reduce((n, id) => n + seconds.get(id)!, 0), d.id).toBeLessThan(90);
    }
    expect(DEAL_FRAMES.length).toBeGreaterThanOrEqual(5);
  });

  it("beside the dialogues stands one talk: one due today first, else the next new one, else nothing; the course holds one in each theme", () => {
    const day = new Date("2026-12-07T09:00:00");
    let state = blankState();
    expect(dealNext(state, "2026-12-07")).toEqual({ set: dealSets[0], due: false });
    state = completeDeal(state, run(dealSets[0]!), dealSets[0]!, "discover", day);
    expect(dealNext(state, "2026-12-08")).toEqual({ set: dealSets[1], due: false });
    expect(dealNext(state, plusLocalDays(day, 7))).toEqual({ set: dealSets[0], due: true });
    for (const s of dealSets.slice(1)) state = completeDeal(state, run(s), s, "discover", day);
    expect(dealNext(state, "2026-12-08")).toBeNull();
    for (const s of dealSets) {
      const unit = courseUnits.find(u => u.steps.some(st => st.kind === "speaking" && st.tasks.some(t => t.id === s.id)));
      expect([unit?.place, courseTask(s.id).view], s.id).toEqual([s.place, "deals"]);
      const p = places.find(x => x.id === s.place)!, q = p.quests.find(x => x.itemId === s.id);
      expect([q?.view, q?.part], s.id).toEqual(["deals", "speaking"]);
      expect(JSON.stringify(p.scenario ?? null), s.id).not.toContain(`"${s.id}"`);
    }
  });
});
