import { useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { addDiagnostic, finishCheck, firstOutcomes, KEYED_SKILLS, localDate, openCheck, skillLook, type KeyedSkill, type LearnerState, type ProgressLog } from "@hospodar/domain";
import { labelledTexts } from "../content/kindTexts.ts";
import { creditFor, liveVoiceOf, mediaFor } from "../content/listening.ts";
import { checkChoices, checkedSkills, checkMinutes, checkAhead, checkNow, checkPiece, noted, type CheckPiece } from "../content/progress.ts";
import { readProgressLog, updateProgressLog } from "../storage/progressLog.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { countUk } from "../ui/formatUk.ts";
import { LongTextView } from "../ui/LongTextView.tsx";
import { LEVEL_NAME, levelNext, levelTitle, levelWhy } from "../ui/levelWords.ts";
import { SKILL_UK } from "../ui/MissionChrome.tsx";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { Ladder } from "./ProgressBoard.tsx";
import { useTaskOpen } from "../ui/taskOpen.ts";

type Snap = { state: LearnerState; revision: number };
type Right = Record<KeyedSkill, [number, number]>;

/** Right first answers of a check, by skill. */
function counted(ids: readonly string[], state: LearnerState): Right {
  const first = firstOutcomes(state), out: Right = { reading: [0, 0], listening: [0, 0] };
  for (const id of ids) { const p = checkPiece(id); for (const q of p?.questions ?? []) { const o = first.get(q.id); if (o === "key" || o === "tried") { out[p!.skill][1]++; if (o === "key") out[p!.skill][0]++; } } }
  return out;
}
/** What the log said before the texts of this check. */
const without = (log: ProgressLog, ids: readonly string[]): ProgressLog => ({ ...log, texts: Object.fromEntries(Object.entries(log.texts).filter(([id]) => !ids.includes(id))) });

/**
 * «Перевірка прогресу» (DEC-09; unseen-diagnostics, GL-05, LE-01, R6-10): a few texts and recordings this learner has never
 * met, at the difficulty where new answers tell most. No help and no key before the last question of a text; each answer is
 * a first answer, saved the moment it is given, so a pause or a reload goes on from the next question. It ends with what
 * holds before and now, and what to do next. Nothing here comes from the simulation or from the 7/14/30-day checks.
 */
export function ProgressCheckScreen({ repository, snapshot, onSaved, onProgress }: { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onProgress: () => void }) {
  const { state } = snapshot;
  const [log, setLog] = useState(() => noted(readProgressLog(), state));
  const { status, ids: plan } = useMemo(() => checkAhead(log, state), [log, state]);
  const now = log.open ? checkNow(plan, state) : null;
  const [keysOf, setKeysOf] = useState<string | null>(null);
  const [result, setResult] = useState<{ ids: readonly string[]; right: Right; before: ProgressLog; after: ProgressLog } | null>(null);
  const [pick, setPick] = useState<number | null>(null), [mine, setMine] = useState<Record<string, number>>({});
  const [heard, setHeard] = useState<string | null>(null), [silent, setSilent] = useState(false), [slowed, setSlowed] = useState(false);
  const [working, setWorking] = useState(false), busy = useRef(false);
  const [message, setMessage] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null), question = useRef<HTMLSpanElement>(null);
  const step = result ? "result" : keysOf ? `keys-${keysOf}` : now ? now.piece.id : log.open ? "end" : "intro", last = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (last.current === step && question.current) question.current.focus(); else heading.current?.focus();
    last.current = step;
  }, [step, now?.piece.id, now?.at]);

  const failed = (what: string, err: unknown) => setMessage(`${what} (${String((err as { code?: string })?.code ?? "SAVE_FAILED")}). ${writeFailureAdvice(err)}`);
  function begin() {
    try { setLog(updateProgressLog(l => { const at = noted(l, state); return at.open ? at : openCheck(at, plan); })); setMessage(null); }
    catch (err) { failed("Перевірку не розпочато", err); }
  }
  async function answer(e: FormEvent) {
    e.preventDefault();
    if (busy.current || !now) return;
    if (pick === null) { setMessage("Обери відповідь."); return; }
    busy.current = true; setWorking(true); setMessage(null);
    const { piece, at } = now, q = piece.questions[at]!, response = q.response(pick);
    try {
      const next = addDiagnostic(state, { skill: piece.skill, taskId: q.id, status: "scored", correct: pick === q.key, ...(response === undefined ? {} : { response }) });
      onSaved(await repository.commit(next, snapshot.revision));
      setMine(m => ({ ...m, [q.id]: pick })); setPick(null);
      if (checkNow([piece.id], next) === null) setKeysOf(piece.id);
    } catch (err) { failed("Відповідь не збережено", err); }
    finally { busy.current = false; setWorking(false); }
  }
  /** `ids`: what was really answered (a recording that cannot play here is left out). */
  function finish() {
    const ids = plan, right = counted(ids, state);
    try {
      const after = updateProgressLog(l => finishCheck(noted(l, state), right, localDate()));
      setResult({ ids, right, before: without(after, ids), after }); setLog(after); setKeysOf(null); setMessage(null);
    } catch (err) { failed("Підсумок не збережено", err); }
  }

  const shown = keysOf ? checkPiece(keysOf) : now?.piece ?? null;
  useTaskOpen(!result && !!log.open && !!shown);
  const alert = message && <p className="feedback error" role="alert">{message}</p>;
  if (result) return (
    <section className="panel" aria-labelledby="check-h">
      <p className="eyebrow">Перевірка прогресу</p>
      <h1 id="check-h" ref={heading} tabIndex={-1}>Що показала перевірка</h1>
      <ul className="levels">
        {KEYED_SKILLS.filter(s => result.right[s][1] > 0).map(s => {
          const before = skillLook(result.before, labelledTexts, s), after = skillLook(result.after, labelledTexts, s), was = levelTitle(before), is = levelTitle(after), more = levelNext(after, s);
          return (
            <li key={s} data-accent={s} data-testid={`check-result-${s}`}>
              <h2>{SKILL_UK[s]}: правильно {result.right[s][0]} з {result.right[s][1]}</h2>
              <Ladder level={after.level} next={after.next} />
              <p>{!after.known ? <>Про рівень судити ще зарано.</> : was === is ? <>Рівень завдань: <strong>{is}</strong>.</> : <>Було: {was}. Тепер: <strong>{is}</strong>.</>}</p>
              <p>{levelWhy(after, s)}{more && <> {more}</>}</p>
            </li>
          );
        })}
      </ul>
      {status.state === "second" && plan.length > 0
        ? <p>Лишилася друга частина: {SKILL_UK[status.skill].toLowerCase()}, ≈{checkMinutes(plan)} хв. Можна зараз, можна іншим разом.</p>
        : <p>Наступна перевірка через два тижні. До неї найбільше дадуть нові завдання на твоїй складності: вони є в «Моєму прогресі».</p>}
      <div className="actions"><button type="button" className="btn" onClick={onProgress}>До мого прогресу</button>
        {status.state === "second" && plan.length > 0 && <button type="button" className="btn secondary" data-testid="check-second" onClick={() => setResult(null)}>Друга частина</button>}</div>
    </section>
  );
  if (!log.open) { const n = checkedSkills(plan); return (
    <section className="panel" aria-labelledby="check-h">
      {(status.state === "new" && status.parts === 2 || status.state === "second") && plan.length > 0 && <p className="eyebrow">Частина {status.state === "new" ? 1 : 2} з 2: {SKILL_UK[status.skill].toLowerCase()}</p>}
      <h1 id="check-h" ref={heading} tabIndex={-1}>Перевірка прогресу</h1>
      {plan.length === 0 ? <p>Нових текстів і записів для перевірки не лишилося: ти вже бачив(ла) їх усі. Рівень далі рахується за твоїми новими завданнями.</p> : <>
        <p>{[n.reading > 0 && countUk(n.reading, ["текст", "тексти", "текстів"]), n.listening > 0 && countUk(n.listening, ["запис", "записи", "записів"])].filter(Boolean).join(" і ")}, ≈{checkMinutes(plan)} хв. Усе нове для тебе.</p>
        <p>Підказок немає, правильні відповіді побачиш після кожного тексту. Можна зупинитися будь-коли: відповіді зберігаються одразу.</p>
      </>}
      {alert}
      <div className="actions">{plan.length > 0 ? <button type="button" className="btn" data-testid="check-begin" onClick={begin}>Почати</button> : <button type="button" className="btn" onClick={onProgress}>До мого прогресу</button>}</div>
    </section>
  ); }
  if (!shown) return (
    <section className="panel" aria-labelledby="check-h">
      <h1 id="check-h" ref={heading} tabIndex={-1}>Перевірку пройдено</h1>
      <p>Усі відповіді збережено.</p>{alert}
      <div className="actions"><button type="button" className="btn" onClick={finish}>Показати підсумок</button></div>
    </section>
  );

  const n = plan.indexOf(shown.id) + 1, rest = checkNow(plan, state);
  return (
    <section className="panel" aria-labelledby="check-h">
      <p className="eyebrow">Перевірка прогресу · {n} з {plan.length}</p>
      <h1 id="check-h" ref={heading} tabIndex={-1}>{keysOf ? "Відповіді" : shown.kind === "recording" ? "Запис" : "Текст"}</h1>
      <TrustNote of={shown.item} />
      <Stimulus key={shown.id} piece={shown} after={keysOf !== null} onStarted={() => setHeard(shown.id)} onSlower={() => setSlowed(true)} onProblem={setSilent} />
      {!keysOf && slowed && <p className="muted" role="status">До відповідей запис звучить у звичайному темпі, інакше результат буде неточним. Повільніше можна після відповідей.</p>}

      {!keysOf && now && (() => {
        const q = now.piece.questions[now.at]!, closed = now.piece.kind === "recording" && heard !== now.piece.id;
        return (
          <form onSubmit={e => void answer(e)}>
            <fieldset className="choices-set" disabled={working || closed}>
              <legend><span ref={question} tabIndex={-1} className="question-focus"><span className="muted">Питання {now.at + 1} з {now.piece.questions.length} · </span><span lang="fi">{q.prompt_fi}</span></span></legend>
              {checkChoices(q).map(({ index, text_fi }) => (
                <label key={`${q.id}-${index}`} className="radio"><input type="radio" name="check-q" checked={pick === index} onChange={() => { setPick(index); setMessage(null); }} /> <span lang="fi">{text_fi}</span></label>
              ))}
            </fieldset>
            {closed && <p className="muted">Спершу ввімкни запис, тоді відкриються питання.</p>}
            <div className="actions">
              <button type="submit" className="btn" disabled={working || closed}>{working ? "Зберігаю…" : "Відповісти"}</button>
              {closed && silent && <button type="button" className="btn secondary" onClick={finish}>Завершити без цього запису</button>}
            </div>
          </form>
        );
      })()}
      {alert}
      {keysOf && <>
        <Keys piece={shown} state={state} mine={mine} />
        <div className="actions"><button type="button" className="btn" onClick={() => rest ? setKeysOf(null) : finish()}>{rest ? rest.piece.kind === "recording" ? "Далі: запис" : "Далі: текст" : "Показати підсумок"}</button></div>
      </>}
    </section>
  );
}

function Stimulus({ piece, after, onStarted, onSlower, onProblem }: { piece: CheckPiece; after: boolean; onStarted: () => void; onSlower: () => void; onProblem: (silent: boolean) => void }) {
  if (piece.kind === "long") return <LongTextView text={piece.item} />;
  if (piece.kind === "text") return <><h2 lang="fi">{piece.title_fi}</h2><div className="prompt transcript" lang="fi">{piece.item.text_fi}</div></>;
  const media = mediaFor(piece.item), credit = creditFor(piece.item), live = liveVoiceOf(piece.item);
  return (<>
    <h2 lang="fi">{piece.title_fi}</h2>
    <p className="muted">{live ? live.voice_uk : credit ? "живий голос" : "синтетичний голос, один диктор"}. Слухай скільки треба.</p>
    {credit && <p className="muted">{credit.line_uk ? <UkWithFi text={credit.line_uk} /> : <>Читає {credit.credit}</>} · {credit.licence}{credit.source && <> · <a href={credit.source} target="_blank" rel="noopener noreferrer">джерело</a></>}</p>}
    <TaskAudio context={after ? "learn-after" : "learn-task"} src={media.audio!} label={`Äänite: ${piece.title_fi}`} onStarted={onStarted} onSlower={onSlower} onProblem={p => onProblem(p !== null)}
      hint={after ? undefined : "Перевірку можна завершити й без цього запису."} />
    {after && media.transcript && <details><summary>Текст запису</summary><div className="prompt transcript" lang="fi">{media.transcript}</div></details>}
  </>);
}

/** The keys of one text, right after its last question; `mine` — what was picked on this visit. */
function Keys({ piece, state, mine }: { piece: CheckPiece; state: LearnerState; mine: Readonly<Record<string, number>> }) {
  const first = firstOutcomes(state);
  return (
    <ol className="skill-lines">
      {piece.questions.map(q => {
        const right = first.get(q.id) === "key", own = mine[q.id];
        return (
          <li key={q.id}><span lang="fi">{q.prompt_fi}</span><br />
            <strong>{right ? "Правильно" : "Ще не так"}</strong>{!right && own !== undefined && <> · твоя відповідь: <span lang="fi">{q.options[own]}</span></>} · ключ: <span lang="fi"><span className="learning-cue">{q.options[q.key]}</span></span>
            {q.evidence_fi && <><br />Де це сказано: <span lang="fi">{q.evidence_fi}</span></>}
            {q.why_uk && <><br /><span className="muted"><UkWithFi text={q.why_uk} /></span></>}</li>
        );
      })}
    </ol>
  );
}
