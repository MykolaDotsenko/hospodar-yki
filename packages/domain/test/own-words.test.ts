import { describe, expect, it } from "vitest";
import { checkSpelling, editOwnWord, firstAnswer, gapSentence, glossEntry, guessMark, inNewVoice, markAt, newOwnWord, OWN_WORD_LIMIT, pairWords, parseWordList, plusLocalDays, reviewCard, selectableWord, sentenceAround, sessionWords,
  shuffled, spellingDiff, startWordSession, studyWordOf, studyWordOfCard, taskOf, taskTarget, validOwnWord, validOwnWords, wordCard, wordReady, wordsDue, wordSessionReducer, WORD_RETRIES_MAX, WORD_SESSION_SIZE, writeTarget,
  type OwnWord, type OwnWordInput, type StudyWord, type WordMode, type WordSession } from "../src/index.ts";

const now = new Date(2026, 11, 22, 12);
const today = "2026-12-22";
const make = (input: OwnWordInput, words: OwnWord[] = [], id = `o-${words.length + 1}`) => newOwnWord(input, words, id, now);
const appointment = () => make({ fi: "varata aika", uk: "записатися на прийом", sentence_fi: "Haluaisin varata ajan hammaslääkärille.", sentence_uk: "Я хотів би записатися до стоматолога.", from: "Додано вручну" });
const study = (fi: string, uk = "слово", over: Partial<OwnWord["card"]> = {}, id = `o-${fi}`): StudyWord => {
  const w = make({ fi, uk }, [], id); return studyWordOf({ ...w, card: { ...w.card, ...over } });
};
const session = (words: StudyWord[], mode: WordMode = "learn") => {
  const byKey = new Map(words.map(w => [w.key, w])); let s = startWordSession(words, mode);
  return { get s(): WordSession { return s; }, get word() { return byKey.get(s.queue[0]!.key)!; },
    send(e: Parameters<typeof wordSessionReducer>[2]) { s = wordSessionReducer(s, this.word, e); return s; } };
};

describe("«Мій словник»: adding a word", () => {
  it("a word caught in a text keeps its sentence and form, has no meaning yet, and waits until the learner fills one in", () => {
    const w = make({ fi: "lääkäriin", sentence_fi: "Menen huomenna lääkäriin.", mark: "lääkäriin", from: "Читання" });
    expect(w).toMatchObject({ uk: "", sentence_fi: "Menen huomenna lääkäriin.", mark: "lääkäriin", from: "Читання" });
    expect(wordReady(w)).toBe(false);
    expect(wordsDue([studyWordOf(w)], today)).toEqual([]);                       // never asked while its meaning is unknown
    const filled = editOwnWord(w, { ...w, fi: "lääkäri", uk: "лікар" }, [w]);
    expect(filled).toMatchObject({ fi: "lääkäri", uk: "лікар", mark: "lääkäriin", id: w.id, addedAt: w.addedAt, card: w.card });
    expect(wordsDue([studyWordOf(filled)], today)).toHaveLength(1);               // due the same day
  });
  it("an explained word of a text becomes its dictionary form; without one it is the word itself, without a sentence's capital letter", () => {
    expect(glossEntry("ilmoituksesta", "за повідомлення", "ilmoitus — повідомлення")).toEqual({ fi: "ilmoitus", uk: "повідомлення" });
    expect(glossEntry("Valitettavasti", "на жаль")).toEqual({ fi: "valitettavasti", uk: "на жаль" });
    expect(glossEntry("Kelassa", "у Kela", "Kela — Kela, служба соцстрахування")).toEqual({ fi: "Kela", uk: "Kela, служба соцстрахування" });
    expect(glossEntry("YKI", "мовний іспит")).toEqual({ fi: "YKI", uk: "мовний іспит" });
  });
  it("finds the form the word has in its sentence, and leaves a doubtful one to the learner", () => {
    expect(appointment().mark).toBe("varata ajan");
    expect(guessMark("etsiä jotakin", "Etsin uutta asuntoa.")).toBe("Etsin");
    expect(guessMark("pyykki", "Pesen pyykkiä.")).toBe("pyykkiä");
    expect(guessMark("aika", "Haluaisin varata ajan.")).toBeNull();               // aika → ajan: the learner points at it
    expect(guessMark("kala", "Kalle osti kaloja ja kaloja.")).toBeNull();         // twice the same: not decided for the learner
    expect(make({ fi: "aika", uk: "час", sentence_fi: "Haluaisin varata ajan.", mark: "ajan" }).mark).toBe("ajan");
    expect(make({ fi: "aika", uk: "час", sentence_fi: "Haluaisin varata ajan.", mark: "aja" }).mark).toBe("");   // not a whole word there
    expect(markAt("Ajan autoa.", "ajan")).toEqual({ start: 0, end: 4 });
  });
  it("refuses an empty entry, Cyrillic in the Finnish field, a word already there and more than the limit", () => {
    const w = appointment();
    const code = (f: () => unknown) => { try { f(); return null; } catch (e) { return (e as { code: string }).code; } };
    expect(code(() => make({ fi: "  …  " }))).toBe("EMPTY");
    expect(code(() => make({ fi: "лікар", uk: "lääkäri" }))).toBe("NOT_FINNISH");
    expect(code(() => make({ fi: "Varata  aika." }, [w]))).toBe("DUPLICATE");
    expect(code(() => make({ fi: "talo" }, Array.from({ length: OWN_WORD_LIMIT }, () => ({ ...w, fi: "x" }))))).toBe("FULL");
    expect(make({ fi: "nain" }, [make({ fi: "näin" })]).fi).toBe("nain");          // dots make another word
  });
  it("a selection is offered only when it is a Finnish word or a short phrase, with the sentence it stands in", () => {
    expect(selectableWord(" lääkäriin, ")).toBe("lääkäriin");
    expect(selectableWord("ottaa yhteyttä")).toBe("ottaa yhteyttä");
    for (const no of ["", "a", "12", "лікар", "Hän tuli kotiin ja söi heti ruokaa", "Hän tuli. Sitten"]) expect(selectableWord(no), no).toBeNull();
    const text = "Hei Anna!\nMenen huomenna lääkäriin klo 9.30. Nähdään sitten!";
    const at = text.indexOf("lääkäriin");
    expect(sentenceAround(text, at, at + 9)).toBe("Menen huomenna lääkäriin klo 9.30.");
    const long = `${"sana ".repeat(80)}lääkäriin ${"toinen ".repeat(80)}`, k = long.indexOf("lääkäriin");
    const cut = sentenceAround(long, k, k + 9);
    expect(cut.length).toBeLessThanOrEqual(240); expect(cut).toMatch(/^….*lääkäriin.*…$/);
  });
  it("a stored entry is exactly what the app writes: anything else is refused, on reading and on restore", () => {
    const w = appointment();
    expect(validOwnWord(JSON.parse(JSON.stringify(w)))).toBe(true);
    for (const bad of [{ ...w, extra: 1 }, { ...w, id: "x" }, { ...w, fi: "" }, { ...w, fi: " varata aika" }, { ...w, mark: "puuttuu" }, { ...w, uk: "x".repeat(300) }, { ...w, addedAt: "yesterday" },
      { ...w, card: { ...w.card, stage: 99 } }, { ...w, card: { ...w.card, due: "2026-02-31" } }, { ...w, photoId: "<img>" }, null, []]) expect(validOwnWord(bad), JSON.stringify(bad)).toBe(false);
    expect(validOwnWords([w, make({ fi: "talo" }, [w])])).toBe(true);
    expect(validOwnWords([w, { ...make({ fi: "talo" }), id: w.id }])).toBe(false);
    expect(validOwnWords([w, { ...w, id: "o-9", fi: "Varata aika" }])).toBe(false);
  });
});

describe("«Мій словник»: learning (spaced-retrieval, COG-01, COG-08)", () => {
  it("recognition first, writing the word from the second step of the schedule on; the learner may choose either", () => {
    expect(taskOf(study("talo"), "learn")).toBe("meaning");
    expect(taskOf(study("talo", "дім", { stage: 1 }), "learn")).toBe("write");
    expect(taskOf(study("talo", "дім", { stage: 4 }), "cards")).toBe("meaning");
    expect(taskOf(study("talo"), "write")).toBe("write");
  });
  it("a word not recalled comes back after others until it is recalled, but only its first answer counts", () => {
    const words = ["yksi", "kaksi", "kolme", "neljä", "viisi"].map(w => study(w));
    const x = session(words);
    expect(x.send({ type: "JUDGE", recalled: true })).toBe(x.s);                    // no judging before the meaning is shown
    expect(firstAnswer(x.s, false)).toBe(false);
    x.send({ type: "SHOW" }); x.send({ type: "JUDGE", recalled: false });
    expect(x.s.queue.map(q => q.key)).toEqual(["o-kaksi", "o-kolme", "o-neljä", "o-yksi", "o-viisi"]);
    for (const _ of [1, 2, 3]) { x.send({ type: "SHOW" }); x.send({ type: "JUDGE", recalled: true }); }
    expect(x.word.fi).toBe("yksi"); expect(firstAnswer(x.s, true)).toBeNull();       // the retry is practice, not a new result
    x.send({ type: "SHOW" }); x.send({ type: "JUDGE", recalled: true });
    x.send({ type: "SHOW" }); x.send({ type: "JUDGE", recalled: true });
    expect(x.s.phase).toBe("done");
    expect(x.s.first).toEqual({ "o-yksi": false, "o-kaksi": true, "o-kolme": true, "o-neljä": true, "o-viisi": true });
    expect(x.s.recalled).toContain("o-yksi");
  });
  it("the session ends even when a word is never recalled", () => {
    const x = session([study("vaikea")]);
    let n = 0;
    while (x.s.phase !== "done" && n < 50) { x.send({ type: "SHOW" }); x.send({ type: "JUDGE", recalled: false }); n++; }
    expect(n).toBe(WORD_RETRIES_MAX + 1); expect(x.s.recalled).toEqual([]);
  });
  it("the written word is checked against the form its sentence needs; only the exact one counts as recalled", () => {
    const w = studyWordOf(appointment());
    expect(writeTarget(w)).toBe("varata ajan");
    expect(gapSentence(w)).toEqual({ before: "Haluaisin ", after: " hammaslääkärille." });
    expect(checkSpelling(" Varata ajan ", w)).toBe("exact");
    expect(checkSpelling("varata aika", w)).toBe("base");
    expect(checkSpelling("varata aajan", w)).toBe("close");
    expect(checkSpelling("odottaa", w)).toBe("different");
    expect(checkSpelling("laakari", study("lääkäri"))).toBe("dots");
    expect(checkSpelling("tuuli", study("tuli"))).toBe("close");                   // another word, and said to be a letter off
    expect(spellingDiff("laakari", "lääkäri").filter(l => !l.given).map(l => l.ch).join("")).toBe("äää");
    const x = session([w], "write");
    expect(x.send({ type: "WRITE", text: "  " }).phase).toBe("ask");
    expect(x.send({ type: "WRITE", text: "varata aika" })).toMatchObject({ phase: "shown", verdict: "base", answer: "varata aika" });
    expect(x.send({ type: "NEXT" }).first).toEqual({ [w.key]: false });
    x.send({ type: "WRITE", text: "varata ajan" }); x.send({ type: "NEXT" });
    expect(x.s).toMatchObject({ phase: "done", first: { [w.key]: false }, recalled: [w.key] });
  });
  it("a thing on a photo is named by its dictionary form: the form from the sentence is told apart, and the first answer counts like any other", () => {
    const key = studyWordOf(make({ fi: "avain", uk: "ключ", sentence_fi: "Unohdin avaimen sisälle.", photoId: "ow-avain" }));
    expect([taskOf(key, "photo"), taskOf({ card: { ...key.card, stage: 4 } }, "photo")]).toEqual(["name", "name"]);
    expect([taskTarget(key, "name"), taskTarget(key, "write")]).toEqual(["avain", "avaimen"]);
    expect([checkSpelling("Avain", key, "name"), checkSpelling("avaimen", key, "name"), checkSpelling("avain", key)]).toEqual(["exact", "form", "base"]);
    const x = session([key], "photo");
    expect(x.send({ type: "SHOW" })).toMatchObject({ phase: "shown", verdict: "different" });         // not remembered: the word is shown
    expect(x.send({ type: "NEXT" }).first).toEqual({ [key.key]: false });
    expect(x.send({ type: "WRITE", text: "avain" })).toMatchObject({ verdict: "exact" });
    x.send({ type: "NEXT" });
    expect(x.s).toMatchObject({ phase: "done", first: { [key.key]: false }, recalled: [key.key] });
  });
  it("by ear: a new word is understood first (the learner judges), a known one is written as it sounds in the sentence; a recording that does not play skips the word and moves no schedule", () => {
    const word = studyWordOf(make({ fi: "avain", uk: "ключ", sentence_fi: "Unohdin avaimen sisälle.", mark: "avaimen" })), known = { ...word, key: "o-known", card: { ...word.card, stage: 1 } };
    expect([taskOf(word, "hear"), taskOf(known, "hear")]).toEqual(["hear", "dictate"]);
    const x = session([word, known, { ...known, key: "o-silent" }], "hear");
    expect(x.send({ type: "WRITE", text: "avaimen" })).toMatchObject({ phase: "ask" });               // nothing to write while the sentence is only heard
    expect(x.send({ type: "SHOW" })).toMatchObject({ phase: "shown", verdict: null });
    expect(x.send({ type: "SKIP" })).toMatchObject({ phase: "shown" });                              // an answer that was given is not skipped away
    expect(x.send({ type: "JUDGE", recalled: true }).first).toEqual({ [word.key]: true });
    expect(x.send({ type: "WRITE", text: "avain" })).toMatchObject({ verdict: "base" });              // the dictionary form is not what sounded
    x.send({ type: "NEXT" });
    expect(x.s.queue[0]!.key).toBe("o-silent");
    expect(x.send({ type: "SKIP" }).first).toEqual({ [word.key]: true, "o-known": false });           // the word that could not be heard has no answer
    expect(x.send({ type: "WRITE", text: "avaimen" })).toMatchObject({ verdict: "exact" });
    expect(x.send({ type: "NEXT" })).toMatchObject({ phase: "done" });
  });
  it("by ear, a word is first met in the sentence it is learned with; once it has come back, it is asked in a new sentence and another voice", () => {
    const at = (stage: number) => inNewVoice(study("avain", "ключ", { stage: stage as 0 }));
    expect([0, 1, 2, 3, 4].map(at)).toEqual([false, false, true, true, true]);
  });
  it("a sentence without the word asks for the entry itself, and shows no gap", () => {
    const w = study("talo"); expect(gapSentence(w)).toBeNull(); expect(writeTarget(w)).toBe("talo");
  });
  it("1/3/7/14/30: a first recall on its day moves a word on, an early one changes nothing, a miss brings it back tomorrow", () => {
    const c0 = study("talo").card, c1 = reviewCard(c0, true, now);
    expect(c1).toMatchObject({ stage: 1, due: plusLocalDays(now, 1), reviews: 1, lastCorrect: true });
    expect(reviewCard(c1, true, now)).toBe(c1);                                     // practised again the same day: no longer interval
    const later = new Date(2026, 11, 23, 9);
    expect(reviewCard(c1, true, later)).toMatchObject({ stage: 2, due: plusLocalDays(later, 3) });
    expect(reviewCard({ ...c1, stage: 4, due: "2027-01-10" }, false, now)).toMatchObject({ stage: 0, due: plusLocalDays(now, 1), failures: 1 });
  });
  it("a session is a small set: the words due first, others only in a mode the learner chose", () => {
    const due = Array.from({ length: 10 }, (_, i) => study(`sana${"abcdefghij"[i]}`, "слово", { due: `2026-12-${String(12 + i).padStart(2, "0")}` }));
    const later = [study("myöhemmin", "пізніше", { due: "2027-01-01" })];
    expect(sessionWords([...later, ...due], true, today).map(w => w.fi)).toEqual(due.slice(0, WORD_SESSION_SIZE).map(w => w.fi));
    expect(sessionWords(later, true, today)).toEqual([]);
    expect(sessionWords(later, false, today)).toEqual(later);
  });
  it("a word marked in a text is learned in the same dictionary, with its gloss, sentence and schedule", () => {
    const card = wordCard({ id: "rd-1", title_fi: "Hakemus", text: "Lähetin hakemuksen eilen.", kind: "reading" }, { term_fi: "hakemuksen", gloss_uk: "заяву", base_uk: "hakemus — заява" }, "x")!;
    const schedule = { ...study("talo").card, ownCue: "hakea" };
    expect(studyWordOfCard(card, schedule)).toMatchObject({ key: card.id, kind: "marked", fi: "hakemus", uk: "заява", sentence_fi: "Lähetin hakemuksen eilen.", mark: "hakemuksen", cue: "hakea", from: "Hakemus" });
    expect(studyWordOfCard(card, undefined)).toBeNull();
  });
});

describe("«Мій словник»: matching pairs is a warm-up", () => {
  it("never puts two words on the board that could be matched with each other's meaning; fewer than three words make no board", () => {
    const words = [study("talo", "дім"), study("koti", "Дім", {}, "o-koti"), study("auto", "авто"), study("juna", "потяг"), study("tyhjä", "", {}, "o-tyhja")];
    expect(pairWords(words, today)?.map(w => w.fi)).toEqual(["talo", "auto", "juna"]);
    expect(pairWords(words.slice(0, 3), today)).toBeNull();
  });
  it("the right-hand column is never in the left one's order", () => {
    for (const pick of [() => 0, (n: number) => n - 1, (n: number) => n / 2]) {
      const o = shuffled(5, pick); expect([...o].sort()).toEqual([0, 1, 2, 3, 4]); expect(o).not.toEqual([0, 1, 2, 3, 4]);
    }
  });
});

describe("«Мій словник»: a pasted list", () => {
  it("reads a word and its meaning from each line in the usual notations, whichever stands first; a line without a Finnish word is reported, not guessed", () => {
    const { entries, skipped } = parseWordList("lasku - рахунок\n1. vuokra\tоренда\n• ключ; avain\n\nmeno-paluulippu — квиток туди й назад\nhuomenna\nLasku = чек\nтільки українською\n123");
    expect(entries).toEqual([{ fi: "lasku", uk: "рахунок" }, { fi: "vuokra", uk: "оренда" }, { fi: "avain", uk: "ключ" }, { fi: "meno-paluulippu", uk: "квиток туди й назад" }, { fi: "huomenna", uk: "" }]);
    expect(skipped).toEqual(["тільки українською", "123"]);
  });
});
