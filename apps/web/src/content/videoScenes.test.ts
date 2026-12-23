import { describe, expect, it } from "vitest";
import { advanceSceneRun, blankState, completeSceneRun, coverageMap, createSceneRun, isEditorCheckedItem, placeProgress, type SceneEvent } from "@hospodar/domain";
import { SCENE_CREDIT, sceneVideos, videoScenesAll } from "./videoScenes.ts";
import { placeIndex, places } from "./places.ts";

describe("«Живі сцени» in the app (CURATED-09, CURATED-10)", () => {
  it("each filmed conversation is one row of its place with all its scenes, never a task of the exam map; every scene is proofread", () => {
    const rows = places.flatMap(p => p.quests.filter(q => q.view === "scenes").map(q => ({ place: p.id, q })));
    expect(rows.map(r => r.q.title)).toEqual(sceneVideos.map(v => v.title_uk));
    expect(new Set(rows.map(r => r.place))).toEqual(new Set(["services"]));
    expect(rows.flatMap(r => r.q.sceneIds!).sort()).toEqual(videoScenesAll.map(s => s.id).sort());
    const ids = new Set(videoScenesAll.map(s => s.id));
    expect(coverageMap(blankState(), placeIndex)).toEqual(coverageMap(blankState(), { items: placeIndex.items.filter(i => !ids.has(i.itemId)) }));
    for (const s of videoScenesAll) expect(isEditorCheckedItem(s), s.id).toBe(true);
    expect(SCENE_CREDIT.licence).toBe("CC BY-SA 4.0");
  });
  it("a finished scene opens the door of its place, like any other own attempt", () => {
    const scene = videoScenesAll[0]!, door = (s: ReturnType<typeof blankState>) => placeProgress(s, placeIndex).find(p => p.place === "services")!;
    const steps: SceneEvent[] = [{ type: "ANSWER", options: scene.questions.map(q => (q.correct_index + 1) % 3) }, { type: "CONTINUE" },
      ...scene.lines.flatMap(l => [{ type: "SUBMIT", text: l.standard_fi }, { type: "CONTINUE" }] as SceneEvent[]), { type: "OWN", text: "", voice: true }];
    const run = steps.reduce((s, e) => advanceSceneRun(s, scene, e), createSceneRun(scene, "discover"));
    expect(door(blankState()).doorOpen).toBe(false);
    expect(door(completeSceneRun(blankState(), run, scene, new Date(2026, 11, 23, 12)))).toMatchObject({ doorOpen: true, itemsTried: 1, practice: 1, keys: 0 });
  });
});
