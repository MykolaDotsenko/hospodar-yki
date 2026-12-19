import { useState, type ReactNode } from "react";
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
 */
export function GlossBox({ g, draft, children }: { g: ReturnType<typeof useWordGlosses>; draft: boolean; children?: ReactNode }) {
  const o = g.open;
  const [base, ...meaning] = o?.base_uk?.split(" — ") ?? [];
  return (
    <>
      <div id="gloss-box" className="gloss-box" data-open={o ? "true" : "false"} data-testid="gloss-box">
        <p role="status">{o
          ? <><span lang="fi">{o.term_fi}</span> — {o.gloss_uk}</>
          : "Слова з пунктирним підкресленням можна торкнутися: з'явиться значення українською, по одному слову."}</p>
        {o && <div className="gloss-actions">
          {o.base_uk && (g.showBase
            ? <p className="muted">Словникова форма: <span lang="fi">{base}</span>{meaning.length ? ` — ${meaning.join(" — ")}` : ""}</p>
            : <button type="button" className="link-btn" onClick={g.revealBase}>Словникова форма</button>)}
          <button type="button" className="link-btn" onClick={g.close}>Сховати</button>
        </div>}
      </div>
      {children}
      {draft && <p className="muted">Переклади слів — чернетка, ще не перевірена викладачем фінської (S2).</p>}
    </>
  );
}
