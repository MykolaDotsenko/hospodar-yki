import { describe, expect, it } from "vitest";
import { wordStart } from "../src/index.ts";

describe("a glossed word in a text", () => {
  it("is found as a whole word only, letters with dots and digits included, the same as by a regular expression", () => {
    const text = "Uusi työ alkaa. Työntekijä (työ-aika) tekee työtä työssä; äiti, isäiti ja 24h avoinna: «työ». C++ ja a.b.";
    const slow = (t: string) => new RegExp(`(?<![\\p{L}\\p{N}])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u").exec(text)?.index ?? -1;
    for (const t of ["Uusi", "työ", "työ-aika", "työtä", "äiti", "24h", "4h", "avoinna", "tekee työtä", "C++", "a.b", "a.b.", "Työ", "ti", "puuttuu", ";", "avoinna:"]) expect([t, wordStart(text, t)]).toEqual([t, slow(t)]);
    expect(wordStart(text, "")).toBe(-1);
  });
});
