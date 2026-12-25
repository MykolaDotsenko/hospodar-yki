import type { KindCount, KindReport, LearnerState } from "@hospodar/domain";
import { genresTried, KIND_ANSWERS, KIND_TEXTS } from "@hospodar/domain";
import type { CourseTaskInfo } from "../content/course.ts";
import { kindsOf, nextOfKind } from "../content/kindTexts.ts";
import { BAND_UK, genreUk, labelledUnits, purposeUk, rowLabel } from "../content/taskLabels.ts";
import { countUk } from "../ui/formatUk.ts";
import { SKILL_UK } from "../ui/MissionChrome.tsx";

const TEXTS: [string, string, string] = ["текст", "тексти", "текстів"];
const ANSWERS: [string, string, string] = ["відповідь", "відповіді", "відповідей"];
const lower = (s: string) => s[0]!.toLowerCase() + s.slice(1);
const upper = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const Rows = <K extends string>({ rows, name, label }: { rows: readonly KindCount<K>[]; name: (k: K) => string; label: string }) => (
  <ul className="skill-lines" aria-label={label}>
    {rows.map(r => <li key={r.kind}><strong>{name(r.kind)}</strong> — правильно {r.right}&nbsp;з&nbsp;{r.of} <span className="muted">· {countUk(r.texts, TEXTS)}</span></li>)}
  </ul>
);
const verdict = (r: KindReport) => r.harder
  ? <>Поки що найважче дається такий вид: <strong>{lower(genreUk(r.harder))}</strong>.</>
  : r.enough ? "Помітної різниці між видами текстів немає."
  : `Порівнювати ще зарано. Для одного виду треба щонайменше ${countUk(KIND_TEXTS, TEXTS)} і ${countUk(KIND_ANSWERS, ANSWERS)}, і стільки ж для решти.`;

/**
 * «Які тексти даються важче» (E03-G02, UX-05): first answers with a key by genre, purpose and difficulty, and what to open next.
 * Counts, not percentages; a kind is called harder only by the rule in domain taskLabels.ts. Writing and speaking have no
 * key, so for them it says only which kinds were tried.
 */
export function TextKinds({ state, onTask }: { state: LearnerState; onTask?: (task: CourseTaskInfo) => void }) {
  const own = (["writing", "speaking"] as const).map(skill => ({ skill, all: genresTried(labelledUnits, state, skill) }));
  const nothing = own.every(o => o.all.every(g => !g.done)) && !kindsOf(state, "reading").texts && !kindsOf(state, "listening").texts;
  if (nothing) return (
    <section aria-labelledby="kinds-title" data-testid="text-kinds">
      <h2 id="kinds-title">Які тексти даються важче</h2>
      <p>Після перших завдань тут буде видно, які тексти даються легше, а які важче: оголошення, листи, новини, думки.</p>
    </section>
  );
  return (
    <section aria-labelledby="kinds-title" data-testid="text-kinds">
      <h2 id="kinds-title">Які тексти даються важче</h2>
      <p>Тут лише твої перші відповіді без підказок у завданнях із ключем.</p>
      {(["reading", "listening"] as const).map(skill => {
        const r = kindsOf(state, skill), next = r.harder && onTask ? nextOfKind(state, skill, r.harder) : [];
        return (
          <div key={skill} data-testid={`kinds-${skill}`}>
            <h3>{SKILL_UK[skill]}</h3>
            {r.texts === 0 ? <p>Таких відповідей ще немає.</p> : (<>
              <p data-testid="kinds-verdict">{verdict(r)}</p>
              <Rows rows={r.genre} name={genreUk} label={`${SKILL_UK[skill]}: за видом тексту`} />
              {next.length > 0 && (<>
                <p>Потренуй саме такі:</p>
                <ul className="choices" aria-label={`${SKILL_UK[skill]}: що потренувати`}>
                  {next.map(t => <li key={t.id}><button type="button" className="choice" data-opens={`${t.view}:${t.id}`} onClick={() => onTask!(t)}>
                    <span {...(t.lang === "fi" ? { lang: "fi" } : {})}>{t.title}</span><small>{[rowLabel(t.id), `≈${t.minutes} хв`].filter(Boolean).join(" · ")}</small></button></li>)}
                </ul>
              </>)}
              <details className="part-rest"><summary><span>{SKILL_UK[skill]}: за метою і складністю</span></summary>
                <h4>Мета тексту</h4>
                <Rows rows={r.purpose} name={p => upper(purposeUk(p))} label={`${SKILL_UK[skill]}: за метою`} />
                <h4>Складність</h4>
                <Rows rows={r.level} name={b => BAND_UK[b]} label={`${SKILL_UK[skill]}: за складністю`} />
              </details>
            </>)}
          </div>
        );
      })}
      <h3>Письмо і говоріння</h3>
      <p>Тут ключа немає, тому видно лише, скільки завдань кожного виду вже виконано.</p>
      <ul className="skill-lines">
        {own.map(({ skill, all }) => {
          const done = all.filter(g => g.done > 0), left = all.filter(g => !g.done).map(g => lower(genreUk(g.kind))).join(", ");
          return <li key={skill} data-testid={`kinds-${skill}`}><strong>{SKILL_UK[skill]}</strong> — {done.length ? done.map(g => `${lower(genreUk(g.kind))}: ${g.done}`).join(", ") : "ще нічого"}
            {left && done.length > 0 && <span className="muted"> · ще не було: {left}</span>}</li>;
        })}
      </ul>
      <p className="muted">Тексти різні за складністю, тож це підказка, що тренувати далі. Це не оцінка і не рівень YKI.</p>
    </section>
  );
}
