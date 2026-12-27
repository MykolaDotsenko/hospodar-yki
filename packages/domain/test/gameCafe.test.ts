import { describe, expect, it } from "vitest";
import { cafeEnd, cafeLine, cafeLines, cafeProblems, extraItems, kitchenModel, makeCafe, missedOrders, replayCafe, sameTray, toKitchen, trayOf } from "../src/index.ts";

const tray = (text: string) => Object.fromEntries(Object.entries(toKitchen({}, text).tray).filter(([, n]) => n > 0));
const asks = (text: string) => toKitchen({}, text).steps.at(-1)!.ask?.reply_fi ?? null;
const notes = (text: string) => toKitchen({}, text).steps.flatMap(s => s.notes.map(n => `${n.said} → ${n.better}`));

describe("«Кав'ярня»: the orders (evidence-guided-listening, SENS-09)", () => {
  it("whatever the seed: orders of different numbers, each with its own sentence, and the model is understood by the kitchen as the whole order", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const t = makeCafe(seed, 1 + seed % 4);
      expect(cafeProblems(t)).toEqual([]);
      expect(new Set(t.orders.map(o => o.count)).size).toBeGreaterThan(1);
      if (t.orders.length >= 4) expect(new Set(t.orders.map(o => o.item)).size).toBe(t.orders.length - 1);
      const k = toKitchen({}, kitchenModel(t));
      expect(k.steps.flatMap(s => [...s.notes, ...(s.ask ? [s.ask] : [])]), kitchenModel(t)).toEqual([]);
      expect(sameTray(k.tray, trayOf(t.orders))).toBe(true);
    }
    const all = cafeLines().map(l => l.fi);
    expect(new Set(all).size).toBe(all.length);
    expect(cafeLine({ item: "tee", count: 2 }).fi).toMatch(/kaksi teetä/);
  });
  it("every order, said to the kitchen as it was heard, is understood with nothing to mend", () => {
    for (const l of cafeLines()) { const k = toKitchen({}, l.fi); expect(k.steps.map(s => s.ask), l.fi).toEqual([null]); expect(k.steps[0]!.notes, l.fi).toEqual([]); }
  });
});

describe("«Кав'ярня»: the kitchen does what was said (contrast-uk-fi, task-based)", () => {
  it("numbers with the partitive, one with the nominative or the genitive, cups and pieces, a list and a sum", () => {
    const good: [string, Record<string, number>][] = [["Kaksi kahvia ja yksi pulla, kiitos.", { kahvi: 2, pulla: 1 }], ["2 teetä, 3 pullaa", { tee: 2, pulla: 3 }], ["Yhden kahvin ja kaksi munkkia", { kahvi: 1, munkki: 2 }], ["Haluaisin yhden kahvin.", { kahvi: 1 }],
      ["Kaksi kuppia kahvia ja pala piirakkaa", { kahvi: 2, piirakka: 1 }], ["Laita yksi keitto ja neljä salaattia.", { keitto: 1, salaatti: 4 }], ["Kaksi kahvia. Ja vielä yksi kahvi.", { kahvi: 3 }], ["Tee kaksi kahvia ja yksi tee.", { kahvi: 2, tee: 1 }], ["kahvi ja pulla", { kahvi: 1, pulla: 1 }], ["Tee ja kahvi", { tee: 1, kahvi: 1 }],
      ["Tee vielä kaksi kahvia", { kahvi: 2 }], ["Tee kuppi kahvia", { kahvi: 1 }], ["Tee meille kahvi", { kahvi: 1 }], ["Teen kaksi kahvia", { kahvi: 2 }], ["Tee, kahvi ja pulla", { tee: 1, kahvi: 1, pulla: 1 }], ["Tee, kiitos", { tee: 1 }], ["Keitä kaksi kahvia", { kahvi: 2 }], ["yksi pullo mehua", { mehu: 1 }],
      ["kahvi 2, pulla x 3", { kahvi: 2, pulla: 3 }], ["Kahvia kaksi kappaletta", { kahvi: 2 }], ["Kaksi kahvia, ei kolme", { kahvi: 2 }], ["Saisiko kaksi kahvia?", { kahvi: 2 }], ["Saisiko olla yksi kahvi?", { kahvi: 1 }], ["Pitää laittaa yksi kahvi", { kahvi: 1 }], ["Yksi asiakas haluaa kahvin", { kahvi: 1 }],
      ["Mulle kaks kahvii ja yks pulla", { kahvi: 2, pulla: 1 }], ["Mulle viis munkkii", { munkki: 5 }], ["Kaksi omenamehua ja yksi mustikkapiirakka", { mehu: 2, piirakka: 1 }], ["Yhdet kahvit", { kahvi: 1 }], ["Kaksi kahvia. Siinä kaikki, kiitos.", { kahvi: 2 }], ["pari kahvia", { kahvi: 2 }]];
    for (const [text, want] of good) { expect(tray(text), text).toEqual(want); expect(notes(text), text).toEqual([]); }
  });
  it("a wrong form that leaves the number clear is done, and the better form is named", () => {
    const slips: [string, Record<string, number>, string[]][] = [["kaksi kahvit", { kahvi: 2 }, ["kahvit → kahvia"]], ["kolme pullia", { pulla: 3 }, ["pullia → pullaa"]], ["yksi pullaa", { pulla: 1 }, ["pullaa → pulla"]], ["Haluaisin yksi kahvi", { kahvi: 1 }, ["yksi kahvi → yhden kahvin"]],
      ["kaksi sampylaa", { sämpylä: 2 }, ["sampylaa → sämpylää"]], ["kaksi kuppi kahvia", { kahvi: 2 }, ["kuppi → kuppia"]], ["Otan kahvi", { kahvi: 1 }, ["kahvi → kahvin"]],
      ["kaksi munkia", { munkki: 2 }, ["munkia → munkkia"]], ["kolme keitoa", { keitto: 3 }, ["keitoa → keittoa"]], ["Laita yhden kahvin", { kahvi: 1 }, ["yhden kahvin → yksi kahvi"]], ["Haluan yksi kuppi kahvia", { kahvi: 1 }, ["yksi kuppi → yhden kupin"]], ["kolmen kahvia", { kahvi: 3 }, ["kolmen → kolme"]], ["kaksi kupit kahvia", { kahvi: 2 }, ["kupit → kuppia"]]];
    for (const [text, want, better] of slips) { expect(tray(text), text).toEqual(want); expect(notes(text), text).toEqual(better); }
  });
  it("what is not clear is asked about, and what was clear before it stays on the tray", () => {
    expect(asks("Kahvia, kiitos")).toBe("Montako kahvia?");
    expect(asks("kaksi")).toBe("Kaksi mitä?");
    expect(asks("yksitoista kahvia")).toMatch(/Niinkö monta/);
    expect(asks("yksi korvapuusti")).toBe("Sitä meillä ei tänään ole.");
    expect(asks("Hei!")).toBe("Anteeksi, mitä saisi olla?");
    const k = toKitchen({}, "Kaksi kahvia ja pullaa");
    expect(k.tray).toEqual({ kahvi: 2 }); expect(k.steps.at(-1)!.ask!.reply_fi).toBe("Montako pullaa?");
    expect(toKitchen({ pulla: 2 }, "Ota pois yksi pulla.").tray).toEqual({ pulla: 1 });
    expect(toKitchen({}, "Ota pois yksi pulla.").steps.at(-1)!.ask!.reply_fi).toBe("Tarjottimella ei ole pullaa.");
  });
  it("taking away and setting right: only what was named, and never more than there is", () => {
    const from = { kahvi: 3, pulla: 2, tee: 1 }, then = (text: string) => toKitchen(from, text), left = (text: string) => then(text).tray;
    expect(left("Yksi kahvi pois, yksi tee lisää")).toEqual({ kahvi: 2, pulla: 2, tee: 2 });
    expect(left("Ota pois yksi kahvi ja lisää yksi mehu")).toEqual({ kahvi: 2, pulla: 2, tee: 1, mehu: 1 });
    expect(left("Ota pois yksi kahvi ja yksi pulla")).toEqual({ kahvi: 2, pulla: 1, tee: 1 });
    expect(left("Vain kaksi kahvia")).toEqual({ ...from, kahvi: 2 });
    expect(left("Yksi kahvi on liikaa")).toEqual({ ...from, kahvi: 2 });
    expect(left("Ota kahvit pois")).toEqual({ ...from, kahvi: 0 });
    expect(left("Ei pullaa, kiitos")).toEqual({ ...from, pulla: 0 });
    expect(then("Ota pois neljä kahvia").steps.at(-1)!.ask!.reply_fi).toBe("Tarjottimella on vain kolme kahvia.");
  });
  it("the first tray brought to the guests is the answer that is kept; those who miss something repeat their order", () => {
    const t = { ...makeCafe(7, 2) }, model = `say:${kitchenModel(t)}`;
    expect(replayCafe(t, [model]).log).toHaveLength(0);                                             // still at the table
    expect(cafeEnd(t, ["go", model, "serve"])!.answer).toMatchObject({ skill: "listening", correct: true });
    expect(cafeEnd(t, ["text", "go", model, "serve"])!.answer!.skill).toBe("reading");
    expect(replayCafe(t, ["go", "back", "go", model, "serve"]).returns).toBe(1);
    const only = `say:${kitchenModel({ orders: t.orders.slice(1) })}`, r = replayCafe(t, ["go", only, "serve"]);
    expect(r).toMatchObject({ phase: "again", right: false }); expect(missedOrders(t, r.tray)).toEqual([0]);
    expect(cafeEnd(t, ["go", only, "serve", `say:${kitchenModel({ orders: t.orders.slice(0, 1) })}`, "serve"])!.answer).toMatchObject({ correct: false });
    expect(replayCafe(t, ["go", only, "serve", "reset", model, "serve"])).toMatchObject({ phase: "done", solved: true, right: false });
    expect(extraItems(t, { ...trayOf(t.orders), zzz: 1 })).toEqual(["zzz"]);
  });
});
