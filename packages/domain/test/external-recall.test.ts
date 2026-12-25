import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, externalEarlierTransfer, externalEvidence, externalRecall, externalRecallEvidence, externalRecallsDue,
  externalReducer, laterRecallDays, nextExternalRecallDay, laterRecallSkill, startExternal, toExternalMission, todayPlan,
  type ExternalMission, type ExternalSourceItem, type LearnerState, type SkillTurn } from "../src/index.ts";
const turns = (days: Record<"reading" | "listening" | "writing" | "speaking", number>): SkillTurn[] => (Object.entries(days) as [SkillTurn["skill"], number][]).sort((a, b) => a[1] - b[1])
  .map(([skill, n]) => ({ skill, reason: n ? "least_practised" : "never_practised", days: n, right: 0, of: 0 }));

const root = new URL("../../../", import.meta.url);
const items = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8")).items as ExternalSourceItem[];
const all = ["sources/audio/oph-adult-spoken-finnish-2026-10.json", "sources/learning/a2-b1-verified-source-missions-2026-10.json",
  "sources/audio/authentic-dialogues-2026-10.json"].flatMap(items).map(toExternalMission).filter((m): m is ExternalMission => m !== null);

/** Finish a mission at local noon of `day` (as the screen does: both ungraded records). */
function finish(state: LearnerState, m: ExternalMission, day: string): LearnerState {
  let s = startExternal(m);
  s = externalReducer(s, m, { type: "ANSWER", text: "Asiakas haluaa varata ajan." });
  s = externalReducer(s, m, { type: "CONTINUE" });
  s = externalReducer(s, m, { type: "SUBMIT_TRANSFER", text: "Hei, haluaisin ilmoittautua kurssille." });
  for (const e of externalEvidence(s, m)) state = addDiagnostic(state, e, new Date(`${day}T12:00:00`));
  return state;
}
const named = (days: number) => all.find(m => m.laterDays === days)!;

describe("external-source missions come back for the later own recall on the day their task names (spaced retrieval, MEM-01)", () => {
  it("external recall: the delay is read only from an unambiguous Finnish phrase; a text without one stays a suggestion", () => {
    expect(laterRecallDays("Kysy seuraavana päivänä sama asia eri sanoin.")).toBe(1);
    expect(laterRecallDays("Muistele huomenna kolmea hyödyllistä ilmaisua.")).toBe(1);   // «kolmea» is not «kolmen päivän päästä»
    expect(laterRecallDays("Laadi kahden päivän päästä vastaava kysymys.")).toBe(2);
    expect(laterRecallDays("Muodosta kolmen päivän päästä uusi kysymys ilman mallia.")).toBe(3);
    expect(laterRecallDays("Kirjoita viikon päästä lyhyt viesti.")).toBe(7);
    expect(laterRecallDays("Viikon kuluttua kirjoita vastaava reklamaatio.")).toBe(7);
    expect(laterRecallDays("Kerro ensi viikolla, miten pyytäisit apua.")).toBe(7);
    expect(laterRecallDays("Miten aloitat pienen keskustelun toisena päivänä?")).toBeNull();
    expect(laterRecallDays("Mitä kahta kysymystä voisit käyttää?")).toBeNull();
    expect(laterRecallDays("Kerro huomenna ja viikon päästä.")).toBeNull();                 // two days disagree: no guess
    expect(laterRecallDays("huomennakin")).toBeNull();
    expect(laterRecallDays(null)).toBeNull();
    // every loaded mission with a later task either has a day or keeps it a suggestion — never a day the text does not name
    for (const m of all) expect(m.laterDays === null || (m.later_fi !== null && laterRecallDays(m.later_fi) === m.laterDays)).toBe(true);
    expect(all.filter(m => m.laterDays !== null).length).toBeGreaterThan(20);
  });

  it("external recall: closed before the named day, open from it until answered once, then answered — never before the mission is finished", () => {
    const m = named(3);
    expect(externalRecall(m, blankState(), "2026-12-20")).toEqual({ state: "none" });
    const s = finish(blankState(), m, "2026-12-01");
    expect(externalRecall(m, s, "2026-12-03")).toEqual({ state: "upcoming", opens: "2026-12-04", finished: "2026-12-01" });
    expect(externalRecall(m, s, "2026-12-04")).toEqual({ state: "due", opens: "2026-12-04", finished: "2026-12-01" });
    expect(externalRecall(m, s, "2026-12-30").state).toBe("due");                                 // a late learner still gets it
    expect(() => externalRecallEvidence(m, s, "Mitä kurssi maksaa?", "2026-12-03")).toThrow(/upcoming/);
    const ev = externalRecallEvidence(m, s, "Mitä kurssi maksaa?", "2026-12-05");
    expect(ev).toEqual({ skill: "speaking", taskId: `${m.id}-later`, status: "ungraded",
      response: "[own recall 4 days after the mission, no source, no model] Mitä kurssi maksaa?" });
    const after = addDiagnostic(s, ev, new Date("2026-12-05T12:00:00"));
    expect(externalRecall(m, after, "2026-12-06")).toEqual({ state: "answered" });
    expect(() => externalRecallEvidence(m, after, "uudestaan", "2026-12-06")).toThrow(/answered/);
    expect(() => externalRecallEvidence(m, s, "   ", "2026-12-05")).toThrow(/Write something/);
  });

  it("external recall: a mission whose record left the bounded history is not scheduled (no reminder rather than a wrong day); an archived recall counts as answered", () => {
    const m = named(7);
    const s = finish(blankState(), m, "2026-12-01");
    const evicted = { ...s, diagnostics: [], archivedDiagnosticIds: [`${m.id}`, `${m.id}-transfer`] };
    expect(externalRecall(m, evicted, "2026-12-20")).toEqual({ state: "none" });
    expect(externalRecall(m, { ...s, archivedDiagnosticIds: [`${m.id}-later`] }, "2026-12-20")).toEqual({ state: "answered" });
    const noDay = all.find(x => x.later_fi && x.laterDays === null);
    if (noDay) expect(externalRecall(noDay, finish(blankState(), noDay, "2026-12-01"), "2027-01-30")).toEqual({ state: "none" });
  });

  it("external recall: due recalls are listed oldest first and become one «Сьогодні» step after scheduled grammar, before new practice", () => {
    const a = named(1), b = named(7);
    let s = finish(blankState(), b, "2026-12-01");
    s = finish(s, a, "2026-12-06");
    expect(externalRecallsDue(all, s, "2026-12-07").map(x => x.mission.id)).toEqual([a.id]);
    expect(externalRecallsDue(all, s, "2026-12-08").map(x => [x.mission.id, x.opens])).toEqual([[a.id, "2026-12-07"], [b.id, "2026-12-08"]]);
    const base = { delayedDue: 0, phrasesDue: 0, grammarDue: 1, hasAnyEvidence: true, turns: turns({ reading: 1, listening: 1, writing: 1, speaking: 1 }) };
    expect(todayPlan({ ...base, recallsDue: 2 }).map(x => [x.kind, x.reason, x.count]))
      .toEqual([["grammar_review", "scheduled_today", 1], ["own_recall", "named_day", 2], ["skill_practice", "least_practised", 1]]);
    expect(todayPlan(base).some(x => x.kind === "own_recall")).toBe(false);
  });

  it("external recall: the nearest day a recall opens is named with how many open then; an open or answered one is not «next»", () => {
    const a = named(1), b = named(3), c = all.filter(m => m.laterDays === 3)[1]!;
    let s = finish(blankState(), a, "2026-12-01");
    s = finish(s, b, "2026-12-01");
    s = finish(s, c, "2026-12-01");
    expect(nextExternalRecallDay(all, s, "2026-12-01")).toEqual({ day: "2026-12-02", count: 1 });
    expect(nextExternalRecallDay(all, s, "2026-12-02")).toEqual({ day: "2026-12-04", count: 2 });  // a is open now, not next
    expect(nextExternalRecallDay(all, s, "2026-12-04")).toBeNull();
    expect(nextExternalRecallDay(all, blankState(), "2026-12-04")).toBeNull();
  });

  it("external recall: «Kirjoita …» is writing, every other later task is said and typed; the earlier text is offered only for comparing and without the app's tag", () => {
    expect(laterRecallSkill({ later_fi: "Viikon kuluttua kirjoita vastaava lyhyt reklamaatio." })).toBe("writing");
    expect(laterRecallSkill({ later_fi: "Kerro viikon kuluttua uudesta tilanteesta." })).toBe("speaking");
    const m = named(3);
    const s = finish(blankState(), m, "2026-12-01");
    expect(externalEarlierTransfer(m, s.diagnostics)).toBe("Hei, haluaisin ilmoittautua kurssille.");
    expect(externalEarlierTransfer(m, [])).toBeNull();
    expect(JSON.stringify(externalRecall(m, s, "2026-12-05"))).not.toMatch(/score|correct|level|percent/i);
  });
});
