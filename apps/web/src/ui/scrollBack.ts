/**
 * After Back or Forward a page returns to where the learner left it. A page that first reads something from the device is
 * short for a moment, so the place is not there yet: wait until the page has grown to it. The learner's own first move
 * (wheel, touch, key, press) ends the waiting, and so does the time limit. Returns the stop function.
 */
export function scrollBack(y: number, limit = 3000): () => void {
  window.scrollTo(0, y);
  if (y <= 0 || Math.abs(window.scrollY - y) <= 1 || typeof ResizeObserver === "undefined") return () => {};
  const own = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
  const grown = new ResizeObserver(() => { window.scrollTo(0, y); if (Math.abs(window.scrollY - y) <= 1) stop(); });
  const timer = setTimeout(() => stop(), limit);
  function stop() { clearTimeout(timer); grown.disconnect(); for (const e of own) removeEventListener(e, stop, true); }
  for (const e of own) addEventListener(e, stop, true);
  grown.observe(document.body);
  return stop;
}
