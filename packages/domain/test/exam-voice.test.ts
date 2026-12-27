import { describe, expect, it } from "vitest";
import { PART_BEGINS, RUN_CUES, spokenFi, talkCues, type ExamItem } from "../src/index.ts";

type Turn = Pick<ExamItem, "id" | "sourceId" | "taskKind" | "line" | "said">;
const sound = { path: "x.ogg" } as never;
const turns: Turn[] = [
  { id: "n1", sourceId: "n", taskKind: "narrative" as never },
  { id: "a1", sourceId: "a", taskKind: "dialogue" as never, line: sound }, { id: "a2", sourceId: "a", taskKind: "dialogue" as never, line: sound },
  { id: "b1", sourceId: "b", taskKind: "dialogue" as never, line: sound },
  { id: "s1", sourceId: "s", taskKind: "situations" as never, said: sound }, { id: "s2", sourceId: "s", taskKind: "situations" as never, said: sound },
  { id: "o1", sourceId: "o", taskKind: "opinion" as never },
];
const all = (m: "read" | "sound" | "answer") => turns.map(t => talkCues(turns, t, m).join("+"));

describe("the voice of the speaking part (EXAM-PILLAR-04, TZ-EXAM-11)", () => {
  it("exam voice: every task is announced once by its number and read first, a preparation has its beginning and its end, a situation is read before it is heard, and inside a conversation nothing is announced", () => {
    expect(all("read")).toEqual(["task-1+read-task", "task-2+read-talk", "read-talk", "read-talk", "task-3+read-situation", "read-situation", "task-4+read-task"]);
    expect(talkCues(turns, turns[0]!, "prepare")).toEqual(["prepare"]);
    expect(all("sound")).toEqual(["", "talk", "", "talk", "situation", "situation", ""]);
    expect(all("answer")).toEqual(["prepare-over", "", "", "", "speak", "speak", "prepare-over"]);
  });
  it("exam voice: a command only says what happens now — short, without numbers in digits, without a word about how to answer", () => {
    for (const s of [...Object.values(RUN_CUES), ...Object.values(PART_BEGINS)]) {
      expect(s).toMatch(/^[A-ZÄÖ].*[.]$/);
      expect(s.split(/\s+/).length).toBeLessThanOrEqual(8);
      expect(s).not.toMatch(/\d|oikea|väärä|vihje|muista|hyvin|virallinen/i);
    }
    expect(spokenFi("Aikaa on 45 minuuttia ja 90 tehtävää.")).toBe("Aikaa on neljäkymmentäviisi minuuttia ja yhdeksänkymmentä tehtävää.");
  });
});
