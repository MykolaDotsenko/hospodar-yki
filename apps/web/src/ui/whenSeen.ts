import { useEffect, useRef, type RefObject } from "react";

/**
 * A block that grows above the screen (a text breakdown that comes late) must not move what the learner is looking at.
 * Chromium and Firefox keep the page in place by themselves (scroll anchoring). Safari does not: there the question being
 * answered jumped almost four phone screens down, and when the page was scrolled back by hand, a press in the next few
 * milliseconds still landed on what had been under the finger before (WebKit in CI, 26.12 and 28.12.2026). So in such a
 * browser the block is drawn when the learner comes to it: until then nothing on the page moves at all.
 * Returns the way to draw: at once where the block is in view or below, or where the browser holds the page itself.
 */
export function useWhenSeen(box: RefObject<HTMLElement | null>): (draw: () => void) => void {
  const watch = useRef<IntersectionObserver | null>(null);
  useEffect(() => () => watch.current?.disconnect(), []);
  return draw => {
    const el = box.current;
    watch.current?.disconnect();
    if (!el || holdsByItself() || el.getBoundingClientRect().bottom > 0) return draw();
    const seen = watch.current = new IntersectionObserver(all => { if (all.some(e => e.isIntersecting)) { seen.disconnect(); draw(); } });
    seen.observe(el);
  };
}
const holdsByItself = () => getComputedStyle(document.documentElement).getPropertyValue("overflow-anchor") === "auto";
