import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * On a phone the text and its questions stand one under the other: one pinned button takes the learner to the other of
 * the two and back to the very place they left (a wide screen shows both side by side and has no such button).
 */
export function PaneJump({ text, questions, answered, of, there = "До питань · відповідей" }: { text: RefObject<HTMLHeadingElement | null>; questions: RefObject<HTMLHeadingElement | null>; answered: number; of: number; /** What the button says from the text, before «2 з 5». */ there?: string }) {
  const [below, setBelow] = useState(false);
  const left = useRef<{ text: number | null; questions: number | null; control: HTMLElement | null }>({ text: null, questions: null, control: null });
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const at = () => setBelow((questions.current?.getBoundingClientRect().top ?? Infinity) < window.innerHeight * .6);
    at();
    window.addEventListener("scroll", at, { passive: true }); window.addEventListener("resize", at);
    // WCAG 2.4.11: what gets the focus is scrolled above the pinned button, never under it (its label may take two lines).
    const root = document.documentElement;
    const keepFree = () => { const h = bar.current?.getBoundingClientRect().height ?? 0; if (h > 0) root.style.scrollPaddingBottom = `${Math.ceil(h) + 8}px`; else root.style.removeProperty("scroll-padding-bottom"); };
    keepFree();
    const watch = typeof ResizeObserver === "function" ? new ResizeObserver(keepFree) : null;
    if (bar.current) watch?.observe(bar.current);
    return () => { watch?.disconnect(); window.removeEventListener("scroll", at); window.removeEventListener("resize", at); root.style.removeProperty("scroll-padding-bottom"); };
  }, []);
  const jump = () => {
    const from = below ? "questions" : "text", to = below ? "text" : "questions", kept = left.current;
    kept[from] = window.scrollY;
    const heading = (to === "text" ? text : questions).current!;
    const control = to === "questions" && kept.control?.isConnected ? kept.control : null;
    (control ?? heading).focus({ preventScroll: true });
    if (kept[to] === null) heading.scrollIntoView({ block: "start" }); else window.scrollTo(0, kept[to]!);
  };
  // The control last used among the questions keeps its focus on the way back.
  useEffect(() => {
    const on = (e: FocusEvent) => { const el = e.target as HTMLElement; if (el.closest?.("[data-pane='questions']") && el.matches("input, textarea, select")) left.current.control = el; };
    document.addEventListener("focusin", on); return () => document.removeEventListener("focusin", on);
  }, []);
  return <div className="pane-jump" ref={bar}><button type="button" className="btn secondary" onClick={jump} data-testid="pane-jump">{below ? "До тексту" : `${there} ${answered} з ${of}`}</button></div>;
}
