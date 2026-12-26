import { describe, expect, it } from "vitest";
import { advanceBase, advanceSentences, BASE_SIZE, baseItem, baseMissed, baseResult, baseStatus, baseWords, blankState, completeBase, completeSentences, createBase, createSentences, lookAtSentence, missedRules, nextSentenceSet, plusLocalDays,
  restoreBase, restoreSentences, baseDraft, sentenceDraft, sentenceOrder, sentenceResult, sentencesLeft, sentenceStatus, validSentenceSet, validBaseStage, type BaseEvent, type BaseStage, type BaseWord, type SentenceEvent, type SentenceRun, type SentenceSession, type SentenceSet, type WholeSentence } from "../src/index.ts";

const one = (fi: string, p: Partial<WholeSentence> = {}): WholeSentence => ({ uk: `уривок ${fi}`, fi, accept_fi: [], rules: ["gs-a"], words: [["sana", "слово"]], fixed: false, why_uk: "Так.", ...p });
const names = "Aino Eero Ilona Jussi Kaisa Lauri Maija Niko Oona Pekka Riitta Sami Tiina Urho Veera Ville Anu Olli Hanna Leo".split(" ");
const set: SentenceSet = { id: "gw-a", level: "A1.3", title_uk: "А", can_uk: "Б", rules: ["gs-a", "gs-b"],
  train: names.slice(0, 12).map((n, i) => one(`${n} menee kauppaan.`, { rules: [i % 2 ? "gs-b" : "gs-a"] })), fresh: names.slice(12).map((n, i) => one(`${n} tulee kotiin.`, { rules: [i % 2 ? "gs-b" : "gs-a"] })) };
const known = new Set(["gs-a", "gs-b"]);
const play = (s: SentenceSession, ...es: SentenceEvent[]) => es.reduce((x, e) => advanceSentences(x, set, e), s);
/** Walks a whole session; `miss` first answers go wrong and come right when they return. */
function run(kind: SentenceRun, miss = 0): SentenceSession {
  let s = createSentences(set.id, kind, sentenceOrder(kind, 0, set.id));
  const key = (at: number) => (kind === "train" ? set.train : set.fresh)[s.order[at]!]!.fi;
  while (s.phase !== "done") {
    if (s.phase === "ask") s = play(s, { type: "ANSWER", answer: s.answers.length < miss ? "väärin" : key(s.answers.length) });
    else if (s.phase === "repair") s = play(s, { type: "SKIP_REPAIR" });
    else if (s.phase === "again") s = play(s, { type: "AGAIN", answer: key(sentencesLeft(s)[0]!) });
    else s = play(s, { type: "CONTINUE" });
  }
  return s;
}
const day = (n: number) => new Date(2027, 0, 1 + n, 12);

describe("«Цілі речення»: comparing a whole sentence (explicit-context-grammar, prompted-self-repair)", () => {
  const look = (key: string, answer: string, p: Partial<WholeSentence> = {}) => lookAtSentence(one(key, p), answer);
  const marks = (key: string, answer: string) => look(key, answer).words.filter(w => w.mark !== "ok").map(w => `${w.w}:${w.mark}`);
  it("a personal pronoun, capitals and punctuation change nothing; a listed other sentence is right too", () => {
    expect(look("Menen huomenna kauppaan.", "minä menen huomenna kauppaan", { uk: "Завтра я йду в магазин." }).right).toBe(true);
    expect(look("Minä menen kauppaan.", "Menen kauppaan!").right).toBe(true);
    expect(look("Istun talossa.", "Istun talossani.").right).toBe(false);
    expect(look("Istun talossa.", "Istun talossani.", { accept_fi: ["Istun talossani."] })).toMatchObject({ right: true, order: false });
  });
  it("only the pronoun the verb agrees with may be added; «kuin minä» may not lose its own", () => {
    const uk = { uk: "Я живу тут сам(а)." };
    for (const right of ["Asun täällä yksin.", "Minä asun täällä yksin.", "Täällä minä asun yksin."]) expect(look("Asun täällä yksin.", right, uk).right, right).toBe(true);
    for (const wrong of ["Sinä asun täällä yksin.", "Me asun täällä yksin.", "Minä minä asun täällä yksin.", "Minä sinä asun täällä yksin."]) expect(look("Asun täällä yksin.", wrong, uk).right, wrong).toBe(false);
    expect(look("Asun täällä yksin.", "Sinä asun täällä yksin.", uk).words[0]).toEqual({ w: "sinä", mark: "other" });
    expect(look("Olit jo tilannut pizzan, kun tulimme.", "Sinä olit jo tilannut pizzan, kun me tulimme.", { uk: "Ти вже замовив піцу, коли ми прийшли." }).right).toBe(true);
    expect(look("Minulla on auto.", "Minä minulla on auto.", { uk: "Я маю машину." }).right).toBe(false);
    expect(look("En tiedä.", "Minä en tiedä.", { uk: "Не знаю." }).right).toBe(true);           // the Ukrainian names nobody: the form does
    const than = { uk: "Матті готує краще, ніж я." }, key = "Matti laittaa ruokaa paremmin kuin minä.";
    expect(look(key, key, than)).toMatchObject({ right: true, order: false });
    expect(look(key, "Matti laittaa ruokaa paremmin kuin.", than)).toMatchObject({ right: false, missing: 1 });
    expect(look(key, "Minä Matti laittaa ruokaa paremmin kuin minä.", than).right).toBe(false);
  });
  it("another order of the right words is accepted and said, except where it would be wrong", () => {
    expect(look("Menen huomenna kauppaan.", "Huomenna menen kauppaan.")).toMatchObject({ right: true, order: true });
    expect(look("Missä asut nyt?", "Asut missä nyt?", { fixed: true })).toMatchObject({ right: false, order: true });
  });
  it("the rest may move, but not the owner after the thing or the postposition before its word", () => {
    const p = { tied: ["Annan kanssa", "naapurin lapset"] }, key = "Kävin eilen museossa Annan kanssa.";
    expect(look(key, "Eilen kävin Annan kanssa museossa", p)).toMatchObject({ right: true, order: true });
    expect(look(key, "Kävin eilen museossa kanssa Annan", p)).toMatchObject({ right: false, order: true, missing: 0 });
    expect(look("Naapurin lapset leikkivät täällä.", "Täällä leikkivät lapset naapurin", p).right).toBe(false);
  });
  it("«kun A, B» and «B, kun A» are both right, but not when the main clause would open with a bare «hän»", () => {
    const key = "Kun Halyna heräsi, kissa oli jo syönyt.";
    expect(look(key, "Kissa oli jo syönyt, kun Halyna heräsi", { fixed: true })).toMatchObject({ right: true, order: false, key });
    expect(look(key, "Kissa oli syönyt jo, kun Halyna heräsi", { fixed: true }).right).toBe(false);
    expect(look("Jos Pekka ehtii, hän tulee.", "Hän tulee, jos Pekka ehtii", { fixed: true }).right).toBe(false);
    expect(look("Tiedätkö, koska juna lähtee?", "Koska juna lähtee, tiedätkö?", { fixed: true }).right).toBe(false);
  });
  it("names the word to look at and what kind of slip it is, never the right form", () => {
    expect(marks("Kävin eilen kaupassa.", "Kavin eilen kauppassa.")).toEqual(["kavin:dots", "kauppassa:length"]);
    expect(marks("Kävin eilen kaupassa.", "Kävin eilen kauppaan")).toEqual(["kauppaan:form"]);
    expect(marks("Etsin uutta työpaikkaa.", "Etsin uutta työ paikkaa")).toEqual(["työ:split", "paikkaa:split"]);
    expect(marks("En ole siellä.", "Enole siellä")).toEqual(["enole:joined"]);
    expect(marks("Ostin leipää.", "Ostin autoa")).toEqual(["autoa:other"]);
    expect(look("Ostin eilen leipää.", "Ostin leipää")).toMatchObject({ right: false, missing: 1 });
    expect(look("Ostin leipää.", "")).toMatchObject({ right: false, missing: 2 });
  });
  it("a word written twice is not counted twice", () => {
    expect(look("Ostin leipää.", "Ostin ostin leipää").right).toBe(false);
  });
});

describe("«Цілі речення»: a session and its days (spaced-retrieval)", () => {
  it("a set needs twelve sentences, eight new ones, and every rule among the new ones", () => {
    expect(validSentenceSet(set, known)).toBe(true);
    expect(validSentenceSet({ ...set, fresh: set.fresh.slice(1) }, known)).toBe(false);
    expect(validSentenceSet({ ...set, rules: ["gs-a", "gs-b", "gs-c"] }, new Set([...known, "gs-c"]))).toBe(false);
    expect(validSentenceSet({ ...set, fresh: [set.train[0]!, ...set.fresh.slice(1)] }, known)).toBe(false);
  });
  it("first answer frozen, one own repair, then the key; what did not come right returns until it does", () => {
    let s = play(createSentences(set.id, "train", sentenceOrder("train", 0, set.id)), { type: "ANSWER", answer: "Aino mene kauppaan" });
    expect(s.phase).toBe("repair");
    s = play(s, { type: "REPAIR", answer: "Aino menee kauppaan" });
    expect(s).toMatchObject({ phase: "key", answers: [{ answer: "Aino mene kauppaan", right: false, repair: { right: true } }] });
    expect(() => play(s, { type: "ANSWER", answer: "x" })).toThrow();
    expect(sentencesLeft(s)).toEqual([0]);                                     // repaired, but the whole sentence still returns from memory
    s = play(s, { type: "CONTINUE" });
    for (let i = 1; i < 12; i++) s = play(s, { type: "ANSWER", answer: set.train[i]!.fi }, { type: "CONTINUE" });
    expect(s.phase).toBe("again");
    s = play(s, { type: "AGAIN", answer: "ei" }, { type: "CONTINUE" });
    expect(s.phase).toBe("again");
    s = play(s, { type: "AGAIN", answer: "Aino menee kauppaan" }, { type: "CONTINUE" });
    expect(s.phase).toBe("done");
    expect(sentenceResult(s)).toEqual({ right: 11, own: 0, of: 12, holds: true });
  });
  it("«не знаю» shows the key and brings the sentence back at most three times; an empty answer is not one", () => {
    const start = createSentences(set.id, "train", sentenceOrder("train", 0, set.id));
    expect(() => play(start, { type: "ANSWER", answer: " . " })).toThrow();
    let s = play(start, { type: "GIVE_UP" });
    expect(s.phase).toBe("key");
    expect(() => play(s, { type: "COUNT", at: 0, on: true })).toThrow();       // nothing was written, so nothing can be counted
    s = play(s, { type: "CONTINUE" });
    for (let i = 1; i < 12; i++) s = play(s, { type: "ANSWER", answer: set.train[i]!.fi }, { type: "CONTINUE" });
    for (let k = 0; k < 3; k++) s = play(s, { type: "GIVE_UP" }, { type: "CONTINUE" });
    expect(s.phase).toBe("done");
  });
  it("the learner can count an answer the comparison does not know; it stays marked as their own word", () => {
    let s = play(createSentences(set.id, "train", sentenceOrder("train", 0, set.id)), { type: "ANSWER", answer: "Aino lähtee kauppaan" }, { type: "SKIP_REPAIR" }, { type: "COUNT", at: 0, on: true });
    expect(s.answers[0]).toMatchObject({ right: false, own: true, answer: "Aino lähtee kauppaan" });
    expect(sentencesLeft(s)).toEqual([]);
    s = play(s, { type: "COUNT", at: 0, on: false });
    expect(sentencesLeft(s)).toEqual([0]);
  });
  it("the next day until two clean sessions in a row, then new sentences after two weeks; a set that did not hold goes back to practice", () => {
    let st = blankState();
    const at = (n: number) => sentenceStatus(set, st, plusLocalDays(day(n), 0));
    expect(at(0)).toEqual({ state: "new", run: "train", clean: 0 });
    st = completeSentences(st, run("train", 5), day(0));                       // five missed: not clean
    expect(at(0)).toMatchObject({ state: "waiting", run: "train", clean: 0 }); expect(at(1)).toMatchObject({ state: "due" });
    st = completeSentences(st, run("train", 2), day(1));
    expect(at(2)).toMatchObject({ state: "due", run: "train", clean: 1 });
    st = completeSentences(st, run("train", 3), day(2));                       // three missed: the row starts again
    expect(at(3)).toMatchObject({ run: "train", clean: 0 });
    st = completeSentences(completeSentences(st, run("train"), day(3)), run("train"), day(4));
    expect(at(17)).toMatchObject({ state: "waiting", run: "check", clean: 2 }); expect(at(18)).toMatchObject({ state: "due", run: "check" });
    const failed = completeSentences(st, run("check", 3), day(18));
    expect(sentenceStatus(set, failed, plusLocalDays(day(19), 0))).toMatchObject({ state: "due", run: "train", clean: 0 });
    st = completeSentences(st, run("check", 2), day(18));
    expect(at(60)).toMatchObject({ state: "done" });
    expect(st.attempts[st.attempts.length - 1]!.grammarTag).toBe("gw check w:6/8");
  });
  it("in the check every key waits for the last answer, and the rules that missed are named", () => {
    let s = createSentences(set.id, "check", sentenceOrder("check", 0, set.id));
    for (let i = 0; i < 8; i++) { expect(s.phase).toBe("ask"); s = play(s, i === 1 ? { type: "GIVE_UP" } : { type: "ANSWER", answer: set.fresh[i]!.fi }); }
    expect(s.phase).toBe("keys");
    expect(missedRules(set, s)).toEqual(["gs-b"]);
  });
  it("offers what is due first, then a new set only when its rules were met", () => {
    const b = { ...set, id: "gw-b", rules: ["gs-b"] }, day0 = plusLocalDays(day(0), 0);
    expect(nextSentenceSet([set, b], blankState(), () => false, day0)).toBeNull();
    expect(nextSentenceSet([set, b], blankState(), r => r === "gs-b", day0)?.id).toBe("gw-b");
    const st = completeSentences(blankState(), run("train", 4), day(0));
    expect(nextSentenceSet([b, set], st, () => true, plusLocalDays(day(1), 0))?.id).toBe("gw-a");
  });
  it("an unfinished session continues from the same place; a draft of another session is refused", () => {
    const order = sentenceOrder("train", 3, set.id), events: SentenceEvent[] = [{ type: "ANSWER", answer: "ei näin" }];
    expect(order).not.toEqual(sentenceOrder("train", 0, set.id)); expect([...order].sort((a, b) => a - b)).toEqual(sentenceOrder("train", 0, set.id));
    const s = play(createSentences(set.id, "train", order), ...events), d = JSON.parse(JSON.stringify(sentenceDraft(s, 3, events, "Aino m")));
    expect(restoreSentences(d, set, "train", 3)?.session).toEqual(s);
    expect(restoreSentences(d, set, "train", 4)).toBeNull(); expect(restoreSentences(d, set, "check", 3)).toBeNull();
    expect(restoreSentences({ ...d, order: [0, 0, 1] }, set, "train", 3)).toBeNull(); expect(restoreSentences({ ...d, events: [{ type: "CONTINUE" }] }, set, "train", 3)).toBeNull();
  });
});

describe("«Чи тримається основа» (unseen-diagnostics)", () => {
  const stage: BaseStage = { id: "gb-a", title_uk: "А", forms: [set.train.slice(0, 8), set.fresh] };
  const pool: BaseWord[] = names.map((n, i) => ({ key: `w${i}`, fi: `sana${n.toLowerCase()}`, uk: "слово", sentence_fi: `Tässä on sana${n.toLowerCase()}.`, mark: `sana${n.toLowerCase()}` }));
  const word = (k: string) => pool.find(w => w.key === k), hearable = (w: BaseWord) => Number(w.key.slice(1)) % 2 === 0;
  const walk = (wrong: (at: number) => boolean) => {
    let s = createBase(stage.id, 0, baseWords(pool, hearable, stage.id, 0));
    const start = s, item = (at: number) => baseItem(stage, start, at, word), events: BaseEvent[] = [];
    for (let at = 0; at < BASE_SIZE; at++) { const i = item(at), e: BaseEvent = wrong(at) ? { type: "SKIP" } : { type: "ANSWER", answer: i.part === "sentence" ? i.sentence.fi : i.word.fi }; events.push(e); s = advanceBase(s, item, e); }
    return { s, item, events };
  };
  it("eight new sentences, five words, five by ear: no word twice, the same draw on the same turn, the other form a month later", () => {
    expect(validBaseStage(stage, known)).toBe(true);
    const w = baseWords(pool, hearable, "gb-a", 0);
    expect(new Set(w).size).toBe(10); expect(w.slice(5).every(k => hearable(word(k)!))).toBe(true);
    expect(baseWords(pool, hearable, "gb-a", 0)).toEqual(w); expect(baseWords(pool, hearable, "gb-a", 1)).not.toEqual(w);
    expect(createBase("gb-a", 1, w).form).toBe(1);
  });
  it("says which part holds and what to return to; every key waits for the last answer", () => {
    const { s, item } = walk(at => at === 1 || at === 8 || at === 9);
    expect(s.phase).toBe("keys");
    expect(baseResult(s)).toEqual({ sentence: { right: 7, of: 8, holds: true }, word: { right: 3, of: 5, holds: false }, hear: { right: 5, of: 5, holds: true } });
    expect(baseMissed(stage, s)).toEqual({ rules: ["gs-b"], words: s.words.slice(0, 2) });
    const done = advanceBase(s, item, { type: "CONTINUE" }), st = completeBase(blankState(), done, day(0));
    expect(baseStatus(stage, st, plusLocalDays(day(1), 0))).toMatchObject({ state: "waiting", held: false }); expect(baseStatus(stage, st, plusLocalDays(day(30), 0)).state).toBe("open");
  });
  it("an unfinished check continues from the same place", () => {
    const { events } = walk(() => false), start = createBase(stage.id, 0, baseWords(pool, hearable, stage.id, 0)), three = events.slice(0, 3);
    const s = three.reduce((x, e) => advanceBase(x, at => baseItem(stage, start, at, word), e), start), d = JSON.parse(JSON.stringify(baseDraft(s, 0, three, "sa")));
    expect(restoreBase(d, stage, 0, word)?.session).toEqual(s);
    expect(restoreBase(d, stage, 1, word)).toBeNull(); expect(restoreBase({ ...d, words: d.words.slice(1) }, stage, 0, word)).toBeNull();
  });
});
