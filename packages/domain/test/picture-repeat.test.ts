import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, earlierDescription, nextPictureRepeatDay, pictureEvidence, pictureRecallEvidence, pictureReducer, pictureRepeats,
  pictureRepeatsDue, startPicture, type LearnerState, type PictureBank, type PictureLesson } from "../src/index.ts";

const lesson = (id: string, level: string, more: Partial<PictureLesson> = {}): PictureLesson => ({ lesson_id: id, image_id: `img-${id}`, level, topic: "t",
  skills: ["writing"], initial_prompt_fi: "Mitä näet kuvassa?", scaffold_after_attempt_fi: ["Kuvassa on tori."], transfer_prompt_fi: "Olet torilla. Kysy hintaa.",
  response_status: "ungraded", ...more });
const LESSONS = [lesson("tori", "A2.1"), lesson("kauppa", "A1.3"), lesson("kirppis", "A2.2"), lesson("posti", "B1.2"), lesson("bussi", "A2.1"),
  lesson("juna", "A2.2", { later_fi: "Kerro kolmen päivän päästä, miten junamatka meni." }), lesson("ratikka", "A2.2"),
  lesson("aani", "A2.1", { audio_id: "a", listen_fi: "Mitä nainen sanoo?" })];
const PLACE: Record<string, string> = { tori: "services", kauppa: "services", kirppis: "services", posti: "services", aani: "services", bussi: "travel", juna: "travel", ratikka: "travel" };
const bank: PictureBank = { lessons: LESSONS, placeOf: id => PLACE[id] ?? null };
const at = (day: string) => new Date(`${day}T12:00:00`);
const by = (id: string) => LESSONS.find(l => l.lesson_id === id)!;
/** The whole mission finished on `day`, through the real reducer and evidence. */
function done(state: LearnerState, id: string, day: string, first = `Kuvassa on ${id}.`): LearnerState {
  const l = by(id);
  let s = pictureReducer(startPicture(l), l, { type: "SUBMIT_FIRST", text: first });
  s = pictureReducer(pictureReducer(s, l, { type: "CONTINUE" }), l, { type: "SUBMIT_TRANSFER", text: "Paljonko tämä maksaa?" });
  return pictureEvidence(s, l).reduce((st, e) => addDiagnostic(st, e, at(day)), state);
}

describe("a photo mission returns after a week with another photo (IV-REQ-06, spaced-retrieval)", () => {
  it("a week after the last photo of a place comes one photo of it never met before, nearest in level; not a day earlier", () => {
    const s = done(blankState(), "tori", "2026-12-01");
    expect(pictureRepeatsDue(bank, s, "2026-12-07")).toEqual([]);
    expect(nextPictureRepeatDay(bank, s, "2026-12-07")).toEqual({ day: "2026-12-08", count: 1 });
    const [r, ...more] = pictureRepeatsDue(bank, s, "2026-12-08");
    expect(more).toEqual([]);
    expect([r!.place, r!.earlier.lesson_id, r!.next.lesson_id]).toEqual(["services", "tori", "kirppis"]);   // A1.3 is as near to A2.1 as A2.2: the harder one
    expect(nextPictureRepeatDay(bank, s, "2026-12-08")).toBeNull();
  });
  it("one return per place however many missions were done, and a new one starts the week again", () => {
    let s = done(done(blankState(), "tori", "2026-12-01"), "kauppa", "2026-12-04");
    expect(pictureRepeats(bank, s).map(r => [r.place, r.opens])).toEqual([["services", "2026-12-11"]]);
    s = done(s, "bussi", "2026-12-02");
    expect(pictureRepeatsDue(bank, s, "2026-12-20").map(r => r.place)).toEqual(["travel", "services"]);     // oldest first
  });
  it("a mission that names its own day comes back from memory first; the week to the new photo starts with that answer", () => {
    let s = done(blankState(), "juna", "2026-12-01");
    expect(pictureRepeats(bank, s)).toEqual([]);
    s = addDiagnostic(s, pictureRecallEvidence(by("juna"), s, "Matka meni hyvin.", "2026-12-06"), at("2026-12-06"));
    expect(pictureRepeats(bank, s).map(r => [r.next.lesson_id, r.since, r.opens])).toEqual([["ratikka", "2026-12-06", "2026-12-13"]]);
  });
  it("a photo met elsewhere is not a new one; with no unmet photo, no photo mission or no known day nothing is offered", () => {
    const s = done(blankState(), "tori", "2026-12-01");
    expect(pictureRepeats({ ...bank, metImages: new Set(["img-kirppis"]) }, s)[0]!.next.lesson_id).toBe("kauppa");
    expect(pictureRepeats({ ...bank, metImages: new Set(["img-kirppis", "img-kauppa", "img-posti"]) }, s)).toEqual([]);
    expect(pictureRepeats(bank, blankState())).toEqual([]);
    expect(pictureRepeats(bank, done(blankState(), "aani", "2026-12-01"))).toEqual([]);                      // a voice mission is another task
    expect(pictureRepeats(bank, { ...blankState(), archivedDiagnosticIds: ["tori", "tori-transfer"] })).toEqual([]);
  });
  it("after the new photo the learner's own first description of the earlier one stands beside it: same place, at least a week old, no grade", () => {
    const s = done(done(done(blankState(), "kauppa", "2026-11-20", "Tässä on kauppa."), "tori", "2026-12-01", "Kuvassa on tori ja ihmisiä."), "bussi", "2026-12-02");
    expect(earlierDescription(by("kirppis"), bank, s, "2026-12-08")).toEqual({ lesson: by("tori"), text: "Kuvassa on tori ja ihmisiä.", days: 7 });
    expect(earlierDescription(by("kirppis"), bank, s, "2026-12-05")!.lesson.lesson_id).toBe("kauppa");        // the market photo is only four days old
    expect(earlierDescription(by("aani"), bank, s, "2026-12-08")).toBeNull();
    expect(earlierDescription(by("ratikka"), bank, done(blankState(), "tori", "2026-11-01"), "2026-12-08")).toBeNull();
  });
});
