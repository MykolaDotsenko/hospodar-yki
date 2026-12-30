import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { addDiagnostic, diagnosticEvidence, diagnosticListeningRepeat, diagnosticProbesUsed, diagnosticReadingRepeat, diagnosticReducer, diagnosticSummary, diagnosticView, keepFirstAttempts,
  listeningProbeFor, startDiagnostic, DiagnosticError, PRODUCTION_MAX_CHARS, type DiagnosticEvent, type DiagnosticSession, type LearnerState } from "@hospodar/domain";
import { baseline as B, probeMedia } from "../content/diagnostic.ts";
import { diagnosticPayload, validDiagnosticDraft } from "../storage/diagnosticDraft.ts";
import type { DiagnosticDraftRow, LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { Eyebrow, ThresholdRoute } from "../ui/MissionChrome.tsx";
import { Icon } from "../ui/icons.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { debouncedSave, savesSettled } from "../ui/leaveFlush.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { DiscardDraft } from "../ui/DiscardDraft.tsx";
import { StartReason, startStepLeft, startStepUk } from "../ui/StartReason.tsx";
import { adviceFor } from "../content/startPacks.ts";
import { courseStage, courseUnits } from "../content/course.ts";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { AudioNotesBack, AudioNotesBox, EMPTY_AUDIO_NOTES, type AudioNotesValue } from "../ui/AudioNotes.tsx";
import type { RecordingProblem } from "../ui/recording.ts";

type Snap = { state: LearnerState; revision: number };
/** Where each next step leads: the summary's rows open the matching LEARN screen (UIO-01, actionable next step). */
export type DiagnosticNextView = "reading" | "listening" | "writing" | "dialogue" | "mission" | "course" | "startcheck";
const NEXT_UK: Record<string, { to: DiagnosticNextView; title: string; advice: string }> = {
  reading_detail: { to: "reading", title: "Читання", advice: "перечитай речення з ключовими словами часу й заперечення (ei, eikä, mutta)." },
  writing_points: { to: "writing", title: "Письмо", advice: "у наступному тексті признач кожному пункту завдання окреме речення." },
  speaking_points: { to: "dialogue", title: "Говоріння", advice: "перед відповіддю склади короткий план із пунктів завдання." },
  listening_detail: { to: "listening", title: "Аудіювання", advice: "слухай спершу головне — хто, де, що змінилося, — потім деталі; текст запису відкривай лише після відповідей." },
  listening_next: { to: "listening", title: "Аудіювання", advice: "далі — нові записи, кожен зі своїми питаннями." },
  listening_missions: { to: "listening", title: "Аудіювання", advice: "у цьому проході не перевірялося — почни з першого запису в місіях." },
  grammar_in_context: { to: "mission", title: "Граматика в контексті", advice: "щоденна місія: спершу власна відповідь, потім підказка." },
};
type Loaded = { kind: "loading" } | { kind: "ready"; draft: DiagnosticDraftRow | null; blocked: string | null };
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const ERR_UK: Record<string, string> = {
  TOO_SHORT: "Напиши щонайменше 20 символів — хоч кілька речень.",
  EMPTY_RESPONSE: "Запиши голос або напиши свій усний план.",
  INVALID_ANSWER: "Обери відповідь.",
  AUDIO_NOT_STARTED: "Спершу ввімкни запис — питання стануть активними.",
};

/** One short probe per skill. Writing/speaking are never scored; the voice stays in this tab only. */
export function DiagnosticScreen({ repository, snapshot, onSaved, onHome, onOpen }: {
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void; onOpen: (to: DiagnosticNextView) => void;
}) {

  // PER-01: a new run plays the first listening recording this learner has not met.
  const [s, setS] = useState<DiagnosticSession>(() => startDiagnostic(B, listeningProbeFor(snapshot.state, B)));
  const current = useRef(s); current.current = s;
  const snap = useRef(snapshot); snap.current = snapshot;
  const [text, setText] = useState(""), textRef = useRef("");
  const [pick, setPick] = useState<number | null>(null), pickRef = useRef<number | null>(null);
  const [loaded, setLoaded] = useState<Loaded>({ kind: "loading" });
  const [working, setWorking] = useState(false), busy = useRef(false);
  const [message, setMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "dirty" | "saving" | "saved" | "error">("idle");
  const revision = useRef(0), savedPayload = useRef(""), generation = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const heading = useRef<HTMLHeadingElement>(null);
  const v = diagnosticView(s, B);
  // LE-01: «ще раз» repeats reading questions whose keys were shown before — practice, never new first answers.
  const repeat = diagnosticReadingRepeat(snapshot.state, s, B);
  const listeningRepeat = diagnosticListeningRepeat(snapshot.state, s, B);
  const [notes, setNotes] = useState<AudioNotesValue>(EMPTY_AUDIO_NOTES);          // own notes while listening: this tab only
  const [recProblem, setRecProblem] = useState<RecordingProblem | null>(null);
  const [normalTempo, setNormalTempo] = useState(false);                     // a slower speed was asked for and put back
  useEffect(() => {
    let alive = true;
    void savesSettled().then(() => repository.readDiagnosticDraft()).then(row => {
      if (!alive) return;
      const invalid = row && (!validDiagnosticDraft({
        session: row.session, input: row.input, pick: row.pick, contentFingerprint: row.contentFingerprint,
      }, B) || row.learnerRevision !== snap.current.revision);
      if (row && !invalid) {
        current.current = row.session; setS(row.session);
        textRef.current = row.input; setText(row.input);
        pickRef.current = row.pick; setPick(row.pick);
        revision.current = row.revision;
        savedPayload.current = JSON.stringify(diagnosticPayload(row.session, row.input, row.pick, B));
        setSaveStatus("saved");
      }
      setLoaded({ kind: "ready", draft: row, blocked: invalid ? "Несумісна або застаріла чернетка діагностики. Відповіді приховано; нічого не перезаписано." : null });
    }).catch(e => { if (alive) { setLoadError(code(e)); setLoaded({ kind: "ready", draft: null, blocked: "Не вдалося прочитати чернетку. Дані не змінено." }); } });
    return () => { alive = false; };
  }, [repository]);
  // A step starts at its heading; the next reading question takes the focus in place (no jump above the text on a phone).
  const questionRef = useRef<HTMLSpanElement>(null);
  const lastStep = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (loaded.kind !== "ready" || loaded.blocked) return;
    const sameStep = lastStep.current === s.step; lastStep.current = s.step;
    if (sameStep && (s.step === "reading" || s.step === "listening") && questionRef.current) questionRef.current.focus();
    else heading.current?.focus();
  }, [loaded.kind, s.step, s.readingIndex, s.listening?.index]);
  const setTyped = (t: string) => { textRef.current = t; setText(t); generation.current++; setMessage(null); setSaveStatus("dirty"); };
  const setChoice = (p: number) => { pickRef.current = p; setPick(p); generation.current++; setMessage(null); setSaveStatus("dirty"); };
  const failure = (e: unknown) => { setSaveStatus("error"); setMessage("Збереження не підтверджене (" + code(e) + "). " + writeFailureAdvice(e)); };
  function checkpoint(session: DiagnosticSession, input: string, pick: number | null): Promise<void> {
    const payload = diagnosticPayload(session, input, pick, B);
    if (!validDiagnosticDraft(payload, B)) return Promise.reject(new Error("INVALID_DRAFT"));
    const signature = JSON.stringify(payload);
    const next = queue.current.then(async () => {
      if (signature === savedPayload.current) return;
      setSaveStatus("saving");
      const row = await repository.saveDiagnosticDraft(payload, snap.current.revision, revision.current);
      revision.current = row.revision; savedPayload.current = signature; setSaveStatus("saved");
    });
    queue.current = next.catch(() => {});
    return next;
  }
  useEffect(() => {
    if (loaded.kind !== "ready" || loaded.blocked || busy.current || s.step === "summary" ||
        (s.step === "speaking_check" && s.speaking.voiceRecorded) ||
        (s.step === "reading" && pick === null && revision.current === 0)) return;
    const id = generation.current;
    return debouncedSave(() => {      // at the end of the pause, or at once when the learner leaves
      if (id !== generation.current) return;
      return checkpoint(current.current, textRef.current, pickRef.current).catch(failure);
    });
  }, [loaded.kind, s, text, pick]);
  // A voice clip lives only in this tab: the durable draft keeps the typed plan, or returns to the speaking step.
  const durableOf = (next: DiagnosticSession): DiagnosticSession => {
    const voice = next.step === "speaking_check" && next.speaking.voiceRecorded;
    return voice ? (next.speaking.text ? { ...next, speaking: { ...next.speaking, voiceRecorded: false } }
      : { ...next, step: "speaking" as const, speaking: { text: "", voiceRecorded: false }, speakingChecked: [] }) : next;
  };
  // Self-check is a private tick, not a correctness key or completed evidence. It changes at once, like typing, and the
  // queued checkpoint saves it (CAS + readback; the status stays «dirty» until then). It is NOT gated on the save in
  // flight: that dropped a second quick tick, the box sprang back, and the summary then said it was not ticked.
  // Each tick toggles one point against the latest state, so two ticks between renders cannot undo each other.
  function selfCheck(point: number, on: boolean) {
    if (busy.current || loaded.kind !== "ready" || loaded.blocked) return;           // a step change is saving: boxes are disabled
    const latest = current.current;
    const had = latest.step === "writing_check" ? latest.writingChecked : latest.speakingChecked;
    let next: DiagnosticSession;
    try { next = diagnosticReducer(latest, B, { type: "SELF_CHECK", points: on ? [...had, point] : had.filter(x => x !== point) }); }
    catch (e) { setMessage(e instanceof DiagnosticError ? ERR_UK[e.code] ?? "Цей крок недоступний." : "Цей крок недоступний."); return; }
    current.current = next; setS(next); generation.current++; setMessage(null); setSaveStatus("dirty");
    void checkpoint(durableOf(next), "", null).catch(failure);
  }
  async function advance(event: DiagnosticEvent) {
    if (busy.current || loaded.kind !== "ready" || loaded.blocked) return;
    let next: DiagnosticSession;
    try { next = diagnosticReducer(current.current, B, event); }
    catch (e) { setMessage(e instanceof DiagnosticError ? ERR_UK[e.code] ?? "Цей крок недоступний." : "Цей крок недоступний."); return; }
    busy.current = true; setWorking(true); generation.current++; setMessage(null);
    try {
      await queue.current;
      await checkpoint(durableOf(next), "", null);
      current.current = next; setS(next); textRef.current = ""; setText(""); pickRef.current = null; setPick(null);
    } catch (e) { failure(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function saveSkill(skill: "reading" | "listening" | "writing" | "speaking") {
    if (busy.current || loaded.kind !== "ready" || loaded.blocked) return;
    const before = current.current;
    let after: DiagnosticSession;
    try { after = diagnosticReducer(diagnosticReducer(before, B, { type: "MARK_SAVED", skill }), B, { type: "CONTINUE" }); }
    catch { setMessage("Цей крок недоступний."); return; }
    busy.current = true; setWorking(true); generation.current++; setMessage(null);
    try {
      await queue.current;
      let history = snap.current.state;
      for (const ev of keepFirstAttempts(history, diagnosticEvidence(before, B, skill))) history = addDiagnostic(history, ev);
      if (skill !== "speaking") {
        await checkpoint(before, "", null);
        const result = await repository.commitDiagnosticDraftStep(history,
          diagnosticPayload(after, "", null, B), skill, snap.current.revision, revision.current);
        revision.current = result.draft.revision; savedPayload.current = JSON.stringify(diagnosticPayload(after, "", null, B));
        snap.current = result.snapshot; onSaved(result.snapshot);
      } else {
        const voiceOnly = before.speaking.voiceRecorded && !before.speaking.text;
        if (!voiceOnly) await checkpoint(before.speaking.voiceRecorded
          ? { ...before, speaking: { ...before.speaking, voiceRecorded: false } } : before, "", null);
        const result = await repository.finishDiagnosticDraft(history, snap.current.revision, revision.current, before.speaking.text, voiceOnly);
        snap.current = result; onSaved(result); revision.current = 0; savedPayload.current = "";
      }
      current.current = after; setS(after); textRef.current = ""; setText(""); pickRef.current = null; setPick(null); setSaveStatus("saved");
    } catch (e) { failure(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function pause() {
    if (busy.current || loaded.kind !== "ready" || loaded.blocked) return;
    busy.current = true; setWorking(true); generation.current++; setMessage(null);
    try {
      await queue.current;
      const before = current.current;
      const voice = before.step === "speaking_check" && before.speaking.voiceRecorded;
      const durable = voice ? (before.speaking.text
        ? { ...before, speaking: { ...before.speaking, voiceRecorded: false } }
        : { ...before, step: "speaking" as const, speaking: { text: "", voiceRecorded: false }, speakingChecked: [] }) : before;
      const input = voice ? "" : textRef.current, pick = voice ? null : pickRef.current;
      if (revision.current || input || pick !== null || durable.step !== "reading") {
        await checkpoint(durable, input, pick);
        const back = await repository.readDiagnosticDraft();
        if (!back || back.revision !== revision.current ||
            JSON.stringify(diagnosticPayload(back.session, back.input, back.pick, B)) !== JSON.stringify(diagnosticPayload(durable, input, pick, B)))
          throw new Error("READBACK_MISMATCH");
      }
      onHome();
    } catch (e) { failure(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function discard() {
    if (busy.current || loaded.kind !== "ready" || loaded.blocked) return;
    busy.current = true; setWorking(true); generation.current++; setMessage(null);
    try {
      await queue.current;
      if (revision.current) await repository.discardDiagnosticDraft(snap.current.revision, revision.current);
      onHome();
    } catch (e) { failure(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function discardBlocked() {
    if (loaded.kind !== "ready" || !loaded.draft || discarding) return;
    setDiscarding(true); setLoadError(null);
    try {
      await repository.discardDiagnosticDraft(snap.current.revision, loaded.draft.revision);
      setLoaded({ kind: "ready", draft: null, blocked: null });
      current.current = startDiagnostic(B, listeningProbeFor(snap.current.state, B)); setS(current.current);
      revision.current = 0; savedPayload.current = ""; textRef.current = ""; setText(""); pickRef.current = null; setPick(null);
    } catch (e) { setLoadError(code(e)); }
    finally { setDiscarding(false); }
  }
  if (loaded.kind === "loading") return <section className="panel" role="status">Читаю незавершену діагностику…</section>;
  if (loaded.blocked) return <section className="panel" aria-labelledby="dg-blocked">
    <h1 id="dg-blocked">Чернетка діагностики потребує уваги</h1>
    <p className="feedback warn" role="alert">{loaded.blocked}</p>
    {loadError && <p className="feedback error" role="alert">Помилка ({loadError}). Нічого не перезаписано.</p>}
    <div className="actions">
      {loaded.draft && <button type="button" className="btn danger"
        disabled={discarding || loaded.draft.learnerRevision !== snap.current.revision}
        onClick={() => void discardBlocked()}>Відкинути несумісну чернетку</button>}
      <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
    </div>
  </section>;
  const saveError = message && <p className="feedback error" role="alert">{message}</p>;
  const titles = { reading: "Читання", reading_feedback: "Читання: що вийшло", listening: "Аудіювання", listening_feedback: "Аудіювання: що вийшло",
    writing: "Письмо", writing_check: "Письмо: перевір себе", speaking: "Говоріння", speaking_check: "Говоріння: перевір себе", summary: "Що далі" };
  const route = v.withListening ? ["Читання", "Аудіювання", "Письмо", "Говоріння", "Підсумок"] : ["Читання", "Письмо", "Говоріння", "Підсумок"];
  const L = v.listening, media = L ? probeMedia(L.lessonId) : null;

  const dgAccent = s.step.startsWith("reading") ? "reading" as const : s.step.startsWith("listening") ? "listening" as const : s.step.startsWith("writing") ? "writing" as const : s.step.startsWith("speaking") ? "speaking" as const : "grammar" as const;
  return (
    <section className="panel" data-accent={dgAccent} aria-labelledby="dg-title">
      <Eyebrow accent={dgAccent}>Навчання · стартова діагностика · крок {v.stepNumber} з {v.stepCount}</Eyebrow>
      <h1 id="dg-title" ref={heading} tabIndex={-1}>{titles[s.step]}</h1>
      <ThresholdRoute steps={route} current={v.stepNumber - 1} accent={dgAccent} />
      <TrustNote of={[B.reading, B.writing[0], B.speaking[0], ...(L ? [L.lessonId] : [])]}>Це не рівень CEFR чи YKI.</TrustNote>
      {loaded.draft && s.step !== "summary" && <p className="feedback" role="status">Відновлено незавершену діагностику з цього пристрою.</p>}

      {(s.step === "reading" || s.step === "reading_feedback") && repeat && <p className="muted" data-testid="dg-repeat">Ці питання вже були в твоїй діагностиці: цього разу відповіді — повторення, без балу. Перші відповіді лишаються такими, як були.</p>}
      {s.step === "reading" && v.question && (
        <>
          <h2 lang="fi">{v.text.title_fi}</h2>
          <div className="prompt" lang="fi">{v.text.text_fi}</div>
          <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (pick === null) { setMessage(ERR_UK.INVALID_ANSWER!); return; }
            void advance({ type: "ANSWER_READING", questionId: v.question!.id, optionIndex: pick }); }}>
            <fieldset className="choices-set">
              <legend><span ref={questionRef} tabIndex={-1} className="question-focus"><span className="muted">Питання {v.question.n} з {v.question.of} · </span><span lang="fi">{v.question.prompt_fi}</span></span></legend>
              {v.question.choices.map(({ index, text_fi }) => (                               // shown order; the value is the file index
                <label key={`${v.question!.id}-${index}`} className="radio"><input type="radio" name="dq" checked={pick === index} onChange={() => setChoice(index)} /> <span lang="fi">{text_fi}</span></label>
              ))}
            </fieldset>
            
            <div className="actions"><button type="submit" className="btn">Відповісти</button></div>
          </form>
          <p className="muted">Перша відповідь фіксується; пояснення — після всіх питань.</p>
        </>
      )}

      {s.step === "reading_feedback" && v.reading && (
        <>
          <ol className="skill-lines">
            {v.reading.map(r => (
              <li key={r.id}><span lang="fi">{r.prompt_fi}</span><br />
                {/* Name both: a bare form after «Ще не так» read as the learner's own answer. */}
                {r.isCorrect
                  ? <><strong>{repeat ? "Збігається з ключем · повторення" : "Правильно з першої спроби"}</strong> · <span lang="fi"><span className="learning-cue">{r.key_fi}</span></span></>
                  : <><strong>Ще не так</strong> · твоя відповідь: <span lang="fi">{r.chosen_fi ?? "—"}</span> · ключ: <span lang="fi"><span className="learning-cue">{r.key_fi}</span></span></>}
                {r.explanation_uk && <><br /><span className="muted"><UkWithFi text={r.explanation_uk} /></span></>}
              </li>
            ))}
          </ol>
          <div className="actions"><button type="button" className="btn" disabled={working} onClick={() => void saveSkill("reading")}>{working ? "Зберігаю…" : v.withListening ? "Зберегти й далі: аудіювання" : "Зберегти й далі: письмо"}</button></div>
        </>
      )}

      {(s.step === "listening" || s.step === "listening_feedback") && listeningRepeat && <p className="muted" data-testid="dg-listening-repeat">Цей запис ти вже слухав(ла): цього разу відповіді — повторення, без балу. Перші відповіді лишаються такими, як були.</p>}
      {(s.step === "listening" || s.step === "listening_feedback") && L && media && (
        <>
          <h2 lang="fi">{L.title_fi}</h2>
          {s.step === "listening" && <p className="muted">Запис синтезовано одним голосом; це не автентичне мовлення YKI. Слухай скільки треба. Текст запису — лише після відповідей.</p>}
          {/* One player for the task and, after the answers, for listening again with the text (media rules). */}
          {media.audio
            ? <TaskAudio context={s.step === "listening" ? "learn-task" : "learn-after"} src={media.audio} label={`Äänite: ${L.title_fi}`} onProblem={setRecProblem}
                // A probe measures listening at the normal tempo: a slower speed from outside the app goes back to 1×.
                onSlower={() => setNormalTempo(true)}
                onStarted={() => { if (current.current.step === "listening" && !current.current.listening?.heard) void advance({ type: "LISTENING_STARTED" }); }}
                hint={s.step !== "listening" ? undefined : L.canSkip
                  ? "Аудіювання цього разу можна пропустити — кнопка «Пропустити аудіювання цього разу» нижче. Читання, письмо й говоріння від цього не зміняться."
                  : "Питання вже відкриті: відповідай з того, що почув(ла)."} />
            : <p className="feedback error" role="alert">Запису немає на цьому пристрої — аудіювання цього разу не перевірити чесно.</p>}
          {s.step === "listening" && normalTempo &&
            <p className="muted" role="status" data-testid="dg-normal-tempo">У діагностиці запис звучить у звичайному темпі — так видно, що ти вже розумієш на слух. Повільніше можна в місіях «Аудіювання» (тоді без оцінки).</p>}
          {s.step === "listening" && <>
            <AudioNotesBox notes={notes} onChange={setNotes} idPrefix="dg-note" />
            {L.question && (
              <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (pick === null) { setMessage(ERR_UK.INVALID_ANSWER!); return; }
                void advance({ type: "ANSWER_LISTENING", questionId: L.question!.id, optionIndex: pick }); }}>
                <fieldset className="choices-set" disabled={!L.heard || working}>
                  <legend><span ref={questionRef} tabIndex={-1} className="question-focus"><span className="muted">Питання {L.question.n} з {L.question.of} · </span><span lang="fi">{L.question.prompt_fi}</span></span></legend>
                  {L.question.choices.map(({ index, text_fi }) => (
                    <label key={`${L.question!.id}-${index}`} className="radio"><input type="radio" name="dlq" checked={pick === index} onChange={() => setChoice(index)} /> <span lang="fi">{text_fi}</span></label>
                  ))}
                </fieldset>
                {!L.heard && <p className="muted">Спершу ввімкни запис — питання стануть активними.</p>}
                <div className="actions"><button type="submit" className="btn" disabled={!L.heard}>Відповісти</button></div>
              </form>
            )}
            <p className="muted">Перша відповідь фіксується; ключі й текст запису — після всіх питань.</p>
            {L.canSkip && (recProblem !== null || !media.audio) && (
              <div className="actions">
                <button type="button" className="btn secondary" disabled={working} onClick={() => void advance({ type: "SKIP_LISTENING" })}>Пропустити аудіювання цього разу</button>
              </div>
            )}
          </>}
          {s.step === "listening_feedback" && L.feedback && <>
            <AudioNotesBack notes={notes} />
            <ol className="skill-lines">
              {L.feedback.map(r => (
                <li key={r.id}><span lang="fi">{r.prompt_fi}</span><br />
                  {r.isCorrect
                    ? <><strong>{listeningRepeat ? "Збігається з ключем · повторення" : "Правильно з першої спроби"}</strong> · <span lang="fi"><span className="learning-cue">{r.key_fi}</span></span></>
                    : <><strong>Ще не так</strong> · твоя відповідь: <span lang="fi">{r.chosen_fi ?? "—"}</span> · ключ: <span lang="fi"><span className="learning-cue">{r.key_fi}</span></span></>}
                  {r.explanation_uk && <><br /><span className="muted"><UkWithFi text={r.explanation_uk} /></span></>}
                </li>
              ))}
            </ol>
            {media.transcript && <details><summary>Текст запису — послухай ще раз і знайди відповіді</summary><div className="prompt transcript" lang="fi">{media.transcript}</div></details>}
            <div className="actions"><button type="button" className="btn" disabled={working} onClick={() => void saveSkill("listening")}>{working ? "Зберігаю…" : "Зберегти й далі: письмо"}</button></div>
          </>}
        </>
      )}

      {s.step === "writing" && (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); void advance({ type: "SUBMIT_WRITING", text: textRef.current }); }} noValidate>
          <div className="prompt" lang="fi">{v.writingTask.prompt_fi}</div>
          <p>Що має бути в тексті: <span lang="fi">{v.writingTask.points_fi.join(" · ")}</span>.</p>
          <label className="field" htmlFor="dg-writing">Твій текст фінською (без зразка; автоматично не оцінюється)</label>
          <textarea id="dg-writing" className="answer" lang="fi" rows={6} disabled={working} maxLength={PRODUCTION_MAX_CHARS} value={text} onChange={e => setTyped(e.target.value)} />
          <FinnishLetters target="dg-writing" disabled={working} />
          
          <div className="actions"><button type="submit" className="btn">Готово — перевірити себе</button></div>
        </form>
      )}

      {s.step === "writing_check" && (
        <SelfCheck points={v.writingTask.points_fi} checked={v.writingChecked} onToggle={selfCheck} disabled={working}
          own={<div className="prompt transcript" lang="fi">{v.writing}</div>} legend="Що з цього є у твоєму тексті?">
          <div className="actions"><button type="button" className="btn" disabled={working} onClick={() => void saveSkill("writing")}>{working ? "Зберігаю…" : "Зберегти без оцінки й далі: говоріння"}</button></div>
        </SelfCheck>
      )}

      {s.step === "speaking" && <Speaking task={v.speakingTask} text={text} setText={setTyped} error={message}
        onSubmit={voiceRecorded => void advance({ type: "SUBMIT_SPEAKING", text: textRef.current, voiceRecorded })} />}

      {s.step === "speaking_check" && (
        <SelfCheck points={v.speakingTask.points_fi} checked={v.speakingChecked} onToggle={selfCheck} disabled={working}
          own={v.speaking.text ? <div className="prompt transcript" lang="fi">{v.speaking.text}</div> : <p className="muted">Голосовий запис зроблено (лише в цій вкладці, не зберігається).</p>}
          legend="Що з цього ти сказав(ла)?">
          <div className="actions"><button type="button" className="btn" disabled={working} onClick={() => void saveSkill("speaking")}>{working ? "Зберігаю…" : "Зберегти без оцінки й завершити"}</button></div>
        </SelfCheck>
      )}

      {s.step !== "summary" && <>
        {saveError}
        <p className="muted" role="status">{saveStatus === "dirty" ? "Є незбережені зміни." : saveStatus === "saving" ? "Зберігаю локально…" :
          saveStatus === "saved" ? "Чернетка збережена на пристрої." : saveStatus === "error" ? "Чернетку не підтверджено." :
          "Збереження почнеться після відповіді."}</p>
        {s.step === "speaking_check" && s.speaking.voiceRecorded &&
          <p className="muted">Аудіо тимчасове: якщо вийти, голосову відповідь доведеться повторити. Аудіофайли не зберігаються.</p>}
        <div className="actions">
          <button type="button" className="btn secondary" disabled={working} onClick={() => void pause()}>Зберегти та вийти</button>
          {/* Nothing typed, picked or saved yet → nothing to discard. With the reading keys on screen a restart would let the
              same questions be first-answered with the keys known (MOT-07, as in reading and listening): no discard there. */}
          {(saveStatus !== "idle" || revision.current > 0) && s.step !== "reading_feedback" && s.step !== "listening_feedback" &&
            <DiscardDraft label="Відкинути чернетку" disabled={working} onConfirm={() => void discard()} />}
        </div>
        {s.step === "reading_feedback" || s.step === "listening_feedback"
          ? <p className="muted" data-testid="no-discard">Ключі вже показано, тому відповіді з {s.step === "reading_feedback" ? "читання" : "аудіювання"} лишаються твоїми: їх не відкидають. Можна зберегти й повернутися пізніше.</p>
          : (saveStatus !== "idle" || revision.current > 0) &&
            <p className="muted">Відкидання чернетки не видаляє вже записані результати попередніх кроків. Для повного видалення відкрий «Мої дані».</p>}
      </>}
      {s.step === "summary" && <Summary s={s} state={snapshot.state} repeat={repeat} listeningRepeat={listeningRepeat} probesUsed={diagnosticProbesUsed(snapshot.state, B)} onHome={onHome} onOpen={onOpen} />}
    </section>
  );
}

function SelfCheck({ points, checked, onToggle, disabled, own, legend, children }: {
  points: string[]; checked: number[]; onToggle: (point: number, on: boolean) => void; disabled: boolean; own: ReactNode; legend: string; children: ReactNode;
}) {
  return (
    <>
      <p>Твоя відповідь (зафіксована):</p>
      {own}
      <fieldset className="choices-set" disabled={disabled}>
        <legend>{legend} <span className="muted">(самоперевірка — не оцінка)</span></legend>
        {points.map((p, i) => (
          <label key={p} className="radio"><input type="checkbox" checked={checked.includes(i)}
            onChange={e => onToggle(i, e.target.checked)} /> <span lang="fi">{p}</span></label>
        ))}
      </fieldset>
      {children}
    </>
  );
}

function Speaking({ task, text, setText, error, onSubmit }: {
  task: { prompt_fi: string; points_fi: string[] }; text: string; setText: (t: string) => void; error: string | null; onSubmit: (voice: boolean) => void;
}) {
  const supported = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  const [consent, setConsent] = useState(false);
  const [rec, setRec] = useState<"idle" | "recording" | "done" | { error: string }>("idle");
  const [url, setUrl] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  useEffect(() => () => { recorder.current?.stream.getTracks().forEach(t => t.stop()); }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream); const chunks: Blob[] = [];
      r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => { stream.getTracks().forEach(t => t.stop()); setUrl(URL.createObjectURL(new Blob(chunks, { type: r.mimeType || "audio/webm" }))); setRec("done"); };
      recorder.current = r; r.start(); setRec("recording");
    } catch { setRec({ error: "Мікрофон недоступний або доступ не дозволено. Напиши усний план нижче." }); }
  }
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit(rec === "done"); }} noValidate>
      <div className="prompt" lang="fi">{task.prompt_fi}</div>
      <p>Що сказати: <span lang="fi">{task.points_fi.join(" · ")}</span>. Вимова й мовлення автоматично не оцінюються.</p>
      {supported && (
        <div className="audio-box">
          <label className="radio"><input type="checkbox" checked={consent} disabled={rec === "recording"} onChange={e => setConsent(e.target.checked)} />
            Дозволяю записати мій голос лише в цій вкладці. Запис ніде не зберігається і нікуди не надсилається.</label>
          <div className="actions">
            {rec !== "recording"
              ? <button type="button" className="btn secondary" disabled={!consent} onClick={() => void start()}>{rec === "done" ? "Записати ще раз" : <><Icon name="mic" /> Почати запис</>}</button>
              : <button type="button" className="btn secondary" onClick={() => recorder.current?.stop()}><Icon name="stop" /> Зупинити</button>}
          </div>
          {rec === "recording" && <p role="status">Іде запис…</p>}
          {url && <><p className="muted">Послухай себе. Після виходу з цього кроку запис зникне.</p><audio controls src={url} /></>}
          {typeof rec === "object" && <p className="feedback warn" role="alert">{rec.error}</p>}
        </div>
      )}
      <label className="field" htmlFor="dg-speaking">{supported ? "Або (чи також) напиши свій усний план чи відповідь" : "Мікрофон недоступний — напиши свій усний план чи відповідь"}</label>
      <textarea id="dg-speaking" className="answer" lang="fi" rows={4} maxLength={PRODUCTION_MAX_CHARS} value={text} onChange={e => setText(e.target.value)} />
      <FinnishLetters target="dg-speaking" />
      
      <div className="actions"><button type="submit" className="btn" disabled={rec === "recording"}>Готово — перевірити себе</button></div>
    </form>
  );
}

function Summary({ s, state, repeat, listeningRepeat, probesUsed, onHome, onOpen }: { s: DiagnosticSession; state: LearnerState; repeat: boolean; listeningRepeat: boolean; probesUsed: boolean; onHome: () => void; onOpen: (to: DiagnosticNextView) => void }) {
  const sum = diagnosticSummary(s, B);
  const advice = courseUnits.length > 0 ? adviceFor(state) : null, left = advice ? startStepLeft(advice) : "none";
  return (<>
    <div role="status">
      <ul className="skill-lines">
        <li><strong>Читання:</strong> {repeat
          ? <>{sum.reading.correct} з {sum.reading.total} збіглися з ключем — це повторення тих самих питань, без балу; перші відповіді лишаються такими, як були.</>
          : <>{sum.reading.correct} з {sum.reading.total} з першої спроби{sum.reading.tooFewForConclusion ? " — замало питань для висновку" : ""}.</>}</li>
        <li><strong>Аудіювання:</strong> {!sum.listening ? probesUsed && !s.listening ? "усі записи діагностики ти вже слухав(ла), тож у цьому проході без аудіювання — повтор нічого б не виміряв." : "не перевірялося в цьому проході."
          : sum.listening.skipped ? "пропущено — запис не відтворився на цьому пристрої."
          : listeningRepeat ? <>«<span lang="fi">{sum.listening.title_fi}</span>»: {sum.listening.correct} з {sum.listening.total} збіглися з ключем — це повторення запису, без балу; перші відповіді лишаються такими, як були.</>
          : <>«<span lang="fi">{sum.listening.title_fi}</span>»: {sum.listening.correct} з {sum.listening.total} з першої спроби{sum.listening.tooFewForConclusion ? " — замало питань для висновку" : ""}.</>}</li>
        <li><strong>Письмо:</strong> збережено без оцінки.{sum.writingMissing_fi.length ? <> Ти не позначив(ла): <span lang="fi">{sum.writingMissing_fi.join(", ")}</span>.</> : " Ти позначив(ла) всі пункти завдання."}</li>
        <li><strong>Говоріння:</strong> {sum.speakingMode === "voice" ? "голосом (запис не збережено)" : "текстовий план"}, без оцінки.{sum.speakingMissing_fi.length ? <> Не позначено: <span lang="fi">{sum.speakingMissing_fi.join(", ")}</span>.</> : ""}</li>
      </ul>
    </div>
    {advice && <section aria-labelledby="dg-start-title" data-testid="dg-start">
      <h2 id="dg-start-title">Звідки почати курс: сходинка {courseStage(advice.stage).title}</h2>
      <StartReason advice={advice} />
      <div className="actions">
        {left !== "none" && <button type="button" className="btn" onClick={() => onOpen("startcheck")}>{startStepUk(advice)}</button>}
        <button type="button" className={left === "none" ? "btn" : "btn secondary"} onClick={() => onOpen("course")}>До курсу</button>
      </div>
    </section>}
    {/* Each next step is a row that opens its LEARN screen: the advice and the way to act on it in one place. */}
    <h2>Наступні кроки</h2>
    <ul className="choices" aria-label="Наступні кроки" data-testid="dg-next">
      {sum.next.map(n => { const x = NEXT_UK[n]!; return (
        <li key={n}><button type="button" className="choice" data-next={n} onClick={() => onOpen(x.to)}>
          <span>{x.title}</span><small><UkWithFi text={x.advice} /></small>
        </button></li>
      ); })}
    </ul>
    <p className="qualification">Це не рівень CEFR, не бал і не прогноз YKI. Письмо та говоріння не оцінюються автоматично.</p>
    <div className="actions">
      <button type="button" className={advice ? "btn secondary" : "btn"} onClick={onHome}>На головну</button>
    </div>
  </>);
}
