import { describe, expect, it } from "vitest";
import { coverageMap, blankState, PLACE_IDS, placeOfTask } from "@hospodar/domain";
import photo from "../../../../learning/exercises/a1/image-led/lessons.json";
import voice from "../../../../learning/exercises/a1/audio-visual/lessons.json";
import { missionTitle, pictureMissions } from "./pictureMissions.ts";
import { PICTURE_MISSION_PLACE } from "./pictureMissionPlaces.ts";
import { placeIndex, places } from "./places.ts";

const lessonIds = [...(photo as { items: { lesson_id: string }[] }).items, ...(voice as { items: { lesson_id: string }[] }).items].map(l => l.lesson_id);

describe("photo and live-voice missions in their life places (a door opens where the photo is)", () => {
  it("every lesson of both content files has an explicit place (or null), and no listed id is unknown", () => {
    expect(lessonIds.filter(id => !(id in PICTURE_MISSION_PLACE))).toEqual([]);
    expect(Object.keys(PICTURE_MISSION_PLACE).filter(id => !lessonIds.includes(id))).toEqual([]);
    expect(Object.values(PICTURE_MISSION_PLACE).every(p => p === null || (PLACE_IDS as readonly string[]).includes(p))).toBe(true);
  });
  it("a place lists its offered missions with their level; they carry no YKI skill and never become a whole-task step", () => {
    const offered = pictureMissions.filter(m => PICTURE_MISSION_PLACE[m.lesson.lesson_id]);
    expect(offered.length).toBeGreaterThan(0);
    for (const m of offered) {
      const place = places.find(p => p.id === PICTURE_MISSION_PLACE[m.lesson.lesson_id])!;
      const q = place.quests.find(x => x.view === "pictures" && x.itemId === m.lesson.lesson_id);
      expect(q, m.lesson.lesson_id).toBeDefined();
      expect(q!.kindUk).toBe(`${m.audio ? "Голос і фото" : "Фото-місія"} ${m.lesson.level}`);
      expect(q!.skill).toBeUndefined();
      expect((place.scenario ?? []).some(s => s.itemId === m.lesson.lesson_id)).toBe(false);
      // the first answer, the new situation and the later recall all belong to the mission's place — without a skill
      for (const id of [m.lesson.lesson_id, `${m.lesson.lesson_id}-transfer`, `${m.lesson.lesson_id}-later`]) {
        expect(placeOfTask(placeIndex, id)).toEqual({ itemId: m.lesson.lesson_id, place: place.id });
      }
    }
    expect(places.find(p => p.id === "services")!.quests.filter(q => q.view === "pictures").map(q => q.itemId))
      .toEqual(pictureMissions.filter(m => PICTURE_MISSION_PLACE[m.lesson.lesson_id] === "services").map(m => m.lesson.lesson_id));
  });
  it("the YKI map (keskitaso themes × skills) does not count them: its cells are the same with or without them", () => {
    const withMissions = coverageMap(blankState(), placeIndex);
    const withoutMissions = coverageMap(blankState(), { items: placeIndex.items.filter(i => !(i.itemId in PICTURE_MISSION_PLACE)) });
    expect(withMissions.cells).toEqual(withoutMissions.cells);
  });
  it("a row names the mission by its own title or by the place its photo shows, never by what the description says to look for", () => {
    const market = pictureMissions.find(m => m.lesson.lesson_id === "a1-picture-market")!;
    expect(market.picture.alt_uk).toContain("Тут можна робити покупки");
    expect(missionTitle(market)).toBe("Ринкова площа Турку просто неба");
    const voice = pictureMissions.find(m => m.lesson.lesson_id === "av-a13-market-numbers")!;
    expect(missionTitle(voice)).toBe(voice.lesson.title_uk);
    for (const m of pictureMissions) expect(missionTitle(m)).not.toMatch(/\.\s|\.$/);
  });
});

it("Kielibuusti transport: six local rights-admitted recordings, one ungraded travel mission each, publisher examples only after first answer", async () => {
  const { pictureReducer, pictureView, startPicture, pictureEvidence } = await import("@hospodar/domain");
  const items = pictureMissions.filter(m => m.lesson.lesson_id.includes("-julkiset-"));
  expect(items).toHaveLength(6);
  expect(new Set(items.map(m => m.audio?.id)).size).toBe(6);
  for (const m of items) {
    expect(m.audio?.credit.licence).toBe("CC BY 4.0");
    expect(m.audio?.credit.credit).toContain("Emmi Pollari");
    expect(m.audio?.model_source_note_uk).toContain("ще не перевірена");
    expect(PICTURE_MISSION_PLACE[m.lesson.lesson_id]).toBe("travel");
    const initial = startPicture(m.lesson);
    expect(pictureView(initial, m.lesson).models_fi).toBeNull();
    const support = pictureReducer(initial, m.lesson, { type: "SUBMIT_FIRST", text: "Oma vastaus" });
    expect(pictureView(support, m.lesson).models_fi).toEqual(m.lesson.scaffold_after_attempt_fi);
    const transfer = pictureReducer(support, m.lesson, { type: "CONTINUE" });
    expect(pictureView(transfer, m.lesson)).toMatchObject({ showPicture: false, audio_id: null, models_fi: null });
    const done = pictureReducer(transfer, m.lesson, { type: "SUBMIT_TRANSFER", text: "Uusi vastaus" });
    expect(pictureEvidence(done, m.lesson).every(e => e.status === "ungraded")).toBe(true);
  }
});
