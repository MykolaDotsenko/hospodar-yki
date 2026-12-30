import { discoveryStatus, localDate, type DiscoveryStatus, type LearnerState } from "@hospodar/domain";
import { whenUk } from "./formatUk.ts";

/** The line of a set whose check was missed and comes back, said the same way in every list; null for any other set. */
export function againUk(st: DiscoveryStatus, today: string): string | null {
  if (!("again" in st) || !st.again) return null;
  return st.state === "due" ? "сьогодні ще раз: минулого разу вийшло не все" : `ще раз — ${whenUk(st.opens, today)}: минулого разу вийшло не все`;
}
/** The same on the page of a set that was finished. */
export function AgainNote({ status }: { status: DiscoveryStatus }) {
  if (status.state !== "waiting" || !status.again) return null;
  return <p className="feedback" role="status" data-testid="check-again">Минулого разу вийшло не все. Те саме з пам'яті ще раз — {whenUk(status.opens, localDate())}.</p>;
}
/** The last screen of a check: finished, or — when something was missed — the day the same check comes back. */
export function AfterCheck({ id, state, done }: { id: string; state: Pick<LearnerState, "cards"> | undefined; done: string }) {
  const st = state && discoveryStatus({ id }, state);
  if (st && st.state === "waiting" && st.again) return <p data-testid="check-again">Вийшло не все, тож це повернеться {whenUk(st.opens, localDate())}: згадати вдруге після перерви допомагає більше, ніж перечитати.</p>;
  return <p>{done}</p>;
}
