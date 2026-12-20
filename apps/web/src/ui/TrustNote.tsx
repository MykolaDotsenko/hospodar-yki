import type { ReactNode } from "react";
import { IN_RELEASE, draftCount } from "../content/release.ts";

/** The one place for content-status disclaimers (front-end plan point 8; AC-25 same identity on every
 *  screen; COG focus budget). Same wording, look and position everywhere: at most one per screen state,
 *  right under the route. Honest status, never hidden — but said once, not scattered. Never in EXAM.
 *
 *  `of` is what this screen state shows: a stored unit, an entry built from units, a unit id, or a list of them.
 *  The draft sentence is said only for content that is neither S2-published nor editor-checked (owner decision
 *  19.12.2026; who checked is said once, on Home). Without `of` the note stays — a screen that does not say what it
 *  shows cannot drop its label. */
export function TrustNote({ many, of, children }: { many?: boolean; of?: unknown; children?: ReactNode }) {
  // A release build shows only S2-published or editor-checked items, so "draft" would be false there; the rest of the note
  // (e.g. "no automatic grading", "not a CEFR level") stays true and is kept.
  if (IN_RELEASE) return children ? <p className="muted" data-trust-note="release">{children}</p> : null;
  const shown: readonly unknown[] | null = of === undefined ? null : Array.isArray(of) ? of : [of];
  const drafts = shown ? draftCount(shown) : 1;
  if (shown && drafts === 0) return children ? <p className="muted" data-trust-note="checked">{children}</p> : null;
  const lead = !many ? "Чернетка" : shown && drafts < shown.length ? "Частина завдань — чернетки" : "Чернетки";
  return (
    <p className="draft-note" data-trust-note>
      {lead}: ще не перевірено S2-викладачем.{children ? <> {children}</> : null}
    </p>
  );
}
