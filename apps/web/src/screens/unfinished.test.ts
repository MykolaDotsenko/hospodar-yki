import { beforeEach, describe, expect, it, vi } from "vitest";
import practiceDrafts from "../storage/practiceDrafts.ts?raw";
import source from "./unfinished.ts?raw";
import { thoughtSets } from "../content/thoughtLine.ts";
import { videoScenes } from "../content/videoScenes.ts";
import { externalMissions } from "../content/externalMissions.ts";
import { readingItems } from "../content/reading.ts";
import { EXTERNAL_RECALL_DRAFTS_KEY, SCENE_DRAFTS_KEY, THOUGHT_DRAFTS_KEY } from "../storage/practiceDrafts.ts";
import { unfinishedLesson } from "./unfinished.ts";

const none = async () => null;
const empty = { readMissionDraft: none, readClinicDraft: none, readReadingDraft: none, readListeningDraft: none, readDialogueDraft: none, readPictureDraft: none, readDiagnosticDraft: none };
const now = new Date("2026-12-25T12:00:00Z"), at = (day: string) => `2026-12-${day}T10:00:00.000Z`;

describe("the lesson left in the middle (COG-11, AC-19)", () => {
  const kept = new Map<string, string>();
  beforeEach(() => { kept.clear(); vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) }); });

  it("knows every store of unfinished lessons, so a new kind of exercise is not left out of Home", () => {
    const stores = [...practiceDrafts.matchAll(/^export const (\w+) = createDraftStore/gm)].map(m => m[1]!);
    expect(stores.length).toBeGreaterThan(25);
    expect(stores.filter(s => !new RegExp(`\\b${s}\\b(?:\\.read|[,\\]])`).test(source.slice(source.indexOf("export const KEPT"))))).toEqual([]);
  });
  it("names the latest one and where it opens; an old one, an unknown one and a broken record are passed over", async () => {
    const set = thoughtSets[0]!, scene = videoScenes[0]!;
    expect(await unfinishedLesson(empty, now)).toBeNull();
    kept.set(THOUGHT_DRAFTS_KEY, JSON.stringify({ [set.id]: { savedAt: at("23") }, "no-such-set": { savedAt: at("25") } }));
    kept.set(SCENE_DRAFTS_KEY, JSON.stringify({ [scene.id]: { savedAt: at("24") }, broken: null }));
    expect(await unfinishedLesson(empty, now)).toEqual({ id: scene.id, view: "scenes", title: scene.title_uk, lang: "uk", savedAt: at("24") });
    kept.delete(SCENE_DRAFTS_KEY);
    expect(await unfinishedLesson(empty, now)).toMatchObject({ id: set.id, view: "thought", title: set.title_uk });
    kept.set(THOUGHT_DRAFTS_KEY, JSON.stringify({ [set.id]: { savedAt: at("10") } }));
    expect(await unfinishedLesson(empty, now)).toBeNull();
  });
  it("a later own recall opens as the recall, and a lesson kept in the database counts too; one that cannot be read does not hide the rest", async () => {
    const m = externalMissions[0]!, item = readingItems[0]!;
    kept.set(EXTERNAL_RECALL_DRAFTS_KEY, JSON.stringify({ [m.id]: { text: "…", savedAt: at("22") } }));
    const refuses = { ...empty, readMissionDraft: async () => { throw new Error("blocked"); } };
    expect(await unfinishedLesson(refuses, now)).toMatchObject({ id: `${m.id}-later`, view: "external" });
    const reading = { ...refuses, readReadingDraft: async () => ({ savedAt: at("25"), session: { itemId: item.id } }) as never };
    expect(await unfinishedLesson(reading, now)).toMatchObject({ id: item.id, title: item.title_fi, lang: "fi" });
  });
});
