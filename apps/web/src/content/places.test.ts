import { describe, expect, it } from "vitest";
import { blankState, coverageMap, PLACE_IDS, placeParts, PLACE_PARTS } from "@hospodar/domain";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import { placeIndex, places } from "./places.ts";
import { allListeningLessons, listeningLessons } from "./listening.ts";
import { clinicItems } from "./writingClinic.ts";
import { showsDraft } from "./release.ts";

const examIds = new Set((exam as unknown as { blueprints: { skill_blocks: { item_id: string }[] }[] }).blueprints.flatMap(b => b.skill_blocks.map(s => s.item_id)));

describe("«Моє господарство» content (GAM-01, UIO-09, EXAM-11)", () => {
  it("nine places in YKI theme order, each with a Finnish and a Ukrainian name, a life goal and an optional deed", () => {
    expect(places.map(p => p.id)).toEqual([...PLACE_IDS]);
    for (const p of places) {
      expect(p.title_fi && p.title_uk && p.goal_uk && p.deed_uk).toBeTruthy();
    }
  });
  it("every place offers at least two real communicative missions (a game element is always a real task)", () => {
    for (const p of places) expect(p.quests.length, p.id).toBeGreaterThanOrEqual(2);
  });
  it("no EXAM item ever appears in a place (exam integrity) — checked on index keys AND on the items quests open", () => {
    for (const i of placeIndex.items) expect(examIds.has(i.itemId), i.itemId).toBe(false);
    for (const p of places) for (const q of p.quests) expect(examIds.has(q.itemId), `${p.id}:${q.itemId}`).toBe(false);
  });
  it("the LEARN listening pool never contains a lesson an EXAM blueprint uses (EXAM-11)", () => {
    for (const l of listeningLessons) expect(examIds.has(l.id), l.id).toBe(false);
    expect(allListeningLessons.some(l => examIds.has(l.id))).toBe(true);                       // the filter is doing real work
  });
  it("YKI preparation map: 9 themes × 4 skills is checked; content gaps are an explicit register that may only shrink", () => {
    const m = coverageMap(blankState(), placeIndex);
    expect(m.cells).toHaveLength(36);
    // 16.11.2026: the saved theme recordings (CURATED-09) closed every listening gap. 19.12.2026: four writing-clinic
    // tasks (b1-clinic-007…010) closed the writing gaps; written by the AI that ran the first check round, they were checked
    // by a separate AI editor in round 2026-12-19-media, so they carry no draft note and reach release builds.
    expect(m.contentGaps.map(c => `${c.place}:${c.skill}`)).toEqual([]);
    for (const id of ["b1-clinic-007", "b1-clinic-008", "b1-clinic-009", "b1-clinic-010"]) expect(showsDraft(clinicItems.find(c => c.id === id)), id).toBe(false);
    for (const p of PLACE_IDS) {
      const row = m.cells.filter(c => c.place === p && c.itemsTotal > 0).map(c => c.skill);
      expect(row.some(s => s === "reading" || s === "listening"), `${p}: receptive`).toBe(true);
      expect(row.some(s => s === "writing" || s === "speaking"), `${p}: productive`).toBe(true);
    }
  });
  it("every long listening lesson with a life topic belongs to a place (no orphan LEARN material)", () => {
    const listening = places.flatMap(p => p.quests.filter(q => q.view === "listening"));
    expect(listening.length).toBe(120);                  // 13 of the first and the last stage of the course + 6 short spare ones for its easiest stages + 4 + 3 long lessons (2 of 6 are EXAM items, held out) + 18 theme recordings + 3 videos + 20 stories read aloud + 53 passages of real conversations
    expect(listening.filter(q => q.kindUk === "Відео").map(q => q.itemId).sort()).toEqual(["video-claes", "video-jenni", "video-kinola"]);
    expect(listening.filter(q => q.kindUk === "Новела")).toHaveLength(20);
    expect(listening.filter(q => q.kindUk === "Жива розмова")).toHaveLength(53);
    for (const q of listening) expect(placeIndex.items.some(i => i.itemId === q.taskPrefix && i.skill === "listening"), q.itemId).toBe(true);
  });
  it("«Ціла справа» (task-based): understand → say → write from the place's own LEARN items, never exam items", () => {
    const withScenario = places.filter(p => p.scenario).map(p => p.id);
    expect(withScenario).toEqual([...PLACE_IDS]);                                        // since 19.12.2026 every place has its whole deed
    for (const p of places) for (const st of p.scenario ?? []) {
      expect(examIds.has(st.itemId), st.itemId).toBe(false);
      expect(p.quests.some(q => q.itemId === st.itemId && q.skill === st.skill), `${p.id}:${st.itemId}`).toBe(true);
    }
    expect(places.find(p => p.id === "travel")!.scenario!.map(s => s.skill)).toEqual(["reading", "listening", "speaking", "writing"]);
  });
  it("a place by exam parts: every place lists all four YKI parts, a quest with a YKI skill sits in that part, and no part is empty or unknown", () => {
    for (const p of places) {
      const parts = placeParts(p.quests, () => ({ started: false, finished: false, due: false }));
      expect(parts.map(x => x.part).slice(0, 4), p.id).toEqual(["reading", "listening", "speaking", "writing"]);
      expect(parts.reduce((n, x) => n + x.total, 0), p.id).toBe(p.quests.length);          // nothing falls out of the parts
      for (const q of p.quests) {
        if (q.skill) expect(q.part, `${p.id}:${q.itemId}`).toBe(q.skill);
        expect(PLACE_PARTS, `${p.id}:${q.itemId}`).toContain(q.part);
      }
      for (const x of parts) expect(x.next, `${p.id}:${x.part}`).toBe(x.quests[0]);        // a fresh learner starts with the first
    }
  });
});
