import type { ReactNode } from "react";
import { DiscardDraft } from "./DiscardDraft.tsx";

export type DraftState = "idle" | "dirty" | "saving" | "saved" | "error";
/**
 * The foot of an unfinished task, the same everywhere: one quiet line that says the answers are kept (or, loudly, that they
 * are not), and two quiet ways out. The task's own button stays the only filled one (UIO-01, UIO-08).
 */
export function DraftBar({ status, working, onPause, onDiscard, testId, children }: {
  status: DraftState; working: boolean; onPause: () => void; /** Null: nothing to discard yet, or the keys were shown. */ onDiscard: (() => void) | null; testId?: string; /** Why something cannot be discarded. */ children?: ReactNode;
}) {
  return (
    <div className="draft-bar">
      <p className="muted" role="status" data-testid={testId}>{
        status === "saved" ? "Чернетку збережено на цьому пристрої." :
        status === "error" ? "Останні зміни не збережено. Не закривай сторінку й натисни «Зберегти та вийти»." :
        status === "idle" ? "Відповіді зберігаються самі." : "Зберігаю…"}</p>
      <div className="actions">
        <button type="button" className="btn secondary" disabled={working} onClick={onPause}>Зберегти та вийти</button>
        {onDiscard && <DiscardDraft label="Відкинути чернетку" disabled={working} onConfirm={onDiscard} />}
      </div>
      {children}
    </div>
  );
}
