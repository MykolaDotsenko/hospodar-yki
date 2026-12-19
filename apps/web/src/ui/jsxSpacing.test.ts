/**
 * JSX drops the line break between an expression and the next line of text, so «…вийти».{"\n"}Чернетка… rendered as
 * «вийти».Чернетка. Every such text line must start with {" "} (or the string must end in a space). Static scan.
 */
import { describe, expect, it } from "vitest";

const sources = import.meta.glob(["../**/*.tsx", "!../**/*.test.*"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const KEYWORD = /^(export|function|const|return|if|else|case|import|type|interface|for|while|try|catch|let|await|async|default|break|throw|switch|new\s)/;

export function glued(text: string): string[] {
  const lines = text.split("\n"), out: string[] = [];
  for (let i = 0; i < lines.length - 1; i++) {
    const a = lines[i]!.trimEnd(), b = lines[i + 1]!.trimStart();
    // the previous line closes a JSX expression whose string has no trailing space; the next is plain text
    if (/[^\s]["`]\s*\)?\s*\}$/.test(a) && /^[\p{L}«(]/u.test(b) && !KEYWORD.test(b) && !/[;={]/.test(b.slice(0, 40))) out.push(`${i + 2}: ${b.slice(0, 50)}`);
  }
  return out;
}

describe("JSX text after an expression keeps its space", () => {
  it("the checker finds the old bug and accepts the fix", () => {
    expect(glued(`  {x ? "a." : "Зберегти та вийти»."}\n  Чернетка не вважається`)).toHaveLength(1);
    expect(glued(`  {x ? "a." : "Зберегти та вийти»."}\n  {" "}Чернетка не вважається`)).toEqual([]);
    expect(glued(`  {x && "Деякі спроби. "}\n  Письмо й говоріння`)).toEqual([]);
  });
  it("no screen glues two sentences together", () => {
    const found = Object.entries(sources).flatMap(([f, t]) => glued(t).map(x => `${f}:${x}`));
    expect(found).toEqual([]);
  });
});
