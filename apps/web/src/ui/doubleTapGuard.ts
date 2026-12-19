/**
 * Double tap must not act on what appeared under the finger. A learner who taps «Далі» or «Seuraava» twice (a habit
 * from double-clicking, or a jittery touch) used to have the second tap land on the next screen: in the exam
 * rehearsal it skipped a whole task; in LEARN it could pick a first answer, which is frozen (AC-47).
 *
 * Rule: a click that is the second half of a double activation (the browser's click count `detail >= 2`, or a second
 * touch/pen tap on the same spot within the double-tap interval) is swallowed when, since the first one, the screen
 * arrived somewhere new — the app moved the focus onto a heading or notice (never onto a control), which is what every
 * step change here does. A deliberate tap after reading the new step, a repeated tap on an unchanged screen (the
 * ä/ö buttons, a counter) and keyboard use are never touched.
 */
export const DOUBLE_TAP_MS = 500;
export const SAME_SPOT_PX = 32;

export type Tap = { t: number; x: number; y: number; pointerType: string };

/** Pure decision, unit-tested: swallow this click? */
export function swallowSecondTap(o: { detail: number; now: number; current: Tap | null; previous: Tap | null; previousClickAt: number; arrivedAt: number }): boolean {
  if (o.arrivedAt <= o.previousClickAt) return false;                         // the screen did not change since the last click
  if (o.now - o.previousClickAt > DOUBLE_TAP_MS) return false;                // a deliberate later tap
  if (o.detail >= 2) return true;                                             // the browser counts it as a double click
  const p = o.previous, c = o.current;
  if (!p || !c || c.pointerType === "mouse" || p.pointerType === "mouse") return false;
  return Math.hypot(c.x - p.x, c.y - p.y) <= SAME_SPOT_PX;                    // a second touch on the same spot
}

const CONTROL = "button, a[href], input, select, textarea, summary, label, [role=button], [role=radio], [role=checkbox], [contenteditable=true]";

/** Installs the guard on a document; returns the uninstaller. */
export function installDoubleTapGuard(doc: Document): () => void {
  let arrivedAt = 0, previousClickAt = -Infinity;
  let previous: Tap | null = null, current: Tap | null = null;
  const now = () => doc.defaultView?.performance.now() ?? Date.now();
  const onFocus = (e: FocusEvent) => {
    const el = e.target as Element | null;
    if (el && typeof el.matches === "function" && !el.matches(CONTROL) && el.getAttribute("tabindex") === "-1") arrivedAt = now();
  };
  const onDown = (e: PointerEvent) => { current = { t: now(), x: e.clientX, y: e.clientY, pointerType: e.pointerType || "mouse" }; };
  const onClick = (e: MouseEvent) => {
    const el = e.target as Element | null;
    const t = now();
    const isControl = !!el && typeof el.closest === "function" && el.closest(CONTROL) !== null;
    const swallow = isControl && swallowSecondTap({ detail: e.detail, now: t, current, previous, previousClickAt, arrivedAt });
    previous = current; previousClickAt = t;
    if (swallow) { e.preventDefault(); e.stopImmediatePropagation(); }
  };
  doc.addEventListener("focusin", onFocus, true);
  doc.addEventListener("pointerdown", onDown, true);
  doc.defaultView?.addEventListener("click", onClick, true);
  return () => {
    doc.removeEventListener("focusin", onFocus, true);
    doc.removeEventListener("pointerdown", onDown, true);
    doc.defaultView?.removeEventListener("click", onClick, true);
  };
}
