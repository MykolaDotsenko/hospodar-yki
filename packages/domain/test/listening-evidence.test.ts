import { describe, expect, it } from "vitest";
import { answerPlaceSegments, answerPlaces, secondsAtPosition, sentenceStartBefore, type ListeningQuestion } from "../src/index.ts";

const T = "Hissi on poissa käytöstä. Kulku tapahtuu sisäpihan ovesta kello 12–14. Ilmoita viimeistään perjantaina.";
const q = (id: string, evidence_fi?: string): ListeningQuestion => ({ id, prompt_fi: "?", options_fi: ["a", "b"], correct_index: 0, ...(evidence_fi ? { evidence_fi } : {}) });

describe("evidence-guided-listening: where each answer is said, only for the review after the answers", () => {
  it("finds evidence said exactly once, maps the start of its sentence approximately onto the recording; missing or ambiguous evidence is no claim", () => {
    const ev = answerPlaces(T, [q("q1", "sisäpihan ovesta"), q("q2"), q("q3", "ei ole tekstissä"), q("q4", "a"), q("q5", "perjantaina")], 100);
    expect(ev.map(e => e.questionId)).toEqual(["q1", "q5"]);
    const s1 = T.indexOf("Kulku");
    expect(ev[0]).toMatchObject({ questionNumber: 1, start: T.indexOf("sisäpihan"), seekSeconds: Math.floor((100 * s1) / T.length) - 1 });
    expect(ev[1]!.questionNumber).toBe(5);
    expect(ev[1]!.seekSeconds).toBeGreaterThan(ev[0]!.seekSeconds);
    expect(answerPlaces(T, [q("q1", "Hissi")], 100)[0]!.seekSeconds).toBe(0);              // never before the start
    expect(answerPlaces("", [q("q1", "x")], 100)).toEqual([]);
    expect(answerPlaces(T, [q("q1", "Hissi")], 0)).toEqual([]);
  });
  it("where it is said: a full stop after a number and before a small letter is a date, not the end of a sentence — the replay starts at the real sentence", () => {
    const D = "Tervetuloa! Koulutus alkaa maanantaina 2. marraskuuta ja jatkuu kello 15–17. Paikkoja on 12. Ilmoittaudu perjantaihin mennessä.\n\nKysy lisää.";
    const at = (x: string) => D.indexOf(x);
    expect(sentenceStartBefore(D, at("jatkuu"))).toBe(at("Koulutus"));                    // not "marraskuuta"
    expect(sentenceStartBefore(D, at("Ilmoittaudu") + 3)).toBe(at("Ilmoittaudu"));        // "12. I…" is a sentence end
    expect(sentenceStartBefore(D, at("Kysy") + 2)).toBe(at("Kysy"));                      // a new line starts a sentence
    expect(sentenceStartBefore(D, 4)).toBe(0);
    expect(answerPlaces(D, [q("q1", "jatkuu kello 15–17")], 100)[0]!.seekSeconds).toBe(Math.floor((100 * at("Koulutus")) / D.length) - 1);
  });
  it("where it is said: with time anchors the start comes from the known moments around the sentence, not from its share of the whole recording; a malformed anchor list is ignored", () => {
    const s2 = T.indexOf("Kulku"), s3 = T.indexOf("Ilmoita");
    const anchors = [{ at: 0, seconds: 0 }, { at: s2, seconds: 40 }, { at: s3, seconds: 90 }];
    expect(secondsAtPosition(s2, T.length, 100, anchors)).toBe(40);
    expect(secondsAtPosition(s3, T.length, 100, anchors)).toBe(90);
    expect(secondsAtPosition((s2 + s3) / 2, T.length, 100, anchors)).toBeCloseTo(65, 5);  // between two anchors: the share between them
    expect(secondsAtPosition(T.length, T.length, 100, anchors)).toBe(100);
    const ev = answerPlaces(T, [q("q1", "sisäpihan ovesta"), q("q5", "perjantaina")], 100, anchors);
    expect(ev.map(e => e.seekSeconds)).toEqual([39, 89]);                                  // one second before the measured start
    expect(answerPlaces(T, [q("q1", "sisäpihan ovesta")], 100)[0]!.seekSeconds).toBe(Math.floor((100 * s2) / T.length) - 1);   // no anchors: unchanged
    for (const bad of [[{ at: s3, seconds: 90 }, { at: s2, seconds: 40 }], [{ at: s2, seconds: 400 }], [{ at: s2, seconds: 50 }, { at: s3, seconds: 20 }], [{ at: s2, seconds: Number.NaN }]])
      expect(secondsAtPosition(s2, T.length, 100, bad)).toBeCloseTo((100 * s2) / T.length, 5);
  });
  it("where it is said: in a long spoken sentence the replay starts at the caption line with the quote, not at the start of the sentence", () => {
    const text = "Ja mä oon asunut paljon ulkomailla, ja mä oon huomannut paljon, et ihmiset on erilaisia siellä.";
    const at = text.indexOf("et ihmiset"), q = { id: "x-q1", evidence_fi: "ihmiset on erilaisia" };
    const place = (anchors: { at: number; seconds: number }[]) => answerPlaces(text, [q as never], 30, anchors)[0]!.seekSeconds;
    expect(place([{ at: 0, seconds: 0 }, { at, seconds: 20 }])).toBe(19);
    expect(place([{ at: 0, seconds: 0 }])).toBe(0);                                        // no closer moment known: the sentence
  });
  it("where it is said: a slower or faster version of the recording says the sentence later or earlier — the replay is counted for the version that is playing", () => {
    const s2 = T.indexOf("Kulku"), s3 = T.indexOf("Ilmoita"), qs = [q("q1", "sisäpihan ovesta"), q("q5", "perjantaina")];
    const anchors = [{ at: 0, seconds: 0 }, { at: s2, seconds: 40 }, { at: s3, seconds: 90 }];
    expect(answerPlaces(T, qs, 100, anchors, 0.8).map(e => e.seekSeconds)).toEqual([49, 111]);      // 40 / 0.8 = 50; 90 / 0.8 = 112.5
    expect(answerPlaces(T, qs, 100, anchors, 1.25).map(e => e.seekSeconds)).toEqual([31, 71]);
    expect(answerPlaces(T, qs, 100, anchors, 1)).toEqual(answerPlaces(T, qs, 100, anchors));
    expect(answerPlaces(T, qs, 100, anchors, 0)).toEqual([]);
  });
  it("cuts the transcript into plain and marked segments that rebuild it exactly", () => {
    const ev = answerPlaces(T, [q("q1", "sisäpihan ovesta"), q("q2", "sisäpihan")], 60);
    const seg = answerPlaceSegments(T, ev);
    expect(seg.map(s => s.text).join("")).toBe(T);
    expect(seg.filter(s => s.questionNumber !== null)).toEqual([{ text: "sisäpihan ovesta", questionNumber: 1 }]);   // overlap: earlier span kept
  });
});
