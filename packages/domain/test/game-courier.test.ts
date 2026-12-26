import { describe, expect, it } from "vitest";
import { followWords, makeTrip, roadAhead, shortestWay, tripLines, tripProblems, TOWN_PLACES, type CourierAt, type Town } from "../src/index.ts";

// kirjasto apteekki pankki / kauppa koulu kahvila / asema posti museo / puisto uimahalli sairaala
const town: Town = { places: Object.keys(TOWN_PLACES) }, start: CourierAt = { x: 1, y: 4, h: 0 };
const go = (text: string, from = start, goal: string | null = null, t = town) => followWords(t, from, text, goal);
const end = (text: string, from = start) => { const r = go(text, from); return [r.at.x, r.at.y, r.at.h, r.steps.at(-1)!.ask?.reply_fi ?? null]; };
const notes = (text: string) => go(text).steps.flatMap(s => s.notes.map(n => `${n.said} → ${n.better}`));

describe("«Кур'єр»: the courier goes where the words say (gamification, task-based, contrast-uk-fi)", () => {
  it("the same way said in many right ways leads to the same place", () => {
    for (const way of ["Kävele suoraan kaksi korttelia. Käänny oikealle.", "Käänny toisesta risteyksestä oikealle.", "Mene suoraan ja käänny toisessa risteyksessä oikealle.", "Menkää suoraan toiseen risteykseen ja kääntykää sitten oikealle!",
      "Toisesta risteyksestä oikealle", "Voisitko mennä suoraan kaksi risteystä ja kääntyä oikealle?", "Sinun pitää kävellä 2 korttelia ja kääntyä oikealle, kiitos.", "Aja uimahallin ohi. Aja postin ohi. Käänny oikealle.",
      "Mene suoraan. Käänny toista katua oikealle.", "Kävele suoraan, sitten käänny postin jälkeen oikealle.", "Kävellään kaksi korttelia ja käännytään oikealle"])
      expect(end(way), way).toEqual([1, 2, 1, null]);
    expect(notes("Voisitko mennä suoraan kaksi risteystä ja kääntyä oikealle?")).toEqual([]);
  });
  it("«where» is not «where to»: the courier asks in Finnish and stays; the ending is explained, the way is not", () => {
    const r = go("Käänny oikealla.");
    expect([r.at, r.steps[0]!.ask!.reply_fi]).toEqual([start, "Anteeksi, minne minä käännyn?"]);
    expect(r.steps[0]!.ask!.look_uk).toContain("«куди»");
    expect(end("Käänny.")[3]).toBe("Käännynkö oikealle vai vasemmalle?");
    expect(end("Käännyn oikealle.")[3]).toContain("Minäkö");
    expect(end("Mennä suoraan.")[3]).toContain("mitä minun pitää tehdä");
    expect(end("Käänny toiseen risteyksestä oikealle.")[3]).toContain("mistä minä käännyn");
    expect(end("Käänny kirjaston kohdalla oikealle.")[3]).toBe("Ennen sitä vai sen jälkeen?");
    expect(end("Mene polkupyörällä.")[3]).toContain("polkupyörällä");
  });
  it("a slip that leaves the meaning clear is acted on and named afterwards", () => {
    expect(end("Kävele kaksi kortteli.")).toEqual([1, 2, 0, null]);
    expect(notes("Kävele kaksi kortteli.")).toEqual(["kortteli → korttelia"]);
    expect(notes("Kaanny oikeale")).toEqual(["kaanny → käänny", "oikeale → oikealle"]);
    expect(notes("Kävele posti ohi.")).toEqual(["posti → postin"]);
    expect(end("Käänny posti jälkeen vasemmalle")).toEqual([1, 2, 3, null]);
  });
  it("the courier stops at the end of a street and at a closed one, and does not know the town", () => {
    expect(end("Kävele neljä korttelia. Kävele suoraan.")).toEqual([1, 0, 0, "Tie loppuu tähän."]);
    const shut: Town = { ...town, closed: [[1, 3, 1, 2]] };
    expect(go("Kävele kaksi korttelia. Käänny oikealle.", start, null, shut).at).toEqual({ x: 1, y: 3, h: 0 });
    expect(go("Kävele kaksi korttelia.", start, null, shut).steps[0]!.ask!.reply_fi).toContain("poikki");
    expect(end("Mene pankkiin.")[3]).toBe("En tiedä, missä pankki on. Voitko neuvoa reitin?");
    expect(end("Kävele pankin ohi.")[3]).toBe("En näe täällä pankkia.");
  });
  it("left and right are the courier's own: the house is found only on the side it really stands", () => {
    expect(go("Käänny seuraavasta risteyksestä oikealle. Museo on vasemmalla.", start, "museo").found).toBe("museo");
    expect(go("Käänny seuraavasta risteyksestä oikealle. Museo on oikealla.", start, "museo").steps.at(-1)!.ask!.reply_fi).toBe("En näe täällä museota.");
    expect(go("Käänny seuraavasta risteyksestä vasemmalle. Talo on heti oikealla puolella.", start, "puisto").found).toBe("asema");                   // the park is on the other side
    expect(go("Mene suoraan. Kirjasto on vasemmalla.", start, "kirjasto")).toMatchObject({ found: "kirjasto", at: { x: 1, y: 1, h: 0 } });          // goes on until it is there
    expect(end("Olet perillä.")[3]).toBe("Kummalla puolella talo on?");
    expect(go("Pysähdy uimahallin eteen.", start, "uimahalli").found).toBe("uimahalli");
  });
  it("a new way: the same seed gives the same one, the words lead to the house, every sentence has a recording and a translation", () => {
    const said = new Set(tripLines().map(l => l.fi)), met = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) for (const turns of [1, 2, 3] as const) {
      const t = makeTrip("follow", seed, turns);
      expect(tripProblems(t), `${seed}/${turns}`).toEqual([]);
      for (const l of t.lines_fi!) { expect(said.has(l), l).toBe(true); met.add(l); }
      expect(t.lines_uk!.every(Boolean)).toBe(true);
    }
    expect(met.size).toBe(said.size);
    expect(makeTrip("guide", 7, 2)).toEqual(makeTrip("guide", 7, 2));
    expect(makeTrip("guide", 7, 2).model_fi!.length).toBeGreaterThan(1);
  });
  it("the shortest way counts the blocks a closed street makes longer", () => {
    expect(shortestWay(town, start, "uimahalli")).toBe(0);
    expect(shortestWay(town, start, "apteekki")).toBe(3);
    expect(shortestWay({ ...town, closed: [[1, 4, 1, 3]] }, start, "apteekki")).toBeGreaterThan(3);
    expect(roadAhead(town, { x: 0, y: 0, h: 0 })).toBe("edge");
  });
});
