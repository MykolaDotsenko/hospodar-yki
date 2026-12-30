import { describe, expect, it } from "vitest";
import { blankState, checkSeen, CHECK_AGAIN_MAX, completeMission, DISCOVERY_CHECK_DAYS, discoveryModeNow, discoveryStatus, plusLocalDays, stanceOutcomes, type LearnerState } from "../src/index.ts";

const set = { id: "any-set" };
const at = (day: string) => new Date(`${day}T10:00:00`);
/** One saved run as every set saves it: the attempt, and after the first run the card due in seven days. */
const save = (state: LearnerState, day: string, right: boolean, tag = "xx run") => {
  const first = !state.cards[set.id];
  const next = completeMission(state, { taskId: set.id, grammarTag: tag, firstAnswer: "a", firstCorrect: right, secondAnswer: "", repairCorrect: null, transferText: "oma lause" }, at(day));
  if (first) next.cards[set.id] = { ...next.cards[set.id]!, due: plusLocalDays(at(day), DISCOVERY_CHECK_DAYS) };
  return next;
};

describe("a missed seven-day check comes back (spaced-retrieval, error-bottleneck-deliberate)", () => {
  const run = save(blankState(), "2026-12-01", true);
  it("a missed check returns a week after the last try until a first answer is right, at most twice more", () => {
    expect(CHECK_AGAIN_MAX).toBe(2);
    expect(discoveryStatus(set, run, "2026-12-08")).toEqual({ state: "due", opens: "2026-12-08" });
    const missed = save(run, "2026-12-08", false);
    expect(discoveryStatus(set, missed, "2026-12-14")).toEqual({ state: "waiting", opens: "2026-12-15", again: true });
    expect(discoveryStatus(set, missed, "2026-12-15")).toEqual({ state: "due", opens: "2026-12-15", again: true });
    expect(discoveryModeNow(discoveryStatus(set, missed, "2026-12-15"))).toBe("check");
    // a late return counts its week from the day it was really taken
    const twice = save(missed, "2026-12-20", false);
    expect(discoveryStatus(set, twice, "2026-12-26")).toMatchObject({ state: "waiting", opens: "2026-12-27" });
    expect(discoveryStatus(set, save(twice, "2026-12-27", false), "2027-03-01")).toEqual({ state: "done" });
    expect(discoveryStatus(set, save(missed, "2026-12-15", true), "2027-03-01")).toEqual({ state: "done" });
  });
  it("a check that went well never returns, and a missed first run still has its check on new material after seven days", () => {
    expect(discoveryStatus(set, save(run, "2026-12-08", true), "2027-03-01")).toEqual({ state: "done" });
    expect(discoveryStatus(set, save(blankState(), "2026-12-01", false), "2026-12-08")).toEqual({ state: "due", opens: "2026-12-08" });
  });
  it("the sentences of a check may be shown only after it was taken", () => {
    const missed = save(run, "2026-12-08", false);
    expect([discoveryStatus(set, blankState(), "2026-12-01"), discoveryStatus(set, run, "2026-12-02"), discoveryStatus(set, run, "2026-12-08")].map(checkSeen)).toEqual([false, false, false]);
    expect([discoveryStatus(set, missed, "2026-12-09"), discoveryStatus(set, save(missed, "2026-12-15", true), "2026-12-15")].map(checkSeen)).toEqual([true, true]);
  });
  it("the first check stays the result that is shown; a return never replaces it", () => {
    let s = save(blankState(), "2026-12-01", true, "sn run q:2>2/2 s:1>1 p:1");
    s = save(s, "2026-12-08", false, "sn d7 q:1/2 s:0"); s = save(s, "2026-12-15", true, "sn d7 q:2/2 s:1");
    expect(stanceOutcomes(set.id, s.attempts).check).toMatchObject({ questions: { first: 1, of: 2 }, stance: { first: false } });
  });
});
