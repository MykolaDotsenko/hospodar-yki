import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceExamTask, completeExamTask, createExamTask, discoveryModeNow, discoveryStatus, examTaskDraft, examTaskOf, examTaskOutcomes, examTaskResult, latestAnswer, localDate, ownSentences, restoreExamTaskDraft, taskPoints,
  type ClinicTaskKind, type ExamTask, type ExamTaskEvent, type ExamTaskInput, type ExamTaskMode, type ExamTaskPhase, type ExamTaskResult, type ExamTaskSession, type ExamTaskSet, type LearnerState } from "@hospodar/domain";
import { TASK_KINDS, writingTasks } from "../content/examTasks.ts";
import { places } from "../content/places.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { taskDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { whenUk } from "../ui/formatUk.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OwnTextCues } from "../ui/OwnTextCues.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import type { R08Saving } from "./R08MissionScreen.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const EMPTY: ExamTaskInput = { marked: [], to: null, text: "", at: [], reasons: [], take: null };
const clinicKind = (s: ExamTaskSet): ClinicTaskKind => s.kind === "formal" || s.kind === "opinion" ? s.kind : "message";
const cap = (s: string) => s.replace(/^./u, c => c.toLocaleUpperCase("uk"));
const words = (s: string) => s.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)?.length ?? 0;
/** What was found in the task has a key; what stands in the own text is the learner's own mark: two results, said apart. */
function Result({ r }: { r: ExamTaskResult }) {
  return (<>
    <p>У завданні знайдено {r.read.found} з {r.read.of} прохань{r.read.extra > 0 ? `, зайвих позначок: ${r.read.extra}` : ""}. Кому й яким тоном: {r.read.to ? "правильно" : "неправильно"}.</p>
    <p>У твоєму тексті, за твоєю позначкою: {r.covered.first} з {r.covered.of}{r.covered.last > r.covered.first ? `, після доповнення ${r.covered.last} з ${r.covered.of}` : ""}.</p>
  </>);
}

/** The task as the exam gives it: the instruction, then the letter it comes with. */
function TaskText({ task }: { task: ExamTask }) {
  const say = (letter: boolean) => task.parts.filter(p => !!p.letter === letter).map(p => p.fi).join(" "), letter = say(true);
  return (
    <div className="task-text" lang="fi" data-testid="task-text">
      <p>{say(false)}</p>
      {letter && <blockquote><p>{letter}</p></blockquote>}
    </div>
  );
}
const TaskAgain = ({ task }: { task: ExamTask }) => <details className="why"><summary>Завдання</summary><TaskText task={task} /></details>;
/** What each place of the task asks for, and for whom the text is; with `read`, beside what the learner had marked. */
function Key({ task, read }: { task: ExamTask; read?: ExamTaskSession["read"] }) {
  const extra = (read?.marked ?? []).filter(i => !task.parts[i]!.point_uk && !task.parts[i]!.neutral), right = read?.to === task.to.answer;
  return (<>
    <ol className="task-key">
      {taskPoints(task).map(p => (
        <li key={p.fi}>
          <p lang="fi">{p.fi}</p>
          <p><strong>{cap(p.uk)}</strong>{read && <span className="muted"> · {read.marked.includes(p.part) ? "знайдено" : "пропущено"}</span>}</p>
        </li>
      ))}
    </ol>
    {extra.length > 0 && <>
      <h2>Тут нічого не просять</h2>
      <p>Це лише ситуація, відповідати на неї не треба.</p>
      <ul className="skill-lines">{extra.map(i => <li key={i} lang="fi">{task.parts[i]!.fi}</li>)}</ul>
    </>}
    <h2>Кому й яким тоном</h2>
    <p>{read && !right && <>Твій вибір: {task.to.options_uk[read.to]}. Правильно: </>}<strong>{read && !right ? task.to.options_uk[task.to.answer] : cap(task.to.options_uk[task.to.answer]!)}</strong>. <UkWithFi text={task.to.why_uk} /></p>
    <h2>Слова завдання</h2>
    <ul className="skill-lines">{task.words.map(w => <li key={w.fi}><strong lang="fi">{w.fi}</strong> — <UkWithFi text={w.uk} /></li>)}</ul>
  </>);
}
const Text = ({ fi }: { fi: string }) => <p lang="fi" className="own-answer-text">{fi}</p>;

/** «Від завдання до тексту»: the tasks by kind of text, or one of them open. */
export function TaskTextScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: ExamTaskSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: ExamTaskSet; mode: ExamTaskMode | null } | null>(() => {
    const set = writingTasks.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `tasktext:${open.set.id}` : "list");
  const drafts = taskDrafts.read();
  const unfinished = new Set(writingTasks.filter(s => restoreExamTaskDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: ExamTaskSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = [...writingTasks].sort((a, b) => rank(a) - rank(b)).find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <TaskTextRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <TaskTextReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: ExamTaskSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "ще не пройдено";
    if (st.state === "due") return "сьогодні: нове завдання";
    if (st.state === "waiting") return `нове завдання — ${whenUk(st.opens, today)} · переглянути ще раз`;
    const o = examTaskOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · у другому завданні зроблено ${o.covered.last} з ${o.covered.of}` : "пройдено"} · переглянути ще раз`;
  };
  return (
    <section className="panel" data-accent="writing" aria-labelledby="tt-list-title">
      <Eyebrow accent="writing">Навчання · письмо</Eyebrow>
      <h1 id="tt-list-title">Від завдання до тексту</h1>
      <p>Знаходиш у завданні все, що просять, пишеш, а потім показуєш це у своєму тексті. Далі порівнюєш слабший і сильніший текст і виправляєш свій.</p>
      <p>Навіщо: у завданні YKI часто кілька прохань, і бали втрачають тоді, коли виконано не всі.</p>
      <TrustNote many of={writingTasks}>Твій текст ніхто не оцінює: ти сам(а) позначаєш, що в ньому є.</TrustNote>
      {TASK_KINDS.map(k => {
        const of = writingTasks.filter(s => s.kind === k.kind).sort((a, b) => rank(a) - rank(b));
        return of.length === 0 ? null : (
          <div key={k.kind}>
            <h2 id={`tt-${k.kind}`}>{k.title_uk}</h2>
            <ul className="choices" aria-labelledby={`tt-${k.kind}`}>
              {of.map(s => (
                <li key={s.id}><button type="button" className="choice" data-opens={`tasktext:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
                  <span>{s.title_uk}</span>
                  <span className="choice-uk">{places.find(p => p.id === s.place)?.title_uk}</span>
                  <small>{s.level} · {note(s)}</small>
                </button></li>
              ))}
            </ul>
          </div>
        );
      })}
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its two tasks and after them; the second task only once it was done. */
function TaskTextReread({ set, state, onExit, exitLabel = "До списку" }: { set: ExamTaskSet; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = examTaskOutcomes(set.id, state.attempts);
  const part = (task: ExamTask, r: ExamTaskResult | null) => <>{r && <Result r={r} />}<TaskText task={task} /><Key task={task} /><h2>Можливий текст</h2><Text fi={task.model_fi} /></>;
  return (
    <section className="panel" aria-labelledby="tt-read-title">
      <p className="eyebrow">Навчання · від завдання до тексту</p>
      <h1 id="tt-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      {status.state === "waiting" && <p className="feedback" role="status">Нове завдання такого виду — {whenUk(status.opens, localDate())}.</p>}
      {part(set.task, o.run)}
      {status.state === "done" && <><h2>Друге завдання: {set.delayed_check.task.title_uk}</h2>{part(set.delayed_check.task, o.check)}</>}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** One run. In `preview` (reviewer) nothing is persisted; a learner's run is saved at its end. */
export function TaskTextRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: ExamTaskSet; mode: ExamTaskMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreExamTaskDraft(taskDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<ExamTaskSession>(() => kept?.session ?? createExamTask(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<ExamTaskEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<ExamTaskInput>(() => kept?.draft.input ?? EMPTY);
  const [pick, setPick] = useState<number | null>(null);                    // the look at one point, before «Далі»
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null);
  const task = examTaskOf(set, session.mode), points = taskPoints(task), check = session.mode === "check", phase = session.phase;
  // the points still to be shown: all of them at first, after an addition only what was missing
  const asked = points.map((_, i) => i).filter(i => !session.added || session.cover![i] === -1), step = asked.findIndex(i => (input.at[i] ?? null) === null);
  useLayoutEffect(() => { heading.current?.focus(); }, [phase, step]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = examTaskDraft(set, session.mode, reviews, events, input);
      if (d) taskDrafts.write(set.id, d); else taskDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  /** What the next step starts with: a text to go on with is already in its field. */
  const start = (s: ExamTaskSession): ExamTaskInput => ({ ...EMPTY, text: s.phase === "add" || s.phase === "again" ? latestAnswer(s).text : "", at: s.phase === "cover" ? points.map(() => null) : [] });
  function act(ev: ExamTaskEvent) {
    const next = advanceExamTask(session, set, ev);
    setError(null); setPick(null); setSession(next); setEvents(e => [...e, ev]); setInput(start(next));
  }
  /** The last step of a run: a learner's run is saved first and shown as saved only after an exact readback. */
  async function finish(ev: ExamTaskEvent) {
    const done = advanceExamTask(session, set, ev);
    if (!learner) { setSession(done); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeExamTask(snapshot.state, done, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(x => [...x, ev]); setInput(EMPTY); setSaveState("saved");
      try { taskDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твій текст залишився на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const toggle = (key: "marked" | "reasons", i: number) => setInput(x => ({ ...x, [key]: x[key].includes(i) ? x[key].filter(v => v !== i) : [...x[key], i] }));
  const submit = (go: () => string | void) => (e: FormEvent) => { e.preventDefault(); const problem = go(); if (problem) setError(problem); };
  const submitRead = submit(() => {
    if (input.marked.length === 0) return "Познач хоча б одне місце, де щось просять.";
    if (input.to === null) return "Познач, кому ти пишеш.";
    act({ type: "READ", marked: input.marked, to: input.to });
  });
  const submitText = submit(() => {
    if (!input.text.trim()) return "Спершу напиши текст.";
    act({ type: "ANSWER", text: input.text });
  });
  const submitCover = submit(() => {
    if (pick === null) return "Познач речення або «У тексті цього немає».";
    const at = points.map((_, i) => i === asked[step] ? pick : input.at[i] ?? null);
    if (step === asked.length - 1) act({ type: "COVER", at: at.map(x => x ?? 0) });
    else { setInput(x => ({ ...x, at })); setPick(null); setError(null); }
  });
  const submitAdd = submit(() => {
    if (input.text.trim() === session.own!.text) return "Текст ще не змінено. Допиши, чого бракує, або залиш так.";
    act({ type: "ADD", text: input.text });
  });
  const submitWeak = submit(() => {
    if (input.reasons.length !== 2) return "Обери дві причини.";
    act({ type: "WEAK", reasons: input.reasons });
  });
  const submitTake = submit(() => {
    if (input.take === null) return "Обери одне, що візьмеш для себе.";
    act({ type: "TAKE", which: input.take });
  });
  const submitAgain = submit(() => {
    const text = input.text.trim();
    void finish(!text || text === latestAnswer(session).text ? { type: "SKIP" } : { type: "AGAIN", text });
  });

  const TITLE: Record<ExamTaskPhase, string> = { read: "Що просять у завданні?", key: "Що просять у завданні", answer: task.title_uk, cover: `Покажи у своєму тексті: ${step + 1} з ${asked.length}`, add: "Чогось іще немає",
    weak: "Слабший текст", strong: "Сильніший текст", again: "Твій текст ще раз", model: "Звір із завданням", done: "Готово" };
  const problem = error && <p className="feedback error" role="alert">{error}</p>;
  const field = (id: string, label: string, rows = 10) => (<>
    <label className="field" htmlFor={id}>{label}</label>
    <textarea id={id} className="answer" lang="fi" rows={rows} maxLength={4000} value={input.text} onChange={e => setInput(x => ({ ...x, text: e.target.value }))} />
    <FinnishLetters target={id} />
    <p className="muted">Слів: {words(input.text)}.</p>
  </>);
  const mark = (i: number) => <label key={i} className="radio"><input type="checkbox" checked={input.marked.includes(i)} onChange={() => toggle("marked", i)} /> <span lang="fi">{task.parts[i]!.fi}</span></label>;
  const at = (letter: boolean) => task.parts.flatMap((p, i) => !!p.letter === letter ? [i] : []);
  const saveLabel = (label: string) => saveState === "saving" ? "Зберігаю…" : label;
  const taken = session.take === null ? null : set.compare.take[session.take]!;
  const result = phase === "done" || phase === "model" ? examTaskResult(session, set) : null;

  return (
    <section className="panel" aria-labelledby="tt-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">Навчання · від завдання до тексту</p>
      <h1 id="tt-title" ref={heading} tabIndex={-1}>{TITLE[phase]}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого місця.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {phase === "read" && (
        <form onSubmit={submitRead} noValidate>
          <p>Познач кожне місце, яке каже, що має бути у твоєму тексті. Решта — лише ситуація.{check ? " Перевірка буде після твого тексту." : ""}</p>
          <fieldset className="choices-set task-marks"><legend>Завдання</legend>{at(false).map(mark)}</fieldset>
          {at(true).length > 0 && <fieldset className="choices-set task-marks"><legend>Лист, який прийшов</legend>{at(true).map(mark)}</fieldset>}
          <fieldset className="choices-set"><legend>Кому ти пишеш і яким тоном?</legend>
            {task.to.options_uk.map((o, i) => <label key={o} className="radio"><input type="radio" name="tt-to" checked={input.to === i} onChange={() => setInput(x => ({ ...x, to: i }))} /> <span>{cap(o)}</span></label>)}
          </fieldset>
          {problem}
          <div className="actions"><button type="submit" className="btn">{check ? "Далі: писати" : "Перевірити"}</button></div>
        </form>
      )}

      {phase === "key" && (<>
        <Key task={task} read={session.read} />
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: писати</button></div>
      </>)}

      {phase === "answer" && (
        <form onSubmit={submitText} noValidate>
          <TaskText task={task} />
          <p className="muted">Списку прохань тут немає: на іспиті його теж не буде. Приклад, який побачиш пізніше, має приблизно {Math.round(words(task.model_fi) / 10) * 10} слів.</p>
          {field("tt-text", "Твій текст фінською")}
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі: показати в тексті</button></div>
        </form>
      )}

      {phase === "cover" && step >= 0 && (
        <form onSubmit={submitCover} noValidate>
          <fieldset className="choices-set"><legend>Просили: {points[asked[step]!]!.uk}. Яке твоє речення це робить?</legend>
            {ownSentences(latestAnswer(session).text).map((s, i) => <label key={i} className="radio"><input type="radio" name="tt-at" checked={pick === i} onChange={() => setPick(i)} /> <span lang="fi">{s}</span></label>)}
            <label className="radio"><input type="radio" name="tt-at" checked={pick === -1} onChange={() => setPick(-1)} /> <span>У тексті цього немає</span></label>
          </fieldset>
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі</button></div>
        </form>
      )}

      {phase === "add" && (
        <form onSubmit={submitAdd} noValidate>
          <p>Цього просили, а в тексті ще немає:</p>
          <ul className="skill-lines">{points.map((p, i) => session.cover![i] === -1 ? <li key={p.fi}><strong>{cap(p.uk)}</strong><p lang="fi">{p.fi}</p></li> : null)}</ul>
          {field("tt-add", "Допиши у свій текст")}
          {problem}
          <div className="actions">
            <button type="submit" className="btn">Далі: показати в тексті</button>
            <button type="button" className="btn secondary" onClick={() => act({ type: "SKIP" })}>Залишити так</button>
          </div>
        </form>
      )}

      {phase === "weak" && (
        <form onSubmit={submitWeak} noValidate>
          <p>Це інший текст на те саме завдання. Помилок у словах і закінченнях тут немає, але текст слабкий.</p>
          <TaskAgain task={task} />
          <Text fi={set.compare.weaker_fi} />
          <fieldset className="choices-set"><legend>Чому він слабкий? Обери дві причини.</legend>
            {set.compare.reasons.map((r, i) => <label key={r.uk} className="radio"><input type="checkbox" checked={input.reasons.includes(i)} onChange={() => toggle("reasons", i)} /> <span><UkWithFi text={r.uk} /></span></label>)}
          </fieldset>
          {problem}
          <div className="actions"><button type="submit" className="btn">Перевірити</button></div>
        </form>
      )}

      {phase === "strong" && (
        <form onSubmit={submitTake} noValidate>
          <h2>Чому попередній текст слабкий</h2>
          <ul className="skill-lines">
            {[...set.compare.reasons.entries()].sort((a, b) => Number(b[1].right) - Number(a[1].right)).map(([i, r]) => (
              <li key={r.uk}><strong>{r.right ? "Слабке місце" : "Не проблема"}:</strong> <UkWithFi text={r.uk} />{session.weak!.includes(i) && <span className="muted"> · твій вибір</span>}<p className="muted"><UkWithFi text={r.why_uk} /></p></li>
            ))}
          </ul>
          <h2>Текст, у якому зроблено все</h2>
          <Text fi={task.model_fi} />
          <fieldset className="choices-set"><legend>Що візьмеш звідси у свій текст?</legend>
            {set.compare.take.map((k, i) => <label key={k.fi} className="radio"><input type="radio" name="tt-take" checked={input.take === i} onChange={() => setInput(x => ({ ...x, take: i }))} /> <span><span lang="fi">{k.fi}</span><span className="task-take-uk"><UkWithFi text={k.uk} /></span></span></label>)}
          </fieldset>
          <p className="muted">Обидва тексти написано для цієї вправи. Це не зразки рівнів YKI.</p>
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі: мій текст ще раз</button></div>
        </form>
      )}

      {phase === "again" && (<>
        <p>Перечитай свій текст і зміни, що хочеш. Перший варіант теж збережеться.</p>
        {taken && <p>Ти береш: <strong lang="fi">{taken.fi}</strong> <span className="muted">— <UkWithFi text={taken.uk} /></span></p>}
        <OwnTextCues draft={latestAnswer(session).text} kind={clinicKind(set)} now={input.text} />
        <form onSubmit={submitAgain} noValidate>
          <TaskAgain task={task} />
          {field("tt-again", "Твій текст")}
          {problem}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveLabel("Зберегти й завершити")}</button></div>
        </form>
      </>)}

      {phase === "model" && (<>
        <Result r={result!} />
        <TaskText task={task} />
        <Key task={task} read={session.read} />
        <h2>Твій текст</h2>
        <Text fi={latestAnswer(session).text} />
        <h2>Можливий текст</h2>
        <Text fi={task.model_fi} />
        {problem}
        <div className="actions"><button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish({ type: "CONTINUE" })}>{saveLabel("Завершити")}</button></div>
      </>)}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="tasktext-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <Result r={result!} />
          {learner && !check && savedDue && <p>{cap(whenUk(savedDue, localDate()))} — нове завдання такого виду, без підказок до твого тексту.</p>}
          {learner && check && <p>Цей набір завершено.</p>}
        </div>
        <h2>Твій текст</h2>
        <Text fi={(session.again ?? latestAnswer(session)).text} />
        {check && <OwnTextLook id="tt-look" texts={[latestAnswer(session).text]} />}
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступне завдання</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
    </section>
  );
}
