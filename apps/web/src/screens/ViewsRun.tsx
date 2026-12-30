import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceViews, completeViews, createViews, discoveryModeNow, checkSeen, discoveryStatus, emptyViewInput, localDate, longText, restoreViewDraft, VIEW_WHO, viewDraft, viewFindings, viewMissed, viewOptions, viewOutcomes, viewPart, viewResult,
  viewText, viewToneAt, viewWriter,
  type LearnerState, type ViewEvent, type ViewInput, type ViewMode, type ViewPart, type ViewResult, type ViewSession, type ViewSet, type ViewStatement, type ViewText, type ViewWho, type ViewWord } from "@hospodar/domain";
import { viewAbout, viewSets } from "../content/twoViews.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { viewDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { LongTextView } from "../ui/LongTextView.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { PaneJump } from "../ui/PaneJump.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { GlossBox, useWordGlosses } from "../ui/WordGlosses.tsx";
import { Highlighted, Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { cap, OwnText } from "./taskRun.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const nums = (xs: readonly number[]) => xs.map(i => i + 1).join(", ");
const resultUk = (r: ViewResult, check = false) => `Хто так думає: ${check ? "" : "з першого разу "}правильно ${r.who.first} з ${r.who.of}${r.who.second > r.who.first ? `, після другого погляду — ${r.who.second}` : ""}. Маленькі слова: ${r.tone.right} з ${r.tone.of}.`;
/** What an own answer is looked at for; the opinion itself is free. */
const CHECKS = ["Чи зрозуміло, з ким із двох і в чому ти погоджуєшся?", "Чи є твоя власна причина, якої немає в текстах?", "Чи сказано, у чому слушна інша думка?"];
const whoFi = (p: ViewPart, w: ViewWho) => ({ a: p.a.name_fi, b: p.b.name_fi, both: "Molemmat", neither: "Ei kumpikaan" })[w];

/** The two opinions one after the other, as they stand on one page of a paper. */
function TwoTexts({ part, first }: { part: ViewPart; first?: React.RefObject<HTMLHeadingElement | null> }) {
  return (<>
    <LongTextView text={viewText(part.a)} titleRef={first} id="views-a" />
    <LongTextView text={viewText(part.b)} id="views-b" />
  </>);
}
/** A text after the answers: the explained words open. */
function TextAfter({ text, id }: { text: ViewText; id: string }) {
  const glosses = useWordGlosses(longText(viewText(text)), text.glosses);
  return <><LongTextView text={viewText(text)} glosses={glosses} id={id} /><GlossBox g={glosses} draft={false} /></>;
}
const TextsAfter = ({ part, id }: { part: ViewPart; id: string }) => <><TextAfter text={part.a} id={`${id}-a`} /><TextAfter text={part.b} id={`${id}-b`} /></>;

/** Where each writer touches the matter; of the one who does not, that is said. */
function Quotes({ part, s }: { part: ViewPart; s: ViewStatement }) {
  return (
    <ul className="plain-list views-quotes">{([[part.a, s.a_fi], [part.b, s.b_fi]] as const).map(([t, fi]) =>
      <li key={t.name_fi}><strong lang="fi">{t.name_fi}</strong>{fi ? <>: <span lang="fi">«{fi}»</span></> : " про це не пише."}</li>)}</ul>
  );
}
function StatementKey({ part, at, own }: { part: ViewPart; at: number; own?: { first: ViewWho; second: ViewWho } }) {
  const s = part.statements[at]!;
  return (<>
    <p className="brief-q"><span className="twice-n">{at + 1}.</span> <span lang="fi">{s.fi}</span></p>
    <p><strong lang="fi">{whoFi(part, s.answer)}</strong>{own && <span className="muted"> · {own.first === s.answer ? "твоя відповідь правильна" : own.second === s.answer ? <>з другого погляду правильно, спершу: <span lang="fi">{whoFi(part, own.first)}</span></>
      : <>твоя відповідь: <span lang="fi">{whoFi(part, own.second)}</span></>}</span>}</p>
    <p><UkWithFi text={s.why_uk} /></p>
    <Quotes part={part} s={s} />
  </>);
}
/** A sentence with its small word, what is meant by it, and the own choice when it was another one. */
function ToneKey({ part, at, option }: { part: ViewPart; at: number; option?: number }) {
  const t = part.tones[at]!;
  return (<>
    <p lang="fi" className="key-sentence"><Highlighted text={t.sentence_fi} target={t.mark_fi} /></p>
    <p><strong>{t.options_uk[0]}</strong></p>
    {option !== undefined && option !== 0 && <p>Твоя відповідь: {t.options_uk[option]}</p>}
    <p className="muted"><Uk text={t.why_uk} /></p>
  </>);
}
const Word = ({ w }: { w: ViewWord }) => (<>
  <p className="discovery-rule"><strong lang="fi">{w.word_fi}</strong> — <Uk text={w.rule_uk} /></p>
  <p><span lang="fi">{w.example_fi}</span> <span className="muted">{w.example_uk}</span></p>
</>);
/** How the first misses came about in this run, each with what to do next time. */
function Findings({ session, set }: { session: ViewSession; set: ViewSet }) {
  const f = viewFindings(session, set);
  if (f.swapped + f.half + f.unsaid + f.unseen === 0) return null;
  return (
    <div data-testid="views-findings">
      <h2>На що звернути увагу</h2>
      <ul className="skill-lines">
        {f.swapped > 0 && <li>Думку одного автора приписано іншому (тверджень: {f.swapped}). Перш ніж відповідати, скажи собі одним реченням, чого хоче кожен.</li>}
        {f.half > 0 && <li>Так думають обоє, а позначено одного (тверджень: {f.half}). Знайшовши думку в першому тексті, перевір і другий: автори сперечаються, та в чомусь і сходяться.</li>}
        {f.unsaid > 0 && <li>Цього не каже ніхто, хоч воно й схоже на правду (тверджень: {f.unsaid}). Перш ніж обрати когось, знайди речення, де саме це й сказано.</li>}
        {f.unseen > 0 && <li>Думка в тексті є, але сказана іншими словами (тверджень: {f.unseen}). Шукай не слово, а зміст.</li>}
      </ul>
    </div>
  );
}

/** «Дві думки про одне»: the sets, or one of them open. */
export function ViewsScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: ViewSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: ViewSet; mode: ViewMode | null } | null>(() => {
    const set = viewSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `views:${open.set.id}` : "list");
  const drafts = viewDrafts.read();
  const unfinished = new Set(viewSets.filter(s => restoreViewDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: ViewSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...viewSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <ViewsRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <ViewsReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: ViewSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: два нові тексти";
    if (st.state === "waiting") return `нові тексти — ${whenUk(st.opens, today)} · перечитати`;
    const o = viewOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · через тиждень: ${o.who.first} з ${o.who.of}, маленькі слова ${o.tone.right} з ${o.tone.of}` : "пройдено"} · перечитати`;
  };
  return (
    <section className="panel" data-accent="reading" aria-labelledby="views-list-title">
      <Eyebrow accent="reading">Підготовка до YKI · читання</Eyebrow>
      <h1 id="views-list-title">Дві думки про одне</h1>
      <p>Двоє людей відповідають на те саме питання. Ти читаєш обох і вирішуєш, хто що думає: один, другий, обоє чи ніхто. Потім дивишся на маленькі слова, у яких прихований тон: сумнів, іронія, поступка. Наприкінці пишеш власну відповідь фінською, а через тиждень читаєш двох інших авторів.</p>
      <p>Навіщо: за опублікованими критеріями YKI на рівні 4 той, хто читає, бачить, як пов'язане сказане в тексті, і робить висновки. Деякі відтінки тону на цьому рівні ще можуть лишатися неясними, тому маленькі слова тут пояснено.</p>
      <TrustNote many of={viewSets}>Автори й історії вигадані. Рівня застосунок не визначає.</TrustNote>
      <ul className="choices" aria-label="Набори">
        {sets.map(s => { const st = statusOf(s).state; return (
          <li key={s.id}><button type="button" className="choice" data-opens={`views:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span>{s.title_uk}</span>
            <span className="choice-uk" lang="fi">{viewPart(s, st === "due" ? "check" : "discover").question_fi}</span>
            <small>{s.level} · ≈{viewAbout(viewPart(s, st === "due" ? "check" : "discover"))} слів · {note(s)}</small>
          </button></li>
        ); })}
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its two runs and after them: the texts met with their keys; those of the check only once they were answered. */
function ViewsReread({ set, state, onExit, exitLabel = "До списку" }: { set: ViewSet; state: LearnerState; onExit: () => void; exitLabel?: string | undefined }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = viewOutcomes(set.id, state.attempts), over = checkSeen(status);
  return (
    <section className="panel" data-accent="reading" aria-labelledby="views-read-title">
      <p className="eyebrow">Підготовка до YKI · дві думки про одне</p>
      <h1 id="views-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Два нові тексти — {whenUk(status.opens, localDate())}. Їх тут не показано.</p>}
      <h2>Маленькі слова</h2>
      <ul className="skill-lines">{set.words.map(w => <li key={w.word_fi}><Word w={w} /></li>)}</ul>
      {[{ part: set.first, out: o.run, id: "views-r1" }, ...(over ? [{ part: set.delayed_check, out: o.check, id: "views-r2" }] : [])].map(({ part, out, id }) => (
        <div key={id}>
          <h2 lang="fi">{part.question_fi}</h2>
          {out && <p>{resultUk(out, id === "views-r2")}</p>}
          <TextsAfter part={part} id={id} />
          <h3>Хто так думає</h3>
          <ol className="call-script">{part.statements.map((s, i) => <li key={s.fi}><StatementKey part={part} at={i} /></li>)}</ol>
          <h3>Що насправді сказано</h3>
          <ul className="skill-lines">{part.tones.map((t, i) => <li key={t.sentence_fi}><ToneKey part={part} at={i} /></li>)}</ul>
          <h3>Можлива відповідь</h3>
          <p lang="fi" className="reading-text">{part.own.model_fi}</p>
        </div>
      ))}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** One run. In `preview` (reviewer) nothing is persisted; a learner's run is saved at its end. */
export function ViewsRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: ViewSet; mode: ViewMode; preview: boolean; onExit: () => void; exitLabel?: string | undefined; saving?: R08Saving }) {
  const learner = !preview && !!saving, part = viewPart(set, mode), check = mode === "check";
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreViewDraft(viewDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<ViewSession>(() => kept?.session ?? createViews(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<ViewEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<ViewInput>(() => kept?.draft.input ?? emptyViewInput(part));
  const [missing, setMissing] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null), textTitle = useRef<HTMLHeadingElement>(null), questionsTitle = useRef<HTMLHeadingElement>(null);
  const { phase } = session, reading = phase === "read" || phase === "look", at = viewToneAt(session), tone = part.tones[at];
  const asked = phase === "look" ? viewMissed(session, set) : part.statements.map((_, i) => i);
  const result = viewResult(session, set);

  useLayoutEffect(() => { startStep(heading.current); }, [phase, at]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = viewDraft(set, mode, reviews, events, input);
      if (d) viewDrafts.write(set.id, d); else viewDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  function act(ev: ViewEvent) {
    const next = advanceViews(session, set, ev), again = next.phase === "look" ? viewMissed(next, set) : [];
    setError(null); setMissing([]); setSession(next); setEvents(e => [...e, ev]);
    // The second look starts with the missed ones open; the others stay as they were answered.
    setInput(x => ({ who: next.phase === "look" ? next.first!.map((a, i) => again.includes(i) ? null : a) : x.who, option: null, text: x.text }));
  }
  function answer(e: FormEvent) {
    e.preventDefault();
    const open = asked.filter(i => input.who[i] === null);
    if (open.length > 0) {
      setMissing(open); setError(`Без відповіді: ${nums(open)}.`);
      document.getElementById(`kk-${open[0]! + 1}`)?.focus();
      return;
    }
    act({ type: phase === "read" ? "READ" : "LOOK", answers: input.who as ViewWho[] });
  }
  /** The last step: a learner's run is saved first and shown as saved only after an exact readback. */
  async function finish() {
    const ev: ViewEvent = { type: "CONTINUE" }, over = advanceViews(session, set, ev);
    if (!learner) { setSession(over); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeViews(snapshot.state, over, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(over); setEvents(e => [...e, ev]); setSaveState("saved");
      try { viewDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твій текст лишається на цьому екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }

  const title = { read: part.question_uk, look: "Подивись ще раз", keys: check ? "Відповіді" : "Хто що думає", tone: `Маленьке слово ${at + 1} з ${part.tones.length}`, toned: session.tones[at] === 0 ? "Так, саме це" : "Тут інше значення", own: "А що думаєш ти?", compare: "Порівняй дві відповіді", done: "Готово" }[phase];
  const problem = error && <p className="feedback error" role="alert">{error}</p>;
  const next = (label: string) => <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>{label}</button></div>;

  return (
    <section className="panel views" data-accent="reading" data-layout={reading ? "split" : undefined} aria-labelledby="views-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">Підготовка до YKI · {check ? "перевірка через тиждень" : "дві думки про одне"}</p>
      <h1 id="views-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={set.id} answered={phase === "done"} />
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого місця.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {reading && (<>
        {phase === "read" ? <p>Прочитай обидва тексти. {check ? "Правильні відповіді побачиш після маленьких слів." : "Поки відповідаєш, до текстів можна повертатися скільки завгодно. Пояснення слів відкриються після відповідей."}</p>
          : <p>Правильно {result.who.first} з {result.who.of}. До решти показано, що пише про це кожен. Правильної відповіді ще не видно: вирішуй за цими реченнями.</p>}
        <div className="split">
          <div className="split-source"><p className="prompt" lang="fi">{part.question_fi}</p><TwoTexts part={part} first={textTitle} /></div>
          <div className="split-task" data-pane="questions">
            <form onSubmit={answer} noValidate>
              <h2 ref={questionsTitle} tabIndex={-1}>Хто так думає?</h2>
              <p className="muted">Думки тут сказано іншими словами, ніж у текстах. Якоїсь із них може не бути в жодному. <span lang="fi">Molemmat</span> — обоє, <span lang="fi">ei kumpikaan</span> — ніхто з двох.</p>
              <ol className="call-script twice-items">
                {asked.map(i => { const s = part.statements[i]!; return (
                  <li key={s.fi}>
                    <fieldset className="choices-set call-did">
                      <legend><span className="twice-n">{i + 1}.</span> <span lang="fi">{s.fi}</span></legend>
                      {phase === "look" && <div className="views-look"><Quotes part={part} s={s} /><p className="muted">Твоя перша відповідь: <span lang="fi">{whoFi(part, session.first![i]!)}</span></p></div>}
                      {VIEW_WHO.map((w, k) => <label key={w} className="radio"><input id={k === 0 ? `kk-${i + 1}` : undefined} type="radio" name={`kk-${i + 1}`} checked={input.who[i] === w}
                        onChange={() => { setMissing(m => m.filter(x => x !== i)); setInput(x => ({ ...x, who: x.who.map((v, n) => n === i ? w : v) })); }} /> <span lang="fi">{whoFi(part, w)}</span></label>)}
                      {missing.includes(i) && <p className="twice-missing">Потрібна відповідь.</p>}
                    </fieldset>
                  </li>); })}
              </ol>
              {problem}
              <div className="actions"><button type="submit" className="btn">{phase === "look" ? "Показати відповіді" : check ? "Далі" : "Перевірити"}</button></div>
            </form>
          </div>
          <PaneJump text={textTitle} questions={questionsTitle} answered={asked.filter(i => input.who[i] !== null).length} of={asked.length} />
        </div>
      </>)}

      {phase === "keys" && (<>
        <p className="feedback" role="status">{check ? resultUk(result, true) : `З першого разу правильно ${result.who.first} з ${result.who.of}${result.who.second > result.who.first ? `, після другого погляду — ${result.who.second}` : ""}.`}</p>
        <ol className="call-script">{part.statements.map((s, i) => <li key={s.fi}><StatementKey part={part} at={i} own={{ first: session.first![i]!, second: (session.second ?? session.first)![i]! }} /></li>)}</ol>
        <Findings session={session} set={set} />
        {check && <><h2>Маленькі слова</h2><ul className="skill-lines">{part.tones.map((t, i) => <li key={t.sentence_fi}><ToneKey part={part} at={i} option={session.tones[i]!} /></li>)}</ul></>}
        <details className="why"><summary>Обидва тексти з поясненими словами</summary><TextsAfter part={part} id="views-k" /></details>
        {next(check ? "Далі: твоя думка" : "Далі: маленькі слова")}
      </>)}

      {phase === "tone" && tone && (
        <form onSubmit={e => { e.preventDefault(); if (input.option === null) setError("Вибери одну відповідь. Не знаєш точно — вибери ту, яка здається ближчою."); else act({ type: "TONE", option: input.option }); }} noValidate>
          {at === 0 && <p>Одне слово може змінити все речення. Виділене слово показує, як до сказаного ставиться автор.</p>}
          <p><span lang="fi">{viewWriter(part, tone.sentence_fi)!.name_fi}</span> пише:</p>
          <p className="prompt" lang="fi" data-testid="views-tone"><Highlighted text={tone.sentence_fi} target={tone.mark_fi} /></p>
          <details className="why" key={at}><summary>Увесь абзац</summary><p lang="fi" className="reading-text">{viewWriter(part, tone.sentence_fi)!.paragraphs_fi.find(p => p.includes(tone.sentence_fi))!.join(" ")}</p></details>
          <fieldset className="choices-set"><legend>Що насправді каже автор?</legend>
            {viewOptions(set, mode, at).map(o => <label key={o.index} className="radio"><input type="radio" name={`kk-tone-${at}`} checked={input.option === o.index} onChange={() => { setError(null); setInput(x => ({ ...x, option: o.index })); }} /> <span>{o.text_uk}</span></label>)}
          </fieldset>
          {problem}
          <div className="actions"><button type="submit" className="btn">{check ? "Далі" : "Перевірити"}</button></div>
        </form>
      )}

      {phase === "toned" && (<>
        <div className="feedback" role="status"><ToneKey part={part} at={at} option={session.tones[at]!} /></div>
        <h2>Запам'ятай слово</h2>
        <Word w={set.words[at]!} />
        {next(session.tones.length < part.tones.length ? "Далі: наступне слово" : "Далі: твоя думка")}
      </>)}

      {phase === "own" && (
        <form onSubmit={e => { e.preventDefault(); if (!/[\p{L}\p{N}]/u.test(input.text)) setError("Спершу напиши свою відповідь."); else act({ type: "OWN", text: input.text }); }} noValidate>
          <p className="prompt" lang="fi" data-testid="views-own">{part.own.task_fi}</p>
          <details className="why"><summary>Завдання українською</summary><p>{part.own.task_uk}</p></details>
          <p>Пиши своїми словами. Ці питання допоможуть:</p>
          <ul>{CHECKS.map(c => <li key={c}>{c}</li>)}</ul>
          <label className="field" htmlFor="views-text">Твоя відповідь фінською</label>
          <textarea id="views-text" className="answer" lang="fi" rows={7} maxLength={2000} value={input.text} onChange={e => { const text = e.target.value; setInput(x => ({ ...x, text })); }} />
          <FinnishLetters target="views-text" />
          <details className="why"><summary>Обидва тексти</summary><TwoTexts part={part} /></details>
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі: порівняти</button></div>
        </form>
      )}

      {phase === "compare" && (<>
        <h2>Твоя відповідь</h2><OwnText fi={session.text!} />
        <h2>Можлива відповідь</h2>
        <p lang="fi" className="reading-text" data-testid="views-model">{part.own.model_fi}</p>
        <h2>На що глянути у своїй відповіді</h2>
        <ul>{CHECKS.map(c => <li key={c}>{c}</li>)}</ul>
        <p className="muted">Твоя думка може бути зовсім іншою. Застосунок тексту не оцінює.</p>
        {problem}
        <div className="actions"><button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish()}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
      </>)}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="views-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>{resultUk(result, check)}</p>
          {learner && !check && savedDue && <p>{cap(whenUk(savedDue, localDate()))} — двоє інших авторів, інше питання і ті самі маленькі слова.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
        </div>
        <OwnTextLook id="views-look" texts={[session.text!]} />
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний набір</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
    </section>
  );
}
