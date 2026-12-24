import { describe, expect, it } from "vitest";
// @ts-expect-error vitest runs in Node
import { readFileSync, readdirSync } from "node:fs";

/**
 * E07-G04: every Finnish answer field of LEARN carries the ä ö row right below it, and the exam never does
 * (the OPH 2027 editor is not verified — TZ-EXAM-12; the exam has its own keyboard check).
 */
const dir = new URL("../screens/", import.meta.url);
const screens: string[] = readdirSync(dir).filter((f: string) => f.endsWith(".tsx"));
const read = (f: string): string => readFileSync(new URL(f, dir), "utf8");
const EXAM = new Set(["ExamScreen.tsx", "ExamAnswer.tsx", "ExamKeyboardCheck.tsx", "ExamVoice.tsx", "ExamSetupScreen.tsx"]);

/** Each `<textarea|input id=…>` whose tag carries lang="fi" (or a lang chosen at run time), with the id and the tag's end. */
function finnishFields(src: string) {
  const out: { id: string; end: number }[] = [];
  for (const m of src.matchAll(/<(textarea|input) id=(\{[^}]*\}|"[^"]*")/g)) {
    let depth = 0, j = m.index!;
    for (; j < src.length; j++) {
      if (src[j] === "{") depth++; else if (src[j] === "}") depth--;
      else if (depth === 0 && src[j] === "/" && src[j + 1] === ">") break;
    }
    const tag = src.slice(m.index!, j);
    if (/\slang="fi"/.test(tag) || /\slang=\{/.test(tag)) out.push({ id: m[2]!, end: j + 2 });
  }
  return out;
}

describe("ä ö letter row (E07-G04)", () => {
  it("every LEARN Finnish answer field has the row naming that field, right after it", () => {
    const missing: string[] = [];
    let fields = 0;
    for (const f of screens.filter(x => !EXAM.has(x))) {
      const src = read(f);
      for (const { id, end } of finnishFields(src)) {
        fields++;
        const target = id.startsWith("{") ? `target=${id}` : `target=${id}`;
        const after = src.slice(end, end + 600);
        if (!after.includes(`<FinnishLetters ${target}`)) missing.push(`${f} ${id}`);
      }
    }
    expect(missing).toEqual([]);
    expect(fields).toBeGreaterThanOrEqual(34);
  });
  it("the exam screens never carry it", () => {
    for (const f of screens.filter(x => /^Exam/.test(x))) expect(read(f), f).not.toMatch(/FinnishLetters/);
  });
  it("the row knows nothing about the task: four fixed letters, no key, no content import", () => {
    const src: string = readFileSync(new URL("./FinnishLetters.tsx", import.meta.url), "utf8");
    expect(src).toContain('export const FI_LETTERS = ["ä", "ö", "Ä", "Ö"] as const;');
    expect(src).not.toMatch(/from "(\.\.\/content|@hospodar\/domain)/);
    expect(src).toMatch(/export function FinnishLetters\(\{ target, disabled = false \}: \{ target: string; disabled\?: boolean \}\)/);
  });
});
