import { describe, expect, it } from "vitest";
import { advanceBriefs, blankState, briefAt, briefDraft, briefMissed, briefMissionResult, briefOutcomes, briefResult, briefSentences, checkDetail, completeBriefs, createBriefs, detailSlip, discoveryStatus, numberFi, numbersSaidFi,
  plusLocalDays, readDetail, readNumberFi, restoreBriefDraft, sentenceOf, timeSaidFi, validateBriefSet, type Brief, type BriefDetail, type BriefEvent, type BriefSet } from "../src/index.ts";

const brief = (id: string): Brief => ({ id, genre: "voicemail", situation_uk: "Тобі залишили повідомлення.", text_fi: "Hei, täällä Mia huollosta. Tulen torstaina puoli neljä. Numeroni on nolla neljäkymmentä yksi kaksi.", translation_uk: "Переклад.",
  gist: { prompt_fi: "Miksi Mia soittaa?", options_fi: ["Hän sopii ajan", "Hän pyytää rahaa", "Hän peruu ajan"], correct_index: 0, evidence_fi: "Tulen torstaina", why_uk: "Вона називає час." },
  details: [{ prompt_fi: "Mihin aikaan?", kind: "time", answer_fi: "15.30", accepted_fi: ["3.30"], evidence_fi: "puoli neljä" }, { prompt_fi: "Mikä numero?", kind: "phone", answer_fi: "040 12", accepted_fi: [], evidence_fi: "nolla neljäkymmentä yksi kaksi" }] });
const set: BriefSet = { id: "br-housing", level: "B1", place: "housing", title_uk: "Дім", briefs: [brief("br-housing-1"), brief("br-housing-2"), brief("br-housing-3")], reply_uk: "Передзвони.", reply_fi: "Soita takaisin.",
  delayed_check: { briefs: [brief("br-housing-4"), brief("br-housing-5")], reply_uk: "Передзвони.", reply_fi: "Soita takaisin." } };
const right: BriefEvent = { type: "ANSWER", gist: 0, details: ["15.30", "04012"] }, on: BriefEvent = { type: "CONTINUE" };
const day = new Date("2026-12-07T09:00:00");
const run = (events: BriefEvent[], mode: "discover" | "check" = "discover") => events.reduce((s, e) => advanceBriefs(s, set, e), createBriefs(set, mode));
const d = (kind: BriefDetail["kind"], answer_fi: string, evidence_fi = "x", accepted_fi: string[] = []): BriefDetail => ({ prompt_fi: "?", kind, answer_fi, accepted_fi, evidence_fi });

describe("«Коротко на слух» (yki-constructive-alignment, evidence-guided-listening)", () => {
  it("Finnish numbers and clock times are read as they are said, so a key can be checked against its recording", () => {
    expect([0, 10, 14, 20, 24, 100, 136, 250, 1000, 2027, 48213].map(numberFi)).toEqual(["nolla", "kymmenen", "neljätoista", "kaksikymmentä", "kaksikymmentäneljä", "sata", "satakolmekymmentäkuusi", "kaksisataaviisikymmentä", "tuhat",
      "kaksituhattakaksikymmentäseitsemän", "neljäkymmentäkahdeksantuhattakaksisataakolmetoista"]);
    for (let n = 0; n < 12_000; n += 7) expect(readNumberFi(numberFi(n))).toBe(n);
    expect(readNumberFi("kuusikko")).toBeNull();
    expect(numbersSaidFi("Hinta on kaksikymmentäneljä euroa yhdeksänkymmentä senttiä.")).toEqual([24, 90]);
    const at = (p: string) => { const t = timeSaidFi(p); return t && `${t.hour}.${String(t.minute).padStart(2, "0")}`; };
    expect(["puoli neljä", "puoli yksi", "varttia vaille kuusi", "kymmentä yli kolme", "kahtakymmentä vaille yksi", "kello neljätoista kolmekymmentäviisi", "kello kahdeksan nolla viisi", "kello seitsemän", "huomenna"].map(at))
      .toEqual(["3.30", "12.30", "5.45", "3.10", "12.40", "14.35", "8.05", "7.00", null]);
  });

  it("an exact thing may be written the usual ways: what counts is the time, the sum, the number, not its look", () => {
    const same = (x: BriefDetail, ways: string[]) => { for (const w of ways) expect(checkDetail(x, w), w).toBe(true); };
    same(d("time", "14.35"), ["14.35", "14:35", "klo 14.35", "Kello 14.35."]);
    same(d("time", "7.00"), ["7", "07.00", "klo 7"]);
    same(d("hours", "9-17"), ["9–17", "9.00–17.00", "klo 9 - 17"]);
    same(d("date", "12.3."), ["12.3.", "12.3", "12.03.2027", "12. maaliskuuta", "torstaina 12.3.", "to 12.3."]);
    same(d("price", "24,90"), ["24,90 €", "24.90", "24,90 euroa", "24,9"]);
    same(d("price", "15"), ["15 €", "15,00", "15 euroa", "viisitoista euroa", "15 e"]);
    same(d("phone", "040 123 4567"), ["0401234567", "040-123 4567", "040 12 34 567"]);
    same(d("number", "40"), ["40", "40 minuuttia", "neljäkymmentä"]);
    same(d("number", "2400"), ["2400", "2 400", "2 400 asukasta"]);
    same(d("number", "23"), ["-23", "23 astetta"]);
    // as the learner heard it, and with the small words and units people write
    same(d("date", "3.11.", "marraskuun kolmantena"), ["marraskuun 3.", "marraskuun 3. päivä", "3. päivä marraskuuta", "3. marraskuuta", "marraskuun kolmantena", "ti 3.11."]);
    same(d("time", "14.30"), ["14,30", "1430", "su 14.30", "klo 14.30 jälkeen"]);
    same(d("hours", "8-16"), ["8 16", "8-16", "klo 8–16"]);
    same(d("price", "30"), ["noin 30 €", "n. 30 e", "30 €/kk", "30 euroa kuukaudessa"]);
    same(d("price", "14,50"), ["14,50 €/h", "14,50 euroa tunnilta", "14 € 50"]);
    same(d("price", "780"), ["780 €/kk", "780 euroa kuukaudessa"]);
    same(d("number", "400000"), ["400 000", "400.000", "yli 400 000", "400 tuhatta", "neljäsataatuhatta"]);
    same(d("number", "2000"), ["noin 2000", "2 tuhatta", "kaksi tuhatta"]);
    same(d("number", "52"), ["52 m2", "52m2", "52 neliötä"]);
    same(d("number", "10"), ["10min", "noin 10 minuuttia", "enintään 10 minuuttia", "korkeintaan 10"]);
    same(d("word", "torstaina", "x", ["torstai"]), ["Torstaina", "torstai."]);
    for (const [x, no] of [[d("time", "14.35"), "4.35"], [d("price", "24,90"), "24"], [d("date", "12.3."), "3.12."], [d("phone", "040 123"), "+358 40 123"], [d("number", "40"), "14"], [d("number", "40"), "40 000"], [d("date", "3.11.", "marraskuun kolmantena"), "marraskuun 13."], [d("price", "14,50"), "14"], [d("number", "13"), "13.30"]] as const) expect(checkDetail(x, no), no).toBe(false);
    for (const [kind, x] of [["time", "25.00"], ["time", "aamulla"], ["price", "halpa"], ["date", "huomenna"], ["phone", "ei"], ["hours", "9"], ["number", "monta"]] as const) expect(readDetail(kind, x), x).toBeNull();
  });

  it("a miss gets the hint its own digits allow, never the key", () => {
    const half = d("time", "15.30", "puoli neljä", ["3.30"]), side = d("time", "17.45", "varttia vaille kuusi", ["5.45"]);
    expect(detailSlip(half, "4.30")).toBe("half");
    expect(detailSlip(half, "16.30")).toBe("half");
    expect(detailSlip(half, "3.30")).toBeNull();
    expect(detailSlip(half, "5.30")).toBeNull();
    expect(detailSlip(side, "6.15")).toBe("side");
    expect(detailSlip(side, "18.15")).toBe("side");
    expect(detailSlip(side, "neljältä")).toBe("kind");
    expect(detailSlip(side, "  ")).toBe("empty");
    expect(detailSlip(d("phone", "040 123 4567"), "040 132 4567")).toBe("order");
    expect(detailSlip(d("phone", "040 123 4567"), "040 123 4568")).toBe("digit");
    expect(detailSlip(d("price", "36"), "63")).toBe("order");
    for (const [x, own] of [[d("hours", "9-14"), "9-15"], [d("hours", "9-14"), "10–14"], [d("date", "3.11."), "3.12."], [d("date", "3.11."), "4.11."], [d("time", "11.15"), "11.30"], [d("price", "24,90"), "24"]] as const) expect(detailSlip(x, own), own).toBe("part");
    expect(detailSlip(d("hours", "9-14"), "10-15")).toBeNull();
    expect(detailSlip(d("time", "11.15"), "12.15")).toBeNull();
    expect(detailSlip(d("word", "kellarissa"), "kellarissä")).toBe("dots");
    expect(detailSlip(d("word", "kellarissa"), "pihalla")).toBeNull();
  });

  it("a set needs three recordings and two for the check, words for every number, and each answer once in one sentence", () => {
    expect(validateBriefSet(set)).toBe(true);
    const but = (over: Partial<Brief>) => validateBriefSet({ ...set, briefs: [{ ...set.briefs[0]!, ...over }, ...set.briefs.slice(1)] });
    expect(but({})).toBe(true);
    expect(but({ text_fi: "Tulen torstaina kello 15.30." })).toBe(false);
    expect(but({ id: "br-housing-2" })).toBe(false);
    expect(but({ details: [set.briefs[0]!.details[0]!] })).toBe(false);
    expect(but({ details: [{ ...set.briefs[0]!.details[0]!, answer_fi: "puoli neljä" }, set.briefs[0]!.details[1]!] })).toBe(false);   // a key the check could not read
    expect(but({ gist: { ...set.briefs[0]!.gist, evidence_fi: "huollosta. Tulen" } })).toBe(false);                                     // evidence over two sentences has no place of its own
    expect(validateBriefSet({ ...set, delayed_check: { ...set.delayed_check, briefs: [set.briefs[0]!, brief("br-housing-5")] } })).toBe(false);
    expect(briefSentences(set.briefs[0]!.text_fi).map(s => s.text)).toEqual(["Hei, täällä Mia huollosta.", "Tulen torstaina puoli neljä.", "Numeroni on nolla neljäkymmentä yksi kaksi."]);
    expect(sentenceOf(set.briefs[0]!, "puoli neljä")).toBe(1);
  });

  it("the first answers are frozen; the second try is only about what was missed and never counts (prompted-self-repair)", () => {
    let s = run([{ type: "ANSWER", gist: 1, details: ["4.30", "040 12"] }]);
    expect(s.phase).toBe("again");
    expect(briefMissed(s.answers[0]!)).toEqual({ gist: true, details: [0] });
    expect(() => advanceBriefs(s, set, { type: "ANSWER_AGAIN", gist: 1, details: ["3.30", null] })).toThrow();              // the refused option again
    expect(() => advanceBriefs(s, set, { type: "ANSWER_AGAIN", gist: null, details: ["3.30", null] })).toThrow();
    s = advanceBriefs(s, set, { type: "ANSWER_AGAIN", gist: 0, details: ["3.30", "changed"] });
    expect(s.answers[0]).toMatchObject({ first: { gist: 1, details: ["4.30", "040 12"] }, gistRight: false, detailsRight: [false, true], again: { gist: 0, details: ["3.30", null], gistRight: true, detailsRight: [true, null] } });
    expect(briefResult(s)).toEqual({ gist: { right: 0, of: 1 }, details: { right: 1, of: 2 } });
    s = advanceBriefs(s, set, on);
    expect([s.phase, briefAt(s)]).toEqual(["listen", 1]);
    s = advanceBriefs(s, set, right);
    expect([s.phase, briefAt(s)]).toEqual(["key", 1]);                                                                      // all right: straight to the key
    expect(run([{ type: "ANSWER", gist: 0, details: ["", ""] }, { type: "SKIP_AGAIN" }]).phase).toBe("key");
    for (const bad of [{ type: "ANSWER", gist: 3, details: ["", ""] }, { type: "ANSWER", gist: 0, details: [""] }, on] as BriefEvent[]) expect(() => run([bad])).toThrow();
  });

  it("the check gives no text, key or second try before its last recording; the result keeps the two kinds apart, and a missed check comes back (spaced-retrieval)", () => {
    const first = run([right, on, { type: "ANSWER", gist: 0, details: ["15.30", ""] }, { type: "SKIP_AGAIN" }, on, right, on, { type: "SUBMIT_REPLY", answer: "Hei Mia!" }]);
    expect(briefMissionResult(first, set)).toMatchObject({ taskId: "br-housing", grammarTag: "br run g:3/3 d:5/6 p:3/3,2/3,3/3", firstAnswer: "15.30, 04012 · 15.30, — · 15.30, 04012", firstCorrect: false, transferText: "Hei Mia!" });
    const state = completeBriefs(blankState(), first, set, day);
    expect(discoveryStatus(set, state, plusLocalDays(day, 6)).state).toBe("waiting");
    expect(discoveryStatus(set, state, plusLocalDays(day, 7)).state).toBe("due");
    let s = run([{ type: "ANSWER", gist: 2, details: ["", ""] }], "check");
    expect(s.phase).toBe("listen");
    s = advanceBriefs(s, set, right);
    expect(s.phase).toBe("keys");
    const later = new Date("2026-12-14T09:00:00");
    const done = completeBriefs(state, [on, { type: "SUBMIT_REPLY", answer: "Kiitos soitosta." } as BriefEvent].reduce((x, e) => advanceBriefs(x, set, e), s), set, later);
    expect(discoveryStatus(set, done, plusLocalDays(later, 1))).toMatchObject({ state: "waiting", again: true });
    expect(briefOutcomes(set.id, done.attempts)).toEqual({ run: { gist: { right: 3, of: 3 }, details: { right: 5, of: 6 }, parts: [{ right: 3, of: 3 }, { right: 2, of: 3 }, { right: 3, of: 3 }] }, check: { gist: { right: 1, of: 2 }, details: { right: 2, of: 4 }, parts: [{ right: 0, of: 3 }, { right: 3, of: 3 }] } });
    expect(() => briefMissionResult({ ...first, preview: true }, set)).toThrow();
    expect(() => briefMissionResult(run([right]), set)).toThrow();
  });

  it("an unfinished run comes back with what stood in its fields; a changed, finished or already saved one is refused", () => {
    const state = blankState(), input = { gist: 1, details: ["4.3", ""], reply: "" };
    const draft = briefDraft(set, "discover", 0, [right, on], input, day)!;
    expect(restoreBriefDraft(JSON.parse(JSON.stringify(draft)), set, state, "2026-12-07")).toMatchObject({ session: { phase: "listen", answers: [{ gistRight: true }] }, draft: { input } });
    expect(briefDraft(set, "discover", 0, [], { gist: null, details: ["", ""], reply: "" })).toBeNull();                     // nothing done yet
    expect(briefDraft(set, "discover", 0, [], input)).not.toBeNull();
    expect(draft.input.heard).toBeUndefined();                                                                               // written things never say that the recording sounded
    expect(restoreBriefDraft(briefDraft(set, "discover", 0, [right, on], { ...input, heard: true }, day), set, state, "2026-12-07")?.draft.input.heard).toBe(true);
    expect(restoreBriefDraft({ ...draft, input: { ...input, heard: 1 } }, set, state, "2026-12-07")).toBeNull();
    for (const bad of [null, { ...draft, setId: "br-work" }, { ...draft, reviews: 1 }, { ...draft, mode: "check" }, { ...draft, events: [on] }, { ...draft, input: { gist: 7, details: [], reply: "" } }, { ...draft, savedAt: "x" }])
      expect(restoreBriefDraft(bad, set, state, "2026-12-07")).toBeNull();
  });
});
