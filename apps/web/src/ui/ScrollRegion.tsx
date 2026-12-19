import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * A box whose table may scroll sideways (WCAG 1.4.10 lets a data table scroll inside its own box at 200 % text or on a
 * narrow phone, never the page). Such a box must also be reachable without a mouse (WCAG 2.1.1): while its content is
 * wider than the box it is a named, focusable region, so Tab reaches it and the arrow keys scroll it. When everything
 * fits it stays a plain box and adds no tab stop.
 */
export function ScrollRegion({ className, label, children }: { className: string; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const check = () => setScrolls(box.scrollWidth > box.clientWidth + 1);
    check();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(check);                 // the box (viewport) and its table (text size, an opened <details>)
    watch.observe(box);
    if (box.firstElementChild) watch.observe(box.firstElementChild);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={ref} className={className} data-scrolls={scrolls || undefined}
      {...(scrolls ? { tabIndex: 0, role: "region", "aria-label": label } : {})}>
      {children}
    </div>
  );
}
