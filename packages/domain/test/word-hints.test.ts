import { describe, expect, it } from "vitest";
import { firstAnswer, hintsFor, INTERVAL_DAYS, newOwnWord, plusLocalDays, reviewCard, startWordSession, studyWordOf, wordSessionReducer, type OwnWordInput, type StudyWord, type WordEvent } from "../src/index.ts";

const now = new Date(2026, 11, 27, 12);
const word = (input: OwnWordInput, stage = 0): StudyWord => { const w = newOwnWord(input, [], `o-${input.fi.replace(/[^a-z]/g, "")}`, now); return studyWordOf({ ...w, card: { ...w.card, stage } }); };
const lasku = (over: Partial<OwnWordInput> = {}, stage = 0) => word({ fi: "lasku", uk: "рахунок, фактура", sentence_fi: "Maksoin laskun eilen.", mark: "laskun", ...over }, stage);
const run = (words: StudyWord[], mode: "cards" | "write") => { let s = startWordSession(words, mode);
  return { get s() { return s; }, send(...es: WordEvent[]) { for (const e of es) s = wordSessionReducer(s, words.find(w => w.key === s.queue[0]!.key)!, e); return s; } }; };

describe("hints in «Мій словник» (keyword-mnemonic-retrieval, spaced-retrieval; LE-01, DEC-08)", () => {
  it("a meaning is helped by the own association, another sentence, the photo and one letter; never by the meaning itself", () => {
    const w = lasku({ cue: "ласка коштує", own_fi: "Lasku on pöydällä." }), hints = hintsFor(w, "meaning", { photo: true, sentence: { fi: "Lähetän laskun tänään.", mark: "laskun" } });
    expect(hints.map(h => h.kind)).toEqual(["cue", "own", "sentence", "photo", "letter"]);
    expect(hints.at(-1)).toEqual({ kind: "letter", lang: "uk", words: [{ shown: "р", hidden: 6 }] });      // of the first meaning only
    expect(JSON.stringify(hints)).not.toMatch(/рахунок|фактура/);
    expect(hintsFor(lasku(), "meaning", { photo: false, sentence: { fi: "Maksoin laskun eilen.", mark: "laskun" } }).map(h => h.kind)).toEqual(["letter"]);  // its own sentence is on the screen already
  });
  it("a written word is helped by its first letter, about half of it and the dictionary form; a letter always stays hidden", () => {
    expect(hintsFor(lasku(), "write", { photo: true })).toEqual([
      { kind: "letter", lang: "fi", words: [{ shown: "l", hidden: 5 }] }, { kind: "half", lang: "fi", words: [{ shown: "las", hidden: 3 }] }, { kind: "base", fi: "lasku" }]);
    expect(hintsFor(word({ fi: "yö", uk: "ніч" }), "write", { photo: false })).toEqual([{ kind: "letter", lang: "fi", words: [{ shown: "y", hidden: 1 }] }]);
    expect(hintsFor(word({ fi: "varata aika", uk: "записатися" }), "write", { photo: false })[1]).toMatchObject({ words: [{ shown: "var", hidden: 3 }, { shown: "ai", hidden: 2 }] });
  });
  it("the dictionary form is no hint where the answer stands in it as a whole word", () => {
    const rent = word({ fi: "maksaa vuokra ajoissa", uk: "вчасно платити за житло", sentence_fi: "Yritän maksaa vuokran ajoissa.", mark: "ajoissa" });
    for (const task of ["write", "dictate"] as const) expect(hintsFor(rent, task, { photo: false }).map(h => h.kind)).not.toContain("base");
    const friends = word({ fi: "saada ystäviä", uk: "знайти друзів", sentence_fi: "Sain ystäviä.", mark: "Sain ystäviä" });
    expect(hintsFor(friends, "write", { photo: false }).at(-1)).toEqual({ kind: "base", fi: "saada ystäviä" });      // a part of the answer is no answer
  });
  it("a thing on a photo gets its sentence with a gap, a word written by ear its meaning; what is heard is never printed", () => {
    expect(hintsFor(lasku(), "name", { photo: true })).toEqual([{ kind: "gap", before: "Maksoin ", after: " eilen." },
      { kind: "letter", lang: "fi", words: [{ shown: "l", hidden: 4 }] }, { kind: "half", lang: "fi", words: [{ shown: "las", hidden: 2 }] }]);
    expect(hintsFor(lasku(), "dictate", { photo: false })[0]).toEqual({ kind: "meaning", uk: "рахунок, фактура" });
    expect(hintsFor(lasku({ own_fi: "Lasku on pöydällä." }), "hear", { photo: false, sentence: { fi: "Lähetän laskun.", mark: "laskun" } }).map(h => h.kind)).toEqual(["letter"]);
  });
  it("a short meaning gives no letter away, and notes in brackets are no meaning", () => {
    expect(hintsFor(word({ fi: "hän", uk: "він" }), "meaning", { photo: false })).toEqual([]);
    expect(hintsFor(word({ fi: "osallistua", uk: "(десь) брати участь; відвідувати" }), "meaning", { photo: false })).toMatchObject([{ words: [{ shown: "б" }, { shown: "у" }] }]);
  });
  it("a word recalled with a hint is no miss: it comes once more in the session, and that is enough", () => {
    const x = run([lasku(), word({ fi: "talo", uk: "будинок" })], "cards");
    x.send({ type: "HINT" }, { type: "SHOW" });
    expect(x.s.hints).toBe(1); expect(firstAnswer(x.s, true)).toBe("hint"); expect(firstAnswer(x.s, false)).toBe("no");
    x.send({ type: "HINT" });
    expect(x.s.hints).toBe(1);                                                                              // no hint after the answer
    x.send({ type: "JUDGE", recalled: true });
    expect(x.s).toMatchObject({ hints: 0, first: { "o-lasku": "hint" }, recalled: ["o-lasku"] });
    expect(x.s.queue.map(q => [q.key, q.retry])).toEqual([["o-talo", 0], ["o-lasku", 1]]);
    x.send({ type: "SHOW" }, { type: "JUDGE", recalled: true });
    expect(x.s.first["o-talo"]).toBe("own");                                                                // the hint belonged to the other word
    x.send({ type: "HINT" }, { type: "SHOW" }, { type: "JUDGE", recalled: true });
    expect(x.s).toMatchObject({ phase: "done", first: { "o-lasku": "hint", "o-talo": "own" } });
  });
  it("a hint does not turn a wrong spelling into a right one", () => {
    const x = run([lasku()], "write");
    x.send({ type: "HINT" }, { type: "HINT" }, { type: "WRITE", text: "lasku" }, { type: "NEXT" });
    expect(x.s.first).toEqual({ "o-lasku": "no" });
    const y = run([lasku()], "write");
    y.send({ type: "HINT" }, { type: "WRITE", text: "laskun" }, { type: "NEXT" });
    expect(y.s).toMatchObject({ phase: "ask", first: { "o-lasku": "hint" } });
  });
  it("on every step of 1/3/7/14/30 a helped recall returns no later than an own one, keeps its step and counts no miss", () => {
    const due = plusLocalDays(now, 0), days = (stage: number, how: "own" | "hint") => reviewCard({ ...lasku().card, stage, due, reviews: 4, failures: 1 }, how, now);
    const after = (n: number) => plusLocalDays(now, n);
    expect([0, 1, 2, 3, 4, 5].map(s => days(s, "own").due)).toEqual([1, 3, 7, 14, 30, 30].map(after));
    expect([0, 1, 2, 3, 4, 5].map(s => days(s, "hint").due)).toEqual([1, 1, 3, 7, 14, 14].map(after));
    for (let s = 0; s <= INTERVAL_DAYS.length; s++) expect(days(s, "hint")).toMatchObject({ stage: s, reviews: 5, failures: 1, lastCorrect: false });
    const early = { ...lasku().card, stage: 3, due: after(5) };
    expect(reviewCard(early, "hint", now)).toBe(early);                                                     // extra practice before its day moves nothing
  });
});
