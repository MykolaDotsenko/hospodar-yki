import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { CHECK_RULES, groupFindings, otherUk, type CheckFinding } from "../src/index.ts";
import { checkFinnish, FinnishLexicon, linkFindings } from "../src/finnish.ts";

vi.setConfig({ testTimeout: 60_000 });
const read = (p: string) => JSON.parse(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));
const lex = new FinnishLexicon({ ...read("knowledge/dictionaries/fi/word-classes-v1.json"), words: read("knowledge/dictionaries/fi/inflection-types-v1.json").words });
const { texts } = read("packages/domain/test/fixtures/own-text-flow-v1.json") as { texts: { id: string; group: "gaps" | "plain" | "rich"; kept_aside: boolean; text: string; gaps?: { quote: string }[] }[] };
const learner = read("packages/domain/test/fixtures/learner-errors-v1.json") as { ok: { text: string }[]; wrong: { right: string }[]; texts: { ok: { id: string; text: string }[] } };
const link = (t: string) => linkFindings(t, lex).map(f => `${f.rule}: ${f.fragment}`);
const other = (t: string) => checkFinnish(t, lex).flatMap(f => f.other ? [`${f.fragment} | ${otherUk(f.other)}`] : []);

describe("how the thoughts of the own text hold together (R04-T02, writing-revision)", () => {
  it("a plain B1 text is never questioned: nothing in 24 plain and 24 richer texts, however short their sentences are", () => {
    const good = texts.filter(x => x.group !== "gaps");
    expect(good).toHaveLength(48);
    expect(good.flatMap(x => link(x.text).map(m => `${x.id} ${m}`))).toEqual([]);
    expect(learner.ok.flatMap(x => link(x.text)).filter(m => !/^link-(who|where|why)/.test(m))).toEqual([]);     // single sentences have no text before them
  });
  it("the program sees few of the gaps and says no more: fewer than one clear gap in five, so the reading stays with the learner", () => {
    const g = texts.filter(x => x.group === "gaps"), share = (aside: boolean) => {
      const own = g.filter(x => x.kept_aside === aside), all = own.flatMap(x => x.gaps!.map(q => ({ x, at: x.text.indexOf(q.quote), end: x.text.indexOf(q.quote) + q.quote.length })));
      return { all: all.length, found: all.filter(q => linkFindings(q.x.text, lex).some(f => f.start < q.end && f.end > q.at)).length };
    };
    expect(share(false)).toEqual({ all: 23, found: 7 });                                  // the half the rules were written with
    expect(share(true)).toEqual({ all: 22, found: 1 });                                   // the half kept aside: this is the honest number
  });
  it.each([
    ["Hei! Hän ei tullut eilen. Oletko kotona?", "link-who: Hän"],
    ["Tapasin äidin ja opettajan. Hän oli väsynyt. Menimme kahville.", "link-which: Hän"],
    ["Kaupunki on kallis kahdesta syystä. On kaksi syytä. Vuokra on korkea.", "link-promise: kaksi syytä"],
    ["Vaikka satoi, mutta lähdimme ulos.", "link-double: Vaikka satoi, mutta"],
    ["Jäin kotiin, koska satoi, koska en halunnut kastua.", "link-koska: koska satoi, koska"],
  ])("«%s» gets one question", (text, said) => expect(link(text)).toContain(said));
  it("a request in a message is asked about its reason, and one with a reason is not", () => {
    expect(link("Hei Timo! Voitko lainata minulle auton lauantaina? Terveisin Oleh").map(m => m.split(":")[0])).toContain("link-why");
    expect(link("Hei Timo! Voitko lainata minulle auton lauantaina? Muutan silloin, koska vuokrasopimus päättyy. Terveisin Oleh")).toEqual([]);
  });
  it("every link rule has met a place it asks about", () => {
    const met = new Set([...texts.map(x => x.text), "Hei! Hän ei tullut eilen.", "Hei! Siellä oli kivaa.", "On kaksi syytä. Vuokra on korkea.", "Vaikka satoi, mutta lähdimme ulos."].flatMap(t => linkFindings(t, lex).map(f => f.rule)));
    expect(CHECK_RULES.filter(r => r.startsWith("link-") && !met.has(r))).toEqual([]);
  });
  it("a question about the course of thought is never counted among the mistakes", () => {
    const g = groupFindings([...checkFinnish("Vaikka satoi, mutta lähdimme ulos.", lex), ...linkFindings("Vaikka satoi, mutta lähdimme ulos.", lex)] as CheckFinding[]);
    expect(g.links.map(f => [f.rule, f.fix])).toEqual([["link-double", null]]);
    expect([...g.places, ...g.tone, ...g.doubts].some(f => f.layer === "link")).toBe(false);
  });
});

describe("forms that say another thing (R04-T04)", () => {
  it.each([
    ["Muutimme uudessa asunnossa.", "де?", "куди?"],
    ["Minä en ole auto.", "я є", "у мене є"],
    ["Työskentelen kuin insinööri.", "схожий на", "у ролі"],
    ["Tämä talo rakensi vuonna 1990.", "сама річ", "зробила"],
  ])("«%s»: the form is right Finnish for another thought", (text, said, needed) => {
    const [o] = other(text); expect(o).toContain(said); expect(o).toContain(needed);
  });
  it("a form that is only not yet right is not called another thing: «Menen kaupassa», «Asun Turku»; and a right form is not named at all", () => {
    for (const t of ["Menen kaupassa.", "Asun Turku.", "Muutimme uuteen asuntoon.", "Kerroin hänelle, että tulen.", "Minulla on auto."]) expect(other(t), t).toEqual([]);
    expect(texts.filter(x => x.group !== "gaps").flatMap(x => other(x.text))).toEqual([]);
  });
});
