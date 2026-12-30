import type { ReactNode } from "react";
import type { LearnerState } from "@hospodar/domain";
import { kindMove, skillKinds, type Kind, type Strand } from "../content/skillKinds.ts";
import type { HomeTarget } from "../screens/HomeScreen.tsx";
import { Icon } from "./icons.tsx";
import { SKILL_FI, SKILL_UK } from "./MissionChrome.tsx";
import { UkWithFi } from "./UkWithFi.tsx";

/** What a skill page needs from the app: where a row leads, and which screens hold something in this build. */
export interface SkillNav { open: (v: HomeTarget, id?: string | null) => void; has: (v: HomeTarget) => boolean }
const WHEN = { back: "Повернулося сьогодні", start: "Почни звідси", next: "Далі" } as const;

const status = (k: Kind) => [k.levels, k.total > 0 && (k.done > 0 ? `зроблено ${k.done} з ${k.total}` : k.count_uk), k.due > 0 && `на сьогодні: ${k.due}`].filter(Boolean).join(" · ");

/**
 * One page for every skill of «Вивчення фінської» (UIO-01, UX-05): what to do now with one button, then the kinds of
 * exercise, one row each, grouped by what they train. A long list of tasks is a page of its own behind its row. The offer
 * is a rule the learner can see through (kindMove); nothing is locked and every row can be opened at any time.
 */
export function SkillPage({ strand, state, nav, unfinished = null, children }: { strand: Strand; state: LearnerState; nav: SkillNav; unfinished?: { view: HomeTarget; id: string; title: string } | null; children?: ReactNode }) {
  const groups = skillKinds(strand, state, nav.has), move = kindMove(groups), next = move?.kind.next ?? null;
  const open = (k: Kind) => nav.open(k.view, k.at);
  return (
    <section className="panel prep skill-page" data-accent={strand} aria-labelledby="skill-title">
      <h1 id="skill-title">{strand === "grammar" ? "Граматика" : SKILL_UK[strand]} <span lang="fi">{strand === "grammar" ? "Kielioppi" : SKILL_FI[strand]}</span></h1>
      {unfinished ? (
        <section className="prep-now" data-accent={strand} aria-labelledby="skill-now" data-testid="skill-now" data-kind="unfinished">
          <p className="prep-now-when"><Icon name={strand} size={22} />Незавершене</p>
          <h2 id="skill-now"><span lang="fi">{unfinished.title}</span></h2>
          <p>Твої відповіді збережено. Нове завдання цього виду почнеш після нього.</p>
          <div className="actions"><button type="button" className="btn" aria-describedby="skill-now" data-testid="skill-go" onClick={() => nav.open(unfinished.view, unfinished.id)}>Продовжити</button></div>
        </section>
      ) : move && (
        <section className="prep-now" data-accent={strand} aria-labelledby="skill-now" data-testid="skill-now" data-kind={move.kind.id}>
          <p className="prep-now-when"><Icon name={strand} size={22} />{WHEN[move.because]}</p>
          <h2 id="skill-now">{move.kind.title_uk}</h2>
          <p>{move.kind.what_uk}</p>
          {next && <p className="muted">{next.level && `${next.level} · `}{next.lang === "fi" ? <span lang="fi">{next.title}</span> : <UkWithFi text={next.title} />}</p>}
          <div className="actions"><button type="button" className="btn" aria-describedby="skill-now" data-testid="skill-go" onClick={() => next ? nav.open(next.view, next.id) : open(move.kind)}>{move.because === "back" ? "Повторити" : "Почати вправу"}</button></div>
        </section>
      )}
      {children}
      {groups.map(g => (
        <div key={g.title_uk}>
          <h2>{g.title_uk}</h2>
          <ul className="choices" aria-label={g.title_uk}>
            {g.kinds.map(k => (
              <li key={k.id}><button type="button" className="choice" data-testid={`nav-${k.id}`} data-opens={k.at?.startsWith("list:") ? k.at : `${k.id}:all`} onClick={() => open(k)}>
                <span>{k.title_uk}</span>
                <small className="step-why">{k.what_uk}</small>
                {status(k) && <small>{status(k)}</small>}
              </button></li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
