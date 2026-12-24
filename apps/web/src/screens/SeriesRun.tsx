import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { actPhrases, addDiagnostic, knownTaskIds, scheduleMarkedWords, modelOpen, restoreSeriesDraft, seriesEvidence, seriesReducer, startSeries, SERIES_MAX_CHARS, SERIES_WINDOW_SECONDS,
  type LearnerState, type SeriesDraft, type SeriesEvent, type SeriesItem, type SeriesMode, type SeriesRun as Run, type SeriesTurn } from "@hospodar/domain";
import { nextSeries, phraseCards, seriesItem, speechAct } from "../content/reactionSeries.ts";
import { PhraseList, PhrasesScheduled } from "../ui/PhraseList.tsx";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { seriesDrafts, SERIES_DRAFT_ID } from "../storage/practiceDrafts.ts";
import { Eyebrow, ThresholdRoute } from "../ui/MissionChrome.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { Icon } from "../ui/icons.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { OWN_TAKE_CONSENT_UK, dropSound, useTakeRecorder } from "../ui/OwnTake.tsx";
import { OwnSpeechText } from "../ui/OwnSpeechText.tsx";

type Snap = { state: LearnerState; revision: number };
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** A take is a short reaction; without an own time window it is cut off after a minute. */
const TAKE_MAX_MS = 60_000;
const AGAIN = "again";
const movesUk = (t: SeriesTurn) => `${t.moves!.length}\u00a0з\u00a03\u00a0кроків`;
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * «П'ять ситуацій поспіль» (pragmatic-speech-acts, yki-constructive-alignment, chunk-learning; LEARN-10, R04-L2): five short
 * situations answered aloud (or in writing) with nothing in between; then each own answer is heard or read again and checked
 * against the three moves of its speech act, and only after that check the possible answer and the act's phrases appear;
 * last, one act once more in a new situation. Ungraded; voice stays in this tab. Rules: packages/domain/src/reactionSeries.ts.
 */
export function SeriesRun({ repository, snapshot, onSaved, onExit, onAgain }: {
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onExit: () => void; onAgain: () => void;
}) {
  // COG-11: an unfinished series continues at the same situation (the voice does not: it is never stored).
  const [kept] = useState(() => { const d = seriesDrafts.read()[SERIES_DRAFT_ID]; const got = restoreSeriesDraft(d, id => !!seriesItem(id)); return got && d ? { ...got, draft: d } : null; });
  const [items] = useState<SeriesItem[]>(() => kept ? kept.draft.ids.map(id => seriesItem(id)!) : nextSeries(knownTaskIds(snapshot.state)));
  const [run, setRun] = useState<Run | null>(kept?.run ?? null);
  const [events, setEvents] = useState<SeriesEvent[]>(kept?.events ?? []);
  const [value, setValue] = useState(kept?.value ?? "");
  const [mode, setMode] = useState<SeriesMode>("aloud");
  const [consent, setConsent] = useState(false);
  const [timed, setTimed] = useState(false);
  const [marks, setMarks] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [takes, setTakes] = useState<Record<string, string>>({});
  const urls = useRef<string[]>([]);
  useEffect(() => () => { urls.current.forEach(dropSound); }, []);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const seen = useRef(false);
  const place = run ? `${run.phase}:${run.phase === "again" ? 0 : run.at}` : "start";
  useLayoutEffect(() => { if (seen.current) { heading.current?.focus(); window.scrollTo(0, 0); } seen.current = true; }, [place]);
  useEffect(() => {
    if (!run || saveState === "saved") return;
    try {
      seriesDrafts.write(SERIES_DRAFT_ID, { ids: run.turns.map(t => t.id), mode: run.mode, events, value, savedAt: new Date().toISOString() } satisfies SeriesDraft);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершену серію: після перезавантаження вона почнеться заново."); }
  }, [events, value, run?.mode]);

  function act(e: SeriesEvent) {
    if (!run) return;
    setError(null);
    try { setRun(seriesReducer(run, e)); setEvents(x => [...x, e]); setValue(""); setMarks([]); }
    catch { setError("Спершу напиши відповідь."); }
  }
  const keepTake = (key: string, url: string) => { urls.current.push(url); setTakes(t => ({ ...t, [key]: url })); };
  async function finish() {
    if (!run || busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    try {
      const done = seriesReducer(run, { type: "FINISH" });
      const known = knownTaskIds(snapshot.state);
      const next = scheduleMarkedWords(seriesEvidence(done, id => known.has(id)).reduce((state, row) => addDiagnostic(state, row), snapshot.state),
        done.marked.filter(id => phraseCards.some(c => c.id === id)));                       // marked phrases, in the same atomic write
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      onSaved(verified); setSaveState("saved"); setRun(done);
      try { seriesDrafts.clear(SERIES_DRAFT_ID); } catch { /* saved; the leftover series would only be offered again */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Серія лишилася на цьому пристрої. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  /** Every situation was passed over: nothing to save, and the same five are still new next time. */
  function leaveEmpty() { try { seriesDrafts.clear(SERIES_DRAFT_ID); } catch { /* offered again */ } onExit(); }

  // the newest answer that was recorded: the one in the new situation, else the last of the five
  const spokenLast = run ? (run.again && takes[AGAIN + run.again.id]) ?? run.turns.map(t => takes[t.id]).filter(Boolean).pop() : undefined;
  const turn = run ? (run.phase === "again" ? run.again! : run.turns[run.at]!) : null;
  const item = turn ? seriesItem(turn.id)! : null;
  const n = run?.turns.length ?? items.length;
  const title = !run ? "П'ять ситуацій поспіль"
    : run.phase === "speak" ? `Ситуація ${run.at + 1} з ${n}`
    : run.phase === "review" ? `Подивись на себе: ${run.at + 1} з ${n}`
    : run.phase === "again" ? "Ще раз, але по-новому" : "Готово";
  const answer = (key: string) => (
    <AnswerBox key={key} mode={run!.mode} consent={consent} timed={timed} value={value} onValue={setValue} onTake={url => keepTake(key, url)}
      onDone={() => act(run!.mode === "written" ? { type: "ANSWER", text: value } : { type: "ANSWER" })} last={run!.phase === "speak" && run!.at + 1 === n} error={error}
      onPass={run!.phase === "speak" ? () => act({ type: "PASS" }) : null} />
  );
  return (
    <section className="panel" data-accent="speaking" aria-labelledby="sr-title">
      <Eyebrow accent="speaking">Навчання · говоріння в ситуаціях</Eyebrow>
      <h1 id="sr-title" ref={heading} tabIndex={-1}>{title}</h1>
      {run && <ThresholdRoute steps={["П'ять ситуацій", "Подивись на себе", "Нова ситуація"]} current={{ speak: 0, review: 1, again: 2, done: 3 }[run.phase]} accent="speaking" />}
      <TrustNote many of={items.flatMap(i => [i, speechAct(i)])}>Відповіді не оцінюються автоматично.</TrustNote>
      {kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершену серію відновлено — з того самого місця.{kept.run.mode === "aloud" ? " Голосу в ній немає: записи не зберігаються." : ""}</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {!run && (
        <form onSubmit={e => { e.preventDefault(); setRun(startSeries(items.map(i => i.id), mode)); }} noValidate>
          <p>П'ять коротких ситуацій, одна за одною, без підказок між ними. Потім подивишся на свої відповіді, побачиш зразки й скажеш одну ще раз — у новій ситуації. Можна перерватися: незавершена серія збережеться на цьому пристрої.</p>
          <fieldset className="choices-set">
            <legend>Як відповідатимеш?</legend>
            <label className="radio"><input type="radio" name="sr-mode" checked={mode === "aloud"} onChange={() => setMode("aloud")} /> Уголос</label>
            <label className="radio"><input type="radio" name="sr-mode" checked={mode === "written"} onChange={() => setMode("written")} /> Письмово — якщо зараз не можна говорити</label>
          </fieldset>
          {mode === "aloud" && (
            <fieldset className="choices-set">
              <legend>За бажанням</legend>
              <label className="radio"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> Записати мене, щоб потім послухати. {OWN_TAKE_CONSENT_UK.replace(/^За бажанням: дозволяю записати мій голос/, "Голос лишається")}</label>
              <label className="radio"><input type="checkbox" checked={timed} onChange={e => setTimed(e.target.checked)} /> {SERIES_WINDOW_SECONDS} секунд на відповідь. Це навчальний час, а не офіційний час YKI.</label>
            </fieldset>
          )}
          <div className="actions">
            <button type="submit" className="btn">Почати</button>
            <button type="button" className="btn secondary" onClick={onExit}>До списку</button>
          </div>
        </form>
      )}

      {run && item && run.phase === "speak" && (
        <>
          <Situation item={item} />
          {answer(item.id)}
        </>
      )}

      {run && item && turn && run.phase === "review" && (
        <>
          <Situation item={item} goal={turn.answered} />
          {!turn.answered ? (
            <>
              <p>Цю ситуацію пропущено. Можна відповісти тепер, без поспіху, або лишити її на іншу серію — тоді й зразок побачиш лише там.</p>
              {answer(item.id)}
            </>
          ) : <LookBack turn={turn} item={item} mode={run.mode} take={takes[turn.id]} marks={marks} onMarks={setMarks} onCheck={() => act({ type: "CHECK", moves: marks })}
            marked={run.marked} onPhrase={id => act({ type: "MARK_PHRASE", id })} />}
          {(modelOpen(turn) || !turn.answered) && (
            <div className="actions">
              <button type="button" className={turn.answered ? "btn" : "btn secondary"} onClick={() => act({ type: "NEXT" })}>
                {!turn.answered ? "Лишити на іншу серію" : run.at + 1 < n ? "Наступна відповідь" : "Далі: нова ситуація"}</button>
            </div>
          )}
        </>
      )}

      {run && item && turn && run.phase === "again" && (
        <>
          <p>Дія та сама: <strong>{lower(speechAct(item).name_uk)}</strong>. Ситуація інша, зразка немає.</p>
          <p className="prompt" lang="fi" data-testid="series-new">{item.transfer_prompt_fi}</p>
          {!turn.answered ? (
            <>
              {answer(AGAIN + item.id)}
              {run.turns.filter(t => t.answered && t.id !== item.id).length > 0 && (
                <details className="series-other">
                  <summary>Обрати іншу дію</summary>
                  <ul className="choices">
                    {run.turns.filter(t => t.answered && t.id !== item.id).map(t => (
                      <li key={t.id}><button type="button" className="choice" onClick={() => act({ type: "CHOOSE", id: t.id })}>
                        <span>{speechAct(seriesItem(t.id)!).name_uk}</span><small>{movesUk(t)}</small></button></li>
                    ))}
                  </ul>
                </details>
              )}
              <div className="actions"><button type="button" className="btn secondary" disabled={saveState === "saving"} onClick={() => void finish()}>Досить на сьогодні — зберегти</button></div>
            </>
          ) : (
            <>
              <OwnAnswer mode={run.mode} text={turn.text} take={takes[AGAIN + turn.id]} />
              {turn.moves === null
                ? <><Moves item={item} marks={marks} onMarks={setMarks} /><div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CHECK", moves: marks })}>Готово</button></div></>
                : <><MovesResult item={item} turn={turn} /><div className="actions"><button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish()}>{saveState === "saving" ? "Зберігаю…" : "Зберегти серію"}</button></div></>}
            </>
          )}
          {error && turn.answered && <p className="feedback error" role="alert">{error}</p>}
        </>
      )}

      {run?.phase === "done" && (run.turns.some(t => t.answered) ? (
        <>
          <ul className="series-moves" data-testid="series-summary">
            {run.turns.map(t => { const i = seriesItem(t.id)!; return (
              <li key={t.id}><strong>{speechAct(i).name_uk}</strong> <span className="muted">{t.answered ? movesUk(t) : "лишилася на іншу серію"}{run.again?.answered && run.again.id === t.id ? `; у новій ситуації — ${run.again.moves!.length} з 3` : ""}</span></li>
            ); })}
          </ul>
          <p className="muted">Кроки позначаєш ти сам(а): це самоперевірка, а не оцінка й не рівень.</p>
          {run.mode === "written" && <OwnTextLook id="series-own" texts={[...run.turns.map(t => t.text), run.again?.text ?? ""].filter(Boolean)} spoken />}
          {spokenLast && <OwnSpeechText id="series" url={spokenLast} />}
          <div className="feedback" role="status" data-testid="series-done">
            <p>Збережено на цьому пристрої. У наступній серії будуть інші ситуації.</p>
            <PhrasesScheduled count={run.marked.length} />
            <div className="actions">
              <button type="button" className="btn" onClick={onAgain}>Ще одна серія</button>
              <button type="button" className="btn secondary" onClick={onExit}>До списку</button>
            </div>
          </div>
        </>
      ) : (
        <>
          <p>Цього разу всі ситуації лишилися на потім. Вони чекатимуть у наступній серії.</p>
          <div className="actions"><button type="button" className="btn" onClick={leaveEmpty}>До списку</button></div>
        </>
      ))}
    </section>
  );
}

/** The situation in Finnish, as it is met; the goal in Ukrainian is one tap away while speaking and in view when looking back. */
function Situation({ item, goal }: { item: SeriesItem; goal?: boolean }) {
  return (
    <>
      <p className="prompt" lang="fi" data-testid="series-situation">{item.stimulus_fi}</p>
      {goal ? <p className="muted">Що треба було зробити: <UkWithFi text={lower(item.objective_uk)} /></p>
        : <details key={item.id}><summary>Що треба зробити? (українською)</summary><p><UkWithFi text={item.objective_uk} /></p></details>}
    </>
  );
}

/** One answer: aloud with an optional take and an optional own time window, or in writing. Nothing moves on by itself. */
function AnswerBox({ mode, consent, timed, value, onValue, onTake, onDone, onPass, last, error }: {
  mode: SeriesMode; consent: boolean; timed: boolean; value: string; onValue: (v: string) => void; onTake: (url: string) => void; onDone: () => void; onPass: (() => void) | null; last: boolean; error: string | null;
}) {
  const { supported, state, start, stop } = useTakeRecorder(url => { onTake(url); setTaken(true); if (leaving.current) onDone(); }, timed ? SERIES_WINDOW_SECONDS * 1000 : TAKE_MAX_MS);
  const leaving = useRef(false);
  const [taken, setTaken] = useState(false);                             // the take was cut off at its limit: the answer is given, only the step forward is left
  const [left, setLeft] = useState<number | null>(null);                 // seconds of the own window; null = not started
  const speaking = left !== null || state === "recording";
  const ticking = left !== null && left > 0;
  useEffect(() => {
    if (!ticking) return;
    const t = window.setInterval(() => setLeft(s => (s === null ? null : Math.max(0, s - 1))), 1000);
    return () => window.clearInterval(t);
  }, [ticking]);
  const record = consent && supported && state !== "denied";
  async function begin() { if (record) await start(); if (timed) setLeft(SERIES_WINDOW_SECONDS); }
  function done() {
    if (state === "recording") { leaving.current = true; stop(); return; }           // the take is kept first, then the next situation opens
    onDone();
  }
  const forward = onPass ? (last ? "Готово — до моїх відповідей" : "Готово — далі") : "Готово";
  const pass = onPass && <button type="button" className="btn secondary" onClick={onPass}>Пропустити</button>;
  if (mode === "written") return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); onDone(); }} noValidate>
      <label className="field" htmlFor="sr-text">Твоя відповідь фінською</label>
      <textarea id="sr-text" className="answer" lang="fi" rows={3} maxLength={SERIES_MAX_CHARS} value={value} onChange={e => onValue(e.target.value)} />
      <FinnishLetters target="sr-text" />
      {error && <p className="feedback error" role="alert">{error}</p>}
      <div className="actions"><button type="submit" className="btn">{forward}</button>{pass}</div>
    </form>
  );
  const needsStart = (record || timed) && !speaking && !taken;
  return (
    <div>
      {state === "denied" && <p className="feedback warn" role="alert">Мікрофон недоступний або доступ не дозволено. Говори без запису — серія працює так само.</p>}
      {!speaking && <p>{taken ? "Запис завершено: він триває щонайбільше хвилину." : "Скажи відповідь уголос фінською."}</p>}
      {speaking && <p role="status">{state === "recording" ? "Іде запис. " : ""}{left === null ? "Говори." : left > 0 ? "Говори." : "Час вийшов. Договори речення й іди далі."}</p>}
      {left !== null && left > 0 && <p className="series-clock" aria-hidden="true">{left} с</p>}
      <div className="actions">
        {needsStart
          ? <button type="button" className="btn" onClick={() => void begin()}><Icon name="mic" /> Почати відповідь</button>
          : <button type="button" className="btn" onClick={done}>{forward}</button>}
        {pass}
      </div>
    </div>
  );
}

function OwnAnswer({ mode, text, take }: { mode: SeriesMode; text: string; take: string | undefined }) {
  if (mode === "written") return <><p>Твоя відповідь:</p><p className="own-answer-text" lang="fi" data-testid="series-own">{text}</p></>;
  return take ? <><p>Послухай себе:</p><audio controls preload="none" src={take} aria-label="Твоя відповідь" /></>
    : <p>Запису немає. Згадай, що саме ти сказав(ла), або повтори вголос.</p>;
}
/** The three moves of the act, ticked by the learner about their own answer. */
function Moves({ item, marks, onMarks }: { item: SeriesItem; marks: number[]; onMarks: (m: number[]) => void }) {
  return (
    <fieldset className="choices-set">
      <legend>{speechAct(item).name_uk}: які кроки були? <span className="muted">(самоперевірка — не оцінка)</span></legend>
      {speechAct(item).moves_uk.map((m, i) => (
        <label key={m} className="radio"><input type="checkbox" checked={marks.includes(i)} onChange={e => onMarks(e.target.checked ? [...marks, i] : marks.filter(x => x !== i))} /> <UkWithFi text={m} /></label>
      ))}
    </fieldset>
  );
}
function MovesResult({ item, turn }: { item: SeriesItem; turn: SeriesTurn }) {
  const missing = speechAct(item).moves_uk.filter((_, i) => !turn.moves!.includes(i));
  return <div data-testid="series-moves"><p><strong>{speechAct(item).name_uk}: {movesUk(turn)}.</strong>{missing.length > 0 && " Наступного разу перевір себе ще раз:"}</p>
    {missing.length > 0 && <ul className="series-missing">{missing.map(m => <li key={m}><UkWithFi text={m} /></li>)}</ul>}</div>;
}
/** Own answer first, then the own check, and only then the possible answer, the tip and the act's phrases. */
function LookBack({ turn, item, mode, take, marks, onMarks, onCheck, marked, onPhrase }: { marked: readonly string[]; onPhrase: (cardId: string) => void; turn: SeriesTurn; item: SeriesItem; mode: SeriesMode; take: string | undefined; marks: number[]; onMarks: (m: number[]) => void; onCheck: () => void }) {
  const act = speechAct(item);
  return (
    <>
      <OwnAnswer mode={mode} text={turn.text} take={take} />
      {!modelOpen(turn)
        ? <><Moves item={item} marks={marks} onMarks={onMarks} /><div className="actions"><button type="button" className="btn" onClick={onCheck}>Показати зразок</button></div></>
        : <>
          <MovesResult item={item} turn={turn} />
          <h2>Можна сказати так</h2>
          <p lang="fi" data-testid="series-model">{item.model_answer_fi}</p>
          <p className="muted"><UkWithFi text={item.feedback_uk} /></p>
          <PhraseList phrases={actPhrases(act)} marked={marked} onToggle={onPhrase} />
        </>}
    </>
  );
}
