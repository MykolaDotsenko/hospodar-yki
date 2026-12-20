/** Release build, pool empty (docs/29 stage 1): say so plainly. */
export function NotReviewedYet({ onHome, meanwhile }: { onHome: () => void;
  /** What of this skill a release build already carries: licensed human recordings of the media library, no drafts or keys. */
  meanwhile?: { label: string; note: string; go: () => void } }) {
  return (
    <section className="panel" aria-labelledby="not-reviewed-title">
      <h1 id="not-reviewed-title">Тут ще порожньо</h1>
      <p>Для цього розділу в цій збірці поки немає завдань.</p>
      {meanwhile && <>
        <h2>Поки що можна</h2>
        <ul className="choices" aria-label="Поки що можна">
          <li><button type="button" className="choice" onClick={meanwhile.go} data-testid="meanwhile"><span>{meanwhile.label}</span><small>{meanwhile.note}</small></button></li>
        </ul>
      </>}
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}
