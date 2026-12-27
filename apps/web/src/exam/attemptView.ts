import { readContrast, readTheme } from "../appearance.ts";

/**
 * The look of an attempt, changed from inside it (EXAM-PILLAR-03, TZ-EXAM-10). The practice tests of the Finnish National
 * Agency for Education let the candidate set the size of the text and the colours from a menu of the test itself; the
 * simulation does the same with this app's own sizes and palettes (brand/tokens.json) — the test's own colour sets are
 * not copied.
 *
 * Presentation only: never content, keys, time or scoring. The choice is kept per viewer and holds only while an attempt
 * is on the screen; leaving it brings the app's own appearance back.
 */
export type AttemptText = "normal" | "large" | "xlarge";
export type AttemptColours = "own" | "dark" | "contrast" | "dark-contrast";
/** `voice`: whether a voice says the instructions of listening and speaking (domain examVoice.ts); they stand on the screen either way. */
export interface AttemptView { text: AttemptText; colours: AttemptColours; voice: boolean }
export const ATTEMPT_TEXTS: readonly { id: AttemptText; fi: string }[] = [{ id: "normal", fi: "Normaali" }, { id: "large", fi: "Suuri" }, { id: "xlarge", fi: "Erittäin suuri" }];
export const ATTEMPT_COLOURS: readonly { id: AttemptColours; fi: string }[] =
  [{ id: "own", fi: "Oletus" }, { id: "dark", fi: "Tumma" }, { id: "contrast", fi: "Suuri kontrasti" }, { id: "dark-contrast", fi: "Tumma, suuri kontrasti" }];
const KEY = "hospodar-yki:web:attempt-view";
const PLAIN: AttemptView = { text: "normal", colours: "own", voice: true };

export function readAttemptView(): AttemptView {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<AttemptView> | null;
    return { text: ATTEMPT_TEXTS.find(t => t.id === v?.text)?.id ?? "normal", colours: ATTEMPT_COLOURS.find(c => c.id === v?.colours)?.id ?? "own", voice: v?.voice !== false };
  } catch { return PLAIN; }
}

/** The app's own theme and contrast, as the learner set them outside the attempt. */
function ownAppearance() {
  const root = document.documentElement, theme = readTheme(), contrast = readContrast();
  if (theme === "system") delete root.dataset.theme; else root.dataset.theme = theme;
  const more = typeof matchMedia === "function" && matchMedia("(prefers-contrast: more)").matches;
  if (contrast === "high" || (contrast === "system" && more)) root.dataset.contrast = "high"; else delete root.dataset.contrast;
}

export function showAttemptView(v: AttemptView, keep = true) {
  const root = document.documentElement;
  if (v.text === "normal") delete root.dataset.attemptText; else root.dataset.attemptText = v.text;
  ownAppearance();
  if (v.colours !== "own") root.dataset.theme = v.colours === "contrast" ? "light" : "dark";   // four choices, four looks, also when the app itself is dark
  if (v.colours === "contrast" || v.colours === "dark-contrast") root.dataset.contrast = "high";
  if (!keep) return;
  try { if (v.text === "normal" && v.colours === "own" && v.voice) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* preference only */ }
}

/** The attempt is no longer on the screen: the app looks as it did before. */
export function leaveAttemptView() {
  delete document.documentElement.dataset.attemptText;
  ownAppearance();
}
