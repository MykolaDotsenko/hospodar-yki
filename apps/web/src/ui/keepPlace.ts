import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * A block that grows above the screen (a text breakdown that comes late) must not push away what the learner is looking at.
 * Chromium and Firefox keep the page in place by themselves (scroll anchoring); Safari does not, and there the question being
 * answered jumped almost four phone screens down (found through a lost press in WebKit in CI on 26.12.2026).
 * `before` is called just before the block is drawn anew; a block that is in view, even partly, moves nothing.
 */
export function useKeepPlace(box: RefObject<HTMLElement | null>, drawn: unknown): () => void {
  const end = useRef<number | null>(null);
  useLayoutEffect(() => {
    const was = end.current, now = box.current?.getBoundingClientRect().bottom;
    end.current = null;
    if (was !== null && now !== undefined && was <= 0 && now !== was) window.scrollBy(0, now - was);
  }, [drawn]);
  return () => { end.current = holdsByItself() ? null : box.current?.getBoundingClientRect().bottom ?? null; };
}
const holdsByItself = () => getComputedStyle(document.documentElement).getPropertyValue("overflow-anchor") === "auto";
