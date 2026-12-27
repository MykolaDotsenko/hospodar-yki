import { beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error vitest runs in Node; the browser tsconfig deliberately has no Node types
import { readFileSync } from "node:fs";
import run from "../screens/ExamRun.tsx?raw";
import { ATTEMPT_COLOURS, ATTEMPT_TEXTS, leaveAttemptView, readAttemptView, showAttemptView } from "./attemptView.ts";

const styles = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

/** A page's root element and its storage, as far as the look of an attempt touches them. */
const store = new Map<string, string>();
const root = { dataset: {} as Record<string, string> };
let deviceWantsContrast = false;
beforeEach(() => {
  store.clear(); root.dataset = {}; deviceWantsContrast = false;
  Object.assign(globalThis, {
    document: { documentElement: root },
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
    matchMedia: (q: string) => ({ matches: q.includes("prefers-contrast") && deviceWantsContrast }),
  });
});

describe("the look of an attempt, set from inside it (EXAM-PILLAR-03, TZ-EXAM-10)", () => {
  it("text size and colours are chosen in the attempt as in the practice test: three sizes, the app's own palettes; the choice is kept and leaving the attempt brings the app's own look back", () => {
    expect(ATTEMPT_TEXTS.map(t => t.fi)).toEqual(["Normaali", "Suuri", "Erittäin suuri"]);
    expect(ATTEMPT_COLOURS.map(c => c.id)).toEqual(["own", "dark", "contrast", "dark-contrast"]);
    expect(readAttemptView()).toEqual({ text: "normal", colours: "own", voice: true });

    store.set("hospodar-yki:web:theme", "light");                                     // the learner's own choice outside the attempt
    showAttemptView({ text: "xlarge", colours: "dark-contrast", voice: true });
    expect(root.dataset).toEqual({ attemptText: "xlarge", theme: "dark", contrast: "high" });
    expect(readAttemptView()).toEqual({ text: "xlarge", colours: "dark-contrast", voice: true });
    expect(store.get("hospodar-yki:web:theme")).toBe("light");                        // the app's own setting is not rewritten

    showAttemptView({ text: "large", colours: "contrast", voice: true });
    expect(root.dataset).toEqual({ attemptText: "large", theme: "light", contrast: "high" });
    leaveAttemptView();
    expect(root.dataset).toEqual({ theme: "light" });
    expect(readAttemptView()).toEqual({ text: "large", colours: "contrast", voice: true });       // the next attempt starts as the last one looked

    showAttemptView({ text: "normal", colours: "own", voice: true });
    expect(store.has("hospodar-yki:web:attempt-view")).toBe(false);
  });

  it("the device's own wish for more contrast and a stored high contrast survive the attempt; a broken stored value is read as the plain look", () => {
    deviceWantsContrast = true;
    showAttemptView({ text: "normal", colours: "dark", voice: true });
    expect(root.dataset).toEqual({ theme: "dark", contrast: "high" });
    leaveAttemptView();
    expect(root.dataset).toEqual({ contrast: "high" });
    store.set("hospodar-yki:web:attempt-view", "{\"text\":\"huge\",\"colours\":7}");
    expect(readAttemptView()).toEqual({ text: "normal", colours: "own", voice: true });
    store.set("hospodar-yki:web:attempt-view", "not json");
    expect(readAttemptView()).toEqual({ text: "normal", colours: "own", voice: true });
  });

  it("the four colour choices are four different looks, also when the app itself is dark", () => {
    store.set("hospodar-yki:web:theme", "dark");
    const looks = ATTEMPT_COLOURS.map(c => { showAttemptView({ text: "normal", colours: c.id, voice: true }); return `${root.dataset.theme} ${root.dataset.contrast ?? "normal"}`; });
    expect(looks).toEqual(["dark normal", "dark normal", "light high", "dark high"]);   // «Oletus» is the app's own look, here the dark one
    leaveAttemptView();
    expect(root.dataset).toEqual({ theme: "dark" });
  });

  it("the run offers the options from its top bar, applies the kept look when it opens and drops it when it closes; the sizes are steps of the root size", () => {
    expect(run).toContain('data-testid="attempt-options-switch" onClick={() => setOptions(x => !x)}>Asetukset</button>');
    expect(run).toContain("useEffect(() => { showAttemptView(readAttemptView(), false); return leaveAttemptView; }, []);");
    expect(styles).toContain(':root[data-attempt-text="large"] { font-size: 118%; }');
    expect(styles).toContain(':root[data-attempt-text="xlarge"] { font-size: 137%; }');
  });
});
