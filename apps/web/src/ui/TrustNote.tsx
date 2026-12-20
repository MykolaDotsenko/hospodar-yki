import type { ReactNode } from "react";
import { draftCount } from "../content/release.ts";

/** The one place for content-status disclaimers (front-end plan point 8; AC-25 same identity on every
 *  screen; COG focus budget). Same wording, look and position everywhere: at most one per screen state,
 *  right under the route. Honest status, never hidden — but said once, not scattered. Never in EXAM.
 *
 *  `of` is what this screen state shows: a stored unit, an entry built from units, a unit id, or a list of them.
 *  The «ще не вичитано» sentence is said only for content that no language editor has proofread yet (owner decisions
 *  19.12.2026 and 20.12.2026; who checked is said once, on Home) — in a release build too, since such content is no
 *  longer hidden. Without `of` the note stays — a screen that does not say what it shows cannot drop its label. */
export function TrustNote({ many, of, children }: { many?: boolean; of?: unknown; children?: ReactNode }) {
  const shown: readonly unknown[] | null = of === undefined ? null : Array.isArray(of) ? of : [of];
  const drafts = shown ? draftCount(shown) : 1;
  if (shown && drafts === 0) return children ? <p className="muted" data-trust-note="checked">{children}</p> : null;
  const lead = !many ? "Чернетка" : shown && drafts < shown.length ? "Частина завдань — чернетки" : "Чернетки";
  return (
    <p className="draft-note" data-trust-note>
      {lead}: ще не вичитано мовним редактором.{children ? <> {children}</> : null}
    </p>
  );
}
