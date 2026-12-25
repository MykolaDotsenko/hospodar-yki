import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { addDiagnostic, dictoglossEvidence, dictoglossReducer, dictoglossView, startDictogloss, DICTOGLOSS_MAX_CHARS,
  type DictoglossEvent, type DictoglossJudgement, type DictoglossSession, type LearnerState, type ListeningLesson, type VttCue } from "@hospodar/domain";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { Icon } from "../ui/icons.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { KeepOffline } from "../ui/KeepOffline.tsx";
import { recordingNextTimeUk, recordingProblemUk, useRecordingProblem } from "../ui/recording.ts";
import { backToRow, startStep } from "../ui/stepStart.ts";

type Snap = { state: LearnerState; revision: number };
const JUDGE_UK: Record<DictoglossJudgement, string> = { most: "Майже все", main: "Головне", little: "Небагато" };
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

/**
 * Dictogloss (packages/domain/src/dictogloss.ts): one ~10 s segment of a lesson, heard at most twice, reconstructed in
 * Finnish from memory, then compared with its transcript. Short, so it is saved only when finished (verified readback).
 *
 * A listen is one the learner really heard (R7-10, R11-13): it is counted when the segment starts to sound, not at the
 * press. While the segment is on its way or sounds, its button is off, so a double tap cannot spend both listens on one
 * hearing. A recording that cannot play here is said so and spends nothing; after a failed load the same button tries
 * again. Without a heard segment the writing step stays closed — its text is the answer.
 */
export function DictoglossRun({ lesson, cue, cueIndex, cueCount, audioUrl, repository, snapshot, onSaved, onExit }: {
  lesson: ListeningLesson; cue: VttCue; cueIndex: number; cueCount: number; audioUrl: string;
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onExit: () => void;
}) {
  const [s, setS] = useState<DictoglossSession>(() => startDictogloss(lesson.id, cueIndex));
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  /** «starting»: pressed, not yet audible; «sounding»: the segment is heard. */
  const [player, setPlayer] = useState<"idle" | "starting" | "sounding">("idle");
  const asked = useRef(false);                 // a press that has not been counted yet
  const startedAt = useRef(0);                 // where the pressed segment starts (to see the time move)
  const [cutShort, setCutShort] = useState(false);   // the load failed after this listen had started to sound (and was counted)
  const rec = useRecordingProblem(audioUrl);
  const blocked = rec.problem === "unsupported" || rec.problem === "offline_missing";
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { startStep(heading.current); }, [s.phase]);            // each step starts at its heading, like every other run
  // After the segment the learner is back at the row of the listen button (it was off while the segment sounded).
  const listenRow = useRef<HTMLDivElement>(null), listenButton = useRef<HTMLButtonElement>(null), sounded = useRef(false);
  useEffect(() => {
    if (player === "sounding") sounded.current = true;
    else if (player === "idle" && sounded.current) { sounded.current = false; backToRow(listenRow.current, listenButton.current); }
  }, [player]);
  const v = dictoglossView(s, cue);

  function step(e: DictoglossEvent) {
    try { setS(dictoglossReducer(s, e)); setError(null); }        // reduce here, so a refused step is caught and explained
    catch (err) {
      const c = code(err);
      setError(c === "EMPTY" ? "Спершу напиши, що почув(ла)." : c === "NO_LISTEN" ? "Спершу прослухай уривок." : c === "NOT_JUDGED" ? "Спершу оціни сам(а), скільки вдалося відтворити." : "Цей крок зараз недоступний.");
    }
  }
  function play() {
    const a = audio.current;
    if (!a || player !== "idle" || blocked || v.listensLeft === 0) return;
    if (a.error) { a.load(); rec.recheck(); }                        // after a failed load the same button tries again
    else if (a.seeking || a.readyState === HTMLMediaElement.HAVE_NOTHING) a.load(); // cancel pending seek or initialize WebKit's preload=none
    asked.current = true; startedAt.current = cue.start; setPlayer("starting"); setCutShort(false); setError(null);
    if (a.currentTime !== cue.start) a.currentTime = cue.start; // don't seek an unloaded first segment to zero again
    void a.play().catch(() => { asked.current = false; setPlayer("idle"); });
  }
  /** The segment is audible: this press is a listen now. Later «playing» events (after buffering) count nothing. */
  function sounds() {
    if (!asked.current) return;
    asked.current = false; setPlayer("sounding");
    step({ type: "PLAYED" });
  }
  function failed() {
    setCutShort(player === "sounding");
    asked.current = false; setPlayer("idle"); rec.failed();
  }
  function stopAtBoundary(a: HTMLAudioElement) {
    // A timeupdate may arrive during a seek; do not pause a new play on the previous position.
    if (!a.seeking && !a.paused && a.currentTime >= cue.end) a.pause();
  }
  async function finish() {
    let done: DictoglossSession;
    try { done = dictoglossReducer(s, { type: "FINISH" }); } catch { setError("Спершу оціни сам(а), скільки вдалося відтворити."); return; }
    setSaving(true); setError(null);
    try {
      const next = addDiagnostic(snapshot.state, dictoglossEvidence(done));
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      onSaved(verified); setS(done);
    } catch (err) { setError(`Не збережено (${code(err)}). ${writeFailureAdvice(err)}`); }
    finally { setSaving(false); }
  }

  return (
    <section className="panel" data-accent="listening" aria-labelledby="dg-title">
      <Eyebrow accent="listening">Навчання · диктоглос · <span lang="fi">{lesson.title_fi}</span></Eyebrow>
      <h1 id="dg-title" ref={heading} tabIndex={-1}>{{ listen: "Послухай уривок", write: "Відтвори, що почув(ла)", compare: "Порівняй з оригіналом", done: "Готово" }[s.phase]}</h1>
      <TrustNote of={lesson}>Без автоматичної оцінки.</TrustNote>
      <p className="muted">Уривок {cueIndex + 1} з {cueCount}, близько {Math.round(cue.end - cue.start)} с. Синтетичний голос, один диктор.</p>
      <audio ref={audio} preload="none" src={audioUrl} onPlaying={sounds} onError={failed}
        onTimeUpdate={e => {
          const el = e.currentTarget;
          // Some engines (WebKit after a pause and a seek) play without a second «playing» event: time that moves is sound.
          if (asked.current && !el.paused && !el.seeking && el.currentTime > startedAt.current + 0.2) sounds();
          stopAtBoundary(el);
        }} onSeeked={e => stopAtBoundary(e.currentTarget)}
        onPause={() => setPlayer("idle")} onEnded={() => setPlayer("idle")} />

      {s.phase === "listen" && (
        <>
          <p>Послухай уважно — не більше двох разів. Можна робити короткі нотатки на папері. Тексту поки не буде.</p>
          <div className="actions" ref={listenRow}>
            <button ref={listenButton} type="button" className="btn secondary" disabled={player !== "idle" || blocked || v.listensLeft === 0} onClick={play}>
              <Icon name="listening" /> {player === "starting" ? "Запускаю запис…" : player === "sounding" ? "Уривок звучить…"
                : v.listensLeft === 2 ? "Прослухати уривок" : v.listensLeft === 1 ? "Прослухати ще раз (останній)" : "Прослухано двічі"}</button>
            <button type="button" className="btn" onClick={() => { if (v.canWrite) audio.current?.pause(); step({ type: "START_WRITING" }); }}>До письма</button>
          </div>
          {rec.problem && (
            <div className="feedback warn" role={rec.problem === "failed" ? "alert" : "status"} data-testid="recording-problem" data-problem={rec.problem}>
              <p>{rec.problem === "failed" && cutShort ? "Запис обірвався. Це прослуховування вже пораховано." : recordingProblemUk(rec.problem, audioUrl) + " Прослуховування не витрачено."}
                {rec.problem === "failed" && v.listensLeft > 0 && " Та сама кнопка спробує ще раз."}</p>
              {recordingNextTimeUk(rec.problem) && <p className="muted">{recordingNextTimeUk(rec.problem)}</p>}
              {blocked && <p>Без запису цей уривок не відтворити: його текст — це і є відповідь. Повернись до нього, коли запис буде доступний.</p>}
            </div>
          )}
          <KeepOffline key={audioUrl} src={audioUrl} problem={rec.problem} />
        </>
      )}

      {s.phase === "write" && (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); step({ type: "SUBMIT", text }); }} noValidate>
          <p>Напиши уривок фінською так близько до почутого, як можеш. Не страшно, якщо не все — відтвори зміст своїми словами.</p>
          <label className="field" htmlFor="dg-text">Твій текст фінською (без оцінки)</label>
          <textarea id="dg-text" className="answer" lang="fi" rows={4} maxLength={DICTOGLOSS_MAX_CHARS} value={text} onChange={e => setText(e.target.value)} />
          <FinnishLetters target="dg-text" />
          <div className="actions"><button type="submit" className="btn">Показати оригінал</button></div>
        </form>
      )}

      {(s.phase === "compare" || s.phase === "done") && v.marked && (
        <>
          <h2>Оригінал</h2>
          <p className="prompt transcript" lang="fi" data-testid="dg-original">
            {v.marked.map((w, i) => <span key={i}>{i > 0 && " "}{w.shared ? <mark className="dg-shared">{w.word}</mark> : w.word}</span>)}
          </p>
          <p className="muted">Підкреслено слова, які є і у твоєму тексті в тій самій формі. Інша форма чи синонім теж можуть бути правильними — це не бал.</p>
          <h2>Твій текст</h2>
          <p className="prompt transcript" lang="fi">{v.own}</p>
          {s.phase === "compare" && (
            <>
              <fieldset className="choices-set">
                <legend>Скільки змісту вдалося відтворити? <span className="muted">(оцінюєш ти — це не бал)</span></legend>
                <div className="actions">
                  {(Object.keys(JUDGE_UK) as DictoglossJudgement[]).map(j => (
                    <button key={j} type="button" className="btn secondary" aria-pressed={s.judged === j} onClick={() => step({ type: "JUDGE", judgement: j })}>{JUDGE_UK[j]}</button>
                  ))}
                </div>
              </fieldset>
              <div className="actions"><button type="button" className="btn" disabled={saving} onClick={() => void finish()}>{saving ? "Зберігаю…" : "Зберегти"}</button></div>
            </>
          )}
        </>
      )}
      {error && <p className="feedback error" role="alert">{error}</p>}
      {s.phase === "done" && <p className="feedback" role="status"><Icon name="ok" /> Збережено на цьому пристрої без оцінки.</p>}
      <div className="actions"><button type="button" className="btn secondary" disabled={saving} onClick={onExit}>До списку записів</button></div>
    </section>
  );
}
