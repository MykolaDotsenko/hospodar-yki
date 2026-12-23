import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { advanceSceneRun, blankState, completeSceneRun, createSceneRun, discoveryModeNow, discoveryStatus, glossMarks, isKnownWording, isStandardForm, lineCue, localDate, replaySceneRun, restoreSceneDraft,
  sceneCounts, sceneDraft, sceneLineAt, sceneMissionResult, sceneOutcomes, sceneProblems, sceneText, sceneUrl, validateSceneVideo, validateVideoScene, type SceneEvent, type SceneSession, type SceneVideo, type VideoScene } from "../src/index.ts";

const bank = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/listening/video-scenes-v1.json", import.meta.url), "utf8")) as { videos: SceneVideo[]; scenes: VideoScene[]; source: Record<string, string> };
const scene = bank.scenes[0]!, keys = scene.questions.map(q => q.correct_index);
const play = (s: SceneSession, sc: VideoScene, evs: SceneEvent[]) => evs.reduce((x, e) => advanceSceneRun(x, sc, e), s);
/** Every line right at once, then the own reply. */
const firstRun = (sc: VideoScene, own: SceneEvent = { type: "OWN", text: "", voice: true }): SceneEvent[] =>
  [{ type: "ANSWER", options: sc.questions.map(q => q.correct_index) }, { type: "CONTINUE" }, ...sc.lines.flatMap(l => [{ type: "SUBMIT", text: l.standard_fi }, { type: "CONTINUE" }] as SceneEvent[]), own];

describe("«Живі сцени»: the bank", () => {
  it("every scene has a script, three questions whose key is said in the scene in order, lines whose key is standard Finnish, and a place on YouTube", () => {
    expect(bank.scenes).toHaveLength(16);
    for (const s of bank.scenes) {
      expect(sceneProblems(s), s.id).toEqual([]);
      expect(glossMarks(sceneText(s), s.glosses), s.id).not.toBeNull();
      expect(bank.videos.map(v => v.id)).toContain(s.video);
    }
    for (const v of bank.videos) {
      expect(validateSceneVideo(v)).toBe(true);
      const own = bank.scenes.filter(s => s.video === v.id);
      expect(own.map(s => s.order)).toEqual(own.map((_, i) => i + 1));
      own.slice(1).forEach((s, i) => expect(s.start_seconds, s.id).toBe(own[i]!.end_seconds));        // one conversation, cut without gaps
    }
    expect(new Set(bank.scenes.flatMap(s => s.questions.map(q => q.correct_index))).size).toBe(3);
    expect(bank.source.license).toBe("CC BY-SA 4.0");
  });
  it("a broken scene is refused: evidence that is not said, a key that keeps a colloquial form, a line that is standard already", () => {
    const but = (change: (s: VideoScene) => void) => { const c = structuredClone(scene); change(c); return validateVideoScene(c); };
    expect(but(() => {})).toBe(true);
    expect(but(s => { s.questions[0]!.evidence_fi = "tätä ei sanota"; })).toBe(false);
    expect(but(s => { s.questions.reverse(); })).toBe(false);
    expect(but(s => { s.lines[0]!.accepted_fi.push("Onks teillä pöytävarausta?"); })).toBe(false);
    expect(but(s => { s.lines[0]!.standard_fi = s.lines[0]!.spoken_fi; })).toBe(false);
    expect(but(s => { s.end_seconds = s.start_seconds + 5; })).toBe(false);
    expect(but(s => { s.questions.forEach(q => { q.correct_index = 1; }); })).toBe(false);
  });
  it("the link opens YouTube's own page at the start of the scene and adds nothing else", () => {
    const later = bank.scenes.find(s => s.start_seconds > 0)!, v = bank.videos.find(x => x.id === later.video)!;
    expect(sceneUrl(v, later)).toBe(`https://www.youtube.com/watch?v=${v.youtube_plain}&t=${later.start_seconds}s`);
    expect(sceneUrl(v, { start_seconds: 0 }, true)).toBe(`https://www.youtube.com/watch?v=${v.youtube_subtitled}`);
  });
});

describe("«Живі сцени»: a run", () => {
  it("the three choices are frozen together before the script; a missed line gets one own repair, then the key; the own reply is counted nowhere", () => {
    let s = createSceneRun(scene, "discover");
    expect(() => advanceSceneRun(s, scene, { type: "ANSWER", options: [0, 1] })).toThrow();
    expect(() => advanceSceneRun(s, scene, { type: "CONTINUE" })).toThrow();
    s = advanceSceneRun(s, scene, { type: "ANSWER", options: [(keys[0]! + 1) % 3, keys[1]!, keys[2]!] });
    expect(s.phase).toBe("key");
    expect(() => advanceSceneRun(s, scene, { type: "ANSWER", options: keys })).toThrow();                 // the first choices stay
    s = play(s, scene, [{ type: "CONTINUE" }, { type: "SUBMIT", text: scene.lines[0]!.spoken_fi }]);
    expect([s.phase, sceneLineAt(s)]).toEqual(["repair", 0]);
    s = advanceSceneRun(s, scene, { type: "SUBMIT", text: scene.lines[0]!.standard_fi.toLowerCase().replace("?", "") });
    expect(s.forms[0]).toMatchObject({ correct: false, repair: { correct: true } });
    s = play(s, scene, [{ type: "CONTINUE" }, ...scene.lines.slice(1).flatMap(l => [{ type: "SUBMIT", text: l.accepted_fi[0] ?? l.standard_fi }, { type: "CONTINUE" }] as SceneEvent[])]);
    expect(s.phase).toBe("own");
    expect(() => advanceSceneRun(s, scene, { type: "OWN", text: "  ", voice: false })).toThrow();
    s = advanceSceneRun(s, scene, { type: "OWN", text: "Hei, onko teillä tilaa kahdelle?", voice: false });
    expect(sceneCounts(s, scene)).toMatchObject({ questions: { right: 2, of: 3 }, forms: { right: scene.lines.length - 1, of: scene.lines.length } });
    expect(sceneMissionResult(s, scene)).toMatchObject({ grammarTag: `vs run q:2/3 f:${scene.lines.length - 1}/${scene.lines.length}`, firstCorrect: false, repairCorrect: true, transferText: "Hei, onko teillä tilaa kahdelle?" });
  });
  it("the cue for the repair marks the learner's own words and never shows a word of the key", () => {
    const line = bank.scenes.flatMap(s => s.lines).find(l => l.spoken_fi === "Mä en voi syödä tätä.")!;
    const cue = lineCue(line, "Mä en voi syödä tätä");
    expect(cue.filter(w => !w.shared).map(w => w.word)).toEqual(["Mä"]);
    expect(cue.map(w => w.word).join(" ")).not.toContain("Minä");
  });
  it("after a week both the spoken and the standard wording count as recalled; no wording is shown before the last line, and an unlisted one is only «not recorded»", () => {
    let s = createSceneRun(scene, "check");
    expect(s.phase).toBe("recall");
    const said = scene.lines.map((l, i) => i === 0 ? l.spoken_fi : i === 1 ? l.standard_fi : "Jotain aivan muuta");
    s = play(s, scene, said.map(text => ({ type: "SUBMIT", text })));
    expect(s.phase).toBe("compare");
    expect(isKnownWording(scene.lines[0]!, said[0]!)).toBe(true);
    expect(isStandardForm(scene.lines[0]!, said[0]!)).toBe(false);
    s = advanceSceneRun(s, scene, { type: "CONTINUE" });
    expect(sceneMissionResult(s, scene).grammarTag).toBe(`vs d7 l:2/${scene.lines.length}`);
  });
  it("a finished scene comes back after 7 days however it went, is saved under its own id, and is done after the check; a reviewer preview is never evidence", () => {
    const now = new Date(2026, 11, 23, 12), day = (n: number) => localDate(new Date(2026, 11, 23 + n, 12));
    let state = completeSceneRun(blankState(), play(createSceneRun(scene, "discover"), scene, firstRun(scene)), scene, now);
    expect(discoveryStatus(scene, state, day(6)).state).toBe("waiting");
    expect(discoveryModeNow(discoveryStatus(scene, state, day(7)))).toBe("check");
    expect(sceneOutcomes(scene.id, state.attempts)).toEqual({ run: { questions: { right: 3, of: 3 }, forms: { right: scene.lines.length, of: scene.lines.length } }, check: null });
    const recall = play(createSceneRun(scene, "check"), scene, [...scene.lines.map(l => ({ type: "SUBMIT", text: l.spoken_fi }) as SceneEvent), { type: "CONTINUE" }]);
    state = completeSceneRun(state, recall, scene, new Date(2026, 11, 30, 12));
    expect(discoveryStatus(scene, state, day(8)).state).toBe("done");
    expect(sceneOutcomes(scene.id, state.attempts).check).toEqual({ right: scene.lines.length, of: scene.lines.length });
    const preview = play(createSceneRun(scene, "discover", { reviewerPreview: true }), scene, firstRun(scene));
    expect(() => sceneMissionResult(preview, scene)).toThrow(/preview/);
  });
  it("an unfinished scene is restored by replaying the learner's own steps, with the choices made before leaving for YouTube; a draft of another run, or a broken one, is refused", () => {
    const now = new Date(2026, 11, 23, 12), state = blankState(), today = localDate(now);
    expect(sceneDraft(scene, "discover", 0, [], "", [null, null, null], now)).toBeNull();
    const picked = sceneDraft(scene, "discover", 0, [], "", [keys[0]!, null, null], now)!;
    expect(restoreSceneDraft(JSON.parse(JSON.stringify(picked)), scene, state, today)).toMatchObject({ draft: { picks: [keys[0], null, null] }, session: { phase: "watch" } });
    const steps = firstRun(scene).slice(0, 3), mid = sceneDraft(scene, "discover", 0, steps, "Onko", [null, null, null], now)!;
    expect(restoreSceneDraft(JSON.parse(JSON.stringify(mid)), scene, state, today)).toMatchObject({ draft: { value: "Onko" }, session: { phase: "form_key" } });
    expect(sceneDraft(scene, "discover", 0, firstRun(scene), "", [null, null, null], now)).toBeNull();        // a finished run is saved, not kept as a draft
    expect(restoreSceneDraft({ ...picked, picks: [7, null, null] }, scene, state, today)).toBeNull();
    expect(restoreSceneDraft({ ...mid, events: [{ type: "CONTINUE" }] }, scene, state, today)).toBeNull();
    expect(replaySceneRun(scene, "discover", [{ type: "HACK" }])).toBeNull();
    const after = completeSceneRun(state, play(createSceneRun(scene, "discover"), scene, firstRun(scene)), scene, now);
    expect(restoreSceneDraft(mid, scene, after, today)).toBeNull();
  });
});
