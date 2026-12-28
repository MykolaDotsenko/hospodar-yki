import { describe, expect, it } from "vitest";
import { focusCountsOf, weakLead, weakPlaces, wentWell, type FocusAnswer, type NewTask, type WeakSpot } from "../src/index.ts";

/** «Слабкі місця» of the preparation (yki-constructive-alignment, error-bottleneck-deliberate, EXAM-PILLAR-06, TZ-EXAM-16). */
const at = (day: string, h = 10) => `${day}T${String(h).padStart(2, "0")}:00:00.000Z`;
const sim = (day: string, ...counts: WeakSpot[]) => ({ finishedAt: at(day), counts });
const detail = (missed: number, of: number): WeakSpot => ({ skill: "listening", focus: "detail", missed, of });
const task = (day: string, good: boolean | null = true, h = 12): NewTask => ({ at: at(day, h), good });
const none = () => [];
const only = (tasks: NewTask[]) => () => tasks;
const answers = (day: string, marks: string): FocusAnswer[] => [...marks].map((m, i) => ({ skill: "listening", focus: "detail", right: m === "+", at: `${day}T10:${String(i).padStart(2, "0")}:00.000Z` }));

describe("where a weak place comes from", () => {
  it("a simulation counts when at least two questions and a third of the kind were missed", () => {
    expect(weakPlaces([sim("2027-01-04", detail(3, 5))], [], none, "2027-01-04")).toEqual([
      { skill: "listening", focus: "detail", missed: 3, of: 5, from: "simulation", on: "2027-01-04", state: "new", returns: null, done: 0, today: 0 }]);
    for (const [missed, of] of [[1, 2], [1, 1], [2, 7], [0, 5]] as const) expect(weakPlaces([sim("2027-01-04", detail(missed, of))], [], none, "2027-01-04")).toEqual([]);
  });
  it("in the own answers of writing and speaking one gap out of four is enough: there is no luck in it", () => {
    const own = (missed: number, of: number) => weakPlaces([sim("2027-01-04", { skill: "writing", focus: "points", missed, of })], [], none, "2027-01-04").length;
    expect([own(2, 8), own(1, 8), own(1, 1), own(0, 3)]).toEqual([1, 0, 1, 0]);
  });
  it("the newest simulation that asked enough about it decides, and an older one stands while the newer asked too little", () => {
    const old = sim("2027-01-04", detail(4, 6));
    expect(weakPlaces([old, sim("2027-01-20", detail(1, 6))], [], none, "2027-01-20")).toEqual([]);
    expect(weakPlaces([sim("2027-01-20", detail(1, 1)), old], [], none, "2027-01-20")).toMatchObject([{ missed: 4, on: "2027-01-04" }]);
  });
  it("in the exercises half of the latest five to eight first answers have to be wrong", () => {
    const places = (marks: string) => weakPlaces([], answers("2027-01-04", marks), none, "2027-01-04");
    expect(places("+-+--")).toMatchObject([{ missed: 3, of: 5, from: "exercises" }]);
    expect(places("---++")).toMatchObject([{ missed: 3, of: 5 }]);
    expect(places("+-+-")).toEqual([]);                                               // too few
    expect(places("+-+-++-+")).toEqual([]);
    expect(places("----++++++++")).toEqual([]);                                        // a whole window of newer answers went better
  });
  it("the later of a simulation and the exercises stands", () => {
    expect(weakPlaces([sim("2027-01-02", detail(3, 5))], answers("2027-01-04", "---++-"), none, "2027-01-04")).toMatchObject([{ from: "exercises", missed: 4, of: 6 }]);
    expect(weakPlaces([sim("2027-01-08", detail(0, 5))], answers("2027-01-04", "---++-"), none, "2027-01-08")).toEqual([]);
  });
});

describe("when a weak place is over", () => {
  const seen = [sim("2027-01-04", detail(3, 5))], after = (tasks: NewTask[], today: string) => weakPlaces(seen, [], only(tasks), today);
  it("one good new task lets it rest for a week, and another one after that week ends it", () => {
    expect(after([task("2027-01-05")], "2027-01-06")).toMatchObject([{ state: "rests", returns: "2027-01-12", done: 1 }]);
    expect(after([task("2027-01-05")], "2027-01-12")).toMatchObject([{ state: "back", returns: null }]);
    expect(after([task("2027-01-05"), task("2027-01-06")], "2027-01-11")).toMatchObject([{ state: "rests" }]);     // two in a row are still one week's memory
    expect(after([task("2027-01-05"), task("2027-01-12")], "2027-01-12")).toEqual([]);
  });
  it("a new task that goes badly starts the week again", () => {
    expect(after([task("2027-01-05"), task("2027-01-12", false)], "2027-01-13")).toMatchObject([{ state: "new", done: 2 }]);
    expect(after([task("2027-01-05"), task("2027-01-12", false), task("2027-01-13")], "2027-01-14")).toMatchObject([{ state: "rests", returns: "2027-01-20" }]);
  });
  it("tasks finished before it was seen do not count, and a task without a key counts as done", () => {
    expect(after([task("2027-01-04", true, 9), task("2027-01-03")], "2027-01-04")).toMatchObject([{ state: "new", done: 0 }]);
    expect(after([task("2027-01-05", null)], "2027-01-12")).toMatchObject([{ state: "back", done: 1 }]);
  });
  it("two tasks a day are enough even when they go badly", () => {
    expect(after([task("2027-01-05", false, 10), task("2027-01-05", false, 11)], "2027-01-05")).toMatchObject([{ state: "rests", returns: "2027-01-06", today: 2 }]);
    expect(after([task("2027-01-05", false, 10), task("2027-01-05", false, 11)], "2027-01-06")).toMatchObject([{ state: "new", today: 0 }]);
  });
  it("went well: at most a third wrong", () => expect([wentWell(3, 3), wentWell(2, 3), wentWell(1, 2), wentWell(3, 5), wentWell(0, 0)]).toEqual([true, true, false, false, false]));
});

describe("order and turns", () => {
  const seen = [sim("2027-01-04", detail(3, 5), { skill: "reading", focus: "reason", missed: 4, of: 6 }, { skill: "speaking", focus: "example", missed: 1, of: 1 })];
  it("what came back stands first, then the most missed, then what rests", () => {
    const places = weakPlaces(seen, [], skill => skill === "listening" ? [task("2027-01-05")] : skill === "reading" ? [task("2027-01-10")] : [], "2027-01-12");
    expect(places.map(p => [p.skill, p.state])).toEqual([["listening", "back"], ["speaking", "new"], ["reading", "rests"]]);
  });
  it("a place that had its task today lets the other parts have their turn, and only the learner's parts count", () => {
    const places = weakPlaces(seen, [], skill => skill === "reading" ? [task("2027-01-05", false)] : [], "2027-01-05");
    expect(places[0]).toMatchObject({ skill: "reading", state: "new", today: 1 });
    expect(weakLead(places, ["reading", "listening", "speaking"])?.skill).toBe("listening");
    expect(weakLead(places, ["reading"])).toBeNull();
  });
});

it("stored counts are read as they are or dropped, never guessed", () => {
  expect(focusCountsOf([detail(1, 4), detail(2, 4), { skill: "listening", focus: "linked", missed: 1, of: 1 }, { skill: "reading", focus: "detail", missed: 3, of: 2 }, null, { skill: "speaking", focus: "clear", missed: 0, of: 1 }]))
    .toEqual([detail(1, 4), { skill: "speaking", focus: "clear", missed: 0, of: 1 }]);
  expect([focusCountsOf(undefined), focusCountsOf("x")]).toEqual([[], []]);
});
