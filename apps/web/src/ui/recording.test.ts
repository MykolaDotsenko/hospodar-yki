import { describe, expect, it } from "vitest";
import { audioMime, formatName, recordingAttemptUrl, recordingNextTimeUk, recordingProblem, recordingProblemUk, type RecordingEnv } from "./recording.ts";

const env = (over: Partial<RecordingEnv> = {}): RecordingEnv => ({
  canPlayType: () => "maybe", online: true, cached: async () => false, ...over,
});

describe("a recording that cannot play here is named, never counted or replaced (R7-10, R11-13)", () => {
  it("a fresh retry addresses the same local file, changes only the attempt parameter, and never rewrites an external URL", () => {
    const base = "https://app.test/course/";
    const first = recordingAttemptUrl("./assets/talk.ogg?v=2", base, 1);
    const second = recordingAttemptUrl(first, base, 2);
    expect(first).toBe("https://app.test/course/assets/talk.ogg?v=2&hyk-listen=1");
    expect(second).toBe("https://app.test/course/assets/talk.ogg?v=2&hyk-listen=2");
    expect(audioMime(second)).toBe("audio/ogg; codecs=vorbis");
    expect(recordingAttemptUrl("https://example.test/talk.ogg", base, 1)).toBe("https://example.test/talk.ogg");
  });
  it("asks the browser about the file's own format, also behind a hashed name or a query", () => {
    expect(audioMime("/assets/b1long-01-vesikatko-Ab12Cd.ogg")).toBe("audio/ogg; codecs=vorbis");
    expect(audioMime("./assets/skn_eurajoki-9f.mp3?v=2")).toBe("audio/mpeg");
    expect(audioMime("/x/clip.opus#t=3")).toBe("audio/ogg; codecs=opus");
    expect(audioMime("/x/no-extension")).toBeNull();
    expect(formatName("/assets/a-1.ogg")).toBe("OGG");
  });

  it("a format the browser cannot decode is «unsupported», whatever the network", async () => {
    const asked: string[] = [];
    const p = await recordingProblem("/a.ogg", env({ canPlayType: m => { asked.push(m); return ""; }, online: false, cached: async () => true }));
    expect(p).toBe("unsupported");
    expect(asked).toEqual(["audio/ogg; codecs=vorbis"]);
  });

  it("offline: a file saved in the offline cache plays, one not saved is «offline_missing»; online nothing is assumed", async () => {
    expect(await recordingProblem("/a.ogg", env({ online: false, cached: async () => true }))).toBeNull();
    expect(await recordingProblem("/a.ogg", env({ online: false, cached: async () => false }))).toBe("offline_missing");
    let looked = false;
    expect(await recordingProblem("/a.ogg", env({ online: true, cached: async () => { looked = true; return false; } }))).toBeNull();
    expect(looked).toBe(false);                                   // online: the cache is not consulted, the load decides
  });

  it("every notice says what happened in one plain sentence, then how to avoid it next time — no blame, no score", () => {
    const facts = (["unsupported", "offline_missing", "failed"] as const).map(p => recordingProblemUk(p, "/a.ogg"));
    expect(facts).toEqual(["Браузер на цьому пристрої не відтворює записи формату OGG.", "Немає мережі, а цей запис не збережений на пристрої.", "Запис не завантажився."]);
    expect(recordingNextTimeUk("offline_missing")).toContain("«Офлайн-доступ» на головній");
    expect(recordingNextTimeUk("unsupported")).toContain("іншому браузері");
    expect(recordingNextTimeUk("failed")).toBeNull();                       // «Спробувати ще раз» is the whole answer
    for (const t of [...facts, recordingNextTimeUk("offline_missing")!, recordingNextTimeUk("unsupported")!]) expect(t).not.toMatch(/помилк|бал|оцін|\d\s*%/i);
  });
});
