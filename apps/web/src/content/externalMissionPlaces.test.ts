import { describe, expect, it } from "vitest";
import { PLACE_IDS } from "@hospodar/domain";
import { externalMissions } from "./externalMissions.ts";
import { EXTERNAL_MISSION_PLACE } from "./externalMissionPlaces.ts";
import { places } from "./places.ts";

describe("external-source missions in their life places (docs/29 queue 10)", () => {
  it("every mission the app loads has an explicit place (or null for a general one), and no listed id is unknown", () => {
    const ids = externalMissions.map(m => m.id);
    expect(ids.filter(id => !(id in EXTERNAL_MISSION_PLACE))).toEqual([]);
    expect(Object.keys(EXTERNAL_MISSION_PLACE).filter(id => !ids.includes(id))).toEqual([]);
    expect(Object.values(EXTERNAL_MISSION_PLACE).every(p => p === null || (PLACE_IDS as readonly string[]).includes(p))).toBe(true);
  });
  it("a place lists its missions as «Місія з джерелом» quests; they never become a whole-task scenario step", () => {
    const health = places.find(p => p.id === "health")!;
    const ext = health.quests.filter(q => q.view === "external");
    expect(ext.map(q => q.itemId)).toEqual(Object.entries(EXTERNAL_MISSION_PLACE).filter(([, p]) => p === "health").map(([id]) => id));
    expect(ext.every(q => q.kindUk === "Місія з джерелом" && q.skill === undefined)).toBe(true);
    for (const p of places) expect((p.scenario ?? []).some(s => ext.some(q => q.itemId === s.itemId))).toBe(false);
  });
});

it("outdoor video intake: both link-only learning missions resolve, only publisher chapter starts are offered", async () => {
  const { externalLinks } = await import("./externalLinks.ts");
  const nature = externalLinks.find(l => l.id === "yt-r10-zXbGZRreviQ")!;
  const home = externalLinks.find(l => l.id === "yt-r10-b5vRd_mewAA")!;
  expect(nature.url).toBe("https://www.youtube.com/watch?v=zXbGZRreviQ");
  expect(nature.chapters).toEqual([]); // missing metadata is not invented
  expect(home.url).toBe("https://www.youtube.com/watch?v=b5vRd_mewAA");
  expect(home.chapters?.map(c => c.start_seconds)).toEqual([0, 292, 609, 922, 1488]);
  for (const id of ["ytm-luontosuhde", "ytm-koti-ja-naapurit"]) {
    const m = externalMissions.find(x => x.id === id);
    expect(m).toBeDefined();
    expect(EXTERNAL_MISSION_PLACE[id]).toBe(id === "ytm-luontosuhde" ? "environment" : "housing");
  }
});

it("everyday video intake: four distinct link-only missions and a publisher-sourced timed work segment", () => {
  const ids = ["ytm-kirjastokortti", "ytm-opiskelijan-arki", "ytm-tyopaikan-etasaannot", "ytm-ruokakaupan-keskustelut"];
  const items = ids.map(id => externalMissions.find(m => m.id === id)!);
  expect(items.every(m => m && m.video && !m.afterUrl)).toBe(true);
  expect(new Set(items.map(m => m.firstUrl)).size).toBe(4);
  expect(items.map(m => EXTERNAL_MISSION_PLACE[m.id])).toEqual(["culture", "housing", "work", "services"]);
  expect(items[2]?.firstUrl).toBe("https://www.youtube.com/watch?v=Pr8vZqbZI1w&t=875s");
  expect(items[2]?.segment).toMatchObject({ start: 875, end: 952 });
  for (const m of items) expect(m.laterDays).toBe(1);
});
