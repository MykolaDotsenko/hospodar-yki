// @ts-expect-error vitest runs in Node; the browser tsconfig deliberately has no Node types
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

beforeAll(() => {
  vi.stubGlobal("fetch", async (url: string) => new Response(readFileSync(new URL(`../../../../knowledge/dictionaries/fi/${/([\w-]+\.(?:json|bin))/.exec(url)![1]}`, import.meta.url))));
});
afterAll(() => { vi.unstubAllGlobals(); });

it("dictated speech: a relaxed form is neither marked nor asked about, an unusual form still is (LEARN-11)", async () => {
  const { runCheck } = await import("./textCheckEngine.ts");
  const [friend, told] = await runCheck(["voin hakee sut kuudelta jos sulle sopii", "Kerroin asiasta naapuri."], true);
  expect(friend).toEqual([]);
  expect(told!.map(f => [f.rule, f.fragment, f.fix])).toEqual([["usual-form", "naapuri", "naapurille"]]);
}, 60_000);
