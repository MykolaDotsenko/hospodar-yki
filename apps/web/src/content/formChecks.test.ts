import { describe, expect, it } from "vitest";
import { blankState, type LearnerState } from "@hospodar/domain";
import { formChecksDue } from "./formChecks.ts";
import { sessionCandidates } from "./session.ts";
import { inputSets } from "./structuredInput.ts";
import { discoverySets } from "./corpusDiscovery.ts";

const card = (due: string, reviews: number) => ({ stage: 1, due, reviews, failures: 0, lastCorrect: true, lastReviewed: null }) as unknown as LearnerState["cards"][string];

describe("formChecksDue: the seven-day checks of form sets that are open today", () => {
  it("both kinds of set in one list, the longest waiting first; not before the day, not after the check, never a set the learner has not opened — and «План заняття» gets the same list", () => {
    const [a, b, c] = inputSets, [d, e] = discoverySets;
    const state: LearnerState = { ...blankState(), cards: {
      [a!.id]: card("2026-12-08", 1), [d!.id]: card("2026-12-05", 1),           // open
      [b!.id]: card("2026-12-09", 1), [c!.id]: card("2026-12-01", 2), [e!.id]: card("2026-12-01", 0) } };   // tomorrow; answered; never run
    const due = formChecksDue(state, "2026-12-08");
    expect(due.map(f => [f.id, f.view, f.opens])).toEqual([[d!.id, "discovery", "2026-12-05"], [a!.id, "meaning", "2026-12-08"]]);
    expect(due.map(f => f.title_uk)).toEqual([d!.title_uk, a!.title_uk]);
    expect(sessionCandidates(state, new Date("2026-12-08T09:00:00")).review.forms).toEqual([d!.id, a!.id]);
    expect(formChecksDue(blankState(), "2026-12-08")).toEqual([]);
  });
});
