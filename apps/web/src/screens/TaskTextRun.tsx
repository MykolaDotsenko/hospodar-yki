import { useLayoutEffect, useRef, useState } from "react";
import { examTaskResult, latestAnswer, localDate, ownSentences, type ClinicTaskKind, type ExamTaskPhase, type ExamTaskSet } from "@hospodar/domain";
import { TASK_KINDS, writingTasks } from "../content/examTasks.ts";
import { CriteriaLook } from "../ui/CriteriaLook.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { whenUk } from "../ui/formatUk.ts";
import { OwnTextCues } from "../ui/OwnTextCues.tsx";
import { useEarlierReady } from "../ui/OwnRepeats.tsx";
import { useEarlyCheck } from "../ui/TextCheck.tsx";
import { WordsForText } from "../ui/WordsForText.tsx";
import { WordsInText } from "../ui/WordsInText.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { cap, OwnText, TakeOne, TaskAgain, TaskKey, TaskRead, TaskResult, TaskScreen, TaskText, useTaskRun, WeakKey, WeakReasons, wordsIn, type TaskCopy, type TaskRunProps } from "./taskRun.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck } from "../ui/checkAgain.tsx";

const clinicKind = (s: ExamTaskSet): ClinicTaskKind => s.kind === "formal" || s.kind === "opinion" ? s.kind : "message";
const COPY: TaskCopy = {
  view: "tasktext", accent: "writing", eyebrow: "Навчання · письмо", crumb: "Навчання · від завдання до тексту", title: "Від завдання до тексту", kinds: TASK_KINDS, possible: "Можливий текст", where: "У твоєму тексті",
  trust: "Твій текст ніхто не оцінює: ти сам(а) позначаєш, що в ньому є.",
  intro: <>
    <p>Знаходиш у завданні все, що просять, пишеш, а потім показуєш це у своєму тексті. Далі порівнюєш слабший і сильніший текст і виправляєш свій.</p>
    <p>Навіщо: у завданні YKI часто кілька прохань, і бали втрачають тоді, коли виконано не всі.</p>
    <p>Завдання B2.1 складніші: там важать іще й тон, доводи та погляд іншої людини.</p>
  </>,
};

/** «Від завдання до тексту»: the tasks by kind of text, or one of them open. */
export function TaskTextScreen(p: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  return <TaskScreen {...p} sets={writingTasks} copy={COPY} Run={TaskTextRun} Model={({ task }) => <OwnText fi={task.model_fi} />} />;
}

/** One run. In `preview` (reviewer) nothing is persisted; a learner's run is saved at its end. */
export function TaskTextRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: TaskRunProps) {
  const { learner, kept, session, input, setInput, error, setError, draftError, saveState, savedDue, task, points, act: go, finish, toggle, submit } = useTaskRun({ set, mode, preview, saving, stays: "Твій текст залишився на екрані." });
  const [pick, setPick] = useState<number | null>(null);                    // the look at one point, before «Далі»
  const heading = useRef<HTMLHeadingElement>(null), wordsShown = useRef(false);   // Finnish words of the own dictionary were open while writing
  const check = session.mode === "check", phase = session.phase;
  // the points still to be shown: all of them at first, after an addition only what was missing
  const asked = points.map((_, i) => i).filter(i => !session.added || session.cover![i] === -1), step = asked.findIndex(i => (input.at[i] ?? null) === null);
  useLayoutEffect(() => { startStep(heading.current); }, [phase, step]);
  useEarlyCheck(session.own && latestAnswer(session).text, input.text !== "");
  useEarlierReady(input.text !== "");
  const act: typeof go = ev => { setPick(null); go(ev); };

  const submitRead = submit(() => {
    if (input.marked.length === 0) return "Познач хоча б одне місце, де щось просять.";
    if (input.to === null) return "Познач, кому ти пишеш.";
    act({ type: "READ", marked: input.marked, to: input.to });
  });
  const submitText = submit(() => {
    if (!input.text.trim()) return "Спершу напиши текст.";
    act({ type: "ANSWER", text: input.text, ...(wordsShown.current ? { words: true } : {}) });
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
    <p className="muted">Слів: {wordsIn(input.text)}.</p>
  </>);
  const saveLabel = (label: string) => saveState === "saving" ? "Зберігаю…" : label;
  const taken = session.take === null ? null : set.compare.take[session.take]!;
  const result = phase === "done" || phase === "model" ? examTaskResult(session, set) : null;

  return (
    <section className="panel" aria-labelledby="tt-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">{COPY.crumb}</p>
      <h1 id="tt-title" ref={heading} tabIndex={-1}>{TITLE[phase]}</h1>
      <TaskKind id={set.id} />
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого місця.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {phase === "read" && (
        <TaskRead task={task} input={input} onMark={i => toggle("marked", i)} onTo={i => setInput(x => ({ ...x, to: i }))} problem={problem} onSubmit={submitRead} button={check ? "Далі: писати" : "Перевірити"}
          texts={{ lead: `Познач кожне місце, яке каже, що має бути у твоєму тексті. Решта — лише ситуація.${check ? " Перевірка буде після твого тексту." : ""}`, letter: "Лист, який прийшов", to: "Кому ти пишеш і яким тоном?" }} />
      )}

      {phase === "key" && (<>
        <TaskKey task={task} read={session.read} />
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: писати</button></div>
      </>)}

      {phase === "answer" && (
        <form onSubmit={submitText} noValidate>
          <TaskText task={task} />
          <p className="muted">Списку прохань тут немає: на іспиті його теж не буде. Приклад, який побачиш пізніше, має приблизно {Math.round(wordsIn(task.model_fi) / 10) * 10} слів.</p>
          {!check && <WordsForText place={set.place} onShown={() => { wordsShown.current = true; }} />}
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
          <p>Це інший текст на те саме завдання. {set.compare.complete ? "У ньому є все, що просили, і помилок у словах та закінченнях немає. І все ж він слабкий." : "Помилок у словах і закінченнях тут немає, але текст слабкий."}</p>
          <TaskAgain task={task} />
          <OwnText fi={set.compare.weaker_fi} />
          <WeakReasons set={set} input={input} legend="Чому він слабкий? Обери дві причини." onToggle={i => toggle("reasons", i)} />
          {problem}
          <div className="actions"><button type="submit" className="btn">Перевірити</button></div>
        </form>
      )}

      {phase === "strong" && (
        <form onSubmit={submitTake} noValidate>
          <h2>Чому попередній текст слабкий</h2>
          <WeakKey set={set} picked={session.weak!} />
          <h2>{set.compare.complete ? "Сильніший текст на те саме завдання" : "Текст, у якому зроблено все"}</h2>
          <OwnText fi={task.model_fi} />
          <TakeOne set={set} input={input} legend="Що візьмеш звідси у свій текст?" onTake={i => setInput(x => ({ ...x, take: i }))} />
          <p className="muted">Обидва тексти написано для цієї вправи. Це не зразки рівнів YKI.</p>
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі: мій текст ще раз</button></div>
        </form>
      )}

      {phase === "again" && (<>
        <p>Перечитай свій текст і зміни, що хочеш. Перший варіант теж збережеться.</p>
        {taken && <p>Ти береш: <strong lang="fi">{taken.fi}</strong> <span className="muted">— <UkWithFi text={taken.uk} /></span></p>}
        {set.compare.checks_uk && <div data-testid="own-checks">
          <h2>Запитай себе про свій текст</h2>
          <ul>{set.compare.checks_uk.map(c => <li key={c}><UkWithFi text={c} /></li>)}</ul>
        </div>}
        <OwnTextCues draft={latestAnswer(session).text} kind={clinicKind(set)} now={input.text} />
        <form onSubmit={submitAgain} noValidate>
          <TaskAgain task={task} />
          {field("tt-again", "Твій текст")}
          {problem}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveLabel("Зберегти й завершити")}</button></div>
        </form>
      </>)}

      {phase === "model" && (<>
        <TaskResult r={result!} where={COPY.where} />
        <TaskText task={task} />
        <TaskKey task={task} read={session.read} />
        <h2>Твій текст</h2>
        <OwnText fi={latestAnswer(session).text} />
        <h2>{COPY.possible}</h2>
        <OwnText fi={task.model_fi} />
        {problem}
        <div className="actions"><button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish({ type: "CONTINUE" })}>{saveLabel("Завершити")}</button></div>
      </>)}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="tasktext-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <TaskResult r={result!} where={COPY.where} />
          {learner && !check && savedDue && <p>{cap(whenUk(savedDue, localDate()))} — нове завдання такого виду, без підказок до твого тексту.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
        </div>
        <h2>Твій текст</h2>
        <OwnText fi={(session.again ?? latestAnswer(session)).text} />
        {check && <OwnTextLook id="tt-look" texts={[latestAnswer(session).text]} />}
        {!check && <WordsInText texts={[(session.again ?? latestAnswer(session)).text]} />}
        <CriteriaLook skill="writing" />
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступне завдання</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
    </section>
  );
}
