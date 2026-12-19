/** Calm / low-stimulation appearance (DESIGN-16, COLOR-07/18, MULTI-03, UIO-07).
 *  Changes presentation only — never content, keys, scoring or SRS. Stored per viewer
 *  in localStorage as a convenience; the app works identically if storage is blocked. */
export type Appearance = "standard" | "calm";
const KEY = "hospodar-yki:web:appearance";
export function readAppearance(): Appearance {
  try { return localStorage.getItem(KEY) === "calm" ? "calm" : "standard"; } catch { return "standard"; }
}
export function applyAppearance(a: Appearance) {
  document.documentElement.dataset.appearance = a;
  try { localStorage.setItem(KEY, a); } catch { /* preference only */ }
}

/** SD-G08 colour theme. "system" follows prefers-color-scheme; the palette comes from
 *  brand/tokens.json colors_dark (every contrast pair re-checked by validate_design_tokens.py).
 *  Presentation only, stored per viewer as a convenience. */
export type Theme = "system" | "light" | "dark";
const THEME_KEY = "hospodar-yki:web:theme";
export function readTheme(): Theme {
  try { const t = localStorage.getItem(THEME_KEY); return t === "light" || t === "dark" ? t : "system"; } catch { return "system"; }
}
export function applyTheme(t: Theme) {
  if (t === "system") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  try { if (t === "system") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, t); } catch { /* preference only */ }
}

/** «Господар» persona visibility (DEC-06 revised 12.11.2026; IV-14). Shown by default outside tasks, one click to hide;
 *  calm mode also hides him. Presentation only, stored per viewer as a convenience. */
const GUIDE_KEY = "hospodar-yki:web:guide";
export function readGuide(): boolean {
  try { return localStorage.getItem(GUIDE_KEY) !== "hidden"; } catch { return true; }
}
export function applyGuide(show: boolean) {
  try { if (show) localStorage.removeItem(GUIDE_KEY); else localStorage.setItem(GUIDE_KEY, "hidden"); } catch { /* preference only */ }
}

/** Typeface choice (UIO-07, MSUI-01; research/design/20). "brand" = Arsenal for Ukrainian and Finlandica for Finnish;
 *  "system" = the device's own familiar font for both. Readers differ in which face they read best, so the learner
 *  decides. Presentation only, stored per viewer as a convenience. */
export type FontChoice = "brand" | "system";
const FONT_KEY = "hospodar-yki:web:font";
export function readFont(): FontChoice {
  try { return localStorage.getItem(FONT_KEY) === "system" ? "system" : "brand"; } catch { return "brand"; }
}
export function applyFont(f: FontChoice) {
  if (f === "system") document.documentElement.dataset.font = "system"; else delete document.documentElement.dataset.font;
  try { if (f === "system") localStorage.setItem(FONT_KEY, "system"); else localStorage.removeItem(FONT_KEY); } catch { /* preference only */ }
}

/** ä ö buttons under LEARN Finnish fields (E07-G04). Shown by default — a learner with a Finnish layout can hide them.
 *  Presentation only (the fields, keys and scoring are the same either way), stored per viewer as a convenience. */
const LETTERS_KEY = "hospodar-yki:web:letters";
export function readLetters(): boolean {
  try { return localStorage.getItem(LETTERS_KEY) !== "off"; } catch { return true; }
}
export function applyLetters(show: boolean) {
  if (show) delete document.documentElement.dataset.letters; else document.documentElement.dataset.letters = "off";
  try { if (show) localStorage.removeItem(LETTERS_KEY); else localStorage.setItem(LETTERS_KEY, "off"); } catch { /* preference only */ }
}
