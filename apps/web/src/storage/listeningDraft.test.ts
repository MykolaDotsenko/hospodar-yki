import { describe, expect, it } from "vitest";
import { listeningReducer, secondListens, startListening, type ListeningSession } from "@hospodar/domain";
import { listeningLessons, novellaLessons, talkLessons } from "../content/listening.ts";
import { listeningFingerprint, listeningPayload, validListeningDraft } from "./listeningDraft.ts";

const lesson = listeningLessons[0]!;
const prediction = "Luulen, että puhutaan vesikatkosta.";
const start = () => startListening(lesson);
const audio = () => listeningReducer(listeningReducer(start(), lesson,
  { type: "SUBMIT_PREDICTION", text: prediction }), lesson, { type: "AUDIO_STARTED" });
function answerAll(s: ListeningSession = audio()) {
  if (s.phase === "listen") s = listeningReducer(s, lesson, { type: "BEGIN_QUESTIONS" });
  for (const q of lesson.questions) s = listeningReducer(s, lesson, { type: "ANSWER", questionId: q.id, optionIndex: q.correct_index });
  return s;
}
describe("LEARN Listening support-aware checkpoint reducer replay", () => {
  it("accepts editable prediction, real audio start, frozen answers and later transcript review", () => {
    expect(validListeningDraft(listeningPayload(start(), prediction, lesson), lesson)).toBe(true);
    let s = audio();
    expect(validListeningDraft(listeningPayload(s, "", lesson), lesson)).toBe(true);
    s = listeningReducer(s, lesson, { type: "BEGIN_QUESTIONS" });
    expect(validListeningDraft(listeningPayload(s, "0", lesson), lesson)).toBe(true);
    s = listeningReducer(s, lesson, { type: "ANSWER", questionId: lesson.questions[0]!.id, optionIndex: 0 });
    expect(validListeningDraft(listeningPayload(s, "", lesson), lesson)).toBe(true);
    const feedback = answerAll();
    expect(validListeningDraft(listeningPayload(feedback, "", lesson), lesson)).toBe(true);
    const review = listeningReducer(feedback, lesson, { type: "OPEN_REVIEW" });
    expect(validListeningDraft(listeningPayload(review, "", lesson), lesson)).toBe(true);
    const done = listeningReducer(review, lesson, { type: "FINISH" });
    expect(validListeningDraft(listeningPayload(done, "", lesson), lesson)).toBe(false);
  });
  it("the second listen to missed places resumes at its place with the choice being made; a forged or half-done one is refused", () => {
    let s = listeningReducer(audio(), lesson, { type: "BEGIN_QUESTIONS" });
    for (const q of lesson.questions) s = listeningReducer(s, lesson, { type: "ANSWER", questionId: q.id, optionIndex: (q.correct_index + 1) % 3 });
    expect(s.phase).toBe("second");
    const misses = secondListens(s, lesson), ok = (x: ListeningSession, input = "") => validListeningDraft(listeningPayload(x, input, lesson), lesson);
    expect(misses).toHaveLength(lesson.questions.length);
    const key = misses[0]!.correct_index, own = s.answers[misses[0]!.id]!;
    expect([ok(s), ok(s, String(key)), ok(s, String(own)), ok(s, "7")]).toEqual([true, true, false, false]);
    const answered = listeningReducer(s, lesson, { type: "SECOND_ANSWER", optionIndex: key });
    expect([ok(answered), ok(answered, String(key))]).toEqual([true, false]);
    const next = listeningReducer(answered, lesson, { type: "SECOND_NEXT" }), asked = listeningReducer(next, lesson, { type: "SECOND_KEY" });
    expect([ok(next), ok(asked)]).toEqual([true, true]);
    let feedback = listeningReducer(asked, lesson, { type: "SECOND_NEXT" });
    for (const _ of misses.slice(2)) feedback = listeningReducer(listeningReducer(feedback, lesson, { type: "SECOND_KEY" }), lesson, { type: "SECOND_NEXT" });
    expect([feedback.phase, ok(feedback), ok(listeningReducer(feedback, lesson, { type: "OPEN_REVIEW" }))]).toEqual(["feedback", true, true]);
    expect(ok({ ...answered, phase: "feedback" })).toBe(false);
    expect(ok({ ...next, second: { ...next.second!, at: 3 } })).toBe(false);
    expect(ok({ ...s, second: { at: 0, answers: { forged: 1 } } })).toBe(false);
    // a mission paused at its keys before this step existed: it opens at those keys, not back at the questions
    const { second: _none, ...before } = feedback;
    expect(ok(before)).toBe(true);
  });
  it("persists supported, ungraded listening attribution and prevents forging independent work", () => {
    let supported = listeningReducer(start(), lesson, { type: "SKIP_PREDICTION" });
    supported = listeningReducer(supported, lesson, { type: "REQUEST_SUPPORT", kind: "slow" });
    supported = listeningReducer(supported, lesson, { type: "REQUEST_SUPPORT", kind: "transcript" });
    supported = listeningReducer(supported, lesson, { type: "BEGIN_QUESTIONS" });
    for (const q of lesson.questions)
      supported = listeningReducer(supported, lesson, { type: "ANSWER", questionId: q.id, optionIndex: 0 });
    expect(validListeningDraft(listeningPayload(supported, "", lesson), lesson)).toBe(true);
    expect(validListeningDraft({ ...listeningPayload(supported, "", lesson), session: { ...supported, support: [] } }, lesson)).toBe(false);
    expect(validListeningDraft({ ...listeningPayload(supported, "", lesson), session: { ...supported, audioStarts: -1 } }, lesson)).toBe(false);
  });
  it("refuses forged feedback, question skips, oversized answers, foreign or changed content", () => {
    const s = start(), p = listeningPayload(s, "", lesson);
    expect(validListeningDraft({ ...p, session: { ...s, phase: "feedback" } }, lesson)).toBe(false);
    expect(validListeningDraft({ ...p, session: { ...s, phase: "questions", index: lesson.questions.length } }, lesson)).toBe(false);
    expect(validListeningDraft({ ...p, session: { ...s, support: ["transcript"] } }, lesson)).toBe(false);
    expect(validListeningDraft({ ...p, session: { ...s, answers: { forged: 1 } } }, lesson)).toBe(false);
    expect(validListeningDraft({ ...p, session: { ...s, secret: true } }, lesson)).toBe(false);
    expect(validListeningDraft({ ...p, input: "x".repeat(401) }, lesson)).toBe(false);
    expect(validListeningDraft({ ...p, contentFingerprint: "old" }, lesson)).toBe(false);
    expect(validListeningDraft({ ...p, surprise: "x" }, lesson)).toBe(false);
    expect(listeningFingerprint({ ...lesson, questions: lesson.questions.map((q, i) =>
      i === 0 ? { ...q, correct_index: (q.correct_index + 1) % q.options_fi.length } : q) })).not.toBe(listeningFingerprint(lesson));
  });
  it("cannot restore invalid selected answers or skip audio without transcript support", () => {
    const s = listeningReducer(audio(), lesson, { type: "BEGIN_QUESTIONS" });
    expect(validListeningDraft(listeningPayload(s, "999", lesson), lesson)).toBe(false);
    expect(validListeningDraft(listeningPayload(s, "-1", lesson), lesson)).toBe(false);
    expect(validListeningDraft(listeningPayload(s, "1.1", lesson), lesson)).toBe(false);
    expect(validListeningDraft({ ...listeningPayload(s, "", lesson), session: { ...s, audioStarts: 0 } }, lesson)).toBe(false);
  });
});

describe("LEARN Listening: words marked in the review after the own answers", () => {
  const review = () => listeningReducer(answerAll(), lesson, { type: "OPEN_REVIEW" });
  const terms = ["pysäkki", "kuljettaja"];
  it("a pause in the review keeps the marked words; only glossed words of the lesson, only in the review", () => {
    const marked = listeningReducer(listeningReducer(review(), lesson, { type: "MARK_WORD", term: terms[0]! }), lesson, { type: "MARK_WORD", term: terms[1]! });
    expect(validListeningDraft(listeningPayload(marked, "", lesson), lesson, terms)).toBe(true);
    expect(validListeningDraft(listeningPayload(marked, "", lesson), lesson)).toBe(false);                 // not a glossed word of this lesson
    expect(validListeningDraft(listeningPayload(marked, "", lesson), lesson, [terms[0]!])).toBe(false);
    const unmarked = listeningReducer(listeningReducer(marked, lesson, { type: "MARK_WORD", term: terms[0]! }), lesson, { type: "MARK_WORD", term: terms[1]! });
    expect(validListeningDraft(listeningPayload(unmarked, "", lesson), lesson, terms)).toBe(true);
    const feedback = answerAll();
    for (const forged of [{ ...feedback, review: [terms[0]!] }, { ...review(), review: [] }, { ...review(), review: [terms[0]!, terms[0]!] }])
      expect(validListeningDraft(listeningPayload(forged as ListeningSession, "", lesson), lesson, terms)).toBe(false);
  });
});

describe("LEARN listening in parts (UIO-02): the checkpoint replays the alternation of recording and questions", () => {
  const P = listeningLessons.find(l => l.id === "talk-lahihoitajan-opinnot")!;             // parts of 1, 2 and 1 questions
  const whole = listeningLessons.find(l => !l.parts)!;
  const ok = (s: ListeningSession, input = "") => validListeningDraft(listeningPayload(s, input, P), P);
  const step = (s: ListeningSession, ...events: Parameters<typeof listeningReducer>[2][]) => events.reduce((x, e) => listeningReducer(x, P, e), s);
  const answer = (i: number) => ({ type: "ANSWER" as const, questionId: P.questions[i]!.id, optionIndex: P.questions[i]!.correct_index });   // right answers: no second try before the keys
  it("every LEARN long lesson with cues and evidence has parts; a lesson without them has none", () => {
    expect(listeningLessons.filter(l => l.parts).map(l => l.id)).toEqual(
      ["b1long-03-verkkokaupan-palautus", "b1long-04-muuttunut-bussireitti", "b1long-05-taloyhtion-pihatalkoot", "b1long-06-uimahallin-uusi-ryhma",
        "b1plus-nimi", "b1plus-yksio", "b1plus-kehityskeskustelu", "a21-tarja", "a21-huoltomies", "a21-tarjoukset", "a21-perhepaiva", "a21-uusi-laakariaika", "a21-sarin-vuoro", "a21-viikonlopun-saa", "a21-henkilokortti",
        "b21-saunavuoro", "b21-museo-ilman-teksteja", "b21-yojunalla", "b21-lupiinit",
        "a21-pyora-kunnossa", "a21-kissa-kadonnut", "a21-paivaretki", "a21-kakkukahvit", "a22-kimppakyyti", "a22-vaatekerays", "video-jenni", "video-claes", "video-kinola", ...novellaLessons.map(l => l.id), ...talkLessons.filter(l => l.id !== "talk-yrittajaksi-vahingossa").map(l => l.id) /* that one: all three answers stand in one sentence, which is not cut */]);
    expect(P.parts!.map(p => p.questionIds.length)).toEqual([1, 2, 1]);
    expect(whole.parts).toBeUndefined();
    // Derived, not content: the unit serialises exactly as its repository file (the editor check is bound to that hash).
    expect(Object.keys(P)).not.toContain("parts");
    expect(JSON.stringify(P)).not.toContain('"parts"');
  });
  it("accepts each real step: mode chosen, part heard, question, back to the recording, two questions of one part, the keys", () => {
    let s = step(startListening(P), { type: "SKIP_PREDICTION" }, { type: "AUDIO_STARTED" }, { type: "LISTEN_IN_PARTS", on: true });
    expect(ok(s)).toBe(true);
    s = step(s, { type: "PART_HEARD" }); expect(ok(s)).toBe(true);
    s = step(s, { type: "BEGIN_QUESTIONS" }); expect(ok(s, "1")).toBe(true);
    s = step(s, answer(0)); expect([s.phase, ok(s)]).toEqual(["listen", true]);
    s = step(s, { type: "PART_HEARD" }, { type: "BEGIN_QUESTIONS" }, answer(1)); expect([s.phase, ok(s)]).toEqual(["questions", true]);
    s = step(s, answer(2)); expect([s.phase, ok(s)]).toEqual(["listen", true]);
    s = step(s, { type: "PART_HEARD" }, { type: "BEGIN_QUESTIONS" }, answer(3)); expect([s.phase, ok(s)]).toEqual(["feedback", true]);
    expect(ok(step(s, { type: "OPEN_REVIEW" }))).toBe(true);
    // Switched back to the whole recording before the first answer: an ordinary draft again.
    const back = step(startListening(P), { type: "SKIP_PREDICTION" }, { type: "LISTEN_IN_PARTS", on: true }, { type: "LISTEN_IN_PARTS", on: false });
    expect("parts" in back).toBe(false); expect(ok(back)).toBe(true);
  });
  it("rejects a forged draft: a question before its part was heard, parts on a lesson without them, an impossible count, a whole-recording draft back in the recording", () => {
    const heard = step(startListening(P), { type: "SKIP_PREDICTION" }, { type: "AUDIO_STARTED" }, { type: "LISTEN_IN_PARTS", on: true }, { type: "PART_HEARD" });
    const asked = step(heard, { type: "BEGIN_QUESTIONS" });
    expect(ok({ ...asked, parts: 0 })).toBe(false);                                         // the question without the part
    expect(ok({ ...heard, parts: 9 })).toBe(false);
    expect(ok({ ...heard, parts: 1.5 })).toBe(false);
    const w = listeningReducer(listeningReducer(startListening(whole), whole, { type: "SKIP_PREDICTION" }), whole, { type: "AUDIO_STARTED" });
    expect(validListeningDraft(listeningPayload({ ...w, parts: 0 }, "", whole), whole)).toBe(false);
    const after = step(asked, answer(0));                                                   // parts: in the recording again, one answer given
    const { parts: _p, ...noParts } = after;
    expect(ok(noParts as ListeningSession)).toBe(false);                                    // the same state without parts never happens
    // With the text open (support) a question may come without the part; the support stays on record.
    const supported = step(startListening(P), { type: "SKIP_PREDICTION" }, { type: "LISTEN_IN_PARTS", on: true }, { type: "REQUEST_SUPPORT", kind: "transcript" }, { type: "BEGIN_QUESTIONS" });
    expect(ok(supported)).toBe(true);
    expect(ok({ ...supported, support: [] })).toBe(false);
  });
});
