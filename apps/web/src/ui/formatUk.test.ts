import { describe, expect, it } from "vitest";
import { checkDaysUk, countUk, dateUk, listUk, daysBetween, daysUk, durationUk, levelRange, levelUk, sizeUk, whenUk } from "./formatUk.ts";

describe("Ukrainian lengths and counts for learner labels", () => {
  it("a clip length is minutes and seconds, never a decimal minute", () => {
    expect(durationUk(24)).toBe("24 с");
    expect(durationUk(60)).toBe("1 хв");
    expect(durationUk(144)).toBe("2 хв 24 с");
    expect(durationUk(23.6)).toBe("24 с");
    expect(durationUk(-3)).toBe("0 с");
    expect(durationUk(Number.NaN)).toBe("0 с");
  });
  it("a size reads in Ukrainian: decimal comma, ГБ from 1024 МБ — never «2.2 МБ» or «10242 МБ»; the number and its unit stay on one line", () => {
    const MB = 1024 * 1024;
    expect(sizeUk(2.2 * MB)).toBe("2,2\u00a0МБ");
    expect(sizeUk(23.4 * MB)).toBe("23\u00a0МБ");
    expect(sizeUk(8 * MB)).toBe("8\u00a0МБ");
    expect(sizeUk(10242 * MB)).toBe("10\u00a0ГБ");
    expect(sizeUk(1.5 * 1024 * MB)).toBe("1,5\u00a0ГБ");
    expect(sizeUk(0.04 * MB)).toBe("менш як 0,1\u00a0МБ");
    expect(sizeUk(-1)).toBe("0\u00a0МБ");
  });
  it("the noun agrees with the number", () => {
    const q = ["питання", "питання", "питань"] as const;
    expect([1, 2, 4, 5, 11, 12, 21, 22, 25].map(n => countUk(n, q))).toEqual(
      ["1 питання", "2 питання", "4 питання", "5 питань", "11 питань", "12 питань", "21 питання", "22 питання", "25 питань"]);
    expect(countUk(1, ["хвилина", "хвилини", "хвилин"])).toBe("1 хвилина");
    expect(countUk(3, ["хвилина", "хвилини", "хвилин"])).toBe("3 хвилини");
  });
  it("days of a schedule read as words, never «дн.»: 1 день, 3 дні, 7 днів, 21 день", () => {
    expect([1, 3, 7, 14, 21, 22, 30].map(daysUk)).toEqual(["1 день", "3 дні", "7 днів", "14 днів", "21 день", "22 дні", "30 днів"]);
  });
});

describe("levelRange: a level range is written with an en dash, never «+-»", () => {
  it("normalises the manifest's hyphenated ranges and keeps single levels", () => {
    expect(levelRange("B1+-B2")).toBe("B1+–B2");
    expect(levelRange("A2 - B1")).toBe("A2–B1");
    expect(levelRange("A1–B1")).toBe("A1–B1");
    expect(levelRange("B1.1")).toBe("B1.1");
    expect(levelRange("no level here")).toBeNull();
  });
});

describe("levelUk: a catalog level note becomes a level and who gave it, in Ukrainian", () => {
  it("keeps only the level span and says whose estimate it is; no English reaches the learner", () => {
    expect(levelUk("A1-A2 publisher stated / bridge into B1")).toBe("орієнтовно A1–A2 (за словами автора)");
    expect(levelUk("B1-estimate")).toBe("орієнтовно B1 (оцінка редакції)");
    expect(levelUk("B1-B2: explicitly claimed by creator; unofficial exam-like")).toBe("орієнтовно B1–B2 (за словами автора)");
    expect(levelUk("A2-B1 practical colloquial chunks; editor estimate, publisher level unconfirmed")).toBe("орієнтовно A2–B1 (оцінка редакції)");
    expect(levelUk("A2.1–B1.1")).toBe("орієнтовно A2.1–B1.1 (оцінка редакції)");
    expect(levelUk("B1+ (publisher: B1 and up)")).toBe("орієнтовно B1+ (за словами автора)");
  });
});

describe("calendar days for learner labels", () => {
  it("a day reads DD.MM.YYYY and «завтра» / «через N днів» agrees with the number, also across a month and a year", () => {
    expect(dateUk("2026-12-04")).toBe("04.12.2026");
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(whenUk("2026-12-19", "2026-12-18")).toBe("завтра (19.12.2026)");
    expect(whenUk("2026-12-21", "2026-12-18")).toBe("через 3 дні (21.12.2026)");
    expect(whenUk("2027-01-08", "2026-12-18")).toBe("через 21 день (08.01.2027)");
    expect(whenUk("2026-12-25", "2026-12-18")).toBe("через 7 днів (25.12.2026)");
  });
});

describe("why a delayed check is due, in Ukrainian (UIO-08)", () => {
  it("lists with «й» before a consonant and «і» before a vowel", () => {
    expect(listUk([])).toBe("");
    expect(listUk(["письмо"])).toBe("письмо");
    expect(listUk(["читання", "письмо", "говоріння"])).toBe("читання, письмо й говоріння");
    expect(listUk(["читання", "аудіювання"])).toBe("читання і аудіювання");
  });
  it("names the day after the first answer and what is checked; several days each with their own areas", () => {
    expect(checkDaysUk([])).toBe("");
    expect(checkDaysUk([{ day: 7, areas: ["reading", "writing", "speaking"] }])).toBe("настав 7-й день після початку практики — читання, письмо й говоріння");
    expect(checkDaysUk([{ day: 7, areas: ["grammar"] }, { day: 14, areas: ["reading", "listening"] }]))
      .toBe("настали дні перевірки після початку практики: 7-й — граматика; 14-й — читання і аудіювання");
  });
});
