import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { examTaskResult, latestAnswer, localDate, PRACTICE_SPEAKING_WINDOWS as TIME, type ExamTask, type ExamTaskPhase, type OwnAnswer } from "@hospodar/domain";
import { SPEAKING_KINDS, speakingTasks, taskAnswerAudio } from "../content/speakingTasks.ts";
import { useCallTakes, type Take } from "../ui/callTakes.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { whenUk } from "../ui/formatUk.ts";
import { Icon } from "../ui/icons.tsx";
import { OwnTextCues } from "../ui/OwnTextCues.tsx";
import { OWN_TAKE_CONSENT_UK } from "../ui/OwnTake.tsx";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { cap, OwnText, TakeOne, TaskAgain, TaskKey, TaskRead, TaskResult, TaskScreen, TaskText, useTaskRun, WeakKey, WeakReasons, type TaskCopy, type TaskRunProps } from "./taskRun.tsx";

/** An own take is cut off after three minutes: long enough for any of these answers. */
const TAKE_MAX_MS = 180_000;
/** The takes of one run: the first answer, the one with what was missing, and the one after the stronger answer. */
const FIRST = 0, ADDED = 1, AGAIN = 2;
const COPY: TaskCopy = {
  view: "taskspeak", accent: "speaking", eyebrow: "Навчання · говоріння", crumb: "Навчання · від завдання до відповіді", title: "Від завдання до відповіді", kinds: SPEAKING_KINDS, possible: "Можлива відповідь", where: "У твоїй відповіді",
  trust: "Програма не розпізнає і не оцінює мовлення: ти сам(а) позначаєш, що є у твоїй відповіді.",
  intro: <>
    <p>Знаходиш у завданні все, що просять, відповідаєш уголос, слухаєш себе й позначаєш, що вдалося сказати. Далі порівнюєш слабшу й сильнішу відповідь і говориш ще раз.</p>
    <p>Навіщо: в одній ситуації YKI можуть просити кілька дій. У дослідженні відповідей 2011 року одна з причин невдач така: виконано лише одну з них.</p>
  </>,
};
const Voice = () => <p className="muted">Озвучує один синтетичний голос; на слух записи ніхто не перевіряв.</p>;
/** A possible answer: heard and read, only once the own answer is there. */
function Model({ task }: { task: ExamTask }) {
  return (<>
    <TaskAudio context="learn-after" src={taskAnswerAudio(task).src} label={`Можлива відповідь: ${task.title_uk}`} hint="Текст відповіді — нижче." />
    <OwnText fi={task.model_fi} />
  </>);
}
/** One own answer: written, or heard back, or said without a recording. */
function Own({ answer, take, label }: { answer: OwnAnswer; take: Take | undefined; label: string }) {
  if (answer.text) return <OwnText fi={answer.text} />;
  return take ? <audio controls preload="none" src={take.url} aria-label={label} /> : <p className="muted">Запису немає. Пригадай, що було сказано.</p>;
}

/** «Від завдання до відповіді»: the situations by what has to be done in them, or one of them open. */
export function TaskSpeakScreen(p: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  return <TaskScreen {...p} sets={speakingTasks} copy={COPY} Run={TaskSpeakRun} Model={Model} />;
}

/**
 * Preparing, then speaking: started by the learner; with practice windows each part ends by itself, as on a computer. The
 * microphone is asked for before the time runs, and only after the consent tick; without it the answer is simply said.
 */
function SpeakTurn({ own, turn, timed, consent, start, onSaid, onRun, aside }: { own: ReturnType<typeof useCallTakes>; turn: number; timed: boolean; consent: boolean; start: string; onSaid: () => void; /** While it runs, only the task and this stand on the screen. */ onRun: (runs: boolean) => void; /** Other ways on, while nothing runs. */ aside?: ReactNode }) {
  const [stage, setStage] = useState<"still" | "asking" | "prep" | "speaking">("still");
  const [left, setLeft] = useState<number | null>(null);
  const now = useRef<HTMLParagraphElement>(null), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // the choices above are gone while it runs: on a phone the task would otherwise slide out of view
  useLayoutEffect(() => {
    if (stage !== "prep" && stage !== "speaking") return;
    const line = now.current!, box = line.closest("section")!;
    line.focus({ preventScroll: true });
    if (box.getBoundingClientRect().top < 0 || line.getBoundingClientRect().bottom > window.innerHeight) box.scrollIntoView({ block: "start" });
  }, [stage]);
  useEffect(() => {
    if (!timed || (stage !== "prep" && stage !== "speaking")) { setLeft(null); return; }
    const seconds = stage === "prep" ? TIME.prepSeconds : TIME.responseSeconds, until = Date.now() + seconds * 1000;
    setLeft(seconds);
    const id = window.setInterval(() => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 250);
    return () => window.clearInterval(id);
  }, [stage, timed]);
  const speak = () => { setLeft(null); setStage("speaking"); onRun(true); own.begin(turn); };
  const said = () => { setStage("still"); onRun(false); own.close(); onSaid(); };
  useEffect(() => { if (left !== 0) return; if (stage === "prep") speak(); else if (stage === "speaking") said(); }, [left]);
  async function begin() {
    if (stage !== "still") return;
    setStage("asking");
    if (consent && own.mic !== "on") await own.open();
    if (!alive.current) return;
    if (timed) { setStage("prep"); onRun(true); } else speak();
  }
  if (stage === "still" || stage === "asking")
    return <div className="actions"><button type="button" className="btn" disabled={stage === "asking"} onClick={() => void begin()}><Icon name="speaking" /> {timed ? "Почати підготовку" : start}</button>{aside}</div>;
  return (<>
    {own.mic === "denied" && <p className="feedback warn" role="alert">Мікрофон недоступний або доступ не дозволено. Відповідай уголос без запису.</p>}
    <p role="status" ref={now} tabIndex={-1} className="call-now" data-line={stage === "speaking" ? "mine" : "partner"}>{stage === "prep" ? "Підготовка: подумай, що скажеш" : own.recording ? "Говори. Іде запис" : "Говори"}
      {left !== null && <span className="call-left" aria-hidden="true">{left} с</span>}</p>
    <div className="actions">{stage === "prep"
      ? <button type="button" className="btn secondary" onClick={speak}>Говорити зараз</button>
      : <button type="button" className="btn" onClick={said}><Icon name="stop" /> Готово</button>}</div>
  </>);
}

/** One run. In `preview` (reviewer) nothing is persisted; a learner's run is saved at its end, the voice never is. */
export function TaskSpeakRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: TaskRunProps) {
  const { learner, kept, session, input, setInput, error, draftError, saveState, savedDue, task, points, act, finish, toggle, submit } = useTaskRun({ set, mode, preview, saving, stays: "Твоя відповідь залишилася на екрані." });
  const own = useCallTakes(TAKE_MAX_MS);
  const [chosen, setChosen] = useState<"aloud" | "written">(() => input.text ? "written" : "aloud");
  const [timed, setTimed] = useState(false);
  const [consent, setConsent] = useState(false);
  const [running, setRunning] = useState(false);                              // preparing or speaking right now
  const [repeated, setRepeated] = useState(false);                            // the last answer has been said once more, not saved yet
  const heading = useRef<HTMLHeadingElement>(null);
  const check = session.mode === "check", phase = session.phase, written = session.own ? !session.own.aloud : chosen === "written";
  useLayoutEffect(() => { heading.current?.focus(); }, [phase, repeated]);
  const last = session.own && latestAnswer(session), lastTake = own.takes[session.added ? ADDED : FIRST];

  const submitRead = submit(() => {
    if (input.marked.length === 0) return "Познач хоча б одне місце, де щось просять.";
    if (input.to === null) return "Познач, кому ти говориш.";
    act({ type: "READ", marked: input.marked, to: input.to });
  });
  const submitText = submit(() => {
    if (!input.text.trim()) return "Спершу напиши відповідь.";
    act({ type: "ANSWER", text: input.text });
  });
  // «є / немає» for every point that is still to be looked at: all of them at first, after an addition only what was missing
  const asked = points.map((_, i) => i).filter(i => !session.added || session.cover![i] === -1);
  const submitCover = submit(() => {
    if (asked.some(i => (input.at[i] ?? null) === null)) return "Познач кожен пункт: є чи немає.";
    act({ type: "COVER", at: points.map((_, i) => input.at[i] ?? 0) });
  });
  const submitAdd = submit(() => {
    if (input.text.trim() === session.own!.text) return "Відповідь ще не змінено. Допиши, чого бракує, або залиш так.";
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
    void finish(!text || text === last!.text ? { type: "SKIP" } : { type: "AGAIN", text });
  });

  const TITLE: Record<ExamTaskPhase, string> = { read: "Що просять у завданні?", key: "Що просять у завданні", answer: task.title_uk, cover: "Що є у твоїй відповіді?", add: "Чогось іще немає",
    weak: "Слабша відповідь", strong: "Сильніша відповідь", again: repeated ? "Послухай, що змінилося" : "Твоя відповідь ще раз", model: "Звір із завданням", done: "Готово" };
  const problem = error && <p className="feedback error" role="alert">{error}</p>;
  const field = (id: string, label: string) => (<>
    <label className="field" htmlFor={id}>{label}</label>
    <textarea id={id} className="answer" lang="fi" rows={8} maxLength={4000} value={input.text} onChange={e => setInput(x => ({ ...x, text: e.target.value }))} />
    <FinnishLetters target={id} />
  </>);
  const saveLabel = (label: string) => saveState === "saving" ? "Зберігаю…" : label;
  const taken = session.take === null ? null : set.compare.take[session.take]!;
  const result = phase === "done" || phase === "model" ? examTaskResult(session, set) : null;
  const seconds = Math.round(taskAnswerAudio(task).seconds / 5) * 5;
  const consentBox = own.supported && <label className="radio"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> <span>{OWN_TAKE_CONSENT_UK}</span></label>;

  return (
    <section className="panel" aria-labelledby="tt-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">{COPY.crumb}</p>
      <h1 id="tt-title" ref={heading} tabIndex={-1}>{TITLE[phase]}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого місця. Записи голосу не зберігаються.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {phase === "read" && (
        <TaskRead task={task} input={input} onMark={i => toggle("marked", i)} onTo={i => setInput(x => ({ ...x, to: i }))} problem={problem} onSubmit={submitRead} button={check ? "Далі: відповідати" : "Перевірити"}
          texts={{ lead: `Познач кожне місце, яке каже, що треба сказати. Решта — лише ситуація.${check ? " Перевірка буде після твоєї відповіді." : ""}`, letter: "Що каже співрозмовник", to: "Кому ти говориш і яким тоном?" }} />
      )}

      {phase === "key" && (<>
        <TaskKey task={task} read={session.read} />
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: відповідати</button></div>
      </>)}

      {phase === "answer" && (<>
        <TaskText task={task} said />
        {!running && <p className="muted">Списку прохань тут немає: на іспиті його теж не буде. Приклад, який почуєш пізніше, триває приблизно {seconds} секунд.</p>}
        {!running && <fieldset className="choices-set"><legend>Як відповідати</legend>
          <label className="radio"><input type="radio" name="ts-way" checked={!written} onChange={() => setChosen("aloud")} /> <span>Уголос, як на іспиті</span></label>
          <label className="radio"><input type="radio" name="ts-way" checked={written} onChange={() => setChosen("written")} /> <span>Письмово</span></label>
        </fieldset>}
        {written ? (
          <form onSubmit={submitText} noValidate>
            {field("ts-text", "Твоя відповідь фінською")}
            {problem}
            <div className="actions"><button type="submit" className="btn">Далі: перевірити себе</button></div>
          </form>
        ) : (<>
          {!running && <label className="radio"><input type="checkbox" checked={timed} onChange={e => setTimed(e.target.checked)} /> <span>Обмежити час: {TIME.prepSeconds} секунд на підготовку, {TIME.responseSeconds} — на відповідь. Це навчальний час, не час іспиту.</span></label>}
          {!running && consentBox}
          <SpeakTurn key="first" own={own} turn={FIRST} timed={timed} consent={consent} start="Почати відповідь" onRun={setRunning} onSaid={() => act({ type: "ANSWER", aloud: true })} />
        </>)}
      </>)}

      {phase === "cover" && (
        <form onSubmit={submitCover} noValidate>
          <p>{written ? "Перечитай" : "Послухай"} себе й познач, що з потрібного у відповіді є.</p>
          <Own answer={last!} take={lastTake} label="Твоя відповідь" />
          <div className="own-rows">
            {asked.map(i => (
              <div key={i} className="own-row" role="radiogroup" aria-labelledby={`ts-p${i}`}>
                <strong id={`ts-p${i}`}>{cap(points[i]!.uk)}</strong>
                <span className="own-pair">{([[0, "Є"], [-1, "Немає"]] as const).map(([v, name]) => (
                  <label key={name} className="radio"><input type="radio" name={`ts-p${i}`} checked={input.at[i] === v} onChange={() => setInput(x => ({ ...x, at: points.map((_, k) => k === i ? v : x.at[k] ?? null) }))} /> <span>{name}</span></label>
                ))}</span>
              </div>
            ))}
          </div>
          <TaskAgain task={task} said />
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі</button></div>
        </form>
      )}

      {phase === "add" && (<>
        <p>Цього просили, а у відповіді ще немає:</p>
        <ul className="skill-lines">{points.map((p, i) => session.cover![i] === -1 ? <li key={p.fi}><strong>{cap(p.uk)}</strong><p lang="fi">{p.fi}</p></li> : null)}</ul>
        {written ? (
          <form onSubmit={submitAdd} noValidate>
            {field("ts-add", "Допиши у свою відповідь")}
            {problem}
            <div className="actions">
              <button type="submit" className="btn">Далі: перевірити себе</button>
              <button type="button" className="btn secondary" onClick={() => act({ type: "SKIP" })}>Залишити так</button>
            </div>
          </form>
        ) : (<>
          <p>Скажи відповідь ще раз, тепер із цим.</p>
          <TaskAgain task={task} said />
          <SpeakTurn key="add" own={own} turn={ADDED} timed={false} consent={consent} start="Сказати ще раз" onRun={setRunning} onSaid={() => act({ type: "ADD", aloud: true })}
            aside={<button type="button" className="btn secondary" onClick={() => act({ type: "SKIP" })}>Залишити так</button>} />
        </>)}
      </>)}

      {phase === "weak" && (
        <form onSubmit={submitWeak} noValidate>
          <p>Це інша відповідь на те саме завдання. Помилок у словах і закінченнях тут немає, але відповідь слабка.</p>
          <TaskAgain task={task} said />
          <OwnText fi={set.compare.weaker_fi} />
          <WeakReasons set={set} input={input} legend="Чому вона слабка? Обери дві причини." onToggle={i => toggle("reasons", i)} />
          {problem}
          <div className="actions"><button type="submit" className="btn">Перевірити</button></div>
        </form>
      )}

      {phase === "strong" && (
        <form onSubmit={submitTake} noValidate>
          <h2>Чому попередня відповідь слабка</h2>
          <WeakKey set={set} picked={session.weak!} />
          <h2>Відповідь, у якій зроблено все</h2>
          <Model task={task} />
          <TakeOne set={set} input={input} legend="Що візьмеш звідси у свою відповідь?" onTake={i => setInput(x => ({ ...x, take: i }))} />
          <p className="muted">Обидві відповіді написано для цієї вправи. Це не зразки рівнів YKI.</p>
          <Voice />
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі: моя відповідь ще раз</button></div>
        </form>
      )}

      {phase === "again" && !repeated && (<>
        <p>{written ? "Перечитай свою відповідь і зміни, що хочеш." : "Скажи все ще раз, не читаючи з екрана."}</p>
        {taken && <p>Ти береш: <strong lang="fi">{taken.fi}</strong> <span className="muted">— <UkWithFi text={taken.uk} /></span></p>}
        {written ? (<>
          <OwnTextCues draft={last!.text} kind="message" now={input.text} />
          <form onSubmit={submitAgain} noValidate>
            <TaskAgain task={task} said />
            {field("ts-again", "Твоя відповідь")}
            {problem}
            <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveLabel("Зберегти й завершити")}</button></div>
          </form>
        </>) : (<>
          <TaskText task={task} said />
          {problem}
          <SpeakTurn key="again" own={own} turn={AGAIN} timed={timed} consent={consent} start="Почати відповідь" onRun={setRunning} onSaid={() => setRepeated(true)}
            aside={<button type="button" className="btn secondary" disabled={saveState === "saving"} onClick={() => void finish({ type: "SKIP" })}>{saveLabel("Завершити без повтору")}</button>} />
        </>)}
      </>)}

      {phase === "again" && repeated && (<>
        <h2>Перша відповідь</h2>
        <Own answer={session.own!} take={own.takes[FIRST]} label="Твоя перша відповідь" />
        <h2>Остання відповідь</h2>
        <Own answer={{ text: "", aloud: true }} take={own.takes[AGAIN]} label="Твоя остання відповідь" />
        <p className="muted">Записи зникнуть, коли закриєш це завдання.</p>
        {problem}
        <div className="actions">
          <button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish({ type: "AGAIN", aloud: true })}>{saveLabel("Зберегти й завершити")}</button>
          <button type="button" className="btn secondary" disabled={saveState === "saving"} onClick={() => setRepeated(false)}>Сказати ще раз</button>
        </div>
      </>)}

      {phase === "model" && (<>
        <TaskResult r={result!} where={COPY.where} />
        <TaskText task={task} said />
        <TaskKey task={task} read={session.read} />
        <h2>Твоя відповідь</h2>
        <Own answer={last!} take={lastTake} label="Твоя відповідь" />
        <h2>{COPY.possible}</h2>
        <Model task={task} />
        <Voice />
        {problem}
        <div className="actions"><button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish({ type: "CONTINUE" })}>{saveLabel("Завершити")}</button></div>
      </>)}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="taskspeak-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : written ? "Збережено на цьому пристрої." : "Збережено, що завдання виконано вголос. Самого голосу не збережено."}</p>
          <TaskResult r={result!} where={COPY.where} />
          {learner && !check && savedDue && <p>{cap(whenUk(savedDue, localDate()))} — нове завдання такого виду, без підказок до твоєї відповіді.</p>}
          {learner && check && <p>Цей набір завершено.</p>}
        </div>
        {written && <><h2>Твоя відповідь</h2><OwnText fi={(session.again ?? last!).text} /></>}
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступне завдання</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
    </section>
  );
}
