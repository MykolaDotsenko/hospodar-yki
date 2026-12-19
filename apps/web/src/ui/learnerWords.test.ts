/**
 * Words a learner should not have to know. «JSON-копія прогресу» under a writing task, or «…не входять у JSON-копію» in a
 * storage error on any task screen, name a file format instead of the place the learner knows («Мої дані»). Only the
 * screens that are about files — «Мої дані» (download/restore) and the research file — may name the format. Static scan of
 * Ukrainian text in screens and in the storage advice shown on them; code (JSON.parse, application/json) is ignored.
 */
import { describe, expect, it } from "vitest";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";

const sources = import.meta.glob(["../screens/*.tsx", "../ui/*.tsx", "!../**/*.test.*"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const ABOUT_FILES = /(DataScreen|ResearchPanel)\.tsx$/;

export function jargon(text: string): string[] {
  return text.split("\n").flatMap((line, i) => {
    const code = line.replace(/JSON\.(parse|stringify)|application\/json|\.json\b/g, "");
    return /JSON/.test(code) && /[А-Яа-яІіЇїЄєҐґ]/.test(code) ? [`${i + 1}: ${line.trim().slice(0, 70)}`] : [];
  });
}

describe("learner-facing text names places, not file formats", () => {
  it("the checker finds Ukrainian text that names JSON and ignores code", () => {
    expect(jargon(`<p>Незавершена майстерня не входить до JSON-копії прогресу.</p>`)).toHaveLength(1);
    expect(jargon(`const x = JSON.parse(raw); // Ukrainian: розбір`)).toEqual([]);
    expect(jargon(`<input accept="application/json,.json" aria-label="Файл копії" />`)).toEqual([]);
  });
  it("no task screen names the file format; «Мої дані» and the research file may", () => {
    const found = Object.entries(sources).filter(([f]) => !ABOUT_FILES.test(f)).flatMap(([f, t]) => jargon(t).map(x => `${f}:${x}`));
    expect(found).toEqual([]);
  });
  it("the storage-full advice shown on task screens points to «Мої дані», not to a JSON file", () => {
    const advice = writeFailureAdvice({ code: "QUOTA_OR_DISK_FULL" });
    expect(advice).not.toMatch(/JSON/);
    expect(advice).toContain("«Мої дані»");
  });
});
