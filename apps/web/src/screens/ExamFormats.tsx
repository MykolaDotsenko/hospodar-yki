import type { ExamSkill } from "@hospodar/domain";
import type { ReadyFormat } from "../content/simulation.ts";
import { countUk } from "../ui/formatUk.ts";
import { SKILL_UK } from "./ExamHistoryList.tsx";

/**
 * The ready formats of «Симуляція YKI»: one decision and a start, instead of ten settings (UX-05, EXAM-PILLAR-01).
 * Everything a learner has to know before the start stands in the row; the settings stay below for those who want them.
 */
const NAME = { full: "Повна симуляція", large: "Середня симуляція", mini: "Коротка симуляція" } as const;
const START = { full: "Почати повну симуляцію", large: "Почати середню", mini: "Почати коротку" } as const;
const hours = (min: number) => min < 60 ? `${min} хв` : `${Math.floor(min / 60)} год${min % 60 ? ` ${min % 60} хв` : ""}`;
export function ExamFormats({ formats, skills, onStart }: { formats: readonly ReadyFormat[]; skills: readonly ExamSkill[]; onStart: (f: ReadyFormat) => void }) {
  const one = skills.length === 1;
  return (
    <ul className="exam-formats" aria-label="Формат симуляції">
      {formats.map(f => (
          <li key={f.size} data-testid={`format-${f.size}`}>
            <h2>{NAME[f.size]}</h2>
            <p>{countUk(f.tasks, ["завдання", "завдання", "завдань"])} · {f.timed ? `до ${hours(f.total)}, час на кожну частину` : `приблизно ${hours(f.total)}, без таймера`}</p>
            {f.size === "full" && !one && <ul className="exam-parts">{f.parts.map(p => <li key={p.skill}><span>{SKILL_UK[p.skill]}</span> <span className="muted">{countUk(p.tasks, ["завдання", "завдання", "завдань"])} · {p.minutes} хв</span></li>)}</ul>}
            <p className="muted">{f.title}: {f.seen.length === 0 ? "ці завдання ти ще не бачив(ла)." : "ці завдання ти вже бачив(ла), тож результат покаже повторення, а не нову перевірку."}</p>
            {f.spendsRetest && <p className="feedback warn" role="status">Це останній незнайомий набір: на повторну перевірку нових завдань не лишиться.</p>}
            <div className="actions"><button type="button" className={`btn${f.size === "full" ? "" : " secondary"}`} onClick={() => onStart(f)}>{START[f.size]}</button></div>
          </li>
      ))}
    </ul>
  );
}
