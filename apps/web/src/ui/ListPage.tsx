import type { ReactNode } from "react";
import type { Skill } from "@hospodar/domain";

/** A long list of a skill's tasks on a page of its own (skillKinds.ts): its name, one line about it, the rows, and the way back to the skill. */
export function ListPage({ accent, title, about, onBack, children }: { accent: Skill; title: string; about: ReactNode; onBack: () => void; children: ReactNode }) {
  return (
    <section className="panel" data-accent={accent} aria-labelledby="list-title">
      <h1 id="list-title">{title}</h1>
      {about}
      {children}
      <div className="actions"><button type="button" className="btn secondary" data-testid="list-back" onClick={onBack}>До всіх вправ</button></div>
    </section>
  );
}
