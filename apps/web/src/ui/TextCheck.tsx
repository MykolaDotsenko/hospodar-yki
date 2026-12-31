import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cutText, formUk, groupFindings, noteExample, noteFamily, otherUk, placeInSentence, placeStates, whyUk, type CheckFinding, type CheckRule, type PlaceState } from "@hospodar/domain";
import { checkTexts, knownChecks, readyCheck } from "../check/textCheck.ts";
import { CHECK_SOURCES_UK, noteFor } from "../content/textCheckNotes.ts";
import { afterPress } from "./afterPress.ts";
import { FinnishLetters } from "./FinnishLetters.tsx";
import { OwnTextFlow } from "./OwnTextFlow.tsx";
import { countUk } from "./formatUk.ts";
import { UkWithFi } from "./UkWithFi.tsx";
import { useWhenSeen } from "./whenSeen.ts";

const PLACES = ["місце", "місця", "місць"] as const;
/** So many places are listed at once; the rest is one tap away, so that a first long text does not become a wall. */
const AT_ONCE = 5;

/** The findings in each text; null while the rules are still reading, «failed» when they could not be loaded on this device. `draw`: how the late result comes in (whenSeen.ts). */
export function useTextChecks(texts: readonly string[], spoken = false, draw: (show: () => void) => void = show => show()): CheckFinding[][] | null | "failed" {
  const key = texts.join("\u0000"), [got, setGot] = useState<{ key: string; found: CheckFinding[][] | "failed" } | null>(null);
  useEffect(() => {
    let live = true;
    const show = (found: CheckFinding[][] | "failed") => draw(() => afterPress(() => { if (live) setGot({ key, found }); }));
    void checkTexts(texts, spoken).then(show, () => show("failed"));
    return () => { live = false; };
  }, [key, spoken]);
  // looked up once per text: a later drawing for another reason must not bring the result in under a finger
  const known = useMemo(() => knownChecks(texts, spoken), [key, spoken]);
  return got?.key === key ? got.found : known;
}
/**
 * Has the finished draft read before the step that shows its places, while the learner still works with the other text.
 * Otherwise the list came a moment after the step and pushed the field down under the finger (seen in WebKit in CI on
 * 26.12.2026: the press landed on the button, the release beside it, and nothing was saved). Shows nothing by itself.
 */
export function useEarlyCheck(text: string | null | undefined, writing = false): void {
  // the word lists take the longest on a slow phone (93 000 words), so they are read while the learner is still writing
  useEffect(() => { if (writing) readyCheck(); }, [writing]);
  useEffect(() => { if (text?.trim()) void checkTexts([text], false).catch(() => {}); }, [text]);
}

/** The learner's own text with every place marked and numbered as in the list below it. */
function MarkedText({ text, places }: { text: string; places: readonly CheckFinding[] }) {
  return <p className="own-answer-text check-text" lang="fi" data-testid="check-text">{cutText(text, places).map((p, i) => p.finding
    ? <span key={i}><mark>{p.text}</mark><sup>{places.indexOf(p.finding) + 1}</sup></span> : <span key={i}>{p.text}</span>)}</p>;
}
/** The text as it reads with the right forms of the places the program is sure about. */
function RightText({ text, places }: { text: string; places: readonly CheckFinding[] }) {
  return <p className="own-answer-text check-text" lang="fi" data-testid="check-right-text">{cutText(text, places).map((p, i) => p.finding && p.finding.fix !== null
    ? <strong key={i}>{p.finding.fix}</strong> : <span key={i}>{p.text}</span>)}</p>;
}

function Place({ f, n, state, shown, repeated, earlier, onShow }: { f: CheckFinding; n: number; state: PlaceState; shown: boolean; repeated: boolean; earlier: number; onShow: () => void }) {
  const note = noteFor(f.rule), example = noteExample(note, f), form = formUk(f.form), right = useRef<HTMLParagraphElement>(null), asked = useRef(false);
  useLayoutEffect(() => { if (shown && asked.current) { asked.current = false; right.current?.focus(); } }, [shown]);
  return (
    <li data-rule={f.rule} data-state={state}>
      <p className="check-title"><span className="check-n">{n}</span> <strong><UkWithFi text={note.title_uk} /></strong></p>
      <p className="cue-own">У тебе: <span lang="fi" className="learning-cue">{f.fragment}</span></p>
      {f.other && <p data-testid="check-other"><strong>{otherUk(f.other)}</strong></p>}
      <p><UkWithFi text={whyUk(note, f)} /></p>
      {example && <details className="cue-example"><summary>Приклад на іншому слові</summary><p><span lang="fi">{example.fi}</span> — <UkWithFi text={example.uk} /></p></details>}
      {repeated && <p className="cue-state">Таке місце було й у чернетці.</p>}
      {earlier > 0 && <p className="cue-state">Це повторюється: у попередніх текстах таке було {earlier} {earlier < 5 ? "рази" : "разів"}.</p>}
      {state === "changed" && !shown && <p className="cue-state">Змінено. Звір із правильною формою.</p>}
      {state === "fixed" && !shown ? <p className="cue-state">Виправлено: <span lang="fi">{f.fix}</span></p>
        : shown && f.fix !== null ? <p className="check-right" ref={right} tabIndex={-1} data-testid="check-right">Правильно: <strong lang="fi">{f.fix}</strong>
          {form && f.form && <> — від <span lang="fi">{f.form.lemma}</span>, {form}</>}</p>
        : f.fix !== null && <div className="actions"><button type="button" className="btn secondary" onClick={() => { asked.current = true; onShow(); }}>Показати правильно<span className="visually-hidden">, місце {n}</span></button></div>}
    </li>
  );
}

/**
 * «Що ще варто перевірити»: no rule spoke here, but in sentences like this one another form of the same word usually stands.
 * The learner looks at the sentence first; the usual form is one tap away. A question, not a mistake: both may be right.
 */
function UsualForm({ f, text, state, shown, onShow }: { f: CheckFinding; text: string; state: PlaceState; shown: boolean; onShow: () => void }) {
  const at = placeInSentence(text, f), form = formUk(f.form), right = useRef<HTMLParagraphElement>(null), asked = useRef(false);
  useLayoutEffect(() => { if (shown && asked.current) { asked.current = false; right.current?.focus(); } }, [shown]);
  return (
    <li data-rule={f.rule} data-state={state}>
      <p className="check-text" lang="fi">{at.before}<mark>{f.fragment}</mark>{at.after}</p>
      {state === "fixed" && !shown ? <p className="cue-state">Змінено так, як тут зазвичай пишуть.</p>
        : shown ? <p className="check-right" ref={right} tabIndex={-1} data-testid="check-usual-form">Зазвичай тут: <strong lang="fi">{f.fix}</strong>{f.or ? <> або <strong lang="fi">{f.or}</strong></> : form && f.form && <> — від <span lang="fi">{f.form.lemma}</span>, {form}</>}</p>
        : <>{state === "changed" && <p className="cue-state">Змінено. Порівняй із тим, що тут зазвичай стоїть.</p>}
          <div className="actions"><button type="button" className="btn secondary" onClick={() => { asked.current = true; onShow(); }}>Показати, що тут зазвичай стоїть<span className="visually-hidden">, про слово <span lang="fi">{f.fragment}</span></span></button></div></>}
    </li>
  );
}

/**
 * «Розбір твого тексту» (LEARN-11, LE-06; prompted-self-repair, feedback-uptake-not-rewriting): right after the text is saved,
 * every place the rules on this device can see — what is wrong, why, an example on another word; the right form one tap away.
 * The learner may first repair the text: it is checked again, and each place says whether it is fixed. Nothing of this is
 * stored or scored, and the saved text stays the unaided one.
 *
 * `now`: the learner is editing the text elsewhere on the screen (the rewrite of the writing clinic), so no field of its own.
 */
export function TextCheck({ id, text, spoken = false, now, extra, practice, before, sources, onTrain, repeats, opened = false, title = "Розбір твого тексту", level: H = "h2", testId = "text-check" }: {
  id: string; text: string; spoken?: boolean; now?: string; extra?: (taken: readonly CheckFinding[]) => ReactNode;
  /** Rules that already spoke about an earlier text of the same task. */
  before?: ReadonlySet<CheckRule>; sources?: string; /** Kinds of place that repeated in earlier texts, and in how many. */ repeats?: ReadonlyMap<string, number>; /** Opened by a press: the title takes the focus. */ opened?: boolean; onTrain?: (setId: string) => void; practice?: (family: string) => { label: string; open: () => void } | null; title?: string; level?: "h2" | "h3" | "h4"; testId?: string;
}) {
  const uid = useId(), [mine, setMine] = useState<string | null>(null), [checked, setChecked] = useState(text), [shown, setShown] = useState<ReadonlySet<number>>(new Set()), [guessed, setGuessed] = useState<ReadonlySet<number>>(new Set()), [all, setAll] = useState(false), [whole, setWhole] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null), wholeText = useRef<HTMLHeadingElement>(null), editing = mine !== null;
  useLayoutEffect(() => { if (editing) field.current?.focus(); }, [editing]);
  useLayoutEffect(() => { if (whole) wholeText.current?.focus(); }, [whole]);
  // the clinic's field: read again when the learner stops typing for a moment
  const [pause, setPause] = useState(now ?? text);
  useEffect(() => { if (now === undefined) return; const h = setTimeout(() => setPause(now), 500); return () => clearTimeout(h); }, [now]);
  const edited = now === undefined ? checked : pause;
  const box = useRef<HTMLElement>(null), title_ = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { if (opened) title_.current?.focus(); }, []);
  const first = useTextChecks([text], spoken, useWhenSeen(box)), again = useTextChecks([edited], spoken);
  const g = useMemo(() => Array.isArray(first) ? groupFindings(first[0]!) : null, [first]);
  const states = useMemo(() => g && placeStates(g.places, text, edited, Array.isArray(again) ? again[0]! : g.places), [g, again, edited, text]);
  const linkStates = useMemo(() => g ? placeStates(g.links, text, edited, Array.isArray(again) ? again[0]! : g.links) : [], [g, again, edited, text]);
  const usualStates = useMemo(() => g ? placeStates(g.usual, text, edited, Array.isArray(again) ? again[0]! : g.usual) : [], [g, again, edited, text]);
  const rest = extra?.(g ? [...g.places, ...g.tone, ...g.usual] : []);
  if (first === "failed") return rest ? <section className="own-text" aria-labelledby={`${uid}-t`} data-testid={testId}><H id={`${uid}-t`}>{title}</H>{rest}</section> : null;
  // a form that says another thing stops the reader; the others are mostly understood as they are, so they come after
  const places = g?.places ?? [], other = places.filter(f => f.other), plain = places.filter(f => !f.other), listed = [...other, ...(all ? plain : plain.slice(0, Math.max(0, AT_ONCE - other.length)))], done = states?.filter(s => s !== "open").length ?? 0;
  const families = practice ? [...new Set(places.flatMap(f => noteFamily(noteFor(f.rule), f) ?? []))].flatMap(f => { const p = practice(f); return p ? [{ f, ...p }] : []; }) : [];
  const row = (f: CheckFinding) => { const i = places.indexOf(f); return <Place key={`${f.start}-${f.rule}`} f={f} n={i + 1} state={states![i]!} shown={shown.has(i)} repeated={before?.has(f.rule) ?? false} earlier={repeats?.get(f.rule) ?? 0} onShow={() => setShown(new Set([...shown, i]))} />; };
  const fixable = places.some(f => f.fix !== null);
  return (
    <section ref={box} className="own-text text-check" aria-labelledby={`${uid}-t`} data-testid={testId} data-ready={g ? "yes" : "no"}>
      <H id={`${uid}-t`} {...(opened ? { ref: title_, tabIndex: -1 } : {})}>{title}</H>
      <p role="status">{!g ? "Розбираю текст…" : places.length > 0
        ? <>Знайдено {countUk(places.length, PLACES)}, {places.length % 10 === 1 && places.length % 100 !== 11 ? "яке" : "які"} варто змінити.{edited !== text && <> Змінено: {done} з {places.length}.</>}</>
        : g.usual.length > 0 ? "Правила помилок не знайшли, але дещо варто перечитати." : "Помилок програма не побачила."}</p>
      {g && <>
        <OwnTextFlow key={text} text={text} notes={g.links} states={linkStates} {...(onTrain ? { onTrain } : {})} />
        {places.length > 0 && <MarkedText text={text} places={places} />}
        {places.length + g.usual.length > 0 && <>
          {now === undefined && (mine === null
            ? <div className="actions"><button type="button" className="btn secondary" onClick={() => setMine(text)}>Спершу виправити самостійно</button></div>
            : <>
              <label className="field" htmlFor={`${uid}-f`}>Виправ свій текст і перевір ще раз. Поле лише для тебе: збережений текст не зміниться.</label>
              <textarea ref={field} id={`${uid}-f`} className="answer" lang="fi" rows={5} value={mine} onChange={e => setMine(e.target.value)} />
              <FinnishLetters target={`${uid}-f`} />
              <div className="actions"><button type="button" className="btn" disabled={mine.trim() === "" || mine === checked} onClick={() => setChecked(mine)}>Перевірити ще раз</button></div>
            </>)}
          {other.length > 0 && <>
            <H className="check-sub">Тут написано не те, що ти маєш на увазі</H>
            <ol className="cue-list check-list" data-testid="check-other-list">{listed.filter(f => f.other).map(row)}</ol>
            {plain.length > 0 && <H className="check-sub">Решта форм</H>}
          </>}
          {listed.some(f => !f.other) && <ol className="cue-list check-list">{listed.filter(f => !f.other).map(row)}</ol>}
          {places.length > listed.length && <div className="actions"><button type="button" className="btn secondary" onClick={() => setAll(true)}>Показати ще {countUk(places.length - listed.length, PLACES)}</button></div>}
          {g.usual.length > 0 && <>
            <H className="check-sub"><UkWithFi text={noteFor("usual-form").title_uk} /></H>
            <p><UkWithFi text={noteFor("usual-form").why_uk} /></p>
            <ul className="cue-list" data-testid="check-usual">{g.usual.map((f, i) => <UsualForm key={f.start} f={f} text={text} state={usualStates[i]!} shown={guessed.has(i)} onShow={() => setGuessed(new Set([...guessed, i]))} />)}</ul>
          </>}
        </>}
        {g.tone.length > 0 && <>
          <H className="check-sub">Розмовні форми</H>
          <p>З другом так і пишуть. У листі до установи й тексті-думці — стандартна форма.</p>
          <ul className="check-tone" data-testid="check-tone">{g.tone.map(f => <li key={f.start}><span lang="fi">{f.fragment}</span> → <strong lang="fi">{f.fix}</strong></li>)}</ul>
        </>}
        {g.doubts.length > 0 && <p data-testid="check-doubts">Перевір у словнику, програма цих слів не знає: {g.doubts.map((f, i) => <span key={f.start}>{i > 0 && ", "}<span lang="fi">{f.fragment}</span>{f.fix && <> (може, <span lang="fi">{f.fix}</span>?)</>}</span>)}.</p>}
        {rest}
        {fixable && now === undefined && (whole
          ? <><H className="check-sub" ref={wholeText} tabIndex={-1}>Текст із виправленнями</H><RightText text={text} places={places} /></>
          : <div className="actions"><button type="button" className="btn secondary" onClick={() => setWhole(true)}>Показати весь текст із виправленнями</button></div>)}
        {families.length > 0 && <div className="actions">{families.map(l => <button key={l.f} type="button" className="btn secondary" onClick={l.open}>Потренувати: <UkWithFi text={l.label} /></button>)}</div>}
        <p className="muted">Програма бачить лише частину помилок і не розуміє змісту, тож це не оцінка й не рівень.</p>
        <details className="cue-example"><summary>Як це працює</summary><p>{CHECK_SOURCES_UK}</p>{sources && <p>{sources}</p>}</details>
      </>}
    </section>
  );
}
