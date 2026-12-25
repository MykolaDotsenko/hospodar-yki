/** R10-02: a new step starts at its heading on every screen, whatever the browser does with `focus()`. */
import { expect, it } from "vitest";

const screens = import.meta.glob<string>("../screens/*.tsx", { query: "?raw", import: "default", eager: true });

it("no step change leaves the scrolling to the browser: a screen starts its next step with startStep()", () => {
  expect(Object.keys(screens).length).toBeGreaterThan(50);
  const left = Object.entries(screens).flatMap(([f, text]) => text.split("\n")
    .filter(l => /useLayoutEffect\(.*heading\.current\?\.focus\(\)/.test(l) && !l.includes("window.scrollTo(0, 0)")).map(l => `${f}: ${l.trim()}`));
  expect(left).toEqual([]);
});
