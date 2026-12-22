import { useMemo, useState } from "react";
import { cueStillThere, exampleFor, type ClinicTaskKind, type OwnTextCue } from "@hospodar/domain";
import { cueCard, cueContext, cuesFor, WORD_FORMS_SOURCE_UK } from "../content/ownText.ts";
import { UkWithFi } from "./UkWithFi.tsx";

/** The learner's own words the rule points at, and the question about them — never the corrected form. */
export function CueText({ cue }: { cue: OwnTextCue }) {
  const card = cueCard(cue.rule)!;
  const example = exampleFor(card, cue);
  return (
    <>
      <strong><UkWithFi text={card.title_uk} /></strong>
      {cue.spans.length > 0 && <p className="cue-own">У тебе: {cue.spans.slice(0, 3).map((s, i) => (
        <span key={s.start}>{i > 0 && ", "}<span lang="fi" className="learning-cue">{s.fragment}</span></span>))}{cue.spans.length > 3 && " …"}</p>}
      <p><UkWithFi text={card.ask_uk} /></p>
      {example && <details className="cue-example"><summary>{cue.spans.length > 0 ? "Приклад на іншому слові" : "Приклад"}</summary><p><span lang="fi">{example.fi}</span> — {example.uk}</p></details>}
    </>
  );
}

/**
 * Before the rewrite (prompted-self-repair): up to three places in the learner's own saved draft with a question each. While
 * the learner edits, each cue says whether that place has changed — «змінено», never «правильно».
 */
export function OwnTextCues({ draft, kind, now }: { draft: string; kind: ClinicTaskKind | null; now: string }) {
  const [all, setAll] = useState(false);
  const found = useMemo(() => cuesFor(draft, kind, all), [draft, kind, all]);
  const open = found.shown.map(c => cueStillThere(c, now, cueContext(kind)));
  const changed = open.filter(x => !x).length;
  return (
    <section className="own-text" aria-labelledby="own-text-title" data-testid="own-text-cues">
      <h2 id="own-text-title">Придивись до свого тексту</h2>
      {found.shown.length === 0
        ? <p>У твоїй чернетці програма нічого не помітила. Вона знає лише кілька видів помилок, тож це не означає, що все правильно: порівняй текст зі зразком.</p>
        : <>
          <p>Знайди, що тут змінити, і виправ у своєму тексті нижче. <span role="status">Змінено:{"\u00a0"}{changed}{"\u00a0"}з{"\u00a0"}{found.shown.length}.</span></p>
          <ol className="cue-list">
            {found.shown.map((c, i) => (
              <li key={c.rule} data-rule={c.rule} data-changed={open[i] ? "no" : "yes"}>
                <CueText cue={c} />
                <p className="cue-state">{open[i] ? "Ще не змінено" : "Змінено"}</p>
              </li>
            ))}
          </ol>
          {/* at most three at a time; the rest is offered only once these places have been worked on */}
          {found.more > 0 && changed === found.shown.length && (
            <div className="actions"><button type="button" className="btn secondary" onClick={() => setAll(true)}>Показати ще місця: {found.more}</button></div>)}
          <p className="muted">Програма знає лише кілька видів помилок і не каже, чи правильно виправлено.</p>
          <details className="cue-example"><summary>Звідки ці підказки</summary><p>{WORD_FORMS_SOURCE_UK}</p></details>
        </>}
    </section>
  );
}

/**
 * After the new situation: what became of the draft's cues, and what the same patterns see in the new text, written without
 * the model. A repeated cue leads to practice of those forms (error-bottleneck-deliberate). No score.
 */
export function OwnTextAfter({ draft, rewrite, fresh, kind, practice }: {
  draft: string; rewrite: string; fresh: string; kind: ClinicTaskKind | null; practice?: (family: string) => { label: string; open: () => void } | null;
}) {
  const before = useMemo(() => cuesFor(draft, kind).shown, [draft, kind]);
  const after = useMemo(() => cuesFor(fresh, kind).shown, [fresh, kind]);
  const changed = before.filter(c => !cueStillThere(c, rewrite, cueContext(kind))).length;
  const had = new Set(before.map(c => c.rule));
  const links = [...new Set(after.flatMap(c => cueCard(c.rule)?.family ?? []))].flatMap(f => { const p = practice?.(f); return p ? [{ f, ...p }] : []; });
  if (before.length === 0 && after.length === 0) return null;
  return (
    <section className="own-text" aria-labelledby="own-after-title" data-testid="own-text-after">
      <h2 id="own-after-title">Підказки до твоїх текстів</h2>
      {before.length > 0 && <p>Підказок до чернетки було {before.length}, у переписаному тексті за ними змінено: {changed}.</p>}
      {after.length === 0
        ? <p>У новому тексті ці правила нічого не знайшли. Вони бачать лише кілька видів помилок, тож це не оцінка.</p>
        : <>
          <p>У новому тексті, написаному без зразка, варто придивитися сюди:</p>
          <ol className="cue-list">
            {after.map(c => <li key={c.rule} data-rule={c.rule}><CueText cue={c} />{had.has(c.rule) && <p className="cue-state">Таке місце було й у чернетці</p>}</li>)}
          </ol>
          {links.length > 0 && <div className="actions">{links.map(l => (
            <button key={l.f} type="button" className="btn secondary" onClick={l.open}>Потренувати: <UkWithFi text={l.label} /></button>))}</div>}
        </>}
    </section>
  );
}
