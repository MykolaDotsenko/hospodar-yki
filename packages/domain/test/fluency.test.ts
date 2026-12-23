import { describe, expect, it } from "vitest";
import { fluencyEvidence, fluencyNewTopic, fluencyNewTopicEvidence, fluencySecondsLeft, FLUENCY_ROUNDS_SECONDS } from "../src/index.ts";

describe("repeated telling with shrinking time (fluency-432)", () => {
  it("three rounds, each shorter; countdown in whole seconds, never negative", () => {
    expect([...FLUENCY_ROUNDS_SECONDS]).toEqual([120, 90, 60]);
    expect(fluencySecondsLeft(0, 0, 0)).toBe(120);
    expect(fluencySecondsLeft(1, 1000, 1500)).toBe(90);
    expect(fluencySecondsLeft(2, 0, 59_001)).toBe(1);
    expect(fluencySecondsLeft(2, 0, 999_999)).toBe(0);
    expect(fluencySecondsLeft(3, 0, 0)).toBe(60);                       // one minute on a new topic
    expect(() => fluencySecondsLeft(4, 0, 0)).toThrow();
  });
  it("saves only the learner's report — no sound, no counted pauses, no grade", () => {
    const ev = fluencyEvidence("opinion-01", 3, "easier");
    expect(ev).toMatchObject({ skill: "speaking", taskId: "opinion-01-fluency-432", status: "ungraded" });
    expect(ev.response).toMatch(/aloud, not recorded; 3 round\(s\); last round felt easier/);
    const heard = fluencyEvidence("opinion-01", 3, "same", "speaking", 3).response;
    expect(heard).toMatch(/3 round\(s\) recorded and heard again in the tab, no sound stored/);
    expect(heard).not.toMatch(/pause|silence/);
    expect(fluencyEvidence("opinion-01", 1, null).response).not.toContain("felt");   // one round: nothing to compare with
    expect(() => fluencyEvidence("x", 2, null)).toThrow();
    expect(() => fluencyEvidence("x", 1, "same", "speaking", 2)).toThrow();
    expect(() => fluencyEvidence("x", 0, "same")).toThrow();
    expect(() => fluencyEvidence("x", 2, "great" as never)).toThrow();
  });
  it("ends on a topic of another theme, one not answered yet when there is one", () => {
    const t = (id: string, group: string) => ({ id, group }), topics = [t("a1", "a"), t("a2", "a"), t("b1", "b"), t("b2", "b"), t("c1", "c")];
    expect(fluencyNewTopic(topics[0]!, topics, new Set())?.id).toBe("b1");
    expect(fluencyNewTopic(topics[0]!, topics, new Set(["b1", "b2"]))?.id).toBe("c1");
    expect(fluencyNewTopic(topics[0]!, topics, new Set(["b1", "b2", "c1"]))?.id).toBe("b1");
    expect(fluencyNewTopic(topics[4]!, topics, new Set())?.id).toBe("a1");
    expect(fluencyNewTopic(topics[0]!, topics.slice(0, 2), new Set())).toBeNull();
    expect(fluencyNewTopicEvidence("a1", "b1")).toMatchObject({ skill: "speaking", taskId: "a1-fluency-432-new-topic", status: "ungraded" });
    expect(() => fluencyNewTopicEvidence("a1", "a1")).toThrow();
  });
});
