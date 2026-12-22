import { describe, expect, it } from "vitest";
import { readEntry, screenKey, type Nav } from "./useAppHistory.ts";

const VIEWS = ["home", "place", "reading", "exam"] as const;
const PLACES = ["housing", "services"] as const;
const nav = (o: Partial<Nav> = {}): Nav => ({ view: "home", place: null, startId: null, workshop: false, note: null, course: null, ...o });
const entry = (n: unknown, extra: Record<string, unknown> = {}) => ({ hospodar: { v: 1, id: "e1", nav: n, ...extra } });

describe("app history entries: only a screen's name, read fail-closed", () => {
  it("an entry this app wrote reads back as the screen it names", () => {
    const n = nav({ view: "reading", place: "services", startId: "r-12", note: { place: "Магазини та послуги", text: "Слухай із метою" } });
    expect(readEntry(entry(n), VIEWS, PLACES)).toEqual({ id: "e1", nav: n });
    expect(readEntry(entry(nav({ view: "place", place: "housing" })), VIEWS, PLACES)).toEqual({ id: "e1", nav: nav({ view: "place", place: "housing" }) });
  });

  it("an entry the app did not write (a #fragment link, another script) is not the app's: null, the hash route owns it", () => {
    for (const s of [null, undefined, "x", 3, {}, { other: 1 }, { hospodar: null }, { hospodar: "home" }]) expect(readEntry(s, VIEWS, PLACES)).toBeNull();
  });

  it("an entry that does not fit this build is invalid — never a screen it cannot show (a removed view or place, a place screen without its place)", () => {
    const bad: unknown[] = [
      { hospodar: { v: 2, id: "e1", nav: nav() } },                     // a later format
      { hospodar: { v: 1, nav: nav() } },                               // no id
      entry(nav({ view: "workshop" as never })),                        // a view this build does not have
      entry(nav({ view: "place", place: "garden" as never })),          // a place this build does not have
      entry(nav({ view: "place", place: null })),                       // a place screen without its place
      entry(nav({ startId: 5 as never })),
      entry({ ...nav(), workshop: "yes" }),
      entry(nav({ note: { place: "x" } as never })),
      entry(nav({ course: 7 as never })),
      entry(null),
    ];
    for (const s of bad) expect(readEntry(s, VIEWS, PLACES), JSON.stringify(s)).toBe("invalid");
  });

  it("only the six screen fields are read back: anything else in an entry (text, answers) is dropped, never shown", () => {
    const read = readEntry(entry({ ...nav({ view: "reading" }), answer: "Kirjoitan viestin", draft: "läikkä" }), VIEWS, PLACES);
    expect(read).not.toBe("invalid");
    expect(JSON.stringify(read)).not.toMatch(/Kirjoitan|läikkä/);
    expect(Object.keys((read as { nav: Nav }).nav).sort()).toEqual(["course", "note", "place", "startId", "view", "workshop"]);
    const { course: _, ...older } = nav({ view: "reading" });                       // an entry written before the course existed
    expect(readEntry(entry(older), VIEWS, PLACES)).toEqual({ id: "e1", nav: nav({ view: "reading" }) });
  });

  it("one key per screen state: the same screen twice is one history entry; any field that changes what is shown makes another", () => {
    expect(screenKey(nav({ view: "reading" }))).toBe(screenKey(nav({ view: "reading" })));
    const variants = [nav(), nav({ view: "reading" }), nav({ view: "reading", startId: "r-1" }), nav({ view: "reading", place: "housing" }),
      nav({ view: "reading", workshop: true }), nav({ view: "reading", note: { place: "a", text: "b" } }), nav({ view: "reading", course: "course-b1-work" })];
    expect(new Set(variants.map(screenKey)).size).toBe(variants.length);
  });
});
