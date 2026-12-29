/**
 * What comes a moment later must not move the page under a finger: the press lands on a button, the release beside it, and
 * the browser makes no click. Seen in Firefox in CI on 26.12.2026: «Розбір твого тексту» came in the 5 ms between the two
 * and pushed «Завершити на цьому» down. So a late block is drawn at once, or, while something is pressed, right after the click.
 * «At once» means before this function returns (flushSync): React otherwise draws a task later, and a press may begin in
 * between (seen in WebKit in CI on 29.12.2026).
 */
import { flushSync } from "react-dom";

const CLICK_COMES_WITHIN_MS = 100;                                  // on a touch screen the click follows the release a moment later
let pressed = false;
const waiting: (() => void)[] = [];
const release = () => { pressed = false; setTimeout(() => { if (!pressed) { const late = waiting.splice(0); if (late.length) flushSync(() => { for (const f of late) f(); }); } }, CLICK_COMES_WITHIN_MS); };
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", () => { pressed = true; }, true);
  // a scroll takes the finger over (pointercancel); a menu or another window may keep the release to itself
  for (const end of ["pointerup", "pointercancel", "contextmenu"]) window.addEventListener(end, release, true);
  window.addEventListener("blur", e => { if (e.target === window) release(); });                 // not an element that loses the focus to the pressed button
}
export function afterPress(draw: () => void): void { if (pressed) waiting.push(draw); else flushSync(draw); }
