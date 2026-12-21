import { coverageOf, coverageOfAllSets, coverageTaxonomy, FAMILY_UK } from "../content/examCoverage.ts";

/**
 * TZ-EXAM-06/15: what the chosen set covers of the exam construct — task families from the form's own items, topics and
 * communicative functions only when the form declares them. A set that does not cover everything is a practice subset and
 * says so; it is never called a full exam. Structural only: not content quality, not 2027 fidelity.
 */
export function ExamCoverage({ blueprintId }: { blueprintId: string }) {
  const c = coverageOf(blueprintId);
  if (!c) return null;
  const t = coverageTaxonomy;
  const all = coverageOfAllSets();
  return (
    <details className="exam-coverage" data-testid="exam-coverage">
      <summary>Що охоплює цей набір: {c.families.present.length} з {t.families.length} типів завдань{c.complete ? " — усі типи, теми й функції; обсяг і час не як на справжньому іспиті" : " — тренувальна міні-форма, не повний іспит"}</summary>
      <p className="muted">Повний іспит має охоплювати всі {t.families.length} типів завдань, {t.topics.length} тем і {t.functions.length} комунікативних функцій. Тут лише структура; відповідність цифровому іспиту 2027 не підтверджено.</p>
      <p><strong>Є:</strong></p>
      <FamilyLines families={c.families.present} />
      {c.families.missing.length > 0 && <><p><strong>Немає:</strong></p><FamilyLines families={c.families.missing} /></>}
      <p>{c.topics.declared ? `Теми: ${c.topics.present.length} з ${t.topics.length}. Комунікативні функції: ${c.functions.present.length} з ${t.functions.length}.` : "Теми й комунікативні функції у формі ще не позначені."}</p>
      <p className="muted" data-testid="exam-coverage-all">Усі набори разом: {all.families.length} з {t.families.length} типів завдань, {all.topics.length} з {t.topics.length} тем.</p>
    </details>
  );
}

/** One line per exam part («аудіювання: вибір із трьох, так / ні»), so thirteen task types read as four lines, not one paragraph. */
function FamilyLines({ families }: { families: readonly string[] }) {
  const lines: [string, string[]][] = [];
  for (const f of families) {
    const [part, kind] = (FAMILY_UK[f] ?? f).split(": ");
    const line = lines.find(l => l[0] === part);
    if (line) line[1].push(kind ?? ""); else lines.push([part ?? f, [kind ?? ""]]);
  }
  return <ul className="coverage-lines">{lines.map(([part, kinds]) => <li key={part}>{part}: {kinds.join(", ")}</li>)}</ul>;
}
