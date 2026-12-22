import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { actPhraseCards, actPhrases, blankState, completePractice, myPhrases, PHRASE_MARKS_MAX, plusLocalDays, practiceDraft, practiceDue, practiceReducer, practiceView, reactionCard, restorePracticeDraft,
  restoreSeriesDraft, scheduleMarkedWords, seriesReducer, spacedOutcome, startPractice, startSeries, togglePhrase, validatePracticeCard, type PracticeCard, type ReactionItem, type SeriesEvent, type SpeechAct } from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const acts = read("learning/exercises/b1/high-yield/speech-acts-v1.json").items as SpeechAct[];
const cards = acts.flatMap(actPhraseCards);
const now = new Date("2026-12-22T10:00:00");
const run = (card: PracticeCard, judgement: "same" | "partly", events: Parameters<typeof practiceReducer>[2][] = []) =>
  [{ type: "ANSWER", value: "Oma lause" } as const, { type: "JUDGE", judgement } as const, ...events, { type: "CONTINUE" } as const, { type: "SUBMIT_TRANSFER", text: "Uusi lause." } as const]
    .reduce((s, e) => practiceReducer(s, card, e), startPractice(card));

describe("set phrases of a speech act come back for review (chunk-learning, spaced-retrieval)", () => {
  it("set phrases: every phrase of every act makes one valid card that asks from the meaning and never prints the phrase before the own answer", () => {
    expect(cards).toHaveLength(acts.length * 3);
    expect(new Set(cards.map(c => c.id)).size).toBe(cards.length);
    for (const c of cards) {
      expect(validatePracticeCard(c), c.id).toBe(true);
      const start = startPractice(c), fi = c.reveal[0]!.text;
      expect(JSON.stringify(practiceView(start, c)), c.id).not.toContain(fi);
      expect(c.prompt.every(l => l.lang === "uk"), c.id).toBe(true);
      expect(practiceView(practiceReducer(start, c, { type: "ANSWER", value: "Oma lause" }), c).reveal).toEqual(c.reveal);
      expect(`${c.id}-transfer`).toMatch(/^[a-z\d_-]{1,100}$/);
    }
  });

  it("set phrases: only marked ones are scheduled, from the next day; recalled = one step up, not recalled = tomorrow again; nothing is scored", () => {
    const [a, b] = cards as [PracticeCard, PracticeCard];
    expect(practiceDue(blankState(), cards, plusLocalDays(now, 1))).toEqual([]);                      // never a list to drill
    const marked = scheduleMarkedWords(blankState(), [a.id, b.id], now);
    expect(marked.cards[a.id]).toMatchObject({ stage: 0, reviews: 0, failures: 0 });                  // marking is not a review
    expect(practiceDue(marked, cards, "2026-12-22")).toEqual([]);
    expect(practiceDue(marked, cards, "2026-12-23").map(c => c.id)).toEqual([a.id, b.id]);
    expect(myPhrases(marked, cards).map(c => c.id)).toEqual([a.id, b.id]);
    const day = new Date("2026-12-23T10:00:00");
    const recalled = run(a, "same"), missed = run(b, "partly");
    expect(spacedOutcome(marked, recalled, a, day)).toEqual({ kind: "next_in", days: 1 });
    expect(spacedOutcome(marked, missed, b, day)).toEqual({ kind: "back_tomorrow" });
    const after = completePractice(marked, recalled, a, day);
    expect(after.cards[a.id]!.reviews).toBe(1);
    expect(after.diagnostics.every(d => d.status === "ungraded" && d.skill === "speaking")).toBe(true);
    expect(after.diagnostics.map(d => d.response)).toEqual(expect.arrayContaining(["[marked set phrase, recalled from its meaning; self-compared same] Oma lause", "[new situation, no model shown] Uusi lause."]));
  });

  it("set phrases: a reaction card offers its act's phrases only beside the model; the marks go with the one save and survive a kept draft; at most five", () => {
    const item = (read("learning/exercises/b1/high-yield/speaking-reaction-bank.json").items as ReactionItem[]).find(i => (i as ReactionItem & { act: string }).act === "ask")!;
    const act = acts.find(a => a.act === "ask")!, card = reactionCard(item, act), [p, q] = actPhrases(act);
    expect(reactionCard(item).phrases).toBeUndefined();
    expect(() => practiceReducer(startPractice(card), card, { type: "MARK_PHRASE", id: p!.cardId })).toThrow();        // not before the own answer
    let s = practiceReducer(startPractice(card), card, { type: "ANSWER", value: "Voitko auttaa?" });
    expect(() => practiceReducer(s, card, { type: "MARK_PHRASE", id: "ph-act-refuse-ehka-ensi-kerralla" })).toThrow();  // another act's phrase
    for (const id of [p!.cardId, q!.cardId, q!.cardId]) s = practiceReducer(s, card, { type: "MARK_PHRASE", id });        // the second one ticked and unticked
    expect(s.marked).toEqual([p!.cardId]);
    const kept = practiceDraft(s, "", now)!;
    expect(restorePracticeDraft(kept, card)!.session.marked).toEqual([p!.cardId]);
    expect(restorePracticeDraft({ ...kept, session: { ...kept.session, marked: ["ph-foreign"] } }, card)).toBeNull();
    const done = run(card, "same", [{ type: "MARK_PHRASE", id: p!.cardId }]);
    const state = completePractice(blankState(), done, card, now);
    expect(Object.keys(state.cards)).toEqual([p!.cardId]);                                                           // the phrase, not the reaction card
    let many: string[] = []; for (const c of cards.slice(0, 7)) many = togglePhrase(many, c.id);
    expect(many).toHaveLength(PHRASE_MARKS_MAX);
  });

  it("set phrases: in the series they are marked only after the own check, and a kept series keeps them", () => {
    const id = actPhrases(acts[0]!)[0]!.cardId;
    const ids = ["a", "b"], said: SeriesEvent[] = [{ type: "ANSWER" }, { type: "ANSWER" }];
    const review = said.reduce(seriesReducer, startSeries(ids, "aloud"));
    expect(() => seriesReducer(review, { type: "MARK_PHRASE", id })).toThrow();
    const events: SeriesEvent[] = [...said, { type: "CHECK", moves: [0] }, { type: "MARK_PHRASE", id }];
    expect(restoreSeriesDraft({ ids, mode: "aloud", events, value: "", savedAt: now.toISOString() }, () => true)!.run.marked).toEqual([id]);
    const again = [...events, { type: "NEXT" } as const, { type: "CHECK", moves: [0, 1] } as const, { type: "NEXT" } as const].reduce(seriesReducer, startSeries(ids, "aloud"));
    expect(again).toMatchObject({ phase: "again", marked: [id] });
  });
});
