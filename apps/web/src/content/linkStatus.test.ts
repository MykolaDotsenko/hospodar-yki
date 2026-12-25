import { describe, expect, it } from "vitest";
import { externalLinks } from "./externalLinks.ts";
import { externalMissions } from "./externalMissions.ts";
import { checkedVideos, videoGone, videoIdOf } from "./linkStatus.ts";
import { sceneUrl } from "@hospodar/domain";
import { videoScenes, videoOf } from "./videoScenes.ts";

describe("YTP-14 links to YouTube", () => {
  it("YTP-14 every video a learner can press has been asked about, and a gone one is named by its id in any form of the link", () => {
    const urls = [...externalLinks.map(l => l.url), ...externalMissions.filter(m => m.video).map(m => m.firstUrl), ...videoScenes.map(s => sceneUrl(videoOf(s), s, false))];
    const ids = urls.map(videoIdOf).filter((x): x is string => !!x);
    expect(new Set(ids).size).toBeGreaterThan(80);
    expect([...new Set(ids)].filter(id => !checkedVideos.includes(id))).toEqual([]);
    const gone = new Set(["SgBhmxJeDsc"]);
    for (const u of ["https://www.youtube.com/watch?v=SgBhmxJeDsc", "https://www.youtube.com/watch?v=SgBhmxJeDsc&t=95s", "https://youtu.be/SgBhmxJeDsc"]) expect(videoGone(u, gone), u).toBe(true);
    for (const u of [null, "", "https://www.oph.fi/fi", "https://www.youtube.com/watch?v=6C7FmBC0Xj8"]) expect(videoGone(u, gone), String(u)).toBe(false);
  });
});
