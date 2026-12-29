import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { addDiagnostic, hasDiagnosticEvidence, keepFirstAttempts, markedWordIds, readingEvidence, readingReducer, readingView, scheduleMarkedWords, startReading, ReadingError,
  type LearnerState, type ReadingEvent, type ReadingItem, type ReadingJudgement, type ReadingSession, knownTaskIds } from "@hospodar/domain";
import { evidenceReadingItems, libraryAudio, readingGlossesDraft, readingItems } from "../content/reading.ts";
import { wordCards } from "../content/words.ts";
import { GlossBox, useWordGlosses, WordsScheduled } from "../ui/WordGlosses.tsx";
import { readingPayload, validReadingDraft } from "../storage/readingDraft.ts";
import type { LearnerRepository, ReadingDraftRow } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { Eyebrow, ThresholdRoute } from "../ui/MissionChrome.tsx";
import { Icon } from "../ui/icons.tsx";
import { MediationStep } from "./MediationStep.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { countUk, durationUk } from "../ui/formatUk.ts";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { packAbout, packSets, packsNext } from "../content/severalTexts.ts";
import { viewSets, viewsNext } from "../content/twoViews.ts";
import { realNext, realThemes } from "../content/realFinnish.ts";
import { thoughtNext, thoughtSets } from "../content/thoughtLine.ts";
import { debouncedSave } from "../ui/leaveFlush.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { DiscardDraft } from "../ui/DiscardDraft.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { TaskKind } from "../ui/TaskKind.tsx";
import { rowLabel } from "../content/taskLabels.ts";

type Snap = { state: LearnerState; revision: number };
type Loaded = { kind: "loading" } | { kind: "ready"; draft: ReadingDraftRow | null; blocked: string | null };
const JUDGE_UK: Record<ReadingJudgement, string> = { same: "Те саме за змістом", partly: "Частково", different: "Інше" };
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

export function ReadingScreen({ repository, snapshot, onSaved, onHome, initialId, back, listenFirst, onPacks, onViews, onThought, onReal }: {
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void; initialId?: string | null;
  /** The library's «Спершу послухати»: a text with a read-aloud recording opens by ear first (never a resumed draft). */
  listenFirst?: boolean;
  /** «Кілька текстів разом»: one set, or (null) their list. */ onPacks?: ((id: string | null) => void) | undefined;
  /** «Хід думки»: one set, or (null) their list. */ onThought?: ((id: string | null) => void) | undefined;
  /** «Справжня фінська»: one theme, or (null) their list. */ onReal?: ((id: string | null) => void) | undefined;
  /** «Дві думки про одне»: one set, or (null) their list. */ onViews?: ((id: string | null) => void) | undefined;
  /** Opened as a step of a place's «Ціла справа»: leaving the task (done, save and exit, discard) returns to that place. */
  back?: { label: string; go: () => void };
}) {
  // A place in «Моє господарство» may open one text directly; an unfinished draft still wins below.
  const [selected, setSelected] = useState<ReadingItem | null>(() => readingItems.find(i => i.id === initialId) ?? null);
  const [loaded, setLoaded] = useState<Loaded>({ kind: "loading" });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const openDraft = loaded.kind === "ready" && !loaded.blocked ? loaded.draft : null;
  const shownId = readingItems.find(i => i.id === openDraft?.session.itemId)?.id ?? selected?.id;
  useSubScreen(loaded.kind === "loading" ? null : loaded.blocked ? "blocked" : shownId ? `text:${shownId}` : "list");   // the list returns to the row of the text just left
  useEffect(() => {
    let alive = true;
    void repository.readReadingDraft().then(row => {
      if (!alive) return;
      const item = readingItems.find(i => i.id === row?.session?.itemId);
      const blocked = row && (!item || !validReadingDraft({
        session: row.session, input: row.input, contentFingerprint: row.contentFingerprint,
      }, item) || row.learnerRevision !== snapshot.revision)
        ? "Незавершене читання несумісне з поточним матеріалом або прогресом. Чернетку не відкрито, щоб не показати відповіді завчасно й не втратити роботу." : null;
      if (row && !blocked && item) setSelected(item); // Keep the completed stage mounted after atomic checkpoint removal.
      setLoaded({ kind: "ready", draft: row, blocked });
    }).catch(e => {
      if (alive) {
        setLoadError(code(e));
        setLoaded({ kind: "ready", draft: null, blocked: "Не вдалося прочитати незавершене читання. Нічого не перезаписано." });
      }
    });
    return () => { alive = false; };
  }, [repository, snapshot.revision]);

  async function discardBlocked() {
    if (loaded.kind !== "ready" || !loaded.draft || discarding) return;
    setDiscarding(true); setLoadError(null);
    try {
      await repository.discardReadingDraft(snapshot.revision, loaded.draft.revision);
      setLoaded({ kind: "ready", draft: null, blocked: null }); setSelected(null);
    } catch (e) { setLoadError(code(e)); }
    finally { setDiscarding(false); }
  }

  if (loaded.kind === "loading") return <section className="panel" role="status">Перевіряю незавершене читання…</section>;
  if (loaded.blocked) return (
    <section className="panel" aria-labelledby="rd-blocked">
      <h1 id="rd-blocked">Чернетка читання потребує уваги</h1>
      <p className="feedback warn" role="alert">{loaded.blocked}</p>
      {loadError && <p className="feedback error" role="alert">Помилка читання або відкидання ({loadError}). Нічого не перезаписано.</p>}
      <div className="actions">
        {loaded.draft && <button type="button" className="btn danger" disabled={discarding || loaded.draft.learnerRevision !== snapshot.revision}
          onClick={() => void discardBlocked()}>Відкинути несумісну чернетку</button>}
        <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
      </div>
      {loaded.draft?.learnerRevision !== snapshot.revision && <p className="muted">Онови сторінку: прогрес іншої вкладки не можна перезаписувати.</p>}
    </section>
  );
  const resume = loaded.draft ? readingItems.find(i => i.id === loaded.draft?.session.itemId) ?? null : null;
  const item = resume ?? selected;
  const clear = () => { setSelected(null); setLoaded({ kind: "ready", draft: null, blocked: null }); };
  if (item) return <Reading key={item.id} item={item} repository={repository} snapshot={snapshot}
    initialDraft={resume ? loaded.draft : null} onSaved={onSaved} onExit={back?.go ?? clear} onHome={back?.go ?? onHome} exitLabel={back?.label}
    listenFirst={Boolean(listenFirst)} />;
  const done = knownTaskIds(snapshot.state), pack = onPacks ? packsNext(snapshot.state) : null, views = onViews ? viewsNext(snapshot.state) : null, thought = onThought ? thoughtNext(snapshot.state) : null, real = onReal ? realNext(snapshot.state) : null;
  return (
    <section className="panel" data-accent="reading" aria-labelledby="rd-title">
      <Eyebrow accent="reading">Навчання · читання</Eyebrow>
      <h1 id="rd-title">Читання з доказами</h1>
      <p>Спершу відповідаєш сам(а). Потім бачиш відповіді й підсвічене місце в тексті, де це сказано.</p>
      <TrustNote many of={evidenceReadingItems}>Тексти, що є в симуляції YKI, тут не показуються.</TrustNote>
      <ul className="choices" aria-label="Тексти">
        {evidenceReadingItems.map(i => (
          <li key={i.id}><button type="button" className="choice" data-opens={`text:${i.id}`} onClick={() => setSelected(i)}>
            <span lang="fi">{i.title_fi}</span>
            <small>{rowLabel(i.id)} · {countUk(i.questions.length, ["питання", "питання", "питань"])}{done.has(`${i.id}-transfer`) ? " · уже прочитано" : ""}</small>
          </button></li>
        ))}
      </ul>
      {onReal && realThemes.length > 0 && (
        <>
          <h2>Справжня фінська</h2>
          <p className="muted">Блоги, новини й живі записи, зроблені не для підручника. Текст і запис чергуються, до кожного два питання.</p>
          <ul className="choices" aria-label="Справжня фінська">
            {real && <li><button type="button" className="choice" data-opens={`real:${real.set.id}`} onClick={() => onReal(real.set.id)}>
              <span>{real.set.title_uk}</span>
              <small>{real.set.level} · {real.due ? "сьогодні: новий текст і новий запис" : "наступна тема"}</small>
            </button></li>}
            <li><button type="button" className="choice" data-opens="real:all" onClick={() => onReal(null)}>
              <span>Усі теми</span>
              <small>{countUk(realThemes.length, ["тема", "теми", "тем"])} по п'ять уривків</small>
            </button></li>
          </ul>
        </>
      )}
      {onPacks && packSets.length > 0 && (
        <>
          <h2>Кілька текстів разом</h2>
          <p className="muted">Як на іспиті: різні тексти разом, порядок обираєш сам(а). З відліком часу або без нього.</p>
          <ul className="choices" aria-label="Кілька текстів разом">
            {pack && <li><button type="button" className="choice" data-opens={`packs:${pack.set.id}`} onClick={() => onPacks(pack.set.id)}>
              <span>{pack.set.title_uk}</span>
              <small>{pack.set.level} · {pack.due ? "сьогодні: три нові тексти" : `${packAbout(pack.set.pack).genres_uk}`}</small>
            </button></li>}
            <li><button type="button" className="choice" data-opens="packs:all" onClick={() => onPacks(null)}>
              <span>Усі набори</span>
              <small>{countUk(packSets.length, ["набір", "набори", "наборів"])} по три тексти, до кожного ще три через тиждень</small>
            </button></li>
          </ul>
        </>
      )}
      {onViews && viewSets.length > 0 && (
        <>
          <h2>Дві думки про одне</h2>
          <p className="muted">Двоє людей відповідають на те саме питання: хто що думає і яким тоном це сказано.</p>
          <ul className="choices" aria-label="Дві думки про одне">
            {views && <li><button type="button" className="choice" data-opens={`views:${views.set.id}`} onClick={() => onViews(views.set.id)}>
              <span>{views.set.title_uk}</span>
              <small>{views.set.level} · {views.due ? "сьогодні: два нові тексти" : "наступний набір"}</small>
            </button></li>}
            <li><button type="button" className="choice" data-opens="views:all" onClick={() => onViews(null)}>
              <span>Усі набори</span>
              <small>{countUk(viewSets.length, ["набір", "набори", "наборів"])}, до кожного ще два тексти через тиждень</small>
            </button></li>
          </ul>
        </>
      )}
      {onThought && thoughtSets.length > 0 && (
        <>
          <h2>Хід думки</h2>
          <p className="muted">Один автор, довший текст: куди веде думка, навіщо приклад, що сказано лише натяком.</p>
          <ul className="choices" aria-label="Хід думки">
            {thought && <li><button type="button" className="choice" data-opens={`thought:${thought.set.id}`} onClick={() => onThought(thought.set.id)}>
              <span>{thought.set.title_uk}</span>
              <small>{thought.set.level} · {thought.due ? "сьогодні: новий текст" : "наступний текст"}</small>
            </button></li>}
            <li><button type="button" className="choice" data-opens="thought:all" onClick={() => onThought(null)}>
              <span>Усі тексти</span>
              <small>{countUk(thoughtSets.length, ["текст", "тексти", "текстів"])}, до кожного ще один через тиждень</small>
            </button></li>
          </ul>
        </>
      )}
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

function Reading({ item, repository, snapshot, initialDraft, onSaved, onExit, onHome, exitLabel, listenFirst }: {
  item: ReadingItem; repository: LearnerRepository; snapshot: Snap; initialDraft: ReadingDraftRow | null;
  onSaved: (s: Snap) => void; onExit: () => void; onHome: () => void; exitLabel?: string; listenFirst: boolean;
}) {
  /**
   * Read-aloud recording of a library text (one synthetic voice). «Спершу послухати» opens the text by ear: the recording
   * without the text, an own one-line note that is neither saved nor judged, then the text and the questions exactly as
   * in a plain reading — the answers stay reading evidence, the listening itself is recorded nowhere. A reading resumed
   * from a draft has already shown its text, so it never starts by ear.
   */
  const readAloud = libraryAudio(item.id);
  const [byEar] = useState(() => Boolean(listenFirst && readAloud && !initialDraft));
  const [listening, setListening] = useState(byEar);
  const [heardNote, setHeardNote] = useState("");
  // Shown only when this screen OPENED from a kept draft — not when a later save re-reads it (that is no restore).
  const [restoredAtOpen] = useState(() => Boolean(initialDraft));
  // LE-01: questions answered in an earlier reading of this text had their keys shown then — this run repeats them as
  // practice. Fixed at open (the state before this run), so the labels do not flip once this run is saved.
  const [answeredBefore] = useState(() => new Set(item.questions.filter(q => q.type !== "open" && hasDiagnosticEvidence(snapshot.state, q.id)).map(q => q.id)));
  const [s, setS] = useState<ReadingSession>(() => initialDraft?.session ?? startReading(item));
  const latest = useRef(s); latest.current = s;
  const snap = useRef(snapshot); snap.current = snapshot;
  const [value, setValue] = useState(initialDraft?.input ?? "");
  const inputRef = useRef(initialDraft?.input ?? "");
  const draftRevision = useRef(initialDraft?.revision ?? 0);
  const lastWritten = useRef(initialDraft ? JSON.stringify(readingPayload(initialDraft.session, initialDraft.input, item)) : "");
  const queue = useRef<Promise<void>>(Promise.resolve());
  const generation = useRef(0);
  const busy = useRef(false);
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState<"idle" | "dirty" | "saving" | "saved" | "error">(initialDraft ? "saved" : "idle");
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const v = readingView(s, item);
  /**
   * Open a word's meaning. It is recorded in the session and written to the device draft at once, so a reload cannot
   * turn the answers after it back into independent ones; an answer is only accepted after that write (transition()).
   */
  const glossUi = useWordGlosses(item.text_fi, v.glosses, term => {
    if (busy.current) return false;
    let next: ReadingSession;
    try { next = readingReducer(latest.current, item, { type: "GLOSS", term }); } catch { return false; }
    const changed = JSON.stringify(next) !== JSON.stringify(latest.current);
    latest.current = next; setS(next);
    if (changed) void checkpoint(next, inputRef.current).catch(handleError);
    return true;
  });
  const withGlosses = glossUi.withGlosses;
  /** Mark an opened word «повторити згодом» (a toggle): kept in the session and its device draft, scheduled by finish(). */
  function markWord(term: string) {
    if (busy.current) return;
    let next: ReadingSession;
    try { next = readingReducer(latest.current, item, { type: "MARK_WORD", term }); } catch { return; }
    latest.current = next; setS(next);
    void checkpoint(next, inputRef.current).catch(handleError);
  }
  // A new phase starts at its heading; the next question of the same phase gets the focus itself, so on a phone the
  // learner stays at the question instead of being sent back above the whole text (and a screen reader reads it).
  const questionRef = useRef<HTMLSpanElement>(null);
  const lastPhase = useRef<string | null>(null);               // null until the first render: the screen opens at its heading
  useLayoutEffect(() => {
    const step = listening ? "listening" : s.phase;             // the text shown after listening is a new step: start at its heading
    const samePhase = lastPhase.current === step; lastPhase.current = step;
    if (samePhase && s.phase === "questions" && questionRef.current) questionRef.current.focus();
    else heading.current?.focus();
  }, [s.phase, s.index, listening]);

  function checkpoint(state: ReadingSession, input: string) {
    const payload = readingPayload(state, input, item);
    if (!validReadingDraft(payload, item)) return Promise.reject(new Error("INVALID_DRAFT"));
    const fingerprint = JSON.stringify(payload);
    const next = queue.current.then(async () => {
      if (fingerprint === lastWritten.current) return;
      setStatus("saving");
      const row = await repository.saveReadingDraft(payload, snap.current.revision, draftRevision.current);
      draftRevision.current = row.revision;
      lastWritten.current = fingerprint;
      setStatus("saved");
    });
    queue.current = next.catch(() => {});
    return next;
  }
  useEffect(() => {
    if (busy.current || s.phase === "done" || (s.phase === "questions" && !value && draftRevision.current === 0)) return;
    const id = generation.current;
    return debouncedSave(() => {      // at the end of the pause, or at once when the learner leaves
      if (id !== generation.current) return;
      void checkpoint(latest.current, inputRef.current).catch(e => {
        setStatus("error");
        setError("Автозбереження не підтверджене (" + code(e) + "). " + writeFailureAdvice(e));
      });
    });
  }, [s, value, item]);

  function changeValue(next: string) {
    inputRef.current = next; generation.current++;
    setValue(next); setError(null); setStatus("dirty");
  }
  function handleError(e: unknown) {
    setStatus("error");
    setError("Збереження не підтверджене (" + code(e) + "). " + writeFailureAdvice(e));
  }
  async function transition(event: ReadingEvent) {
    if (busy.current) return;
    let next: ReadingSession;
    try { next = readingReducer(latest.current, item, event); }
    catch (e) {
      setError(e instanceof ReadingError && e.code === "NOT_JUDGED"
        ? "Спершу порівняй свої відкриті відповіді з прикладом." : "Спершу дай відповідь.");
      return;
    }
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      // Do not advance an answer, evidence key or transfer task before the checkpoint ACK.
      await checkpoint(next, "");
      latest.current = next; setS(next); inputRef.current = ""; setValue("");
    } catch (e) { handleError(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function finish(e: FormEvent) {
    e.preventDefault();
    if (busy.current) return;
    const exact = inputRef.current;
    let next: ReadingSession;
    try { next = readingReducer(latest.current, item, { type: "SUBMIT_TRANSFER", text: exact }); }
    catch { setError("Напиши свою відповідь фінською."); return; }
    busy.current = true; setWorking(true); generation.current++; setError(null); setStatus("saving");
    try {
      await queue.current;
      await checkpoint(latest.current, exact);
      let state = snap.current.state;
      for (const ev of keepFirstAttempts(state, readingEvidence(next, item))) state = addDiagnostic(state, ev);
      state = scheduleMarkedWords(state, markedWordIds(item.id, next.review, wordCards));   // in the same atomic write
      const saved = await repository.finishReadingDraft(state, snap.current.revision, draftRevision.current, item.id, exact);
      snap.current = saved; onSaved(saved);
      draftRevision.current = 0; lastWritten.current = "";
      latest.current = next; setS(next); inputRef.current = ""; setValue(""); setStatus("saved");
    } catch (err) { handleError(err); }
    finally { busy.current = false; setWorking(false); }
  }
  async function pause() {
    if (busy.current) return;
    const exact = s.phase === "questions" || s.phase === "transfer" ? inputRef.current : "";
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      if (!(s.phase === "questions" && !exact && draftRevision.current === 0)) {
        await checkpoint(latest.current, exact);
        const saved = await repository.readReadingDraft();
        if (!saved || saved.revision !== draftRevision.current ||
            JSON.stringify(readingPayload(saved.session, saved.input, item)) !== JSON.stringify(readingPayload(latest.current, exact, item)))
          throw new Error("READBACK_MISMATCH");
      }
      onHome();
    } catch (e) { handleError(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function discard() {
    if (busy.current) return;
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      if (draftRevision.current > 0) await repository.discardReadingDraft(snap.current.revision, draftRevision.current);
      onExit();
    } catch (e) { handleError(e); }
    finally { busy.current = false; setWorking(false); }
  }
  const title = listening ? "Спершу послухай — без тексту" : { questions: "Прочитай і відповідай", feedback: "Що вийшло і де це в тексті",
    transfer: "Нове завдання — без тексту", done: "Готово" }[s.phase];
  const voiceUk = readAloud ? `${readAloud.reader ? `читає ${readAloud.reader} (CC BY 4.0)` : "синтетичний голос, один диктор"} · ${durationUk(readAloud.seconds)}` : "";
  return (
    <section className="panel" data-accent="reading" data-layout="split" aria-labelledby="rdm-title">
      <Eyebrow accent="reading">Навчання · читання · <span lang="fi">{item.title_fi}</span></Eyebrow>
      <h1 id="rdm-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={item.id} answered={s.phase === "done"} />
      <ThresholdRoute steps={byEar ? ["Слухання", "Питання", "Перевірка", "Нова ситуація"] : ["Питання", "Перевірка", "Нова ситуація"]}
        current={listening ? 0 : { questions: 0, feedback: 1, transfer: 2, done: 3 }[s.phase] + (byEar ? 1 : 0)} accent="reading" />
      <TrustNote of={item} />
      {restoredAtOpen && s.phase !== "done" && <p className="feedback" role="status">Незавершене читання відновлено з цього пристрою.</p>}
      {listening && readAloud && (
        <div data-testid="listen-first">
          <p>Послухай запис — стільки разів, скільки треба. Тексту поки немає: спробуй зрозуміти на слух, про що йдеться. Потім відкриєш текст і питання.</p>
          <figure className="player">
            <figcaption><Icon name="listening" /> <span lang="fi">{item.title_fi}</span> · {voiceUk}</figcaption>
            <TaskAudio keep context="library" src={readAloud.url} label={`Äänite: ${item.title_fi}`}
              hint="Можна відкрити текст і читати без запису." />
          </figure>
          <label className="field" htmlFor="rd-heard">Що ти зрозумів(ла) на слух? Одне речення — фінською або українською.</label>
          <textarea id="rd-heard" className="answer" rows={2} maxLength={300} value={heardNote} onChange={e => setHeardNote(e.target.value)} />
          <p className="muted">Нотатка лише для тебе: вона не зберігається й не оцінюється. Порівняєш її з текстом.</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => setListening(false)}>Показати текст і питання</button>
            <button type="button" className="btn secondary" onClick={onExit}>{exitLabel ?? "До списку текстів"}</button>
          </div>
          <p className="muted" data-testid="voice-note">Запис зроблено синтетичним голосом; його ніхто не прослуховував. Якщо слово звучить дивно — вір тексту.</p>
        </div>
      )}
      {!listening && byEar && s.phase === "questions" && heardNote.trim() && (
        <p className="feedback" data-testid="heard-note">Твоя нотатка після прослуховування: «<span lang={/[\u0400-\u04ff]/.test(heardNote) ? "uk" : "fi"}>{heardNote.trim()}</span>». Порівняй її з текстом.</p>
      )}
      {/* Wide screens: the text on the left, the question or the check on the right (IV2-10 screen-fit proximity); one column on a phone. */}
      {!listening && <div className={v.showText ? "split" : undefined} data-testid="reading-layout">
        <div className="split-source">
          {v.showText && (() => {
            let offset = 0;
            return <div className="prompt reading-text" lang="fi">
              {v.segments.map((seg, i) => {
                const start = offset; offset += seg.text.length;
                return seg.questionNumber === null ? <span key={i}>{withGlosses(seg.text, start)}</span> : (
                  <mark key={i} className="learning-cue evidence-span">{withGlosses(seg.text, start)}<span className="cue-label" lang="uk"> ← питання {seg.questionNumber}</span></mark>
                );
              })}
            </div>;
          })()}
          {v.showText && v.glosses && (
            <GlossBox g={glossUi} draft={readingGlossesDraft(item.id)} mark={{ marked: v.review, toggle: markWord, disabled: working }}>
              {s.phase === "questions" && <p className="muted" data-testid="gloss-rule">{v.supportedFrom
                ? `Ти відкрив(ла) переклад слова: відповіді з питання ${v.supportedFrom} збережуться як «з підтримкою», без балу.`
                : "Переклад — це підтримка: якщо відкриєш його, відповідь на це й наступні питання збережеться як «з підтримкою», без балу."}</p>}
            </GlossBox>
          )}
          {s.phase === "feedback" && readAloud && (
            <figure className="player" data-testid="read-along">
              <figcaption><Icon name="listening" /> Послухай текст, читаючи його · {voiceUk}</figcaption>
              <TaskAudio context="learn-after" src={readAloud.url} label={`Äänite: ${item.title_fi}`} />
              <p className="muted">Запис ніхто не прослуховував: якщо слово звучить дивно — вір тексту.</p>
            </figure>
          )}
        </div>
        <div className="split-task">
          {s.phase === "questions" && answeredBefore.size > 0 && <p className="muted" data-testid="rd-repeat">Ти вже читав(ла) цей текст: цього разу відповіді — повторення, без балу. Перші відповіді лишаються такими, як були.</p>}
          {s.phase === "questions" && v.question && (
            <form onSubmit={e => { e.preventDefault(); void transition({ type: "ANSWER", questionId: v.question!.id, value: inputRef.current }); }} noValidate>
              {v.question.choices ? (
                <fieldset className="choices-set" disabled={working}>
                  <legend><span ref={questionRef} tabIndex={-1} className="question-focus"><span className="muted">Питання {v.question.n} з {v.question.of} · </span><span lang="fi">{v.question.prompt_fi}</span></span></legend>
                  {v.question.choices.map(({ index, text_fi }) => {                 // shown order; the value is the file index
                    const val = v.question!.type === "true_false" ? (index === 0 ? "true" : "false") : String(index);
                    return <label key={`${v.question!.id}-${index}`} className="radio">
                      <input type="radio" name="rq" checked={value === val} onChange={() => changeValue(val)} /> <span lang="fi">{text_fi}</span>
                    </label>;
                  })}
                </fieldset>
              ) : (
                <>
                  <label className="field" htmlFor="rq-open"><span ref={questionRef} tabIndex={-1} className="question-focus"><span className="muted">Питання {v.question.n} з {v.question.of} · </span><span lang="fi">{v.question.prompt_fi}</span></span></label>
                  <input id="rq-open" className="answer" lang="fi" autoComplete="off" maxLength={600} disabled={working}
                    value={value} onInput={e => { inputRef.current = e.currentTarget.value; }}
                    onChange={e => changeValue(e.target.value)} />
                  <FinnishLetters target="rq-open" disabled={working} />
                </>
              )}
              {error && <p className="feedback error" role="alert">{error}</p>}
              <div className="actions"><button type="submit" className="btn" disabled={working}>{working ? "Зберігаю…" : "Відповісти"}</button></div>
              <p className="muted">Перша відповідь фіксується; ключі й місце в тексті — після всіх питань.</p>
            </form>
          )}
          {s.phase === "feedback" && v.results && (
            <>
              <ol className="skill-lines">
                {v.results.map(r => (
                  <li key={r.id}><span className="muted">Питання {r.n}: </span><span lang="fi">{r.prompt_fi}</span><br />
                    {r.type === "open" ? (
                      <>
                        <strong>Твоя відповідь:</strong> <span lang="fi">{r.answer}</span><br /><strong>Приклад:</strong> <span lang="fi">{r.key_fi}</span>
                        {/* the self-check asks its question on screen, as in dialogues and practice — not three bare buttons */}
                        <fieldset className="choices-set" data-testid={`rd-judge-${r.n}`}>
                          <legend>Твоя відповідь означає те саме, що й приклад? <span className="muted">(оцінюєш ти — це не бал)</span></legend>
                          <div className="actions">
                            {(Object.keys(JUDGE_UK) as ReadingJudgement[]).map(j => (
                              <button key={j} type="button" className="btn secondary" disabled={working}
                                aria-pressed={r.judged === j} onClick={() => void transition({ type: "JUDGE", questionId: r.id, judgement: j })}>{JUDGE_UK[j]}</button>
                            ))}
                          </div>
                        </fieldset>
                      </>
                    ) : answeredBefore.has(r.id) ? (
                      <><Verdict correct={r.correct === true} right="Збігається з ключем" chosen_fi={r.chosen_fi} key_fi={r.key_fi} />
                        <br /><span className="muted" data-testid={`repeat-${r.n}`}>Повторення: на це питання ти вже відповідав(ла) — без балу.</span></>
                    ) : v.supportedFrom !== null && r.n >= v.supportedFrom ? (
                      <><Verdict correct={r.correct === true} right="Збігається з ключем" chosen_fi={r.chosen_fi} key_fi={r.key_fi} />
                        <br /><span className="muted" data-testid={`supported-${r.n}`}>Після перекладу слова — з підтримкою, без балу.</span></>
                    ) : (
                      <Verdict correct={r.correct === true} right="Правильно з першої спроби" chosen_fi={r.chosen_fi} key_fi={r.key_fi} />
                    )}
                  </li>
                ))}
              </ol>
              {error && <p className="feedback error" role="alert">{error}</p>}
              <div className="actions">
                <button type="button" className="btn" disabled={working}
                  onClick={() => void transition({ type: "TO_TRANSFER", kind: "writing" })}>Далі: написати</button>
                <button type="button" className="btn secondary" disabled={working}
                  onClick={() => void transition({ type: "TO_TRANSFER", kind: "speaking" })}>Далі: сказати (план)</button>
              </div>
            </>
          )}
        </div>
      </div>}
      {s.phase === "transfer" && (
        <form onSubmit={e => void finish(e)} noValidate>
          <p className="prompt" lang="fi">{v.transfer_fi}</p>
          <label className="field" htmlFor="rd-transfer">{v.transferKind === "speaking" ? "Твій план/репліки фінською (можна сказати вголос; без оцінки)" : "Твій текст фінською (без оцінки)"}</label>
          <textarea id="rd-transfer" className="answer" lang="fi" rows={4} maxLength={1600} disabled={working} value={value}
            onInput={e => { inputRef.current = e.currentTarget.value; }}
            onChange={e => changeValue(e.target.value)} />
          <FinnishLetters target="rd-transfer" disabled={working} />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={working}>{working ? "Зберігаю…" : "Зберегти й завершити"}</button></div>
        </form>
      )}
      {s.phase !== "done" && !listening && (
        <>
          <p className="muted" role="status">{
            status === "dirty" ? "Є зміни, які ще не підтверджено в сховищі." :
            status === "saving" ? "Зберігаю на пристрої…" :
            status === "saved" ? "Чернетку підтверджено в сховищі пристрою." :
            status === "error" ? "Чернетку не підтверджено — не закривай вкладку." : "Чернетка ще не збережена."
          }</p>
          <div className="actions">
            <button type="button" className="btn secondary" disabled={working} onClick={() => void pause()}>Зберегти та вийти</button>
            {status !== "idle" && v.discardable && <DiscardDraft label="Відкинути чернетку" disabled={working} onConfirm={() => void discard()} />}
          </div>
          {!v.discardable && <p className="muted" data-testid="no-discard">Ключі вже показано, тому перші відповіді лишаються твоїми: їх не відкидають. Можна зберегти й повернутися пізніше.</p>}
        </>
      )}
      {s.phase === "done" && <OwnTextLook id="reading-own" texts={[s.transfer]} spoken={s.transferKind === "speaking"} />}
      {s.phase === "done" && (
        <div className="feedback" role="status">
          <p><Icon name="ok" /> Збережено на цьому пристрої: відповіді з вибором — {answeredBefore.size > 0 ? "повторення, без балу (перші лишаються такими, як були)" : <>з першої спроби{s.glossFrom !== undefined ? " (після перекладу слова — з підтримкою, без балу)" : ""}</>}; відкриті відповіді й нове завдання — без оцінки.</p>
          <WordsScheduled count={markedWordIds(item.id, s.review, wordCards).length} />
          <MediationStep itemId={item.id} title_fi={item.title_fi} text_fi={item.text_fi} repository={repository} snapshot={snap.current} onSaved={s2 => { snap.current = s2; onSaved(s2); }} />
          <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel ?? "До списку текстів"}</button></div>
        </div>
      )}
    </section>
  );
}

/** Name both after a miss: a bare key after «Ще не так» reads as the learner's own answer (as in the diagnostic and master classes). */
function Verdict({ correct, right, chosen_fi, key_fi }: { correct: boolean; right: string; chosen_fi: string | null; key_fi: string }) {
  return correct
    ? <><strong>{right}</strong> · <span lang="fi">{key_fi}</span></>
    : <><strong>Ще не так</strong> · твоя відповідь: <span lang="fi">{chosen_fi ?? "—"}</span> · ключ: <span lang="fi">{key_fi}</span></>;
}
