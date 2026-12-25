import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { addDiagnostic, hasDiagnosticEvidence, keepFirstAttempts, masterclassEvidence, masterclassReducer, masterclassView, startMasterclass, masterclassDraft, restoreMasterclassDraft, MASTERCLASS_MAX_CHARS,
  type LearnerState, type Masterclass, type MasterclassEvent, type MasterclassJudgement, type MasterclassSession, knownTaskIds } from "@hospodar/domain";
import { MASTERCLASS_SKILL_UK, masterclasses, recordingLessonFor } from "../content/masterclasses.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { masterclassDrafts } from "../storage/practiceDrafts.ts";
import { Eyebrow, ThresholdRoute } from "../ui/MissionChrome.tsx";
import { Icon } from "../ui/icons.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { TaskKind } from "../ui/TaskKind.tsx";
import { levelOf } from "../content/taskLabels.ts";

type Snap = { state: LearnerState; revision: number };
const JUDGE_UK: Record<MasterclassJudgement, string> = { same: "Те саме за змістом", partly: "Частково", different: "Інакше" };
const STEPS = ["Текст і питання", "Виправ відповідь", "Твоя відповідь", "Нова ситуація"];
const STEP_INDEX = { check: 0, checked: 0, repair: 1, repaired: 1, respond: 2, model: 2, transfer: 3, done: 4 } as const;
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const accent = (m: Masterclass) => (m.skill === "integrated" ? "reading" : m.skill);

/**
 * Masterclasses (packages/domain/src/masterclass.ts; CURATED-09): the saved lessons, each one short and in the same order —
 * own answers first, key, better version and model only after, then a new situation without them. Only the finished
 * lesson is saved (verified readback); an unfinished one is not kept across reloads, and the screen says so.
 */
export function MasterclassScreen({ repository, snapshot, onSaved, onHome, onListening }: {
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void; onListening: (lessonId: string) => void;
}) {
  const [open, setOpen] = useState<Masterclass | null>(null);
  useSubScreen(open ? `lesson:${open.id}` : "list");                      // a lesson starts at its top; the catalogue returns to its row
  const done = knownTaskIds(snapshot.state);
  if (open) return <MasterclassRun key={open.id} m={open} repository={repository} snapshot={snapshot} onSaved={onSaved} onListening={onListening}
    onNext={() => setOpen(masterclasses.find(x => x.id !== open.id && !done.has(`${x.id}-transfer`)) ?? null)} onList={() => setOpen(null)} />;
  return (
    <section className="panel" data-accent="reading" aria-labelledby="mc-title">
      <Eyebrow accent="reading">Навчання · майстер-класи</Eyebrow>
      <h1 id="mc-title">Майстер-класи</h1>
      <p>Короткі уроки на 25 хвилин, кожен про одну навичку. Спершу твої відповіді. Потім ключ, краща версія і зразок. Наостанок нова ситуація без зразка.</p>
      <TrustNote many of={masterclasses}>Підготовка до YKI keskitaso, не офіційні завдання. Тексти не оцінюються автоматично.</TrustNote>
      <ul className="choices" aria-label="Майстер-класи">
        {masterclasses.map((m, i) => (
          <li key={m.id}><button type="button" className="choice" data-opens={`lesson:${m.id}`} onClick={() => setOpen(m)}>
            <span lang="fi">{i + 1}. {m.title_fi}</span>
            <small>{MASTERCLASS_SKILL_UK[m.skill]} · {levelOf(m.id)} · <UkWithFi text={m.goal_uk} /> · {m.id in masterclassDrafts.read() ? "незавершений — продовжиться з того самого місця" : done.has(`${m.id}-transfer`) ? "уже пройдено" : "ще не пройдено"}</small>
          </button></li>
        ))}
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

function MasterclassRun({ m, repository, snapshot, onSaved, onListening, onNext, onList }: {
  m: Masterclass; repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onListening: (id: string) => void; onNext: () => void; onList: () => void;
}) {
  // COG-11: an unfinished lesson continues where it was left; a frozen answer is never re-opened by a reload.
  const [kept] = useState(() => restoreMasterclassDraft(masterclassDrafts.read()[m.id], m));
  // LE-01: a lesson finished before had its keys shown — its two questions are now practice, not first answers.
  const [repeat] = useState(() => m.questions.some(q => hasDiagnosticEvidence(snapshot.state, `${m.id}-${q.id}`)));
  const [s, setS] = useState<MasterclassSession>(() => kept?.session ?? startMasterclass(m));
  const [value, setValue] = useState(kept?.value ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  useEffect(() => {
    if (saved) return;
    const d = masterclassDraft(s, value);
    try { if (d) masterclassDrafts.write(m.id, d); else masterclassDrafts.clear(m.id); setDraftError(null); }
    catch { setDraftError("Браузер не зберіг незавершений урок: після перезавантаження він почнеться заново."); }
  }, [s, value]);
  const busy = useRef(false);
  const v = masterclassView(s, m);
  // The next question takes the focus at its own start. It is drawn into the same form, so the focus used to stay on
  // the «Відповісти» of the question before — below the new options, with nothing said about a new question.
  const questionRef = useRef<HTMLSpanElement>(null);
  const asked = useRef(v.question?.n ?? null);
  useLayoutEffect(() => {
    const n = v.question?.n ?? null, before = asked.current;
    asked.current = n;
    if (n !== null && before !== null && n !== before) questionRef.current?.focus();
  }, [v.question?.n]);
  const recording = recordingLessonFor(m);
  const speaking = m.produceSkill === "speaking";

  function step(e: MasterclassEvent) {
    setError(null);
    try { setS(masterclassReducer(s, m, e)); if (e.type !== "JUDGE") setValue(""); }
    catch (err) {
      const c = code(err);
      setError(c === "EMPTY" ? "Спершу напиши відповідь." : c === "INVALID" ? "Обери варіант." : c === "NOT_JUDGED" ? "Спершу порівняй свою відповідь зі зразком." : "Цей крок зараз недоступний.");
    }
  }
  async function finish(e: FormEvent) {
    e.preventDefault();
    if (busy.current || saved) return;
    let finished: MasterclassSession;
    try { finished = masterclassReducer(s, m, { type: "SUBMIT_TRANSFER", text: value }); }
    catch { setError("Спершу напиши відповідь."); return; }
    busy.current = true; setSaving(true); setError(null);
    try {
      let next = snapshot.state;
      for (const ev of keepFirstAttempts(next, masterclassEvidence(finished, m))) next = addDiagnostic(next, ev);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      onSaved(verified); setS(finished); setSaved(true); setValue("");
      try { masterclassDrafts.clear(m.id); } catch { /* saved; a leftover draft is refused on restore */ }
    } catch (err) {
      setError(`Не збережено (${code(err)}). Твій текст залишився в полі. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; setSaving(false); }
  }

  return (
    <section className="panel" data-accent={accent(m)} aria-labelledby="mc-run">
      <Eyebrow accent={accent(m)}>Майстер-клас · {MASTERCLASS_SKILL_UK[m.skill]}</Eyebrow>
      <h1 id="mc-run" lang="fi">{m.title_fi}</h1>
      <TaskKind id={m.id} answered={s.phase === "done"} />
      <ThresholdRoute steps={STEPS} current={STEP_INDEX[s.phase]} accent={accent(m)} />
      <TrustNote of={m} />
      {kept && !saved && <p className="feedback" role="status" data-testid="lesson-restored">Незавершений урок відновлено з цього пристрою — з того самого кроку; дані відповіді не змінюються.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}
      <p className="muted"><UkWithFi text={m.goal_uk} />. Орієнтовно {m.minutes} хв, без таймера.</p>

      {s.phase === "check" && recording && (
        <p className="feedback" data-testid="mc-recording">Запис до цієї теми має власний урок аудіювання: його питання перевіряють слухання. Пройди його спершу, якщо хочеш.{" "}
          <button type="button" className="btn secondary" onClick={() => onListening(recording.id)}>Відкрити урок аудіювання</button></p>
      )}
      {v.input_fi && (
        <div className="mc-input">
          <p className="muted">{recording ? "Навчальний текст (не транскрипт запису)" : "Текст"}</p>
          {/* With the keys, the place of each answer is marked in the text itself, as in reading and listening (FEED: evidence where it is). */}
          <p className="prompt" lang="fi">{(v.segments ?? [{ text: v.input_fi, questionNumber: null }]).map((seg, i) => seg.questionNumber === null
            ? <span key={i}>{seg.text}</span>
            : <mark key={i} className="learning-cue evidence-span">{seg.text}<span className="cue-label" lang="uk"> ← питання {seg.questionNumber}</span></mark>)}</p>
        </div>
      )}

      {v.question && (
        <form onSubmit={e => { e.preventDefault(); step({ type: "ANSWER", index: value === "" ? -1 : Number(value) }); }} noValidate>
          <fieldset className="choices-set">
            <legend><span ref={questionRef} tabIndex={-1} className="question-focus">Питання {v.question.n} з {v.question.of}: <span lang="fi">{v.question.question_fi}</span></span></legend>
            {v.question.choices.map(({ index, text_fi }) => (                                   // shown order; the value is the file index
              <label key={index} className="radio"><input type="radio" name="mc-q" checked={value === String(index)} onChange={() => setValue(String(index))} /> <span lang="fi">{text_fi}</span></label>
            ))}
          </fieldset>
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn">Відповісти</button></div>
          {repeat && <p className="muted" data-testid="mc-repeat">Ти вже проходив(ла) цей урок: відповіді на питання цього разу — повторення, без балу.</p>}
          <p className="muted">Відповідь фіксується. Ключі з'являться після обох питань. Можна зробити перерву: незавершений урок збережеться на цьому пристрої й продовжиться з того самого місця.</p>
        </form>
      )}

      {v.results && (
        <>
          <ol className="skill-lines" aria-label="Твої відповіді й ключі">
            {v.results.map((r, i) => (
              <li key={i}><span lang="fi">{r.question_fi}</span>
                <p><strong>{r.correct ? (repeat ? "Збігається з ключем · повторення" : "Правильно з першої спроби") : "Ще не так"}</strong> · твоя відповідь: <span lang="fi">{r.chosen_fi}</span>
                  {!r.correct && <> · ключ: <span lang="fi">{r.key_fi}</span></>}</p>
                <p className="muted">Де це в тексті{v.segments?.some(x => x.questionNumber === i + 1) ? " (підсвічено вище)" : ""}: <span lang="fi">«{r.evidence_fi}»</span></p></li>
            ))}
          </ol>
          <div className="actions"><button type="button" className="btn" onClick={() => step({ type: "CONTINUE" })}>Далі</button></div>
        </>
      )}

      {s.phase === "repair" && v.bad_fi && (
        <form onSubmit={e => { e.preventDefault(); step({ type: "SUBMIT_REPAIR", text: value }); }} noValidate>
          <p className="muted">Невдала відповідь. Що в ній не так? Напиши краще сам(а).</p>
          <p className="prompt" lang="fi">{v.bad_fi}</p>
          <label className="field" htmlFor="mc-repair">Твоя краща версія фінською (без оцінки)</label>
          <textarea id="mc-repair" className="answer" lang="fi" rows={3} maxLength={MASTERCLASS_MAX_CHARS} value={value} onChange={e => setValue(e.target.value)} />
          <FinnishLetters target="mc-repair" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn">Показати кращу версію</button></div>
        </form>
      )}
      {s.phase === "repaired" && (
        <>
          {/* the weak answer stays: the explanation below talks about it, and the learner compares three versions */}
          {v.bad_fi && <p data-testid="mc-bad-again"><span className="muted">Невдала відповідь: </span><span lang="fi">{v.bad_fi}</span></p>}
          <p><strong>Твоя версія:</strong> <span lang="fi">{v.ownRepair}</span></p>
          <p className="feedback" role="status" data-testid="mc-corrected"><strong>Краща версія:</strong> <span lang="fi">{v.corrected_fi}</span></p>
          <p><UkWithFi text={v.why_uk} /></p>
          <div className="actions"><button type="button" className="btn" onClick={() => step({ type: "CONTINUE" })}>Далі</button></div>
        </>
      )}

      {s.phase === "respond" && v.prompt_fi && (
        <form onSubmit={e => { e.preventDefault(); step({ type: "SUBMIT_RESPONSE", text: value }); }} noValidate>
          <p className="prompt" lang="fi">{v.prompt_fi}</p>
          <label className="field" htmlFor="mc-response">{speaking ? "Скажи вголос і запиши свої репліки фінською (без оцінки)" : "Твоя відповідь фінською (без зразка, без оцінки)"}</label>
          <textarea id="mc-response" className="answer" lang="fi" rows={4} maxLength={MASTERCLASS_MAX_CHARS} value={value} onChange={e => setValue(e.target.value)} />
          <FinnishLetters target="mc-response" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn">Відповісти й побачити зразок</button></div>
        </form>
      )}
      {s.phase === "model" && (
        <>
          {/* the task stays: the comparison points below («чи названо…») are about what it asked for */}
          {v.prompt_fi && <p data-testid="mc-task-again"><span className="muted">Завдання: </span><span lang="fi">{v.prompt_fi}</span></p>}
          <p><strong>Твоя відповідь:</strong> <span lang="fi">{v.ownResponse}</span></p>
          <p className="feedback" role="status" data-testid="mc-model"><strong>Зразок:</strong> <span lang="fi">{v.model_fi}</span></p>
          {v.compare_uk && v.compare_uk.length > 0 && (
            <div data-testid="mc-compare"><p className="muted">Порівняй за цими ознаками (це не бал і не шкала YKI):</p>
              <ul>{v.compare_uk.map(c => <li key={c}>{c}</li>)}</ul></div>
          )}
          <fieldset className="choices-set judge-set">
              <legend>Твоя відповідь передає те саме, що й зразок? <span className="muted">(оцінюєш ти — це не бал)</span></legend>
              <div className="actions">
            {(Object.keys(JUDGE_UK) as MasterclassJudgement[]).map(j => (
              <button key={j} type="button" className="btn secondary" aria-pressed={v.judged === j} onClick={() => step({ type: "JUDGE", judgement: j })}>{JUDGE_UK[j]}</button>
            ))}
          </div>
            </fieldset>
          <p className="muted">Це самооцінка, не автоматична перевірка: правильних варіантів фінською буває кілька.</p>
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="button" className="btn" onClick={() => step({ type: "CONTINUE" })}>Далі: нова ситуація</button></div>
        </>
      )}

      {s.phase === "transfer" && v.transfer_fi && (
        <form onSubmit={e => void finish(e)} noValidate>
          <p className="muted">Нова ситуація, без тексту й без зразка</p>
          <p className="prompt" lang="fi">{v.transfer_fi}</p>
          <label className="field" htmlFor="mc-transfer">{speaking ? "Твої репліки фінською (можна сказати вголос; без оцінки)" : "Твій текст фінською (без оцінки)"}</label>
          <textarea id="mc-transfer" className="answer" lang="fi" rows={4} maxLength={MASTERCLASS_MAX_CHARS} disabled={saving} value={value} onChange={e => setValue(e.target.value)} />
          <FinnishLetters target="mc-transfer" disabled={saving} />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saving}>{saving ? "Зберігаю…" : "Зберегти й завершити"}</button></div>
        </form>
      )}

      {saved && <OwnTextLook id="masterclass-own" texts={[s.transfer, s.response]} spoken={speaking} />}
      {saved && <p className="feedback" role="status"><Icon name="ok" /> Урок збережено на цьому пристрої. {repeat ? "Це повторення: відповіді на питання збережено без балу, перші лишаються такими, як були" : "Два питання до тексту зараховано як читання"}; власні тексти — без оцінки.</p>}
      <div className="actions">
        {saved && <button type="button" className="btn" onClick={onNext}>Наступний майстер-клас</button>}
        <button type="button" className="btn secondary" disabled={saving} onClick={onList}>До списку майстер-класів</button>
      </div>
    </section>
  );
}
