import { discoveryStatus, localDate, type DiscoveryStatus, type LearnerState } from "@hospodar/domain";
import { whenUk } from "./formatUk.ts";

/**
 * The line of a set whose check was missed and comes back, said the same way in every list; null for any other set.
 * `missed`: how many words or phrases return, where only they do (checkReturn).
 */
export function againUk(st: DiscoveryStatus, today: string, missed?: number): string | null {
  if (!("again" in st) || !st.again) return null;
  if (missed) return `${st.state === "due" ? "сьогодні ще раз" : `ще раз — ${whenUk(st.opens, today)}`}: лише те, що не вийшло (${missed})`;
  return st.state === "due" ? "сьогодні ще раз: минулого разу вийшло не все" : `ще раз — ${whenUk(st.opens, today)}: минулого разу вийшло не все`;
}
/** The same on the page of a set that was finished. */
export function AgainNote({ status }: { status: DiscoveryStatus }) {
  if (status.state !== "waiting" || !status.again) return null;
  return <p className="feedback" role="status" data-testid="check-again">Минулого разу вийшло не все. Ще раз з пам'яті — {whenUk(status.opens, localDate())}.</p>;
}
/** The last screen of a check: finished, or — when something was missed — the day the check comes back. `only`: not the whole check, just what was missed. */
export function AfterCheck({ id, state, done, only }: { id: string; state: Pick<LearnerState, "cards"> | undefined; done: string; only?: boolean }) {
  const st = state && discoveryStatus({ id }, state);
  if (st && st.state === "waiting" && st.again) return <p data-testid="check-again">{only ? "Повернеться лише те, що не вийшло:" : "Вийшло не все, тож це повернеться"} {whenUk(st.opens, localDate())}.</p>;
  return <p>{done}</p>;
}
