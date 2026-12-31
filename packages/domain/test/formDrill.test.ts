import { describe, expect, it } from "vitest";
import { blend, formFrame, formKey, formLook, formReducer, formRight, formsDue, formSession, formsNew, localDate, NO_FORMS, parseFormRecord, slotsOf, startForms, withForm, type DrillWord, type FormRecord } from "../src/index.ts";

const hakea: DrillWord = { id: "cw-hakea", fi: "hakea", uk: "шукати", part: "verb", forms: ["haen", "haki", "hakenut"] };
const paperi: DrillWord = { id: "cw-paperi", fi: "paperi", uk: "папір", part: "noun", forms: ["paperin", "paperia", "papereita"], other: { plural: ["papereja"] } };
const sataa: DrillWord = { id: "tw-sataa", fi: "sataa", uk: "падати (про дощ)", part: "verb", forms: ["sataa", "satoi", "satanut"] };
const onni: DrillWord = { id: "cw-onni", fi: "onni", uk: "щастя", part: "noun", forms: ["onnen", "onnea"] };
const at = (d: string) => new Date(`${d}T09:00:00`);
const right = (r: FormRecord, id: string, slot: "now" | "past" | "part", day: string, ok = true) => withForm(r, formKey(id, slot), ok, at(day));

describe("formDrill: the forms of a known word, one at a time (spaced-retrieval, finnish-morph-contrast; R8-16)", () => {
  it("asks each form in a frame that calls for it", () => {
    expect(slotsOf(hakea)).toEqual(["now", "past", "done"]);
    expect(slotsOf(onni)).toEqual(["part", "gen"]);
    expect(formFrame(hakea, "now")).toBe("Nyt minä ___.");
    expect(formFrame(sataa, "past")).toBe("… ___ eilen.");                      // no person in the frame of a verb that has none
    expect(formFrame(paperi, "part")).toBe("Ei ole ___.");
    for (const w of [hakea, paperi, sataa, onni]) for (const s of slotsOf(w)) expect(formFrame(w, s).split("___")).toHaveLength(2);
  });
  it("accepts every standard form of the slot and no other form of the word", () => {
    expect(formRight(paperi, "plural", " Papereja ")).toBe(true);
    expect(formRight(paperi, "plural", "papereita")).toBe(true);
    expect(formRight(paperi, "plural", "paperia")).toBe(false);
    expect(formRight(hakea, "past", "")).toBe(false);
  });
  it("opens the next form of a word only after the one before it was right", () => {
    let r = NO_FORMS;
    expect(formsNew([hakea], r).map(t => t.slot)).toEqual(["now"]);
    r = right(r, hakea.id, "now", "2026-12-30", false);
    expect(formsNew([hakea], r)).toEqual([]);
    r = right(r, hakea.id, "now", "2026-12-31");
    expect(formsNew([hakea], r).map(t => t.slot)).toEqual(["past"]);
  });
  it("puts what came back first, takes a word once and mixes the kinds of forms", () => {
    const r = right(right(NO_FORMS, hakea.id, "now", "2026-12-20"), paperi.id, "part", "2026-12-29");
    expect(formsDue([hakea, paperi], r, "2026-12-30").map(t => t.word.id)).toEqual(["cw-hakea", "cw-paperi"]);
    const s = formSession([paperi, hakea, sataa, onni], r, "2026-12-30");
    expect(s.map(t => t.word.id).sort()).toEqual(["cw-hakea", "cw-onni", "cw-paperi", "tw-sataa"]);
    expect(s[0]!.word.id).toBe("cw-hakea");
    for (let i = 1; i < s.length; i++) expect(s[i]!.slot).not.toBe(s[i - 1]!.slot);
    expect(formLook([hakea], r)).toEqual({ held: 1, of: 3 });
  });
  it("keeps the first answer, repeats a miss once in the session and lets the learner keep a form of their own", () => {
    let s = startForms([{ word: hakea, slot: "now" }, { word: paperi, slot: "part" }]);
    expect(formReducer(s, { type: "ANSWER", text: "  " })).toBe(s);
    s = formReducer(s, { type: "ANSWER", text: "haken" });
    expect([s.phase, s.right, s.first]).toEqual(["key", false, { 0: false }]);
    expect(formReducer(s, { type: "ANSWER", text: "haen" })).toBe(s);              // no second try over the key
    s = formReducer(formReducer(formReducer(s, { type: "NEXT" }), { type: "ANSWER", text: "paperia" }), { type: "NEXT" });
    expect(s.queue).toEqual([{ at: 0, again: true }]);
    s = formReducer(formReducer(s, { type: "ANSWER", text: "haen" }), { type: "NEXT" });
    expect([s.phase, s.first]).toEqual(["done", { 0: false, 1: true }]);             // the repeat does not repaint the first answer
    let own = formReducer(startForms([{ word: paperi, slot: "plural" }]), { type: "ANSWER", text: "papereitä" });
    own = formReducer(own, { type: "MINE" });
    expect([own.right, own.first, formReducer(own, { type: "NEXT" }).phase]).toEqual([true, { 0: true }, "done"]);
    const skipped = formReducer(startForms([{ word: paperi, slot: "plural" }]), { type: "SKIP" });
    expect(formReducer(skipped, { type: "MINE" })).toBe(skipped);
  });
  it("drops only the damaged entries of a stored record", () => {
    const r = right(NO_FORMS, hakea.id, "now", "2026-12-30"), stored = JSON.parse(JSON.stringify(r));
    expect(parseFormRecord({ ...stored, forms: { ...stored.forms, "cw-x/gone": stored.forms["cw-hakea/now"], "cw-y/now": { stage: 9 } } })).toEqual(r);
    expect(parseFormRecord({ version: 2 })).toBeNull();
    expect(r.forms["cw-hakea/now"]!.due).toBe(localDate(at("2026-12-31")));
  });
  it("blends lists so that kinds of words are met side by side", () => {
    expect(blend([["a1", "a2", "a3", "a4"], ["b1", "b2"], []])).toEqual(["a1", "b1", "a2", "a3", "b2", "a4"]);
  });
});
