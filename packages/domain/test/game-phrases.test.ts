import { describe, expect, it } from "vitest";
import { followWords, leftToSay, TOWN_PLACES, tidyByWords, type CourierAt, type RoomState, type Town } from "../src/index.ts";

/** What people really write: right Finnish must neither be refused nor «corrected» (editor round of 26.12.2026). */
const town: Town = { places: Object.keys(TOWN_PLACES) }, start: CourierAt = { x: 1, y: 4, h: 0 };
const way = (text: string) => { const r = followWords(town, start, text, null); return { at: [r.at.x, r.at.y, r.at.h], ask: r.steps.at(-1)!.ask?.reply_fi ?? null, found: r.found, notes: r.steps.flatMap(s => s.notes.map(n => `${n.said} → ${n.better}`)) }; };
const room: RoomState = { kirja: "bed-on", lamppu: "rug-on", laukku: "sofa-on", pallo: "door-front", kello: "closet-on", kissa: "bed-under", kukka: "table-under" };
const put = (text: string) => { const r = tidyByWords(room, text); return { moved: Object.fromEntries(Object.entries(r.room).filter(([k, v]) => room[k] !== v)), ask: r.moves.at(-1)!.ask?.reply_fi ?? null, notes: r.moves.flatMap(m => m.notes.map(n => `${n.said} → ${n.better}`)) }; };

describe("«Кур'єр»: right Finnish is understood and never «corrected»", () => {
  it.each([
    ["Kävele yksi kortteli.", [1, 3, 0]], ["Kävele kortteli.", [1, 3, 0]], ["Sinun pitää kävellä vielä yksi kortteli.", [1, 3, 0]], ["Kävelet yhden korttelin.", [1, 3, 0]], ["Voisitko kävellä yhden korttelin?", [1, 3, 0]],
    ["Kävele suoraan yhden korttelin verran.", [1, 3, 0]], ["Kävele suoraan kahden korttelin verran.", [1, 2, 0]], ["Kävele kahden risteyksen yli ja käänny vasemmalle.", [1, 2, 3]], ["Kiitos paljon! Mene oikein suoraan kaksi korttelia.", [1, 2, 0]],
    ["Mene seuraavaan risteykseen ja käänny siitä oikealle.", [1, 3, 1]], ["Lähde suoraan ja käänny toisesta risteyksestä oikealle.", [1, 2, 1]], ["Ohita uimahalli.", [1, 3, 0]], ["Käänny seuraavalle kadulle oikealle.", [1, 3, 1]],
    ["Älä käänny ensimmäisestä risteyksestä vaan vasta toisesta vasemmalle.", [1, 2, 3]], ["Mene aina suoraan noin kaksi korttelia.", [1, 2, 0]], ["Mene tien loppuun.", [1, 0, 0]],
  ] as const)("%s", (text, at) => { expect(way(text)).toEqual({ at, ask: null, found: null, notes: [] }); });
  it("the house is found however its side is said", () => {
    for (const text of ["Kävele suoraan, kunnes näet koulun oikealla.", "Kävele suoraan, niin näet koulun oikealla.", "Koulu on oikealla puolellasi.", "Koulu löytyy oikealta.", "Kävele suoraan kaksi korttelia. Olet perillä. Koulu on oikealla."])
      expect(way(text), text).toMatchObject({ found: "koulu", ask: null, notes: [] });
    expect(way("Kävele suoraan kaksi korttelia. Olet perillä.").ask).toBe("Kummalla puolella talo on?");
  });
  it("a real slip is acted on and named", () => {
    expect(way("Kävele yhden korttelin.")).toMatchObject({ at: [1, 3, 0], ask: null, notes: ["korttelin → kortteli", "yhden → yksi"] });
    expect(way("Käänny toista katua oikealle.")).toMatchObject({ at: [1, 2, 1], ask: null, notes: ["toista katua → toiselle kadulle"] });
    expect(way("Käänny toisella risteyksellä oikealle.")).toMatchObject({ at: [1, 2, 1], ask: null, notes: ["toisella risteyksellä → toisessa risteyksessä"] });
    expect(way("Kävele kaksi kortellia.")).toMatchObject({ at: [1, 2, 0], ask: null, notes: ["kortellia → korttelia"] });
  });
});

describe("«Кімната»: right Finnish is understood and never «corrected»", () => {
  it.each([
    ["Laita laukku kaapin sisälle, kiitos paljon.", { laukku: "closet-in" }], ["Siirrä pallo oven edestä pöydälle.", { pallo: "table-on" }], ["Ota pallo oven edestä ja pane se kaappiin.", { pallo: "closet-in" }], ["Nosta kello kaapin päältä ikkunalaudalle.", { kello: "window-on" }],
    ["Siirrä kissa sängyn alta hyllylle.", { kissa: "shelf-on" }], ["Laita kirja sohvan eteen lattialle.", { kirja: "sofa-front" }], ["Laita laukku lattialle sohvan eteen.", { laukku: "sofa-front" }], ["Aseta lamppu pöydälle ikkunan viereen.", { lamppu: "table-on" }],
    ["Kirja on sängyllä. Laita se pöydälle.", { kirja: "table-on" }], ["Laita tuo kirja pöydälle.", { kirja: "table-on" }], ["Siirrä tuo lamppu hyllylle.", { lamppu: "shelf-on" }], ["Laita laukku pöydän viereen, älä sängyn alle.", { laukku: "table-beside" }],
    ["Älä laita kirjaa pöydälle vaan hyllylle.", { kirja: "shelf-on" }], ["Älä siirrä kelloa, vaan laita kirja pöydälle.", { kirja: "table-on" }], ["Pistä kirja pöydälle.", { kirja: "table-on" }], ["Laitapa kirja pöydälle.", { kirja: "table-on" }],
    ["Laittaisitko kirjan pöydälle?", { kirja: "table-on" }], ["Laitetaanko kirja hyllylle?", { kirja: "shelf-on" }], ["Kannattaisi siirtää kirja hyllylle.", { kirja: "shelf-on" }], ["Laita sängyllä oleva kirja pöydälle.", { kirja: "table-on" }],
    ["Kirja kuuluu hyllylle.", { kirja: "shelf-on" }], ["Kirjan paikka on hyllyllä.", { kirja: "shelf-on" }], ["Laita kirja takaisin hyllylle.", { kirja: "shelf-on" }], ["Ole kiltti ja laita kirja sinne hyllylle.", { kirja: "shelf-on" }],
    ["Laita kirja pöydälle, mutta siirrä ensin lamppu hyllylle.", { kirja: "table-on", lamppu: "shelf-on" }], ["Laita kirja pöydälle lampun viereen.", { kirja: "table-on" }], ["Laita laukku sängyn viereen.", { laukku: "between" }], ["Sinun pitäisi laittaa lamppu hyllylle.", { lamppu: "shelf-on" }],
    ["Laita kirja pöydälle ja lamppu hyllylle.", { kirja: "table-on", lamppu: "shelf-on" }], ["Tuo kirja pöydälle.", { kirja: "table-on" }],
  ] as const)("%s", (text, moved) => { expect(put(text)).toEqual({ moved, ask: null, notes: [] }); });
  it("a place that is not in the picture is not called full, and a description alone asks for a request", () => {
    for (const x of ["Laita kirja oven viereen.", "Laita kirja ikkunan eteen.", "Laita kirja sängyn eteen."]) expect(put(x)).toMatchObject({ moved: {}, ask: "Siihen en voi panna mitään." });
    expect(put("Kirja on sängyllä.")).toMatchObject({ moved: {}, ask: "Niin on. Mitä minä teen?" });
    const r = tidyByWords(room, "Sinun pitäisi laittaa lampun hyllylle.");
    expect(r.moves[0]!.notes[0]!.why_uk).toContain("після pitää");
  });
});

describe("what of a message stays to be mended (prompted-self-repair)", () => {
  const left = (text: string) => leftToSay(text, followWords(town, start, text, null).steps);
  it.each([
    ["Kävele yksi kortteli. Käänny vihreälle!", "Käänny vihreälle!"],                         // the walk is done, the turn is not
    ["Käänny oikealle.  Mene  höpö kaksi korttelia.", "Mene  höpö kaksi korttelia."],
    ["Kävele yksi kortteli.", ""],                                                            // nothing is left
  ])("%s → «%s»", (text, rest) => expect(left(text)).toBe(rest));
  it("words done halfway do not come back: said again, they would move the courier twice", () => {
    const text = "Mene suoraan kymmenen korttelia.", r = followWords(town, start, text, null);
    expect(r.steps.at(-1)!.ask).not.toBeNull();
    if (r.steps.at(-1)!.path.length > 0) expect(left(text)).toBe("");
  });
  it("a request to the helper: the first one is done, the second comes back as it was written", () => {
    const text = "Laita kirja pöydälle. Vie lamppu kuuhun, kiitos!";
    const r = tidyByWords(room, text);
    expect(r.room.kirja).toBe("table-on");
    expect(leftToSay(text, r.moves)).toBe("Vie lamppu kuuhun, kiitos!");
  });
  it("«mene suora» is understood, with the form to say", () => expect(way("Mene suora kaksi korttelia.")).toMatchObject({ at: [1, 2, 0], ask: null, notes: ["suora → suoraan"] }));
});
