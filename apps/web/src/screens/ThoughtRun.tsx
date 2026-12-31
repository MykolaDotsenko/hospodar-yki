import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceThought, completeThought, createThought, discoveryModeNow, checkSeen, discoveryStatus, emptyThoughtInput, localDate, longText, restoreThoughtDraft, THOUGHT_KINDS, thoughtByKind, thoughtDraft, thoughtMarks, thoughtMissed, thoughtMoves,
  thoughtOutcomes, thoughtPart, thoughtResult, thoughtText,
  type LearnerState, type ThoughtEvent, type ThoughtInput, type ThoughtKind, type ThoughtMode, type ThoughtResult, type ThoughtSession, type ThoughtSet, type ThoughtText } from "@hospodar/domain";
import { THOUGHT_KIND, thoughtAbout, thoughtSets } from "../content/thoughtLine.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { thoughtDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { whenUk } from "../ui/formatUk.ts";
import { LongTextView } from "../ui/LongTextView.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { PaneJump } from "../ui/PaneJump.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { GlossBox, useWordGlosses } from "../ui/WordGlosses.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { cap, OwnText } from "./taskRun.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";
import { rowLabel } from "../content/taskLabels.ts";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const nums = (xs: readonly number[]) => xs.map(i => i + 1).join(", ");
const answersUk = (r: ThoughtResult, check = false) => `${check ? "Правильно" : "З першого разу правильно"} ${r.first} з ${r.of}${r.second > r.first ? `, після другого погляду — ${r.second}` : ""}.`;
const resultUk = (r: ThoughtResult, check = false) => `${answersUk(r, check)}${r.map ? ` Абзаци: ${r.map.right} з ${r.map.of}.` : ""}`;
const OWN_FI = "Kerro omin sanoin, mitä kirjoittaja haluaa sanoa ja miten hän perustelee sen. Mitä mieltä sinä olet?";
const OWN_UK = "Розкажи своїми словами, що хоче сказати автор і чим він це обґрунтовує. А що думаєш ти?";

/** The text with everything the run has explained: the lines the answers rest on and the meanings of words. */
function TextAfter({ text, id }: { text: ThoughtText; id: string }) {
  const print = thoughtText(text), glosses = useWordGlosses(longText(print), text.glosses);
  return <><LongTextView text={print} glosses={glosses} marks={thoughtMarks(text)} numbered id={id} /><GlossBox g={glosses} draft={false} /></>;
}
function QuestionKey({ part, at, own }: { part: ThoughtText; at: number; own?: { first: number; second: number } }) {
  const q = part.questions[at]!, k = q.correct_index;
  return (<>
    <p className="muted">{at + 1} · {THOUGHT_KIND[q.kind].name}</p>
    <p className="brief-q" lang="fi">{q.fi}</p>
    <p><strong lang="fi">{q.options_fi[k]}</strong>{own && <span className="muted"> · {own.first === k ? "твоя відповідь правильна" : own.second === k ? <>з другого погляду правильно, спершу: <span lang="fi">{q.options_fi[own.first]}</span></>
      : <>твоя відповідь: <span lang="fi">{q.options_fi[own.second]}</span></>}</span>}</p>
    <p><UkWithFi text={q.why_uk} /></p>
    <p>У тексті: <span lang="fi">«{q.evidence_fi}»</span></p>
  </>);
}
/** What each paragraph does, with the words that show it. */
function MoveKeys({ set, own }: { set: ThoughtSet; own?: readonly number[] | null }) {
  const { moves, extra_move_uk } = set.first;
  return (
    <ol className="thought-moves" data-testid="thought-moves">
      {moves.map((m, i) => (
        <li key={m.uk}><span className="para-n">{i + 1}</span>
          <div>
            <p><strong>{m.uk}</strong></p>
            <p className="muted"><span lang="fi">«{m.cue_fi}»</span> — <UkWithFi text={m.shows_uk} /></p>
            {own && own[i] !== i && <p>Твій вибір: {(moves[own[i]!]?.uk ?? extra_move_uk).toLowerCase()}</p>}
          </div></li>))}
    </ol>
  );
}
/** The kinds missed at first in this run, each with what to do next time. */
const Findings = ({ missed }: { missed: readonly ThoughtKind[] }) => missed.length === 0 ? null : (
  <div data-testid="thought-findings">
    <h2>На що звернути увагу</h2>
    <ul className="skill-lines">{missed.map(k => <li key={k}><strong>{cap(THOUGHT_KIND[k].name)}.</strong> <UkWithFi text={THOUGHT_KIND[k].advice} /></li>)}</ul>
  </div>
);

/** «Хід думки»: the sets, or one of them open. */
export function ThoughtScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: ThoughtSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: ThoughtSet; mode: ThoughtMode | null } | null>(() => {
    const set = thoughtSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `thought:${open.set.id}` : "list");
  const drafts = thoughtDrafts.read();
  const unfinished = new Set(thoughtSets.filter(s => restoreThoughtDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: ThoughtSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...thoughtSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <ThoughtRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <ThoughtReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: ThoughtSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: новий текст";
    if (st.state === "waiting") return `новий текст — ${whenUk(st.opens, today)} · перечитати`;
    const o = thoughtOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · через тиждень: ${o.first} з ${o.of}` : "пройдено"} · перечитати`;
  };
  const by = thoughtByKind(snapshot.state.attempts);
  return (
    <section className="panel" data-accent="reading" aria-labelledby="thought-list-title">
      <Eyebrow accent="reading">Підготовка до YKI · читання</Eyebrow>
      <h1 id="thought-list-title">Хід думки</h1>
      <p>Автор погоджується, заперечує, розповідає історію, жартує. Ти простежуєш, куди він веде: відповідаєш на п'ять питань, визначаєш, що робить кожен абзац, і вирішуєш, чи все зрозуміло правильно з першого разу. Наприкінці переказуєш думку автора й додаєш свою. Через тиждень — інший текст.</p>
      <p>Навіщо: за опублікованими критеріями YKI на рівні 4 той, хто читає, бачить, як пов'язане сказане в тексті, і робить висновки. Тому тут питають не про окремі слова й числа, а про думку.</p>
      <TrustNote many of={thoughtSets}>Автори й історії вигадані. Рівня застосунок не визначає.</TrustNote>
      {by.texts >= 2 && (
        <div data-testid="thought-kinds">
          <h2>Перші відповіді за видами питань</h2>
          <ul className="skill-lines">{THOUGHT_KINDS.map(k => <li key={k}>{cap(THOUGHT_KIND[k].name)} — {by.right[k]} з {by.texts}</li>)}</ul>
          <p className="muted">Це підрахунок за останні тексти ({by.texts}), а не оцінка рівня.</p>
        </div>
      )}
      <h2>Тексти</h2>
      <ul className="choices" aria-label="Тексти">
        {sets.map(s => { const st = statusOf(s).state, part = thoughtPart(s, st === "due" ? "check" : "discover"); return (
          <li key={s.id}><button type="button" className="choice" data-opens={`thought:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span lang="fi">{part.title_fi}</span>
            <span className="choice-uk">{part.scene_uk}</span>
            <small>{rowLabel(s.id)} · ≈{thoughtAbout(part)} слів · {note(s)}</small>
          </button></li>
        ); })}
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its two runs and after them: the texts met with their keys; the check's only once it was answered. */
function ThoughtReread({ set, state, onExit, exitLabel = "До списку" }: { set: ThoughtSet; state: LearnerState; onExit: () => void; exitLabel?: string | undefined }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = thoughtOutcomes(set.id, state.attempts), over = checkSeen(status);
  const Keys = ({ part }: { part: ThoughtText }) => <><h3>Питання</h3><ol className="call-script">{part.questions.map((q, i) => <li key={q.fi}><QuestionKey part={part} at={i} /></li>)}</ol></>;
  return (
    <section className="panel thought" data-accent="reading" aria-labelledby="thought-read-title">
      <p className="eyebrow">Підготовка до YKI · хід думки</p>
      <h1 id="thought-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Новий текст — {whenUk(status.opens, localDate())}. Його тут не показано.</p>}
      {o.run && <p>{resultUk(o.run)}</p>}
      <TextAfter text={set.first} id="thought-r1" />
      <h3>Що робить кожен абзац</h3>
      <MoveKeys set={set} />
      <Keys part={set.first} />
      <h3>Можлива відповідь</h3>
      <p lang="fi" className="reading-text">{set.first.own.model_fi}</p>
      {over && <>{o.check && <p>{answersUk(o.check, true)}</p>}<TextAfter text={set.delayed_check} id="thought-r2" /><Keys part={set.delayed_check} /></>}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** One run. In `preview` (reviewer) nothing is persisted; a learner's run is saved at its end. */
export function ThoughtRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: ThoughtSet; mode: ThoughtMode; preview: boolean; onExit: () => void; exitLabel?: string | undefined; saving?: R08Saving }) {
  const learner = !preview && !!saving, part = thoughtPart(set, mode), check = mode === "check", { moves } = set.first;
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreThoughtDraft(thoughtDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<ThoughtSession>(() => kept?.session ?? createThought(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<ThoughtEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<ThoughtInput>(() => kept?.draft.input ?? emptyThoughtInput(set));
  const [missing, setMissing] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null), textTitle = useRef<HTMLHeadingElement>(null), questionsTitle = useRef<HTMLHeadingElement>(null);
  const { phase } = session, asking = phase === "read" || phase === "look", split = asking || phase === "map";
  const asked = phase === "look" ? thoughtMissed(session, set) : part.questions.map((_, i) => i);
  const result = thoughtResult(session, set), placed = input.places.filter(p => p !== null).length;

  useLayoutEffect(() => { startStep(heading.current); }, [phase]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = thoughtDraft(set, mode, reviews, events, input);
      if (d) thoughtDrafts.write(set.id, d); else thoughtDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  function commitEvents(over: ThoughtSession, ev: ThoughtEvent) { setSession(over); setEvents(e => [...e, ev]); }
  function act(ev: ThoughtEvent) {
    const next = advanceThought(session, set, ev), again = next.phase === "look" ? thoughtMissed(next, set) : [];
    // The last step of the check has nothing to write, so its keys lead straight to the saving.
    setError(null); setMissing([]); commitEvents(next, ev);
    // The second look starts with the missed ones open; the others stay as they were answered.
    if (next.phase === "look") setInput(x => ({ ...x, answers: next.first!.map((a, i) => again.includes(i) ? null : a) }));
  }
  function answer(e: FormEvent) {
    e.preventDefault();
    const open = asked.filter(i => input.answers[i] === null);
    if (open.length > 0) { setMissing(open); setError(`Без відповіді: ${nums(open)}.`); document.getElementById(`ak-${open[0]! + 1}`)?.focus(); return; }
    act({ type: phase === "read" ? "READ" : "LOOK", answers: input.answers as number[] });
  }
  function place(move: number, paragraph: number | null) {
    setError(null);
    setInput(x => ({ ...x, places: x.places.map((m, i) => i === paragraph ? move : m === move ? null : m) }));
  }
  function mapDone(e: FormEvent) {
    e.preventDefault();
    const open = input.places.flatMap((m, i) => m === null ? [i] : []);
    if (open.length > 0) { setError(`Немає опису для абзаців: ${nums(open)}.`); document.getElementById(`ak-move-${thoughtMoves(set).find(m => !input.places.includes(m.index))!.index}`)?.focus(); return; }
    act({ type: "MAP", places: input.places as number[] });
  }
  /** The last step: a learner's run is saved first and shown as saved only after an exact readback. */
  async function finish() {
    const ev: ThoughtEvent = { type: "CONTINUE" }, over = advanceThought(session, set, ev);
    if (!learner) { setSession(over); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeThought(snapshot.state, over, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); commitEvents(over, ev); setSaveState("saved");
      try { thoughtDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твої відповіді лишаються на цьому екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }

  const title = { read: "Прочитай і відповідай", map: "Що робить кожен абзац?", look: "Подивись ще раз", keys: "Відповіді", own: "Думка автора і твоя", compare: "Порівняй дві відповіді", done: "Готово" }[phase];
  const problem = error && <p className="feedback error" role="alert">{error}</p>;
  const last = <button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish()}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button>;

  return (
    <section className="panel views thought" data-accent="reading" data-layout={split ? "split" : undefined} aria-labelledby="thought-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">Підготовка до YKI · {check ? "перевірка через тиждень" : "хід думки"}</p>
      <h1 id="thought-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={set.id} answered={phase === "done"} />
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого місця.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {split && (<>
        {phase === "read" ? <p>{part.scene_uk}. До тексту можна повертатися скільки завгодно. Пояснення слів і правильні відповіді — після {check ? "останньої відповіді" : "двох кроків"}.</p>
          : phase === "map" ? <p>Твої відповіді записано, їх поки не оцінено. Тепер подивись на текст інакше: не про що кожен абзац, а навіщо він тут. Потім зможеш переглянути відповіді.</p>
          : <p>{answersUk(result)} До решти питань повернися з цією схемою тексту. Правильної відповіді ще не видно.</p>}
        <div className="split">
          <div className="split-source"><LongTextView text={thoughtText(part)} titleRef={textTitle} numbered={!check} id="thought-text" /></div>
          <div className="split-task" data-pane="questions">
            {phase === "map" ? (
              <form onSubmit={mapDone} noValidate>
                <h2 ref={questionsTitle} tabIndex={-1}>Знайди абзац для кожного опису</h2>
                <p className="muted">Один опис зайвий: лиши його без номера.</p>
                <ul className="thought-map">
                  {thoughtMoves(set).map(m => { const at = input.places.indexOf(m.index); return (
                    <li key={m.index}>
                      <label htmlFor={`ak-move-${m.index}`}>{m.text_uk}</label>
                      <select id={`ak-move-${m.index}`} value={at < 0 ? "" : at} onChange={e => place(m.index, e.target.value === "" ? null : Number(e.target.value))}>
                        <option value="">без номера</option>
                        {moves.map((_, i) => <option key={i} value={i}>абзац {i + 1}</option>)}
                      </select>
                    </li>); })}
                </ul>
                {problem}
                <div className="actions"><button type="submit" className="btn">Далі</button></div>
              </form>
            ) : (
              <form onSubmit={answer} noValidate>
                {phase === "look" && <><h2>Що робить кожен абзац</h2><p className="muted">Правильно {result.map!.right} з {result.map!.of}.</p><MoveKeys set={set} own={session.map} /></>}
                <h2 ref={questionsTitle} tabIndex={-1}>{phase === "look" ? "Питання, до яких варто повернутися" : "Питання"}</h2>
                <ol className="call-script twice-items">
                  {asked.map(i => { const q = part.questions[i]!; return (
                    <li key={q.fi}>
                      <fieldset className="choices-set">
                        <legend><span className="twice-n">{i + 1}.</span> <span lang="fi">{q.fi}</span></legend>
                        {phase === "look" && <p className="muted">Твоя перша відповідь: <span lang="fi">{q.options_fi[session.first![i]!]}</span></p>}
                        {q.options_fi.map((o, k) => <label key={o} className="radio"><input id={k === 0 ? `ak-${i + 1}` : undefined} type="radio" name={`ak-${i + 1}`} checked={input.answers[i] === k}
                          onChange={() => { setMissing(m => m.filter(x => x !== i)); setInput(x => ({ ...x, answers: x.answers.map((v, n) => n === i ? k : v) })); }} /> <span lang="fi">{o}</span></label>)}
                        {missing.includes(i) && <p className="twice-missing">Потрібна відповідь.</p>}
                      </fieldset>
                    </li>); })}
                </ol>
                {problem}
                <div className="actions"><button type="submit" className="btn">{phase === "look" || check ? "Показати відповіді" : "Далі: абзаци"}</button></div>
              </form>
            )}
          </div>
          <PaneJump key={phase} there={phase === "map" ? "До описів · розставлено" : undefined} text={textTitle} questions={questionsTitle} answered={phase === "map" ? placed : asked.filter(i => input.answers[i] !== null).length} of={phase === "map" ? moves.length : asked.length} />
        </div>
      </>)}

      {phase === "keys" && (<>
        <p className="feedback" role="status">{answersUk(result, check)}</p>
        <ol className="call-script">{part.questions.map((q, i) => <li key={q.fi}><QuestionKey part={part} at={i} own={{ first: session.first![i]!, second: (session.second ?? session.first)![i]! }} /></li>)}</ol>
        <Findings missed={result.missed} />
        {!check && !session.second && <><h2>Що робить кожен абзац</h2><p>Правильно {result.map!.right} з {result.map!.of}.</p><MoveKeys set={set} own={session.map} /></>}
        <details className="why"><summary>Текст із позначеними місцями й поясненими словами</summary><TextAfter text={part} id="thought-k" /></details>
        {check && problem}
        <div className="actions">{check ? last : <button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: своїми словами</button>}</div>
      </>)}

      {phase === "own" && (
        <form onSubmit={e => { e.preventDefault(); if (!/[\p{L}\p{N}]/u.test(input.text)) setError("Спершу напиши свою відповідь."); else act({ type: "OWN", text: input.text }); }} noValidate>
          <p className="prompt" lang="fi" data-testid="thought-own">{OWN_FI}</p>
          <details className="why"><summary>Завдання українською</summary><p>{OWN_UK}</p></details>
          <p>Досить трьох-чотирьох речень. Не переписуй із тексту: скажи те саме інакше.</p>
          <label className="field" htmlFor="thought-text-own">Твоя відповідь фінською</label>
          <textarea id="thought-text-own" className="answer" lang="fi" rows={7} maxLength={2000} value={input.text} onChange={e => { const text = e.target.value; setInput(x => ({ ...x, text })); }} />
          <FinnishLetters target="thought-text-own" />
          <details className="why"><summary>Текст</summary><LongTextView text={thoughtText(part)} id="thought-o" /></details>
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі: порівняти</button></div>
        </form>
      )}

      {phase === "compare" && (<>
        <h2>Твоя відповідь</h2><OwnText fi={session.text!} />
        <h2>Чи є в ній</h2>
        <ul data-testid="thought-need">{set.first.own.need_uk.map(n => <li key={n}>{n}</li>)}</ul>
        <h2>Можлива відповідь</h2>
        <p lang="fi" className="reading-text" data-testid="thought-model">{set.first.own.model_fi}</p>
        <p className="muted">Твоя думка може бути зовсім іншою. Застосунок тексту не оцінює.</p>
        {problem}
        <div className="actions">{last}</div>
      </>)}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="thought-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>{resultUk(result, check)}</p>
          {learner && !check && savedDue && <p>{cap(whenUk(savedDue, localDate()))} — інший текст із такими самими видами питань, уже без схеми.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
        </div>
        {session.text && <OwnTextLook id="thought-look" texts={[session.text]} />}
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний текст</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
    </section>
  );
}
