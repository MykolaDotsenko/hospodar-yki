import { useMemo, useRef, useState } from "react";
import { cueStillThere, exampleFor, groupFindings, placeStates, type CheckFinding, type ClinicTaskKind, type OwnTextCue } from "@hospodar/domain";
import { cueCard, cueContext, cuesFor, WORD_FORMS_SOURCE_UK } from "../content/ownText.ts";
import { countUk } from "./formatUk.ts";
import { RepeatSeen, useEarlierRepeats } from "./OwnRepeats.tsx";
import { TextCheck, useTextChecks } from "./TextCheck.tsx";
import { UkWithFi } from "./UkWithFi.tsx";
import { useWhenSeen } from "./whenSeen.ts";
import { WordsInText } from "./WordsInText.tsx";

/** So many questions stand open below the named places; the others wait behind one line. */
const CUES_AT_ONCE = 2;
/** So many repeated places are named before the breakdown. */
const REMIND = 3;

/** Questions about places that «Розбір тексту» has not already named: greeting, reason, tone, and what only these rules see. */
export const notNamed = (cues: readonly OwnTextCue[], taken: readonly CheckFinding[]): OwnTextCue[] =>
  cues.filter(c => !c.spans.some(s => taken.some(f => s.start < f.end && s.end > f.start)));

/** The learner's own words the rule points at, and the question about them. */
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
export function ExtraCues({ cues, now, kind = null }: { cues: readonly OwnTextCue[]; now?: string; kind?: ClinicTaskKind | null }) {
  const list = (some: readonly OwnTextCue[], testId: string) => (
    <ul className="cue-list" data-testid={testId}>
      {some.map(c => { const open = now === undefined || cueStillThere(c, now, cueContext(kind)); return (
        <li key={c.rule} data-rule={c.rule} data-changed={open ? "no" : "yes"}><CueText cue={c} />{!open && <p className="cue-state">Змінено</p>}</li>); })}
    </ul>
  );
  const rest = cues.slice(CUES_AT_ONCE);
  return (
    <>
      {list(cues.slice(0, CUES_AT_ONCE), "extra-cues")}
      {rest.length > 0 && <details className="cue-example"><summary>Ще {countUk(rest.length, ["порада", "поради", "порад"])}</summary>{list(rest, "more-cues")}</details>}
    </>
  );
}

/**
 * Before the rewrite (prompted-self-repair): every place in the learner's own saved draft with its reason; the right form
 * stands behind a tap. When something repeated in the learner's earlier texts, that is named first, so that they look for it
 * themselves (error-bottleneck-deliberate); the breakdown is one tap away and as whole as ever (DEC-08). While the learner edits, the text is checked again and each place says whether it is fixed.
 */
export function OwnTextCues({ draft, kind, now }: { draft: string; kind: ClinicTaskKind | null; now: string }) {
  const cues = useMemo(() => cuesFor(draft, kind, true).shown, [draft, kind]);
  const [open, setOpen] = useState(false), earlier = useEarlierRepeats([draft]);
  const rows = earlier?.rows.slice(0, REMIND) ?? [];
  if (earlier === null) return <p role="status">Перечитую твої попередні тексти…</p>;
  if (rows.length > 0 && !open) return (
    <section className="own-text" aria-labelledby="own-first" data-testid="own-repeats-first">
      <h2 id="own-first">Спершу подивися сам(а)</h2>
      <p>У твоїх попередніх текстах це повторювалося. Перевір ці місця в чернетці, а тоді відкрий розбір.</p>
      <ul className="cue-list">{rows.map(r => <li key={r.rule} data-rule={r.rule}><strong><UkWithFi text={r.title_uk} /></strong><RepeatSeen r={r} /></li>)}</ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={() => setOpen(true)}>Показати розбір</button></div>
    </section>
  );
  return <TextCheck id="own-cues" testId="own-text-cues" title="Розбір твоєї чернетки" opened={open} repeats={new Map(rows.map(r => [r.rule, r.texts]))} sources={WORD_FORMS_SOURCE_UK} text={draft} now={now}
    extra={taken => { const left = notNamed(cues, taken); return left.length > 0 && <ExtraCues cues={left} now={now} kind={kind} />; }} />;
}

/**
 * After the new situation: what became of the draft's places in the rewrite, and the breakdown of the new text, written
 * without the model. A kind of place that was in the draft too leads to practice of those forms (error-bottleneck-deliberate).
 */
export function OwnTextAfter({ draft, rewrite, fresh, kind, practice, onTrain }: {
  draft: string; rewrite: string; fresh: string; kind: ClinicTaskKind | null; practice?: (family: string) => { label: string; open: () => void } | null; onTrain?: (setId: string) => void;
}) {
  const place = useRef<HTMLDivElement>(null), found = useTextChecks([draft, rewrite], false, useWhenSeen(place));   // it stands above the breakdown and waits with it
  const cues = useMemo(() => cuesFor(fresh, kind, true).shown, [fresh, kind]);
  const before = Array.isArray(found) ? groupFindings(found[0]!).places : [];
  const left = Array.isArray(found) ? placeStates(before, draft, rewrite, found[1]!).filter(s => s === "open").length : 0;
  const had = useMemo(() => new Set(before.map(f => f.rule)), [found]);
  return (
    <div ref={place} data-testid="own-text-after">
      {before.length > 0 && <p>У чернетці місць, які варто змінити, було {before.length}; у переписаному тексті з них лишилося {left}.</p>}
      <TextCheck id="own-after" testId="own-text-new" title="Розбір нового тексту" sources={WORD_FORMS_SOURCE_UK} text={fresh} before={had} {...(practice ? { practice } : {})} {...(onTrain ? { onTrain } : {})}
        extra={taken => { const rest = notNamed(cues, taken); return rest.length > 0 && <ExtraCues cues={rest} kind={kind} />; }} />
      <WordsInText texts={[draft, fresh]} />
    </div>
  );
}
