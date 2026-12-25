import { useId, useState } from "react";
import { YKI_CRITERIA } from "../content/ykiCriteria.ts";
import { UkWithFi } from "./UkWithFi.tsx";

/**
 * The learner's own look at the finished answer by the published criteria of levels 3 and 4 (R4-01, R4-02): writing and speaking
 * apart, the task first. Nothing is stored or added up, and no level comes out of it; the first «ні» is what to do next.
 * `ask={false}`: only what the levels say, where the screen already has questions of its own (results of a simulation).
 */
export function CriteriaLook({ skill, ask = true }: { skill: "writing" | "speaking"; ask?: boolean }) {
  const uid = useId(), { points, source } = YKI_CRITERIA[skill], [said, setSaid] = useState<Readonly<Record<string, boolean>>>({}), [open, setOpen] = useState(false);
  const next = points.find(p => said[p.id] === false);
  return (
    <details className="criteria-look" data-testid={`criteria-${skill}`} open={open} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>{ask ? `Перевір ${skill === "writing" ? "свій текст" : "свою відповідь"} за критеріями рівнів 3 і 4` : "Чого чекають на рівні 3 і на рівні 4"}</summary>
      {open && <>
      <p className="muted">Описи рівнів — за опублікованими критеріями YKI, простими словами{ask ? "; запитання наші" : ""}. На іспиті дивляться на все разом, а не на один пункт. {ask ? "Відповідаєш ти, і це не оцінка." : "Це не твоя оцінка."}</p>
      <ol className="cue-list criteria-list">
        {points.map(p => (
          <li key={p.id} data-point={p.id}>
            <p id={`${uid}-${p.id}`}><strong>{p.ask_uk}</strong></p>
            {ask && <div className="own-pair" role="radiogroup" aria-labelledby={`${uid}-${p.id}`}>{([[true, "Так"], [false, "Ні"]] as const).map(([v, name]) => (
              <label key={name} className="radio"><input type="radio" name={`${uid}-${p.id}`} checked={said[p.id] === v} onChange={() => setSaid(s => ({ ...s, [p.id]: v }))} /> <span>{name}</span></label>))}</div>}
            <dl className="criteria-levels"><div><dt>Рівень 3</dt><dd>{p.three_uk}</dd></div><div><dt>Рівень 4</dt><dd>{p.four_uk}</dd></div></dl>
          </li>))}
      </ol>
      {ask && <div role="status">{next && <p className="feedback" data-testid="criteria-next"><strong>З чого почати.</strong> <UkWithFi text={next.no_uk} /></p>}</div>}
      <p><a href={source} target="_blank" rel="noopener noreferrer">Критерії {skill === "writing" ? "письма" : "говоріння"} на сайті OPH (фінською, PDF)</a></p>
      </>}
    </details>
  );
}
