import { describe, expect, it } from "vitest";
import { advancePack, blankState, completePack, createPack, discoveryStatus, longChoices, longKey, longText, packOf, packProblems, packQuestions, packWords, plusLocalDays, type PackQuestion, type PackSet, type PackText, type TextPack } from "@hospodar/domain";
import { examBank, examBlueprints } from "./exam.ts";
import { formChecksDue } from "./formChecks.ts";
import { longTexts } from "./longTexts.ts";
import { libraryTexts, readingItems } from "./reading.ts";
import { showsDraft } from "./release.ts";
import { packAbout, packSets, packsAll, packsNext } from "./severalTexts.ts";
import { partSteps, partTarget, ykiPart } from "./ykiParts.ts";

const both = (s: PackSet): TextPack[] => [s.pack, s.delayed_check.pack];
const packs = packsAll.flatMap(both), texts = packs.flatMap(p => p.texts), all = texts.flatMap(t => t.questions.map(q => ({ t, q })));
const words = (s: string) => s.toLocaleLowerCase("fi").match(/[\p{L}\p{N}]+/gu) ?? [];
const line = (t: PackText) => ` ${words(longText(t)).join(" ")} `;
const DAYS = ["su", "ma", "ti", "ke", "to", "pe", "la"], LONG_DAYS = ["sunnuntai", "maanantai", "tiistai", "keskiviikko", "torstai", "perjantai", "lauantai"];

describe("«Кілька текстів разом» in the app (yki-constructive-alignment, unseen-diagnostics; QL-07)", () => {
  it("twelve proofread sets, 24 packs, 72 different texts of three genres each and 288 questions of three kinds: ten at B1, two longer ones at B2.1", () => {
    expect(packSets.length).toBe(packsAll.length); expect(packsAll).toHaveLength(12); expect(packsAll.map(s => s.level)).toEqual([...Array(10).fill("B1"), "B2.1", "B2.1"]);
    for (const p of packs) expect(packProblems(p), p.id).toEqual([]);
    for (const s of packSets) expect(showsDraft(s.id), s.id).toBe(false);
    expect(new Set(texts.map(t => t.title_fi)).size).toBe(72);
    for (const s of packsAll) for (const p of both(s)) {
      const [min, max, short, long] = s.level === "B1" ? [280, 400, 75, 160] : [360, 480, 95, 190];
      expect(packWords(p), p.id).toBeGreaterThanOrEqual(min!); expect(packWords(p), p.id).toBeLessThanOrEqual(max!);
      for (const t of p.texts) { expect(t.word_count, t.id).toBeGreaterThanOrEqual(short!); expect(t.word_count, t.id).toBeLessThanOrEqual(long!); }
    }
    const order = (p: TextPack) => p.texts.map(t => t.questions.map(q => q.type).join()).join("|");
    expect(new Set(packs.map(p => p.texts.findIndex(t => t.questions[0]!.type === "true_false"))), "the text with statements stands first, second and third").toEqual(new Set([0, 1, 2]));
    for (const s of packsAll) expect(order(s.pack), `${s.id}: a week later the kinds of questions stand in another order`).not.toBe(order(s.delayed_check.pack));
  });

  it("nothing gives an answer away: true and false are even, the right option is not the longest one, and strong words mark neither", () => {
    const said = all.flatMap(({ q }) => q.type === "true_false" ? [q] : []), yes = said.filter(q => q.answer), no = said.filter(q => !q.answer);
    expect(yes.length / said.length).toBeGreaterThan(.4); expect(yes.length / said.length).toBeLessThan(.6);
    const mean = (x: typeof said) => x.reduce((n, q) => n + words(q.statement_fi).length, 0) / x.length;
    expect(Math.abs(mean(yes) - mean(no))).toBeLessThan(1.5);
    const strong = /(?<!\p{L})(vain|aina|kaikki|kukaan|koskaan|kokonaan)(?!\p{L})/iu;
    expect(no.filter(q => strong.test(q.statement_fi)).length).toBeLessThanOrEqual(no.length * .2);
    const choice = all.flatMap(({ q }) => q.type === "choice" ? [q] : []);
    const longest = choice.filter(q => q.options.every(o => !o.trap || o.text_fi.length < q.options.find(x => !x.trap)!.text_fi.length));
    expect(longest.length / choice.length).toBeGreaterThan(.15); expect(longest.length / choice.length).toBeLessThan(.5);
    const at = choice.map(q => longChoices(q)!.findIndex(c => c.value === longKey(q)));
    for (const k of [0, 1, 2]) expect(at.filter(x => x === k).length / at.length, `place ${k + 1}`).toBeGreaterThanOrEqual(.2);
    for (const k of ["word", "opposite", "outside"] as const) expect(choice.some(q => q.options.some(o => o.trap === k)), k).toBe(true);
  });

  it("a right answer is not found by its own words: neither a true statement nor a right option copies the text", () => {
    for (const { t, q } of all) {
      const own = q.type === "true_false" && q.answer ? q.statement_fi : q.type === "choice" ? q.options.find(o => !o.trap)!.text_fi : null;
      if (!own) continue;
      const w = words(own), text = line(t);
      for (let k = 0; k + 4 <= w.length; k++) expect(text.includes(` ${w.slice(k, k + 4).join(" ")} `), `${q.id}: ${own}`).toBe(false);
    }
  });

  it("no question answers another one of its pack, and an open answer is short", () => {
    for (const p of packs) for (const o of packQuestions(p)) if (o.type === "open") {
      expect(words(o.model_answer_fi).length, o.id).toBeLessThanOrEqual(10);
      const answer = words(o.model_answer_fi).join(" "), shown = (q: PackQuestion) => q.type === "choice" ? [q.prompt_fi, ...q.options.map(x => x.text_fi)] : [q.type === "true_false" ? q.statement_fi : q.prompt_fi];
      for (const q of packQuestions(p)) if (q !== o) for (const x of shown(q)) expect(` ${words(x).join(" ")} `.includes(` ${answer} `), `${q.id} tells ${o.id}`).toBe(false);
    }
  });

  it("the texts are new: none repeats a text of the library, of the long texts or of a rehearsal", () => {
    const old = new Set([...libraryTexts, ...readingItems, ...longTexts].map(t => t.title_fi.toLocaleLowerCase("fi"))), exams = JSON.stringify([examBlueprints, examBank]);
    for (const t of texts) {
      expect(old.has(t.title_fi.toLocaleLowerCase("fi")), t.title_fi).toBe(false);
      for (const p of t.blocks) if (p.kind === "paragraph" || p.kind === "list") for (const s of p.sentences_fi) if (words(s).length > 5) expect(exams.includes(s), s).toBe(false);
    }
  });

  it("the days of the week match the dates of 2027", () => {
    for (const t of texts) {
      const s = JSON.stringify([t.from_fi, t.blocks]);
      for (const m of s.matchAll(/(?<!\p{L})(su|ma|ti|ke|to|pe|la|(?:sunnuntai|maanantai|tiistai|keskiviikko|torstai|perjantai|lauantai)\p{L}*) (\d{1,2})\.(\d{1,2})\./gu)) {
        const day = new Date(2027, Number(m[3]) - 1, Number(m[2])).getDay(), said = m[1]!;
        expect(said.length === 2 ? said === DAYS[day] : said.startsWith(LONG_DAYS[day]!.replace(/kko$/, "k")), `${t.id}: ${m[0]}`).toBe(true);
      }
    }
  });

  it("it opens the clocked exercises of the reading part, after the unhurried ones, and comes back after a week with three other texts", () => {
    expect(ykiPart("reading")!.steps.find(s => s.timed)!.id).toBe("packs");
    expect(partSteps("reading")[0]!.id).toBe("longread");
    const set = packSets[0]!, day = new Date("2026-12-07T09:00:00"), qs = packQuestions(set.pack), answers = qs.map(q => longKey(q));
    expect(partTarget("packs", set.id)).toEqual({ view: "packs", id: set.id });
    const s = [{ type: "START" as const, minutes: 20 }, { type: "ROUND" as const, answers, unsure: [], seconds: [200, 210, 190], clock: "on" as const }, { type: "LOOK" as const, answers }, { type: "COMPARE" as const, looks: qs.map(q => q.type === "open" ? "yes" as const : null) }]
      .reduce((x, e) => advancePack(x, set, e), createPack(set, "discover"));
    const one = completePack(blankState(), s, set, day), later = plusLocalDays(day, 7);
    expect(packsNext(blankState())).toMatchObject({ set: { id: set.id }, due: false });
    expect(packsNext(one, later)).toMatchObject({ set: { id: set.id }, due: true });
    expect(discoveryStatus(set, one, later).state).toBe("due");
    expect(formChecksDue(one, later)).toMatchObject([{ id: set.id, view: "packs" }]);
    expect(packOf(set, "check").texts.map(t => t.title_fi)).not.toEqual(packOf(set, "discover").texts.map(t => t.title_fi));
    expect(packAbout(set.pack)).toEqual({ genres_uk: set.pack.texts.map(t => t.genre_uk).join(", "), words: packWords(set.pack) });
  });
});
