/**
 * The seven-day checks of the form sets («Що вирішує закінчення», «Відкрий правило сам(а)») and of «Довгі й короткі звуки» that are open today, oldest
 * first: new sentences on a form the learner worked out a week ago, asked before the examples and the rule. One list for
 * Home, «План заняття» and the course, so a check named in one place is never missing in another (MEM-01, LEARN-02).
 */
import { discoveryStatus, localDate, type LearnerState } from "@hospodar/domain";
import { inputSets } from "./structuredInput.ts";
import { discoverySets } from "./corpusDiscovery.ts";
import { soundSets } from "./soundLength.ts";

export interface FormCheck { id: string; title_uk: string; view: "meaning" | "discovery" | "sounds"; opens: string }
export function formChecksDue(state: Pick<LearnerState, "cards">, today: string = localDate()): FormCheck[] {
  const due = (sets: readonly { id: string; title_uk: string }[], view: FormCheck["view"]) => sets.flatMap(s => {
    const st = discoveryStatus(s, state, today);
    return st.state === "due" ? [{ id: s.id, title_uk: s.title_uk, view, opens: st.opens }] : [];
  });
  return [...due(inputSets, "meaning"), ...due(discoverySets, "discovery"), ...due(soundSets, "sounds")].sort((a, b) => a.opens.localeCompare(b.opens));
}
