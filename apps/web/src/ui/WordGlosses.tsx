import { useEffect, useRef, useState, type ReactNode } from "react";
import { glossMarks, type ReadingGloss } from "@hospodar/domain";

/**
 * Word gloss on demand (method glosses, IV2-01), shared by reading texts and listening transcripts. The marked words of
 * a text are inline buttons; one meaning is open at a time (anti-overload), the dictionary form only on request.
 * `onOpen` runs before a meaning is shown (reading records the support there); returning false keeps it closed.
 */
export function useWordGlosses(text: string, glosses: readonly ReadingGloss[] | null | undefined, onOpen?: (term: string) => boolean) {
  const [openTerm, setOpenTerm] = useState<string | null>(null);
  const [showBase, setShowBase] = useState(false);
  const marks = glosses ? glossMarks(text, glosses) ?? [] : [];
  const open = openTerm ? glosses?.find(g => g.term_fi === openTerm) ?? null : null;
  function toggle(term: string) {
    if (openTerm === term) { setOpenTerm(null); return; }
    if (onOpen && !onOpen(term)) return;
    setOpenTerm(term); setShowBase(false);
  }
  /** One segment of the text, starting at `start`, with its marked words as buttons; a mark crossing a segment edge stays plain text. */
  function withGlosses(segment: string, start: number): ReactNode[] {
    const parts: ReactNode[] = [];
    let pos = 0;
    for (const m of marks) {
      if (m.start < start + pos || m.end > start + segment.length) continue;
      const a = m.start - start, b = m.end - start;
      if (a > pos) parts.push(segment.slice(pos, a));
      parts.push(<button key={m.term} type="button" className="gloss-term" aria-expanded={openTerm === m.term} aria-controls="gloss-box"
        onClick={() => toggle(m.term)}>{segment.slice(a, b)}</button>);
      pos = b;
    }
    if (pos < segment.length) parts.push(segment.slice(pos));
    return parts;
  }
  return { withGlosses, open, showBase, revealBase: () => setShowBase(true), close: () => setOpenTerm(null) };
}

/**
 * The meaning of the open word. Pinned to the bottom of the screen while the text scrolls (CSS), so a word tapped high
 * in a long text shows its meaning at once. `children` sit between the box and the draft note (a screen's own rule).
 * `mark`: the learner may mark the open word «повторити згодом» (domain words.ts) — a checkbox (like «Лише ще не
 * пройдені»), so both states stay visible; the screen schedules the marked words when it saves the finished text.
 */
export function GlossBox({ g, draft, mark, children }: {
  g: ReturnType<typeof useWordGlosses>; draft: boolean; children?: ReactNode;
  mark?: { marked: readonly string[]; toggle: (term: string) => void; disabled?: boolean };
}) {
  const o = g.open;
  const [base, ...meaning] = o?.base_uk?.split(" — ") ?? [];
  const marked = !!o && !!mark?.marked.includes(o.term_fi);
  const box = useRef<HTMLDivElement>(null);
  const openTerm = o?.term_fi ?? null;
  // The open box is pinned to the bottom of what scrolls around it: the screen on a phone, the text's own column on a
  // wide screen (whose bottom can lie below the screen). So:
  // - opening a meaning brings the box into view with the least scroll (a tapped word never answers off screen);
  // - WCAG 2.4.11 (A10-06): while it is open, the page and the column keep the box's height free at the bottom, so
  //   focus scrolls what it lands on above the box, never entirely under it. Released when it closes or the screen leaves.
  useEffect(() => {
    const el = box.current;
    if (!openTerm || !el) return;
    const scrollers = [document.documentElement, ...scrollAncestors(el)];
    const keepFree = () => { const pad = `${Math.ceil(el.getBoundingClientRect().height) + 8}px`; for (const s of scrollers) s.style.scrollPaddingBottom = pad; };
    keepFree();
    const watch = typeof ResizeObserver === "function" ? new ResizeObserver(keepFree) : null;
    watch?.observe(el);
    return () => { watch?.disconnect(); for (const s of scrollers) s.style.removeProperty("scroll-padding-bottom"); };
  }, [openTerm]);
  useEffect(() => {
    const el = box.current;
    if (!openTerm || !el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: "nearest" });
  }, [openTerm]);
  return (
    <>
      <div ref={box} id="gloss-box" className="gloss-box" data-open={o ? "true" : "false"} data-testid="gloss-box">
        <p role="status">{o
          ? <><span lang="fi">{o.term_fi}</span> — {o.gloss_uk}</>
          : "Слова з пунктирним підкресленням можна торкнутися: з'явиться значення українською, по одному слову."}</p>
        {o && <div className="gloss-actions">
          {o.base_uk && (g.showBase
            ? <p className="muted">Словникова форма: <span lang="fi">{base}</span>{meaning.length ? ` — ${meaning.join(" — ")}` : ""}</p>
            : <button type="button" className="link-btn" onClick={g.revealBase}>Словникова форма</button>)}
          <button type="button" className="link-btn" onClick={() => {      // closing returns to the word that opened it (the button itself goes away)
            const word = document.querySelector<HTMLElement>('.gloss-term[aria-expanded="true"]');
            g.close(); word?.focus({ preventScroll: true });
          }}>Сховати</button>
        </div>}
        {o && mark && <label className="radio"><input type="checkbox" checked={marked} disabled={mark.disabled} data-testid="mark-word"
          onChange={() => mark.toggle(o.term_fi)} /> Повторити це слово згодом</label>}
        {marked && <p className="muted" data-testid="word-marked">Позначено: коли збережеш це завдання, слово з'явиться в «Моєму словнику» і повернеться завтра.</p>}
      </div>
      {children}
      {draft && <p className="muted">Переклади слів ще не вичитав мовний редактор.</p>}
    </>
  );
}

/** The element's ancestors that scroll their own content (below the page itself), nearest first. */
function scrollAncestors(el: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) out.push(p);
  }
  return out;
}

/** After a finished text: the marked words now scheduled, said once (nothing when none were marked). */
export function WordsScheduled({ count }: { count: number }) {
  if (count < 1) return null;
  return <p data-testid="words-scheduled">{count === 1 ? "Позначене слово тепер у «Моєму словнику» і повернеться" : `Позначені слова (${count}) тепер у «Моєму словнику» і повернуться`} завтра:
    спершу згадаєш значення в реченні без підказки.</p>;
}
