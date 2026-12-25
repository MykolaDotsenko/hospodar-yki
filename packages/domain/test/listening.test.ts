import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addDiagnostic, answerPassages, answerPlaces, blankState, secondListens, isVideoLesson, listeningEvidence, listeningParts, parseVttCues, AUDIO_NOTE_FIELDS_UK, AUDIO_NOTE_MAX_CHARS, listeningReducer, listeningView, printedText, startListening, validateListeningLesson,
  ListeningError, type ListeningLesson } from "../src/index.ts";

const lessons: ListeningLesson[] = JSON.parse(readFileSync(new URL("../../../learning/exercises/b1/audio-long/lessons.json", import.meta.url), "utf8")).lessons;
const L = lessons[0]!;
const run = (events: Parameters<typeof listeningReducer>[2][]) => events.reduce((s, e) => listeningReducer(s, L, e), startListening(L));
const answerAll = (pick: (i: number) => number) => L.questions.map((q, i) => ({ type: "ANSWER" as const, questionId: q.id, optionIndex: pick(i) }));

describe("listening mission (IV-REQ-04)", () => {
  it("all 6 real lessons are valid and synthetic single-voice", () => {
    expect(lessons).toHaveLength(6);
    for (const l of lessons) { expect(validateListeningLesson(l)).toBe(true); expect(listeningView(startListening(l), l).synthetic).toBe(true); }
  });
  it("a lesson may be a video of a real speaker under assets/video, never a file from elsewhere", () => {
    const video = { ...L, path: "assets/video/open/jenni-puhekieli.webm" };
    expect(isVideoLesson(video) && validateListeningLesson(video)).toBe(true);
    expect(isVideoLesson(L)).toBe(false);
    for (const path of ["https://example.org/x.webm", "assets/video/../x.webm", "assets/video/open/x.mp4", "assets/images/x.webm"])
      expect(validateListeningLesson({ ...L, path }), path).toBe(false);
  });
  it("questions require starting the audio first; no transcript or key before answering", () => {
    const s = run([{ type: "SKIP_PREDICTION" }]);
    expect(() => listeningReducer(s, L, { type: "BEGIN_QUESTIONS" })).toThrow(ListeningError);
    const q = run([{ type: "SKIP_PREDICTION" }, { type: "AUDIO_STARTED" }, { type: "BEGIN_QUESTIONS" }]);
    const v = listeningView(q, L);
    expect(v.question!.kind).toBe("gist");
    expect([v.showTranscript, v.allowSubtitles, v.results]).toEqual([false, false, null]);
    expect(JSON.stringify(v)).not.toContain("why_uk");
  });
  it("independent run is scored per question; keys/why appear only in feedback; transcript only in review", () => {
    const s = run([{ type: "SUBMIT_PREDICTION", text: "Vesi" }, { type: "AUDIO_STARTED" }, { type: "BEGIN_QUESTIONS" },
      ...answerAll(i => L.questions[i]!.correct_index === 0 && i === 0 ? 0 : (L.questions[i]!.correct_index + 1) % L.questions[i]!.options_fi.length)]);
    const fb = listeningView(s, L);
    expect(fb.phase).toBe("feedback");
    expect(fb.results![0]).toMatchObject({ isCorrect: true, key_fi: L.questions[0]!.options_fi[0] });
    // The own choice is named beside the key: a bare key after «Ще не так» reads as the learner's own answer.
    for (const [i, r] of fb.results!.entries()) expect(r.chosen_fi).toBe(L.questions[i]!.options_fi[r.chosen!]);
    expect(fb.results!.filter(r => !r.isCorrect).every(r => r.chosen_fi !== r.key_fi)).toBe(true);
    expect(fb.showTranscript).toBe(false);
    // discard only before the keys: after them a restart would score answers given with the keys known
    expect(listeningView(run([{ type: "SKIP_PREDICTION" }, { type: "AUDIO_STARTED" }, { type: "BEGIN_QUESTIONS" }]), L).discardable).toBe(true);
    expect(fb.discardable).toBe(false);
    const review = listeningReducer(s, L, { type: "OPEN_REVIEW" });
    expect(listeningView(review, L).discardable).toBe(false);
    expect(listeningView(review, L)).toMatchObject({ showTranscript: true, allowSubtitles: true });
    const ev = listeningEvidence(listeningReducer(review, L, { type: "FINISH" }), L);
    expect(ev.every(x => x.status === "scored")).toBe(true);
    expect(ev.filter(x => x.status === "scored" && x.correct)).toHaveLength(1);
    let st = blankState(); for (const e of ev) st = addDiagnostic(st, e);
    expect(st.diagnostics).toHaveLength(L.questions.length);
  });
  it("transcript or slow-speed support before answering → recorded ungraded, never scored", () => {
    const s = run([{ type: "SKIP_PREDICTION" }, { type: "REQUEST_SUPPORT", kind: "transcript" }, { type: "BEGIN_QUESTIONS" }]);
    expect(listeningView(s, L)).toMatchObject({ showTranscript: true, independent: false });
    const done = [...answerAll(i => L.questions[i]!.correct_index), { type: "FINISH" as const }].reduce((x, e) => listeningReducer(x, L, e), s);
    expect(listeningEvidence(done, L).every(x => x.status === "ungraded")).toBe(true);
  });
  it("first answers are frozen; out-of-order or invalid events are refused", () => {
    const s = run([{ type: "SKIP_PREDICTION" }, { type: "AUDIO_STARTED" }, { type: "BEGIN_QUESTIONS" }, answerAll(() => 1)[0]!]);
    expect(() => listeningReducer(s, L, { type: "ANSWER", questionId: L.questions[0]!.id, optionIndex: 0 })).toThrow(/not allowed/);
    expect(() => listeningReducer(s, L, { type: "ANSWER", questionId: L.questions[1]!.id, optionIndex: 9 })).toThrow(ListeningError);
    expect(() => listeningReducer(s, L, { type: "OPEN_REVIEW" })).toThrow(/not allowed/);
    expect(() => listeningEvidence(s, L)).toThrow();
  });
});

describe("strategic audio notes (strategic-audio-notes)", () => {
  it("three prompts for the learner's own notes — when, where, what — in Ukrainian, with a short limit", () => {
    expect(AUDIO_NOTE_FIELDS_UK.map(f => f.id)).toEqual(["when", "where", "what"]);
    for (const f of AUDIO_NOTE_FIELDS_UK) expect(f.label_uk).not.toMatch(/[äö]/i);
    expect(AUDIO_NOTE_MAX_CHARS).toBeGreaterThanOrEqual(100);
  });
});

describe("listening in parts (UIO-02 active media boundaries, LEARN only)", () => {
  const vtt = (l: ListeningLesson) => parseVttCues(readFileSync(new URL(`../../../${l.subtitles_path}`, import.meta.url), "utf8"));
  const withParts = (l: ListeningLesson): ListeningLesson => ({ ...l, parts: listeningParts(l.questions, vtt(l), l.duration_seconds) ?? undefined });
  // The stored lesson has one question in each part; here the third asks about the same stretch as the second, so two share a part.
  const stored = lessons.find(l => l.id === "b1long-05-taloyhtion-pihatalkoot")!;
  const P = withParts({ ...stored, questions: stored.questions.map((q, i) => i === 2 ? { ...q, evidence_fi: "Mukaan pystyi tulemaan vaikka vain puoleksi tunniksi" } : q) });
  const go = (events: Parameters<typeof listeningReducer>[2][], from = startListening(P)) => events.reduce((s, e) => listeningReducer(s, P, e), from);
  const answer = (i: number, pick = P.questions[i]!.correct_index) => ({ type: "ANSWER" as const, questionId: P.questions[i]!.id, optionIndex: pick });
  const begin = [{ type: "SKIP_PREDICTION" as const }, { type: "AUDIO_STARTED" as const }, { type: "LISTEN_IN_PARTS" as const, on: true }];

  it("parts: cut only at subtitle cue ends, in the order of the recording; each question sits in the part where its answer is said; the last part runs to the end", () => {
    for (const l of lessons.filter(x => x.questions.every(q => q.evidence_fi))) {
      const cues = vtt(l), parts = listeningParts(l.questions, cues, l.duration_seconds)!;
      expect(parts.length, l.id).toBeGreaterThanOrEqual(2);
      expect(parts.flatMap(p => p.questionIds), l.id).toEqual(l.questions.map(q => q.id));
      expect(parts[0]!.startSeconds).toBe(0);
      expect(parts[parts.length - 1]!.endSeconds).toBeGreaterThanOrEqual(cues[cues.length - 1]!.end);
      parts.forEach((p, i) => {
        if (i > 0) expect(p.startSeconds, l.id).toBe(parts[i - 1]!.endSeconds);
        if (i < parts.length - 1) expect(cues.some(c => c.end === p.endSeconds), `${l.id} part ${i + 1} ends at a cue end`).toBe(true);
        for (const id of p.questionIds) {                                  // the answer was said before the pause, inside this part
          const cue = cues.find(c => c.text.includes(l.questions.find(q => q.id === id)!.evidence_fi!))!;
          expect(cue.start >= p.startSeconds && cue.end <= p.endSeconds, `${id} in its part`).toBe(true);
        }
        expect(p.endSeconds - p.startSeconds, `${l.id} part ${i + 1} is a stretch, not a sentence`).toBeGreaterThan(15);
      });
    }
    expect(lessons.filter(x => x.questions.every(q => q.evidence_fi)).map(l => l.id)).toEqual(
      ["b1long-03-verkkokaupan-palautus", "b1long-04-muuttunut-bussireitti", "b1long-05-taloyhtion-pihatalkoot", "b1long-06-uimahallin-uusi-ryhma"]);
    expect(P.parts!.map(p => p.questionIds.length)).toEqual([1, 2, 1]);
  });
  it("parts: no honest cut, no parts — missing or ambiguous evidence, evidence across two cues, questions out of order, or a single part", () => {
    const cues = [{ start: 0, end: 10, text: "Yksi kaksi." }, { start: 11, end: 20, text: "Kolme neljä." }, { start: 21, end: 30, text: "Viisi kuusi. Yksi kaksi." }];
    const q = (id: string, evidence_fi?: string) => ({ id, prompt_fi: "?", options_fi: ["a", "b"], correct_index: 0, ...(evidence_fi ? { evidence_fi } : {}) });
    expect(listeningParts([q("1", "Kolme"), q("2", "Viisi")], cues, 30)!.map(p => [p.startSeconds, p.endSeconds])).toEqual([[0, 20], [20, 30]]);
    expect(listeningParts([q("1", "Kolme"), q("2")], cues, 30)).toBeNull();
    expect(listeningParts([q("1", "Yksi kaksi"), q("2", "Viisi")], cues, 30)).toBeNull();                 // said twice
    expect(listeningParts([q("1", "kaksi. Kolme"), q("2", "Viisi")], cues, 30)).toBeNull();               // across two cues
    expect(listeningParts([q("1", "Viisi"), q("2", "Kolme")], cues, 30)).toBeNull();                      // not in the order of the recording
    expect(listeningParts([q("1", "Kolme"), q("2", "neljä")], cues, 30)).toBeNull();                      // one part only
    expect(lessons[0]!.parts).toBeUndefined();                                                            // nothing is set on the stored lesson
  });
  it("parts: chosen only before the first answer and only where the lesson has parts; switching back leaves no trace", () => {
    expect(() => listeningReducer(run([{ type: "SKIP_PREDICTION" }]), L, { type: "LISTEN_IN_PARTS", on: true })).toThrow(ListeningError);   // a lesson without parts
    const on = go(begin);
    expect(on.parts).toBe(0);
    expect(listeningView(on, P)).toMatchObject({ canChooseParts: true, part: { n: 1, of: 3, heard: false, startSeconds: 0, last: false } });
    const off = go([{ type: "LISTEN_IN_PARTS", on: false }], on);
    expect("parts" in off).toBe(false);
    expect(listeningView(off, P).part).toBeNull();
    const later = go([...begin, { type: "PART_HEARD" }, { type: "BEGIN_QUESTIONS" }, answer(0)]);
    expect(() => listeningReducer(later, P, { type: "LISTEN_IN_PARTS", on: false })).toThrow(ListeningError);
    expect(listeningView(later, P).canChooseParts).toBe(false);
  });
  it("parts: the question comes only after its part was played to the boundary; then the recording goes on; questions of one part come together", () => {
    const s0 = go(begin);
    expect(() => listeningReducer(s0, P, { type: "BEGIN_QUESTIONS" })).toThrow(ListeningError);            // part 1 not heard yet
    const s1 = go([{ type: "PART_HEARD" }, { type: "PART_HEARD" }, { type: "BEGIN_QUESTIONS" }], s0);
    expect(s1.parts).toBe(1);                                                                              // hearing it twice counts once
    expect(listeningView(s1, P).question!.id).toBe(P.questions[0]!.id);
    const s2 = go([answer(0)], s1);
    expect([s2.phase, s2.index]).toEqual(["listen", 1]);                                                   // back to the recording
    expect(listeningView(s2, P).part).toMatchObject({ n: 2, heard: false, startSeconds: P.parts![0]!.endSeconds });
    expect(() => listeningReducer(s2, P, { type: "BEGIN_QUESTIONS" })).toThrow(ListeningError);            // part 2 not heard yet
    const s3 = go([{ type: "PART_HEARD" }, { type: "BEGIN_QUESTIONS" }, answer(1)], s2);
    expect([s3.phase, s3.index]).toEqual(["questions", 2]);                                                // the same part holds the next question
    const s4 = go([answer(2), { type: "PART_HEARD" }, { type: "BEGIN_QUESTIONS" }, answer(3, 1)], s3);
    expect(s4.phase).toBe("feedback");
    expect(listeningView(s4, P).part).toBeNull();                                                          // after the keys the player is free
  });
  it("parts: no text, key or explanation before the answers; the answers are independent first answers, scored like the whole recording", () => {
    const s = go([...begin, { type: "PART_HEARD" }, { type: "BEGIN_QUESTIONS" }]);
    const v = listeningView(s, P);
    expect([v.showTranscript, v.allowSubtitles, v.results, v.independent]).toEqual([false, false, null, true]);
    expect(JSON.stringify(v)).not.toMatch(/why_uk|evidence_fi|correct/);
    const done = go([answer(0), { type: "PART_HEARD" }, { type: "BEGIN_QUESTIONS" }, answer(1), answer(2), { type: "PART_HEARD" }, { type: "BEGIN_QUESTIONS" }, answer(3, (P.questions[3]!.correct_index + 1) % 3), { type: "FINISH" }], s);
    expect(listeningEvidence(done, P).map(e => [e.status, "correct" in e ? e.correct : null])).toEqual([["scored", true], ["scored", true], ["scored", true], ["scored", false]]);
  });
  it("parts: with the text open (support) a question may be reached without hearing the part, and the answers stay ungraded", () => {
    const s = go([...begin, { type: "REQUEST_SUPPORT", kind: "transcript" }, { type: "BEGIN_QUESTIONS" }, answer(0)]);
    expect([s.phase, s.parts]).toEqual(["listen", 0]);
    const done = go([{ type: "BEGIN_QUESTIONS" }, answer(1), answer(2), { type: "BEGIN_QUESTIONS" }, answer(3), { type: "FINISH" }], s);
    expect(listeningEvidence(done, P).every(e => e.status === "ungraded")).toBe(true);
  });
});

describe("text of a printed book on the screen", () => {
  it("line ends of the edition, its italics marks, its dash and the heading in capitals go; every word of the story stays", () => {
    const raw = readFileSync(new URL("../../../assets/audio/human/short-stories/todellinen-prinsessa-original-text-fi.txt", import.meta.url), "utf8");
    const text = printedText(raw);
    expect(text.startsWith("Oli kerran prinssi, joka tahtoi puolisokseen prinsessaa, mutta ei hän olisi huolinut kuin todellisesta prinsessasta.")).toBe(true);
    expect(text).not.toMatch(/_|--|[^\n]\n[^\n]/);
    expect(text).toContain("vanha kuningas meni avaamaan. – Portin takana");
    const words = (t: string) => t.match(/\p{L}+/gu)!;
    expect(words(text)).toEqual(words(raw).slice(2));                       // only the two words of the heading are left out
  });
  it("a text without a heading, or of one paragraph only, keeps everything", () => {
    expect(printedText("Yksi rivi\njatkuu.\n\nToinen kappale.")).toBe("Yksi rivi jatkuu.\n\nToinen kappale.");
    expect(printedText("HÄTÄ-SEIS")).toBe("HÄTÄ-SEIS");
  });
});

describe("second listen: a miss sends the learner back to its place in the recording before the key (IV-04)", () => {
  const passages = L.questions.map((q, i) => ({ questionId: q.id, startSeconds: i * 10, endSeconds: i * 10 + 8 }));
  const P: ListeningLesson = { ...L, passages };
  const wrong = (i: number) => (L.questions[i]!.correct_index + 1) % 3, right = (i: number) => L.questions[i]!.correct_index;
  const other = (i: number) => (L.questions[i]!.correct_index + 2) % 3;
  const start = [{ type: "SKIP_PREDICTION" as const }, { type: "AUDIO_STARTED" as const }, { type: "BEGIN_QUESTIONS" as const }];
  const go = (events: Parameters<typeof listeningReducer>[2][], l = P) => events.reduce((s, e) => listeningReducer(s, l, e), startListening(l));
  it("each miss comes back with its own place and the options left, without key, reason or text; the key comes only after the second choice", () => {
    let s = go([...start, ...answerAll(i => i === 1 || i === 3 ? wrong(i) : right(i))]);
    expect(s.phase).toBe("second");
    const v = listeningView(s, P);
    expect(v.second).toMatchObject({ n: 1, of: 2, questionNumber: 2, first_fi: L.questions[1]!.options_fi[wrong(1)], startSeconds: 10, endSeconds: 18, outcome: null, key: null });
    expect(v.second!.choices.map(c => c.index).sort()).toEqual([right(1), other(1)].sort());
    expect([v.results, v.showTranscript, v.question, v.discardable]).toEqual([null, false, null, false]);
    expect(() => listeningReducer(s, P, { type: "SECOND_NEXT" })).toThrow(ListeningError);
    expect(() => listeningReducer(s, P, { type: "SECOND_ANSWER", optionIndex: wrong(1) })).toThrow(ListeningError);      // the same miss again is no answer
    s = listeningReducer(s, P, { type: "SECOND_ANSWER", optionIndex: right(1) });
    expect(listeningView(s, P).second).toMatchObject({ outcome: "right", key: { key_fi: L.questions[1]!.options_fi[right(1)] } });
    for (const e of [{ type: "SECOND_ANSWER" as const, optionIndex: other(1) }, { type: "SECOND_KEY" as const }]) expect(() => listeningReducer(s, P, e)).toThrow(ListeningError);
    s = listeningReducer(s, P, { type: "SECOND_NEXT" });
    expect(listeningView(s, P).second).toMatchObject({ n: 2, questionNumber: 4, outcome: null });
    s = listeningReducer(listeningReducer(s, P, { type: "SECOND_KEY" }), P, { type: "SECOND_NEXT" });
    expect(s.phase).toBe("feedback");
    expect(listeningView(s, P).results!.map(r => [r.isCorrect, r.rightOnSecond])).toEqual([[true, false], [false, true], [true, false], [false, false]]);
  });
  it("the second try is never evidence: only the first answers are scored, and a right second one stays a miss", () => {
    const s = go([...start, ...answerAll(wrong), ...L.questions.flatMap((_, i) => [{ type: "SECOND_ANSWER" as const, optionIndex: right(i) }, { type: "SECOND_NEXT" as const }]), { type: "FINISH" as const }]);
    const ev = listeningEvidence(s, P);
    expect(ev.map(e => e.status === "scored" && e.correct)).toEqual(L.questions.map(() => false));
    expect(JSON.stringify(ev)).not.toContain("second");
  });
  it("nothing to look for again, no second listen: all right, an unknown place, or only two options", () => {
    expect(go([...start, ...answerAll(right)]).phase).toBe("feedback");
    expect(go([...start, ...answerAll(wrong)], L).phase).toBe("feedback");
    const two = { ...P, questions: P.questions.map(q => ({ ...q, options_fi: ["Oikein", "Väärin"], correct_index: 0 })) };
    expect(secondListens({ answers: Object.fromEntries(two.questions.map(q => [q.id, 1])) }, two)).toEqual([]);
  });
  it("a place starts with the sentence of the answer and ends at the next known moment, a second later, never past the recording", () => {
    const text = "Hyvä asiakas. Kauppa on kiinni maanantaina. Tervetuloa tiistaina.", q = { ...L.questions[0]!, evidence_fi: "kiinni maanantaina" };
    const anchors = [{ at: 0, seconds: 0 }, { at: 14, seconds: 6 }, { at: 44, seconds: 14 }];
    expect(answerPassages(text, [q], 20, anchors)).toEqual([{ questionId: q.id, startSeconds: 5, endSeconds: 15 }]);
    expect(answerPassages(text, [{ ...q, evidence_fi: "tiistaina" }], 20, anchors)).toEqual([{ questionId: q.id, startSeconds: 13, endSeconds: 20 }]);
    expect(answerPassages(text, [{ ...q, evidence_fi: "sunnuntaina" }], 20, anchors)).toEqual([]);
    const bare = answerPassages(text, [q], 20)[0]!;
    expect(bare.startSeconds).toBe(answerPlaces(text, [q], 20)[0]!.seekSeconds);
    expect(bare.endSeconds).toBeGreaterThanOrEqual(bare.startSeconds + 4);
    expect(bare.endSeconds).toBeLessThan(20);
  });
});
