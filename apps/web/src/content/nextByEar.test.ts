import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, earLevel, placeOfTheme } from "@hospodar/domain";
import { earOffer } from "./nextByEar.ts";
import { isNovella, novellaLessons, videoLessons } from "./listening.ts";
import { videoScenes } from "./videoScenes.ts";

const topicOf = (l: unknown) => (l as { topic?: string }).topic;
const heard = (ids: readonly string[]) => novellaLessons.filter(l => ids.includes(l.id)).reduce((s, l) =>
  addDiagnostic(s, { skill: "listening", taskId: l.questions[0]!.id, correct: false, status: "scored" }), blankState());
const watched = [...videoLessons.map(l => ({ id: l.id, topic: topicOf(l), level: l.level_target })), ...videoScenes.map(s => ({ id: s.id, topic: s.topic, level: s.level }))];

describe("a recording without a picture after a video or a filmed conversation (IV2-02)", () => {
  it("every story and everything watched has a theme and a level the rule knows", () => {
    for (const x of [...watched, ...novellaLessons.map(l => ({ id: l.id, topic: topicOf(l), level: l.level_target }))]) {
      expect(placeOfTheme(x.topic), x.id).not.toBeNull();
      expect(earLevel(x.level), x.id).not.toBeNull();
    }
  });
  it("after each of them a story of the same theme waits, read by a person and only heard", () => {
    for (const w of watched) {
      const o = earOffer(w, blankState())!;
      expect(o.place, w.id).toBe(placeOfTheme(w.topic));
      expect(placeOfTheme(topicOf(o.lesson)), w.id).toBe(o.place);
      expect(isNovella(o.lesson) && /\.mp3$/.test(o.lesson.path), w.id).toBe(true);
    }
  });
  it("a story the learner has already answered is not offered again; with the theme used up the offer says it is another theme", () => {
    const w = watched.find(x => x.topic === "work")!, first = earOffer(w, blankState())!.lesson.id;
    expect(earOffer(w, heard([first]))!.lesson.id).not.toBe(first);
    const work = novellaLessons.filter(l => topicOf(l) === "work").map(l => l.id);
    const other = earOffer(w, heard(work))!;
    expect(work).not.toContain(other.lesson.id);
    expect(other.place).toBeNull();
    expect(earOffer(w, heard(novellaLessons.map(l => l.id)))).toBeNull();
  });
});
