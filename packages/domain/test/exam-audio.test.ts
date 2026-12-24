/**
 * R11-13: a listening answer given while its recording never sounded on this device is not counted in the practice
 * result (examAudio.ts). Real mini-rehearsal content; scoreSession (legacy parity) is unchanged.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { audioStateOf, buildItems, createSession, finishSession, examReport, recordAudioState, scoreAttempt, scoreSession, writeAnswer,
  type ExamItem, type ExamSession } from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const json = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const blueprint = json("learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json").blueprints[0];
const content = { reading: json("learning/exercises/b1/contextual/reading-pack-v1.json"), listening: json("learning/exercises/b1/audio-long/lessons.json"),
  baseline: json("learning/exercises/b1/diagnostics/baseline-v1.json") };
const items: ExamItem[] = buildItems(blueprint, content);
const T0 = new Date("2026-12-18T10:00:00Z");
const listening = items.filter(i => i.skill === "listening");
const source = listening[0]!.sourceId;
const onSource = listening.filter(i => i.sourceId === source);
/** Every keyed item answered with its key. */
const allRight = (s: ExamSession) => items.reduce((acc, i) => writeAnswer(acc, i.id, i.correct !== undefined ? String(i.correct) : "Oma vastaus.", T0), s);

describe("R11-13 recording observations in an exam attempt", () => {
  it("«heard» is final; a newer problem replaces an older one; no change keeps the same object (nothing to save)", () => {
    const s = createSession(blueprint.id, 0, T0, "sess-audio");
    expect(audioStateOf(s, source)).toBeNull();
    const offline = recordAudioState(s, source, "offline_missing");
    expect(audioStateOf(offline, source)).toBe("offline_missing");
    expect(recordAudioState(offline, source, "offline_missing")).toBe(offline);
    const failed = recordAudioState(offline, source, "failed");
    expect(audioStateOf(failed, source)).toBe("failed");
    const heard = recordAudioState(failed, source, "heard");
    expect(audioStateOf(heard, source)).toBe("heard");
    expect(recordAudioState(heard, source, "unsupported")).toBe(heard);        // it sounded: a later problem changes nothing
    expect(s.audio).toBeUndefined();                                           // the input is never mutated
  });
  it("refuses a finished attempt, a malformed recording id or state; a damaged stored value counts as nothing known", () => {
    const s = createSession(blueprint.id, 0, T0, "sess-audio");
    expect(() => recordAudioState(finishSession(s, T0), source, "heard")).toThrow("Finished");
    expect(() => recordAudioState(s, "bad id!", "heard")).toThrow("Invalid recording id");
    expect(() => recordAudioState(s, source, "maybe" as never)).toThrow("Invalid recording state");
    expect(audioStateOf({ ...s, audio: { [source]: "maybe" } } as unknown as ExamSession, source)).toBeNull();
  });
  it("no observation, or a recording that sounded: scoreAttempt equals the legacy scoreSession", () => {
    const answered = allRight(createSession(blueprint.id, 0, T0, "sess-audio"));
    const plain = finishSession(answered, T0);
    expect(scoreAttempt(items, plain)).toEqual(scoreSession(items, plain));
    const heard = finishSession(recordAudioState(recordAudioState(answered, source, "failed"), source, "heard"), T0);
    expect(scoreAttempt(items, heard)).toEqual(scoreSession(items, heard));
    const damaged = { ...plain, audio: { [source]: "maybe" } } as unknown as ExamSession;
    expect(scoreAttempt(items, damaged)).toEqual(scoreSession(items, damaged));
  });
  it("a recording that never sounded and showed a problem: its answers are «unheard» — out of the keyed count, never wrong or unanswered", () => {
    expect(onSource.length).toBeGreaterThan(0);
    let s = allRight(createSession(blueprint.id, 0, T0, "sess-audio"));
    s = writeAnswer(s, onSource[0]!.id, "", T0);                              // one left blank: still «unheard», not «unanswered»
    const r = scoreAttempt(items, finishSession(recordAudioState(s, source, "offline_missing"), T0));
    const legacy = scoreSession(items, finishSession(s, T0));
    const l = r.bySkill.listening;
    expect(l.unheard).toBe(onSource.length);
    expect(l.objective).toBe(legacy.bySkill.listening.objective - (onSource.length - 1));
    expect(l.correct).toBe(legacy.bySkill.listening.correct - (onSource.length - 1));
    expect(l.unanswered).toBe(0);
    for (const i of onSource) expect(r.details.find(d => d.id === i.id)).toEqual({ id: i.id, skill: "listening", status: "unheard", problem: "offline_missing", correct: i.correct });
    for (const k of ["reading", "writing", "speaking"] as const) expect(r.bySkill[k]).toEqual(legacy.bySkill[k]);   // other parts untouched
    expect(r.officialGrade).toBeNull();
    expect(r.ykiPassPrediction).toBeNull();
    const report = examReport(items, finishSession(s, T0), r.details, {});
    expect(report.parts.find(p => p.skill === "listening")).toMatchObject({ unheard: onSource.length, empty: 0 });
    expect(report.weak.some(w => w.skill === "listening")).toBe(false);
  });
  it("only a listening item's own recording counts: a mark on another id changes nothing, and nothing is revealed before finish", () => {
    const s = recordAudioState(allRight(createSession(blueprint.id, 0, T0, "sess-audio")), "some-other-recording", "unsupported");
    expect(() => scoreAttempt(items, s)).toThrow("Cannot reveal assessment before finishing");
    expect(scoreAttempt(items, finishSession(s, T0))).toEqual(scoreSession(items, finishSession(s, T0)));
  });
});
