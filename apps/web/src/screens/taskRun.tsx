import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { advanceExamTask, completeExamTask, createExamTask, discoveryModeNow, checkSeen, discoveryStatus, examTaskDraft, examTaskOf, examTaskOutcomes, latestAnswer, localDate, reasonOrder, restoreExamTaskDraft, taskPoints,
  type ExamTask, type ExamTaskEvent, type ExamTaskInput, type ExamTaskMode, type ExamTaskResult, type ExamTaskSession, type ExamTaskSet, type LearnerState } from "@hospodar/domain";
import { places } from "../content/places.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { taskDrafts } from "../storage/practiceDrafts.ts";
import { whenUk } from "../ui/formatUk.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { againUk, AgainNote } from "../ui/checkAgain.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";

/**
 * What «Від завдання до тексту» (TaskTextRun) and «Від завдання до відповіді» (TaskSpeakRun) share (packages/domain/src/
 * examTasks.ts): the task as the exam gives it, its key, the list of the sets, and one run with its unfinished draft and its
 * save. Each of the two screens keeps only what is its own: writing or speaking, and how the own answer is looked at.
 */
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
export const EMPTY_TASK_INPUT: ExamTaskInput = { marked: [], to: null, text: "", at: [], reasons: [], take: null };
export const cap = (s: string) => s.replace(/^./u, c => c.toLocaleUpperCase("uk"));
export const wordsIn = (s: string) => s.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)?.length ?? 0;
export const OwnText = ({ fi }: { fi: string }) => <p lang="fi" className="own-answer-text">{fi}</p>;

/** What was found in the task has a key; what stands in the own answer is the learner's own mark: two results, said apart. */
export function TaskResult({ r, where }: { r: ExamTaskResult; where: string }) {
  return (<>
    <p>У завданні знайдено {r.read.found} з {r.read.of} прохань{r.read.extra > 0 ? `, зайвих позначок: ${r.read.extra}` : ""}. Кому й яким тоном: {r.read.to ? "правильно" : "неправильно"}.</p>
    <p>{where}, за твоєю позначкою: {r.covered.first} з {r.covered.of}{r.covered.last > r.covered.first ? `, після доповнення ${r.covered.last} з ${r.covered.of}` : ""}.</p>
  </>);
}

/** The task as the exam gives it: the instruction, then the letter it comes with, or what the other person says. */
export function TaskText({ task, said }: { task: Pick<ExamTask, "parts">; said?: boolean }) {
  const say = (letter: boolean) => task.parts.filter(p => !!p.letter === letter).map(p => p.fi).join(" "), letter = say(true);
  return (
    <div className="task-text" lang="fi" data-testid="task-text">
      <p>{say(false)}</p>
      {letter && said && <p lang="uk" className="task-said">Що каже співрозмовник:</p>}
      {letter && <blockquote><p>{letter}</p></blockquote>}
    </div>
  );
}
export const TaskAgain = ({ task, said }: { task: Pick<ExamTask, "parts">; said?: boolean }) => <details className="why"><summary>Завдання</summary><TaskText task={task} said={said} /></details>;
/** What each place of the task asks for, and for whom the answer is; with `read`, beside what the learner had marked. */
export function TaskKey({ task, read }: { task: ExamTask; read?: ExamTaskSession["read"] }) {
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
    <p>{read && !right && <>Твій вибір: <UkWithFi text={task.to.options_uk[read.to]} />. Правильно: </>}<strong><UkWithFi text={read && !right ? task.to.options_uk[task.to.answer] : cap(task.to.options_uk[task.to.answer]!)} /></strong>. <UkWithFi text={task.to.why_uk} /></p>
    <h2>Слова завдання</h2>
    <ul className="skill-lines">{task.words.map(w => <li key={w.fi}><strong lang="fi">{w.fi}</strong> — <UkWithFi text={w.uk} /></li>)}</ul>
  </>);
}

/** The first step of both: every place that asks for something, and for whom the answer is. */
export function TaskRead({ task, input, onMark, onTo, texts, problem, button, onSubmit }: {
  task: ExamTask; input: ExamTaskInput; onMark: (i: number) => void; onTo: (i: number) => void;
  texts: { lead: string; letter: string; to: string }; problem: ReactNode; button: string; onSubmit: (e: FormEvent) => void;
}) {
  const mark = (i: number) => <label key={i} className="radio"><input type="checkbox" checked={input.marked.includes(i)} onChange={() => onMark(i)} /> <span lang="fi">{task.parts[i]!.fi}</span></label>;
  const at = (letter: boolean) => task.parts.flatMap((p, i) => !!p.letter === letter ? [i] : []);
  return (
    <form onSubmit={onSubmit} noValidate>
      <p>{texts.lead}</p>
      <fieldset className="choices-set task-marks"><legend>Завдання</legend>{at(false).map(mark)}</fieldset>
      {at(true).length > 0 && <fieldset className="choices-set task-marks"><legend>{texts.letter}</legend>{at(true).map(mark)}</fieldset>}
      <fieldset className="choices-set"><legend>{texts.to}</legend>
        {task.to.options_uk.map((o, i) => <label key={o} className="radio"><input type="radio" name="tt-to" checked={input.to === i} onChange={() => onTo(i)} /> <span><UkWithFi text={cap(o)} /></span></label>)}
      </fieldset>
      {problem}
      <div className="actions"><button type="submit" className="btn">{button}</button></div>
    </form>
  );
}
/** The four possible reasons why the weaker answer is weak; two of them matter. Shown in an order of their own (`reasonOrder`), not the file's. */
export function WeakReasons({ set, input, legend, onToggle }: { set: ExamTaskSet; input: ExamTaskInput; legend: string; onToggle: (i: number) => void }) {
  return (
    <fieldset className="choices-set"><legend>{legend}</legend>
      {reasonOrder(set).map(i => <label key={i} className="radio"><input type="checkbox" checked={input.reasons.includes(i)} onChange={() => onToggle(i)} /> <span><UkWithFi text={set.compare.reasons[i]!.uk} /></span></label>)}
    </fieldset>
  );
}
export function WeakKey({ set, picked }: { set: ExamTaskSet; picked: readonly number[] }) {
  return (
    <ul className="skill-lines">
      {[...set.compare.reasons.entries()].sort((a, b) => Number(b[1].right) - Number(a[1].right)).map(([i, r]) => (
        <li key={r.uk}><strong>{r.right ? "Слабке місце" : "Не проблема"}:</strong> <UkWithFi text={r.uk} />{picked.includes(i) && <span className="muted"> · твій вибір</span>}<p className="muted"><UkWithFi text={r.why_uk} /></p></li>
      ))}
    </ul>
  );
}
export function TakeOne({ set, input, legend, onTake }: { set: ExamTaskSet; input: ExamTaskInput; legend: string; onTake: (i: number) => void }) {
  return (
    <fieldset className="choices-set"><legend>{legend}</legend>
      {set.compare.take.map((k, i) => <label key={k.fi} className="radio"><input type="radio" name="tt-take" checked={input.take === i} onChange={() => onTake(i)} /> <span><span lang="fi">{k.fi}</span><span className="task-take-uk"><UkWithFi text={k.uk} /></span></span></label>)}
    </fieldset>
  );
}

/** One run: its steps, its open fields, its unfinished draft, and the save at the end. In `preview` nothing is persisted. */
export function useTaskRun({ set, mode, preview, saving, stays }: { set: ExamTaskSet; mode: ExamTaskMode; preview: boolean; saving?: R08Saving; /** What is still on the screen when a save failed. */ stays: string }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreExamTaskDraft(taskDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<ExamTaskSession>(() => kept?.session ?? createExamTask(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<ExamTaskEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<ExamTaskInput>(() => kept?.draft.input ?? EMPTY_TASK_INPUT);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false);
  const task = examTaskOf(set, session.mode), points = taskPoints(task);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = examTaskDraft(set, session.mode, reviews, events, input);
      if (d) taskDrafts.write(set.id, d); else taskDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  /** What the next step starts with: a text to go on with is already in its field. */
  const start = (s: ExamTaskSession): ExamTaskInput => ({ ...EMPTY_TASK_INPUT, text: s.phase === "add" || s.phase === "again" ? latestAnswer(s).text : "", at: s.phase === "cover" ? points.map(() => null) : [] });
  function act(ev: ExamTaskEvent) {
    const next = advanceExamTask(session, set, ev);
    setError(null); setSession(next); setEvents(e => [...e, ev]); setInput(start(next));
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
      onSaved(verified); setSession(done); setEvents(x => [...x, ev]); setInput(EMPTY_TASK_INPUT); setSaveState("saved");
      try { taskDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). ${stays} ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const toggle = (key: "marked" | "reasons", i: number) => setInput(x => ({ ...x, [key]: x[key].includes(i) ? x[key].filter(v => v !== i) : [...x[key], i] }));
  const submit = (go: () => string | void) => (e: FormEvent) => { e.preventDefault(); const problem = go(); if (problem) setError(problem); };
  return { learner, kept, session, input, setInput, error, setError, draftError, saveState, savedDue, task, points, act, finish, toggle, submit };
}

/* ---------- the list of the sets, and a set between and after its two tasks ---------- */
export interface TaskCopy {
  view: "tasktext" | "taskspeak"; accent: "writing" | "speaking"; eyebrow: string; /** Above a set. */ crumb: string; title: string; intro: ReactNode; trust: string;
  kinds: readonly { kind: string; title_uk: string }[]; /** «Можливий текст» */ possible: string; where: string;
}
export type TaskRunProps = { set: ExamTaskSet; mode: ExamTaskMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving };
export function TaskScreen({ sets, copy, Run, Model, onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & {
  sets: readonly ExamTaskSet[]; copy: TaskCopy; Run: (p: TaskRunProps) => ReactNode; /** A possible answer, shown once the own one is there. */ Model: (p: { task: ExamTask }) => ReactNode;
  onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void };
}) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: ExamTaskSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: ExamTaskSet; mode: ExamTaskMode | null } | null>(() => {
    const set = sets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `${copy.view}:${open.set.id}` : "list");
  const drafts = taskDrafts.read();
  const unfinished = new Set(sets.filter(s => restoreExamTaskDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: ExamTaskSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = [...sets].sort((a, b) => rank(a) - rank(b)).find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <Run key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <TaskReread set={open.set} copy={copy} Model={Model} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: ExamTaskSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: нове завдання";
    if (st.state === "waiting") return `нове завдання — ${whenUk(st.opens, today)} · переглянути ще раз`;
    const o = examTaskOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · у другому завданні зроблено ${o.covered.last} з ${o.covered.of}` : "пройдено"} · переглянути ще раз`;
  };
  return (
    <section className="panel" data-accent={copy.accent} aria-labelledby="tt-list-title">
      <Eyebrow accent={copy.accent}>{copy.eyebrow}</Eyebrow>
      <h1 id="tt-list-title">{copy.title}</h1>
      {copy.intro}
      <TrustNote many of={sets}>{copy.trust}</TrustNote>
      {copy.kinds.map(k => {
        const of = sets.filter(s => s.kind === k.kind).sort((a, b) => rank(a) - rank(b));
        return of.length === 0 ? null : (
          <div key={k.kind}>
            <h2 id={`tt-${k.kind}`}>{k.title_uk}</h2>
            <ul className="choices" aria-labelledby={`tt-${k.kind}`}>
              {of.map(s => (
                <li key={s.id}><button type="button" className="choice" data-opens={`${copy.view}:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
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
function TaskReread({ set, copy, Model, state, onExit, exitLabel = "До списку" }: { set: ExamTaskSet; copy: TaskCopy; Model: (p: { task: ExamTask }) => ReactNode; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = examTaskOutcomes(set.id, state.attempts);
  const part = (task: ExamTask, r: ExamTaskResult | null) => <>{r && <TaskResult r={r} where={copy.where} />}<TaskText task={task} said={copy.view === "taskspeak"} /><TaskKey task={task} /><h2>{copy.possible}</h2><Model task={task} /></>;
  return (
    <section className="panel" aria-labelledby="tt-read-title">
      <p className="eyebrow">{copy.crumb}</p>
      <h1 id="tt-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Нове завдання такого виду — {whenUk(status.opens, localDate())}.</p>}
      {part(set.task, o.run)}
      {checkSeen(status) && <><h2>Друге завдання: {set.delayed_check.task.title_uk}</h2>{part(set.delayed_check.task, o.check)}</>}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}
