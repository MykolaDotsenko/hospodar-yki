import { describe, expect, it } from "vitest";
import { ukWithFiParts } from "./UkWithFi.tsx";

const fi = (t: string) => ukWithFiParts(t).filter(p => p.fi).map(p => p.text);

describe("UkWithFi: Finnish quoted in Ukrainian prose is marked lang=fi, nothing else (WCAG 3.1.2)", () => {
  it("marks «…» quotes without Cyrillic and a one/two-word lower-case term in brackets", () => {
    expect(fi("Потрібно «monta päivää» (partitiivi), але важливіше вказати час.")).toEqual(["monta päivää", "partitiivi"]);
    expect(fi("Знайди дошку оголошень (ilmoitustaulu) і прочитай.")).toEqual(["ilmoitustaulu"]);
    expect(fi("Керування дієслів (rektio)")).toEqual(["rektio"]);
    expect(ukWithFiParts("Краще «suomen kielen kurssi».").map(p => p.text).join("")).toBe("Краще «suomen kielen kurssi».");
  });
  it("leaves Ukrainian quotes, names, abbreviations and numbers alone", () => {
    expect(fi("Натисни «Почати» (2 хв).")).toEqual([]);
    expect(fi("Записи (Piper TTS), (LibriVox, суспільне надбання), (CC BY 4.0), «12»")).toEqual([]);
    expect(fi("Без лапок і дужок.")).toEqual([]);
  });
});
