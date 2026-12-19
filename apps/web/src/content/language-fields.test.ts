/**
 * A field named Finnish carries Finnish (A11Y, WCAG 2.2 SC 3.1.2 Language of Parts). The screens mark every `*_fi`
 * value `lang="fi"`, so Ukrainian there is read aloud with Finnish pronunciation and set in a face without Cyrillic.
 * Every JSON under learning/, assets/, sources/ and knowledge/ is scanned; the one known exception is the R08 drafts,
 * which ask the new sentence in Ukrainian and wait for the S2 teacher — the reviewer screen flags them, and this list
 * may only shrink.
 */
import { describe, expect, it } from "vitest";
// @ts-expect-error vitest runs in Node; the browser tsconfig deliberately has no Node types
import { readdirSync, readFileSync, statSync } from "node:fs";

const ROOT = new URL("../../../../", import.meta.url);
const CYRILLIC = /[\u0400-\u04FF]/;
const KNOWN_PENDING_S2 = "learning/exercises/b1/grammar/r08-meaning-stems-original-drafts.json";

function jsonFiles(dir: string): string[] {
  return (readdirSync(new URL(dir, ROOT)) as string[]).flatMap(name => {
    const rel = `${dir}${name}`;
    if (statSync(new URL(rel, ROOT)).isDirectory()) return jsonFiles(`${rel}/`);
    return name.endsWith(".json") ? [rel] : [];
  });
}
function ukInFi(x: unknown, path: string, out: string[], fiField = false): void {
  if (typeof x === "string") { if (fiField && CYRILLIC.test(x)) out.push(`${path}: «${x.slice(0, 60)}»`); return; }
  if (Array.isArray(x)) { x.forEach((v, i) => ukInFi(v, `${path}[${i}]`, out, fiField)); return; }
  if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) ukInFi(v, `${path}.${k}`, out, /(^|_)fi$/.test(k) && (typeof v === "string" || Array.isArray(v) && v.every(s => typeof s === "string")));
}

describe("Finnish-named content fields hold Finnish", () => {
  const files = ["learning/", "assets/", "sources/", "knowledge/"].flatMap(jsonFiles);

  it("no `*_fi` text in any content JSON is Ukrainian, apart from the 14 R08 drafts awaiting S2", () => {
    expect(files.length).toBeGreaterThan(50);
    const found: string[] = [];
    let pending = 0;
    for (const f of files) {
      const hits: string[] = [];
      ukInFi(JSON.parse(readFileSync(new URL(f, ROOT), "utf8")), f, hits);
      if (f === KNOWN_PENDING_S2) { pending = hits.length; expect(hits.every(h => h.includes(".transfer_prompt_fi:")), f).toBe(true); }
      else found.push(...hits);
    }
    expect(found).toEqual([]);
    expect(pending).toBeLessThanOrEqual(14);
  });
});
