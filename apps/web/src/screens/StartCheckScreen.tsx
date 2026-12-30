import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { addDiagnostic, firstOutcomes, shownChoices, startQuestion, type DiagnosticReadingQuestion, type LearnerState } from "@hospodar/domain";
import { adviceFor, startMedia, startPacks, startUnits } from "../content/startPacks.ts";
import { courseStage } from "../content/course.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { Icon } from "../ui/icons.tsx";
import { StartReason } from "../ui/StartReason.tsx";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { useTaskOpen } from "../ui/taskOpen.ts";

type Snap = { state: LearnerState; revision: number };

/**
 * «Звідки почати курс» — the second step (RANGE-01, PER-01, LE-01): one short text and one short recording, easier or
 * harder than the starting diagnostic. Each answer is a first answer and is saved the moment it is given, so a reload or
 * a pause goes on from the next question; keys come only after the last question of the part. It ends with a stage of the
 * course to start from and the reason — never a level.
 */
export function StartCheckScreen({ repository, snapshot, onSaved, onCourse, onDiagnostic }: {
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onCourse: () => void; onDiagnostic: () => void;
}) {
  const advice = adviceFor(snapshot.state);
  const pack = advice?.pack ? startPacks.find(p => p.id === advice.pack)! : null;
  const now = pack ? startQuestion(pack, snapshot.state) : null;
  // The keys of a part stay on screen until the learner goes on; a finished part met again starts at the next one.
  const [keysOf, setKeysOf] = useState<"reading" | "listening" | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [heard, setHeard] = useState(false), [silent, setSilent] = useState(false), [slowed, setSlowed] = useState(false);
  const [working, setWorking] = useState(false), busy = useRef(false);
  const [message, setMessage] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null), question = useRef<HTMLSpanElement>(null);
  const step = !pack ? "none" : keysOf ? `keys-${keysOf}` : now ? now.part : "done", last = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (last.current === step && question.current) question.current.focus(); else heading.current?.focus();
    last.current = step;
  }, [step, now?.question.id]);

  async function answer(e: FormEvent) {
    e.preventDefault();
    if (busy.current || !now) return;
    if (pick === null) { setMessage("Обери відповідь."); return; }
    busy.current = true; setWorking(true); setMessage(null);
    const { part, question: q, at, of } = now;
    try {
      const next = addDiagnostic(snapshot.state, { skill: part, taskId: q.id, status: "scored", correct: pick === q.correct_index, response: String(pick) });
      onSaved(await repository.commit(next, snapshot.revision));
      setPick(null);
      if (at === of - 1) setKeysOf(part);
    } catch (err) { setMessage(`Відповідь не збережено (${String((err as { code?: string })?.code ?? "SAVE_FAILED")}). ${writeFailureAdvice(err)}`); }
    finally { busy.current = false; setWorking(false); }
  }

  useTaskOpen(!!advice && !!pack && !!(keysOf ?? now));
  if (!advice || !pack) return (
    <section className="panel" aria-labelledby="start-title">
      <h1 id="start-title" ref={heading} tabIndex={-1}>Звідки почати курс</h1>
      {advice ? <><p className="today-title">Почни зі сходинки {courseStage(advice.stage).title}</p><StartReason advice={advice} /></>
        : <p>Порада з'явиться після стартової діагностики: вона показує, які матеріали тобі вже зрозумілі.</p>}
      <div className="actions"><button type="button" className="btn" onClick={advice ? onCourse : onDiagnostic}>{advice ? "До курсу" : "Пройти стартову діагностику"}</button></div>
    </section>
  );

  const part = keysOf ?? now?.part ?? null, media = startMedia(pack.id), units = startUnits(pack.id);
  const first = firstOutcomes(snapshot.state), given = (q: DiagnosticReadingQuestion) => snapshot.state.diagnostics.find(d => d.taskId === q.id)?.response;
  const list = part === "reading" ? pack.text.questions : pack.recording.questions;
  return (
    <section className="panel" aria-labelledby="start-title">
      <p className="eyebrow">Звідки почати курс{part && ` · ${part === "reading" ? 1 : 2} з 2`}</p>
      <h1 id="start-title" ref={heading} tabIndex={-1}>{keysOf ? "Відповіді" : part === "reading" ? "Короткий текст" : part === "listening" ? "Короткий запис" : "Готово"}</h1>
      {part && <TrustNote of={units[part === "reading" ? 0 : 1]} />}
      {part && !keysOf && <p className="muted">{pack.id === "lower" ? "Простіше, ніж у діагностиці." : "Складніше, ніж у діагностиці."} Перша відповідь зберігається одразу; ключі — після трьох питань.</p>}

      {part === "reading" && <><h2 lang="fi">{pack.text.title_fi}</h2><div className="prompt transcript" lang="fi">{pack.text.text_fi}</div></>}
      {part === "listening" && <>
        <h2 lang="fi">{pack.recording.title_fi}</h2>
        {!keysOf && <p className="muted">Запис синтезовано одним голосом. Слухай скільки треба.</p>}
        {media.audio && <TaskAudio context={keysOf ? "learn-after" : "learn-task"} src={media.audio} label={`Äänite: ${pack.recording.title_fi}`}
          onStarted={() => setHeard(true)} onSlower={() => setSlowed(true)} onProblem={p => setSilent(p !== null)}
          hint={keysOf ? undefined : "Можна завершити й без запису: порада спиратиметься лише на читання."} />}
        {!keysOf && slowed && <p className="muted" role="status">До відповідей запис звучить у звичайному темпі, інакше порада буде неточною. Повільніше можна після відповідей.</p>}
      </>}

      {now && !keysOf && (
        <form onSubmit={e => void answer(e)}>
          <fieldset className="choices-set" disabled={working || (now.part === "listening" && !heard)}>
            <legend><span ref={question} tabIndex={-1} className="question-focus"><span className="muted">Питання {now.at + 1} з {now.of} · </span><span lang="fi">{now.question.prompt_fi}</span></span></legend>
            {shownChoices(now.question.id, now.question.options).map(({ index, text_fi }) => (
              <label key={`${now.question.id}-${index}`} className="radio"><input type="radio" name="start-q" checked={pick === index} onChange={() => { setPick(index); setMessage(null); }} /> <span lang="fi">{text_fi}</span></label>
            ))}
          </fieldset>
          {now.part === "listening" && !heard && <p className="muted">Спершу ввімкни запис — питання стануть активними.</p>}
          <div className="actions">
            <button type="submit" className="btn" disabled={working || (now.part === "listening" && !heard)}>{working ? "Зберігаю…" : "Відповісти"}</button>
            {now.part === "listening" && now.at === 0 && (silent || !media.audio) && <button type="button" className="btn secondary" onClick={onCourse}>Завершити без запису</button>}
          </div>
        </form>
      )}
      {message && <p className="feedback error" role="alert">{message}</p>}

      {keysOf && <>
        <ol className="skill-lines">
          {list.map(q => (
            <li key={q.id}><span lang="fi">{q.prompt_fi}</span><br />
              {first.get(q.id) === "key" ? <strong>Правильно</strong> : <><strong>Ще не так</strong> · твоя відповідь: <span lang="fi">{q.options[Number(given(q))] ?? "—"}</span></>} · ключ: <span lang="fi"><span className="learning-cue">{q.options[q.correct_index]}</span></span>
              <br /><span className="muted"><UkWithFi text={q.explanation_uk ?? ""} /></span></li>
          ))}
        </ol>
        {keysOf === "listening" && media.transcript && <details><summary>Текст запису</summary><div className="prompt transcript" lang="fi">{media.transcript}</div></details>}
        <div className="actions"><button type="button" className="btn" onClick={() => setKeysOf(null)}>{keysOf === "reading" && now ? "Далі: короткий запис" : "Далі: звідки почати"}</button></div>
      </>}

      {!part && <>
        <p className="today-title" role="status"><Icon name="ok" /> Почни зі сходинки {courseStage(advice.stage).title}</p>
        <StartReason advice={advice} />
        <div className="actions"><button type="button" className="btn" onClick={onCourse}>До курсу</button></div>
      </>}
    </section>
  );
}
