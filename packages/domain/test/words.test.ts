/**
 * Words met in a text come back for review (glosses + spaced-retrieval + keyword-mnemonic-retrieval; research #27 COG-01,
 * COG-08, PSY-04; registry «isolated-word-lists-only»). The learner marks a word only after its meaning was shown; the
 * text's final save schedules it for the next day; on its day the word returns IN ITS SENTENCE, the own meaning comes
 * first, the gloss only after it, then an own new Finnish sentence — all ungraded.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blankState, buildDataExport, completePractice, glossBaseParts, glossSentence, hasOwnCue, inspectWebLearnBackup, isSpacedKind, listeningEvidence,
  listeningReducer, markedWord, markedWordIds, myWords, practiceDue, practiceEvidence, practiceReducer, practiceSeenBefore, practiceView, readState, readingEvidence,
  readingReducer, readingView, scheduleMarkedWords, serialiseDataExport, spacedOutcome, startListening, startPractice, startReading, validatePracticeCard,
  wordCard, wordCardId, ReadingError, ListeningError,
  type LearnerState, type ListeningLesson, type PracticeCard, type ReadingItem, type WordSource } from "../src/index.ts";

const root = new URL("../../../", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const item: ReadingItem = (() => {
  const pack = read("learning/exercises/b1/contextual/reading-pack-v1.json").items as ReadingItem[];
  const glosses = read("learning/exercises/b1/contextual/reading-glosses-v1.json").items as { reading_item_id: string; glosses: ReadingItem["glosses"] }[];
  const i = pack.find(x => glosses.some(g => g.reading_item_id === x.id))!;
  return { ...i, glosses: glosses.find(g => g.reading_item_id === i.id)!.glosses };
})();
const src: WordSource = { id: item.id, title_fi: item.title_fi, text: item.text_fi, kind: "reading" };
const g0 = item.glosses![0]!;
const card = wordCard(src, g0, "pending_S2_teacher_review")!;
const DAY1 = new Date(Date.UTC(2026, 11, 20, 9)), DAY2 = new Date(Date.UTC(2026, 11, 21, 9)), DAY3 = new Date(Date.UTC(2026, 11, 22, 9));
const ymd = (d: Date) => d.toISOString().slice(0, 10);

const answerAll = (s0 = startReading(item)) => item.questions.reduce((s, q) => readingReducer(s, item, {
  type: "ANSWER", questionId: q.id, value: q.type === "single_choice" ? "0" : q.type === "true_false" ? "true" : "Oma vastaus.",
}), s0);
const run = (c: PracticeCard, judgement: "same" | "partly" | "different", cue?: string) => {
  let s = practiceReducer(startPractice(c), c, { type: "ANSWER", value: "заяву, яку подають" });
  s = practiceReducer(s, c, { type: "JUDGE", judgement });
  if (cue !== undefined) s = practiceReducer(s, c, { type: "SET_CUE", text: cue });
  s = practiceReducer(s, c, { type: "CONTINUE" });
  return practiceReducer(s, c, { type: "SUBMIT_TRANSFER", text: "Lähetin eilen hakemuksen." });
};

describe("a marked word's card: the word in its own sentence, the meaning only after the own answer", () => {
  it("ids are stable ASCII per text and word, and leave room for the transfer suffix", () => {
    expect(wordCardId("ctx-reading-02", "Ilmoitustaululle")).toBe("w-ctx-reading-02-ilmoitustaululle");
    expect(wordCardId("t", "sää")).toBe("w-t-saa");
    expect(wordCardId("t", "ei pysähdy")).toBe("w-t-ei-pysahdy");
    expect(wordCardId("t", "Säilytä")).toBe(wordCardId("t", "säilytä"));
    expect(card.id).toMatch(/^[a-z\d_-]{1,90}$/);
  });
  it("the sentence is the one holding the word as a whole word; a long sentence is cut around it", () => {
    const text = "Talo on vanha. Pihalla on kissa ja koira! Kissan nimi on Musti.\nKoira nukkuu.";
    expect(glossSentence(text, "kissa")).toBe("Pihalla on kissa ja koira!");
    expect(glossSentence(text, "Kissan")).toBe("Kissan nimi on Musti.");
    expect(glossSentence(text, "nukkuu")).toBe("Koira nukkuu.");
    expect(glossSentence(text, "kiss")).toBeNull();                                   // never a part of another word
    const long = `Alku. ${"sana ".repeat(80)}keskellä ${"sana ".repeat(80)}loppu.`;
    const cut = glossSentence(long, "keskellä")!;
    // Free speech may run on without a full stop: the long sentence is cut between words, never inside one.
    for (const w of cut.replace(/…/g, "").trim().split(" ")) expect(long.split(" ")).toContain(w);
    expect(cut.length).toBeLessThan(200);
    expect(cut).toContain("keskellä");
    expect(cut.startsWith("…") && cut.endsWith("…")).toBe(true);
  });
  it("the dictionary form is read only when written as «форма — значення» (a compound may have several parts)", () => {
    expect(glossBaseParts("hakemus — заява")).toEqual([{ fi: "hakemus", uk: "заява" }]);
    expect(glossBaseParts("vahvistus — підтвердження; viesti — повідомлення")).toEqual([{ fi: "vahvistus", uk: "підтвердження" }, { fi: "viesti", uk: "повідомлення" }]);
    for (const bad of [undefined, "", "заява", "hakemus — application", "hakemus - заява"]) expect(glossBaseParts(bad)).toBeNull();
  });
  it("the card: the word in its own sentence (emphasised there, never alone), gloss and dictionary form only in the reveal, a new sentence last", () => {
    expect(validatePracticeCard(card)).toBe(true);
    expect(card).toMatchObject({ kind: "word", attemptSkill: "reading", transferSkill: "writing", group: item.title_fi });
    expect(card.prompt).toHaveLength(1);                                                          // registry «isolated-word-lists-only»
    expect(card.prompt[0]).toMatchObject({ lang: "fi", mark: g0.term_fi, label_uk: "Речення з тексту, який ти читав(ла)" });
    expect(item.text_fi).toContain(card.prompt[0]!.text);
    expect(markedWord(card)).toBe(g0.term_fi);
    expect(JSON.stringify(card.prompt)).not.toContain(g0.gloss_uk);
    expect(card.reveal[0]).toEqual({ label_uk: "Значення в цьому реченні", text: g0.gloss_uk, lang: "uk" });
    const s = startPractice(card);
    expect(practiceView(s, card)).toMatchObject({ reveal: null, transfer: null });                  // nothing of the meaning before the answer
    expect(card.transfer.lang).toBe("uk");
    expect(card.transfer.text).toContain(`«${glossBaseParts(g0.base_uk)?.[0]?.fi ?? g0.term_fi}»`);
    expect(isSpacedKind(card) && hasOwnCue(card)).toBe(true);
    const heard = wordCard({ ...src, kind: "listening" }, g0, "x")!;
    expect(heard.prompt[0]!.label_uk).toBe("Речення із запису, який ти слухав(ла)");
    expect(wordCard(src, { term_fi: "eitekstissä", gloss_uk: "немає" }, "x")).toBeNull();
  });
  it("a compound word without one dictionary form is practised as it stands in the text", () => {
    const c = wordCard({ id: "t", title_fi: "T", text: "Saat vahvistusviestin pian.", kind: "reading" },
      { term_fi: "vahvistusviestin", gloss_uk: "повідомлення-підтвердження", base_uk: "vahvistus — підтвердження; viesti — повідомлення" }, "x")!;
    expect(c.reveal.map(l => l.label_uk)).toEqual(["Значення в цьому реченні", "Частина слова", "Значення", "Частина слова", "Значення"]);
    expect(c.transfer.text).toContain("«vahvistusviestin»");
  });
  it("the validator refuses a word card that would leak, choose, claim listening or lose its word", () => {
    const bad: PracticeCard[] = [
      { ...card, choice: { options_fi: ["a", "b"], correct_index: 0 } },
      { ...card, attemptSkill: "listening" },
      { ...card, transferSkill: "speaking" },
      { ...card, prompt: card.prompt.map(l => { const { mark: _m, ...x } = l; return x; }) },
      { ...card, prompt: [{ ...card.prompt[0]!, mark: "eitekstissä" }] },
      { ...card, prompt: [...card.prompt, { label_uk: "Підказка", text: g0.gloss_uk, lang: "uk" }] },  // the meaning printed before the answer
      { ...card, reviewStatus: "published" },
    ];
    for (const c of bad) expect(validatePracticeCard(c)).toBe(false);
  });
});

describe("marking a word in a text is no support and changes no answer", () => {
  it("reading: only an opened word, only while the text is shown; a toggle; nothing else in the session moves", () => {
    const s0 = startReading(item);
    expect(() => readingReducer(s0, item, { type: "MARK_WORD", term: g0.term_fi })).toThrow(ReadingError);     // not opened yet
    const opened = readingReducer(s0, item, { type: "GLOSS", term: g0.term_fi });
    const marked = readingReducer(opened, item, { type: "MARK_WORD", term: g0.term_fi });
    expect(marked).toEqual({ ...opened, review: [g0.term_fi] });
    expect(readingView(marked, item).review).toEqual([g0.term_fi]);
    expect(readingReducer(marked, item, { type: "MARK_WORD", term: g0.term_fi })).toEqual(opened);       // unmarked: as before
    expect(() => readingReducer(opened, item, { type: "MARK_WORD", term: "eitekstissä" })).toThrow(ReadingError);
    // after the answers a gloss supports nothing — and marking does not either
    const fb = readingReducer(answerAll(), item, { type: "GLOSS", term: g0.term_fi });
    const fbMarked = readingReducer(fb, item, { type: "MARK_WORD", term: g0.term_fi });
    expect(fbMarked.glossFrom).toBeUndefined();
    const judged = item.questions.filter(q => q.type === "open").reduce((s, q) => readingReducer(s, item, { type: "JUDGE", questionId: q.id, judgement: "same" }), fbMarked);
    const tr = readingReducer(judged, item, { type: "TO_TRANSFER", kind: "writing" });
    expect(() => readingReducer(tr, item, { type: "MARK_WORD", term: g0.term_fi })).toThrow(ReadingError);  // the text is hidden now
    const done = readingReducer(tr, item, { type: "SUBMIT_TRANSFER", text: "Oma teksti." });
    expect(done.review).toEqual([g0.term_fi]);                                         // the final save reads them here
  });
  it("reading evidence is the same with or without marked words", () => {
    const finish = (s: ReturnType<typeof startReading>) => {
      const j = item.questions.filter(q => q.type === "open").reduce((x, q) => readingReducer(x, item, { type: "JUDGE", questionId: q.id, judgement: "same" }), s);
      return readingReducer(readingReducer(j, item, { type: "TO_TRANSFER", kind: "writing" }), item, { type: "SUBMIT_TRANSFER", text: "Oma teksti." });
    };
    const fb = readingReducer(answerAll(), item, { type: "GLOSS", term: g0.term_fi });
    expect(readingEvidence(finish(readingReducer(fb, item, { type: "MARK_WORD", term: g0.term_fi })), item)).toEqual(readingEvidence(finish(fb), item));
  });
  it("listening: only in the review after the own answers; a toggle; the evidence does not change", () => {
    const lesson: ListeningLesson = { id: "l1", title_fi: "Bussi", path: "assets/audio/x.ogg", duration_seconds: 60, narrators_type: "human",
      questions: [{ id: "q1", prompt_fi: "Mikä?", options_fi: ["a", "b"], correct_index: 0 }] };
    let s = listeningReducer(listeningReducer(startListening(lesson), lesson, { type: "SKIP_PREDICTION" }), lesson, { type: "AUDIO_STARTED" });
    s = listeningReducer(s, lesson, { type: "BEGIN_QUESTIONS" });
    expect(() => listeningReducer(s, lesson, { type: "MARK_WORD", term: "bussi" })).toThrow(ListeningError);
    s = listeningReducer(s, lesson, { type: "ANSWER", questionId: "q1", optionIndex: 1 });
    expect(() => listeningReducer(s, lesson, { type: "MARK_WORD", term: "bussi" })).toThrow(ListeningError);     // feedback: not yet
    const review = listeningReducer(s, lesson, { type: "OPEN_REVIEW" });
    const marked = listeningReducer(review, lesson, { type: "MARK_WORD", term: "pysäkki" });
    expect(marked).toEqual({ ...review, review: ["pysäkki"] });
    expect(listeningReducer(marked, lesson, { type: "MARK_WORD", term: "pysäkki" })).toEqual(review);
    for (const bad of ["", " ", "x".repeat(41)]) expect(() => listeningReducer(review, lesson, { type: "MARK_WORD", term: bad })).toThrow(ListeningError);
    const done = listeningReducer(marked, lesson, { type: "FINISH" });
    expect(done.review).toEqual(["pysäkki"]);
    expect(listeningEvidence(done, lesson)).toEqual(listeningEvidence(listeningReducer(review, lesson, { type: "FINISH" }), lesson));
  });
});

describe("scheduling marked words and their review in «Практика»", () => {
  it("a newly marked word comes back the next day and counts no review and no failure; marking it again brings it back to day 1", () => {
    const st = scheduleMarkedWords(blankState(), [card.id, card.id], DAY1);
    expect(st.cards[card.id]).toEqual({ stage: 0, due: ymd(DAY2), reviews: 0, failures: 0, lastCorrect: false, lastReviewed: "" });
    expect(scheduleMarkedWords(st, [], DAY1)).toBe(st);
    const learnt = { ...st, cards: { ...st.cards, [card.id]: { stage: 3, due: "2027-01-10", reviews: 3, failures: 1, lastCorrect: true, lastReviewed: "2026-12-27", ownCue: "мій образ" } } };
    expect(scheduleMarkedWords(learnt, [card.id], DAY1).cards[card.id]).toEqual({ stage: 0, due: ymd(DAY2), reviews: 3, failures: 1, lastCorrect: true, lastReviewed: "2026-12-27", ownCue: "мій образ" });
  });
  it("only words with a card in this build are scheduled; the learner's own words are those in the schedule", () => {
    expect(markedWordIds(item.id, [g0.term_fi, "eitekstissä"], [card])).toEqual([card.id]);
    expect(markedWordIds(item.id, undefined, [card])).toEqual([]);
    const other = wordCard(src, item.glosses![1]!, "x")!;
    expect(myWords(scheduleMarkedWords(blankState(), [card.id], DAY1), [card, other])).toEqual([card]);
  });
  it("not due on the day of marking; due the next day; «same» climbs 1 → 3 days, anything else → tomorrow; own cue kept", () => {
    const st = scheduleMarkedWords(blankState(), [card.id], DAY1);
    expect(practiceDue(st, [card], ymd(DAY1))).toEqual([]);
    expect(practiceDue(st, [card], ymd(DAY2))).toEqual([card]);
    expect(practiceSeenBefore(st, card)).toBe(true);
    const same = run(card, "same");
    expect(spacedOutcome(st, same, card, DAY2)).toEqual({ kind: "next_in", days: 1 });          // the same 1/3/7/14/30 steps as phrases
    const after = completePractice(st, same, card, DAY2);
    expect(after.cards[card.id]).toMatchObject({ stage: 1, due: ymd(DAY3), reviews: 1, failures: 0 });
    expect(spacedOutcome(after, run(card, "same"), card, DAY3)).toEqual({ kind: "next_in", days: 3 });
    const missed = run(card, "partly", "схоже на «хакер»");
    expect(spacedOutcome(st, missed, card, DAY2)).toEqual({ kind: "back_tomorrow" });
    const again = completePractice(st, missed, card, DAY2);
    expect(again.cards[card.id]).toMatchObject({ stage: 0, due: ymd(DAY3), failures: 1, ownCue: "схоже на «хакер»" });
  });
  it("the review saves an ungraded own meaning (reading) and an ungraded new sentence (writing) — never a score", () => {
    const ev = practiceEvidence(run(card, "same"), card, { review: true });
    expect(ev).toEqual([
      { skill: "reading", taskId: card.id, status: "ungraded", response: "[own meaning of a word marked in a text, recalled in its sentence; self-compared same] заяву, яку подають" },
      { skill: "writing", taskId: `${card.id}-transfer`, status: "ungraded", response: "[new situation, no model shown] Lähetin eilen hakemuksen." },
    ]);
    expect(`${card.id}-transfer`).toMatch(/^[a-z\d_-]{1,100}$/i);
  });
  it("a state with marked words reads back unchanged and survives export → restore", () => {
    const st: LearnerState = scheduleMarkedWords(blankState(), [card.id], DAY1);
    expect(readState(JSON.stringify(st)).state).toEqual(st);
    const r = inspectWebLearnBackup(serialiseDataExport(buildDataExport({
      learn: { state: st, revision: 2, imports: [] }, exam: { current: null, history: [] }, exportedAt: DAY1 })));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.state.cards[card.id]).toEqual(st.cards[card.id]);
  });
});
