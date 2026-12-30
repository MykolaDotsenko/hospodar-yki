import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { addDiagnostic, earlierDescription, localDate, pictureEarlierTransfer, pictureEvidence, pictureRecall, pictureRecallEvidence, pictureRecallSkill, pictureRecallSubject,
  pictureReducer, pictureRepeatsDue, pictureView, recallsOpenToday, startPicture, NORMAL_RATE, PICTURE_MAX_CHARS, SUPPORT_RATE,
  glossBaseParts, glossMarks, markedWordIds, scheduleMarkedWords, type PhotoWords,
  type LearnerState, type MissionRecall, type PictureSession, type PictureEvent, knownTaskIds, restoreSituationDraft, situationDone } from "@hospodar/domain";
import { missionTitle, pictureBank, pictureMissions } from "../content/pictureMissions.ts";
import { picturePayload, validPictureDraft } from "../storage/pictureDraft.ts";
import type { LearnerRepository, PictureDraftRow } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { Eyebrow, ThresholdRoute } from "../ui/MissionChrome.tsx";
import { Icon } from "../ui/icons.tsx";
import { PhotoFigure } from "../ui/PhotoFigure.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { debouncedSave, savesSettled } from "../ui/leaveFlush.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { CreditLine } from "../ui/CreditLine.tsx";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { LaterRecallRun } from "../ui/LaterRecallRun.tsx";
import { pictureRecallTexts, readPictureRecallDraft } from "../storage/practiceDrafts.ts";
import { countUk, dateUk, daysUk, whenUk } from "../ui/formatUk.ts";
import { LevelLists, type LevelRow } from "../ui/LevelLists.tsx";
import { DiscardDraft } from "../ui/DiscardDraft.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { WordsScheduled } from "../ui/WordGlosses.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { wordCards } from "../content/words.ts";
import { photoSituations, type PhotoSituationEntry } from "../content/photoSituations.ts";
import { PhotoSituationRun } from "./PhotoSituationRun.tsx";
import { situationDrafts } from "../storage/practiceDrafts.ts";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";

type Snap = { state: LearnerState; revision: number };
type Mission = (typeof pictureMissions)[number];
type Loaded = { kind: "loading" } | { kind: "ready"; draft: PictureDraftRow | null; blocked: string | null };
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

/** What a finished mission's row says about its later recall (laterRecall.ts). */
function recallNote(r: MissionRecall, today: string): string {
  return r.state === "upcoming" ? ` · з пам'яті — ${whenUk(r.opens, today)}` : r.state === "due" ? " · з пам'яті — сьогодні" : r.state === "answered" ? " · з пам'яті — зроблено" : "";
}

export function PictureMissionScreen({ repository, snapshot, onSaved, onHome, initialId = null, back }: { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void;
  /** From «Сьогодні», «План заняття» or a place: `<mission>-later` opens that mission's later recall (the screen itself says
   *  when it is not open); a mission's own id opens the mission (an unfinished draft of another one still comes first). */ initialId?: string | null;
  /** Opened as the return of a course unit: finishing or leaving the mission goes back to the unit. */ back?: { label: string; go: () => void } }) {
  const [selected, setSelected] = useState<Mission | null>(() => pictureMissions.find(x => x.lesson.lesson_id === initialId) ?? null);
  const [recall, setRecall] = useState<Mission | null>(() => pictureMissions.find(x => `${x.lesson.lesson_id}-later` === initialId) ?? null);
  const [situation, setSituation] = useState<PhotoSituationEntry | null>(() => photoSituations.find(x => x.item.id === initialId) ?? null);
  const [loaded, setLoaded] = useState<Loaded>({ kind: "loading" });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const openDraft = loaded.kind === "ready" && !loaded.blocked ? loaded.draft : null;
  const shownId = pictureMissions.find(x => x.lesson.lesson_id === openDraft?.session.lessonId)?.lesson.lesson_id ?? selected?.lesson.lesson_id;
  useSubScreen(situation ? `situation:${situation.item.id}` : recall ? `recall:${recall.lesson.lesson_id}` : loaded.kind === "loading" ? null : loaded.blocked ? "blocked"   // the list returns to the row of the mission just left
    : shownId ? `mission:${shownId}` : "list");
  useEffect(() => {
    let active = true;
    void savesSettled().then(() => repository.readPictureDraft()).then(row => {
      if (!active) return;
      const mission = pictureMissions.find(x => x.lesson.lesson_id === row?.session?.lessonId);
      const blocked = row && (!mission || !validPictureDraft({
        session: row.session, input: row.input, contentFingerprint: row.contentFingerprint,
      }, mission) || row.learnerRevision !== snapshot.revision)
        ? "Незавершена фото-місія несумісна з поточним матеріалом або прогресом. Зразки й переклад приховано; чернетку не перезаписано." : null;
      if (row && !blocked && mission) setSelected(mission);
      setLoaded({ kind: "ready", draft: row, blocked });
    }).catch(e => {
      if (active) {
        setLoadError(code(e));
        setLoaded({ kind: "ready", draft: null, blocked: "Не вдалося прочитати чернетку фото-місії. Нічого не перезаписано." });
      }
    });
    return () => { active = false; };
  }, [repository, snapshot.revision]);

  async function discardBlocked() {
    if (loaded.kind !== "ready" || !loaded.draft || discarding) return;
    setDiscarding(true); setLoadError(null);
    try {
      await repository.discardPictureDraft(snapshot.revision, loaded.draft.revision);
      setLoaded({ kind: "ready", draft: null, blocked: null }); setSelected(null);
    } catch (e) { setLoadError(code(e)); }
    finally { setDiscarding(false); }
  }

  if (situation) {
    const known = knownTaskIds(snapshot.state);
    const next = photoSituations.find(x => x.item.id !== situation.item.id && !situationDone(x.item, known)) ?? null;
    return <PhotoSituationRun key={situation.item.id} entry={situation} repository={repository} snapshot={snapshot} onSaved={onSaved}
      onExit={() => setSituation(null)} onNext={next ? () => setSituation(next) : null} />;
  }
  if (recall) return <LaterRecallRun of={recall} key={recall.lesson.lesson_id} id={recall.lesson.lesson_id} testId="voice" kind={recall.audio ? "Голос і фото" : "Фото-місія"}
    skill={pictureRecallSkill(recall.lesson)} title={missionTitle(recall)} laterFi={recall.lesson.later_fi ?? ""}
    away={recall.audio ? "без фото, запису, прикладів і без своєї тодішньої відповіді" : "без фото, прикладів і без своєї тодішньої відповіді"}
    earlierAfter={recall.audio ? "одразу після фото й запису" : "одразу після фото"}
    recallOf={(st, day) => pictureRecall(recall.lesson, st, day)} evidence={(st, answer, day) => pictureRecallEvidence(recall.lesson, st, answer, day)}
    earlier={d => pictureEarlierTransfer(recall.lesson, d)} drafts={pictureRecallTexts} maxChars={PICTURE_MAX_CHARS}
    listLabel="До списку фото-місій" onList={() => setRecall(null)} repository={repository} snapshot={snapshot} onSaved={onSaved} />;
  if (loaded.kind === "loading") return <section className="panel" role="status">Перевіряю незавершену фото-місію…</section>;
  if (loaded.blocked) return (
    <section className="panel" aria-labelledby="pm-blocked">
      <h1 id="pm-blocked">Чернетка фото-місії потребує уваги</h1>
      <p className="feedback warn" role="alert">{loaded.blocked}</p>
      {loadError && <p className="feedback error" role="alert">Не вдалося відкинути чернетку ({loadError}). Нічого не перезаписано.</p>}
      <div className="actions">
        {loaded.draft && <button type="button" className="btn danger" disabled={discarding || loaded.draft.learnerRevision !== snapshot.revision}
          onClick={() => void discardBlocked()}>Відкинути несумісну чернетку</button>}
        <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
      </div>
      {loaded.draft?.learnerRevision !== snapshot.revision && <p className="muted">Онови сторінку: зміни іншої вкладки не можна перезаписувати.</p>}
    </section>
  );

  const resume = loaded.draft ? pictureMissions.find(x => x.lesson.lesson_id === loaded.draft?.session.lessonId) ?? null : null;
  const m = resume ?? selected;
  const clear = () => { setSelected(null); setLoaded({ kind: "ready", draft: null, blocked: null }); };
  if (m) return <PictureMission key={m.lesson.lesson_id} m={m} repository={repository} snapshot={snapshot}
    initialDraft={resume ? loaded.draft : null} onSaved={onSaved} onExit={back?.go ?? clear} onHome={back?.go ?? onHome} exitLabel={back?.label} />;
  const done = knownTaskIds(snapshot.state);
  const today = localDate();
  const due = recallsOpenToday(pictureMissions, x => pictureRecallSubject(x.lesson), snapshot.state, today);
  const byId = (id: string) => pictureMissions.find(x => x.lesson.lesson_id === id)!;
  const newPhotos = pictureRepeatsDue(pictureBank(snapshot.state), snapshot.state, today).map(r => ({ next: byId(r.next.lesson_id), earlier: byId(r.earlier.lesson_id) }));
  const photoOnly = pictureMissions.filter(x => !x.audio), withVoice = pictureMissions.filter(x => x.audio);
  const row = (x: Mission) => (
    <li key={x.lesson.lesson_id}><button type="button" className="choice" data-opens={`mission:${x.lesson.lesson_id}`} onClick={() => setSelected(x)}>
      <span>{missionTitle(x)}</span>
      <small>{x.lesson.level} · {done.has(`${x.lesson.lesson_id}-transfer`) ? `уже пройдено${recallNote(pictureRecall(x.lesson, snapshot.state, today), today)}` : x.audio ? "голос і фото → нова ситуація" : "фото → нова ситуація"}</small>
    </button></li>
  );
  const levelRow = (x: Mission): LevelRow => ({ level: x.lesson.level, done: done.has(`${x.lesson.lesson_id}-transfer`), row: row(x) });
  return (
    <section className="panel" data-accent="speaking" aria-labelledby="pm-title">
      <Eyebrow accent="speaking">Навчання · фото-місії</Eyebrow>
      <h1 id="pm-title">Фото-місії</h1>
      <p>{withVoice.length > 0
        ? "Спершу сам(а) відповідаєш фінською — про фото або на почутий запис. Потім бачиш приклади речень і опис фото українською. Наостанок — нова ситуація без фото, запису й підказок."
        : "Спершу сам(а) описуєш фото фінською. Потім бачиш приклади речень і опис фото українською. Наостанок — нова ситуація без фото й підказок."}</p>
      <TrustNote many of={pictureMissions}>Відповіді не оцінюються автоматично.</TrustNote>
      {due.length > 0 && <section aria-labelledby="pm-recall" data-testid="voice-recalls-due">
        <h2 id="pm-recall">Сьогодні — з пам'яті, без фото й запису</h2>
        <p className="muted">Наприкінці цих місій завдання назвало день, щоб відповісти ще раз — з пам'яті. Цей день настав.</p>
        <ul className="choices" aria-label="Сьогодні — з пам'яті, без фото й запису">
          {due.map(({ item: x, finished }) => (
            <li key={x.lesson.lesson_id}><button type="button" className="choice" data-opens={`recall:${x.lesson.lesson_id}`} onClick={() => setRecall(x)}>
              <span>{missionTitle(x)}</span>
              <small>{x.lesson.level} · місію пройдено {dateUk(finished)} · {readPictureRecallDraft(x.lesson.lesson_id) ? "незавершена відповідь — продовжиться" : "відповісти з пам'яті"}</small>
            </button></li>
          ))}
        </ul>
      </section>}
      {newPhotos.length > 0 && <section aria-labelledby="pm-new" data-testid="photo-repeats-due">
        <h2 id="pm-new">Сьогодні — нове фото на знайому тему</h2>
        <p className="muted">Минув тиждень після фото на цю тему. Опиши інше, якого ще не бачив(ла) у місіях. Наприкінці поруч стануть обидва твої описи.</p>
        <ul className="choices" aria-label="Сьогодні — нове фото на знайому тему">
          {newPhotos.map(({ next, earlier }) => (
            <li key={next.lesson.lesson_id}><button type="button" className="choice" data-opens={`mission:${next.lesson.lesson_id}`} onClick={() => setSelected(next)}>
              <span>{missionTitle(next)}</span>
              <small>{next.lesson.level} · тиждень тому: {missionTitle(earlier)}</small>
            </button></li>
          ))}
        </ul>
      </section>}
      {withVoice.length > 0 && (
        <>
          <h2>З живим голосом</h2>
          <p className="muted">Короткий запис живого голосу й фото: послухай, відповідай сам(а), потім — приклади й нова ситуація без фото й запису.</p>
          <LevelLists label="Місії з живим голосом" noun={["запис", "записи", "записів"]} testId="voice-missions" items={withVoice.map(levelRow)} />
          <h2>Опиши фото</h2>
        </>
      )}
      <LevelLists label="Фото-місії" noun={["фото", "фото", "фото"]} testId="photo-missions" items={photoOnly.map(levelRow)} />
      {photoSituations.length > 0 && <SituationList state={snapshot.state} onOpen={setSituation} />}
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** «Фото → ситуація YKI»: unfinished first, then new, then done (a done one can be repeated — its photo answer is then practice). */
function SituationList({ state, onOpen }: { state: LearnerState; onOpen: (x: PhotoSituationEntry) => void }) {
  const known = knownTaskIds(state);
  const stored = situationDrafts.read();
  const unfinished = new Set(photoSituations.filter(x => restoreSituationDraft(stored[x.item.id], x.item, state)).map(x => x.item.id));
  return (
    <section aria-labelledby="ps-list">
      <h2 id="ps-list">Фото → ситуація YKI</h2>
      <p className="muted">На фото є факт, без якого завдання не виконати: напис, номер, табличка. Спершу знайди його, потім напиши повідомлення за трьома пунктами — як у письмовій частині YKI. Наостанок ситуація змінюється, і ти відповідаєш уже без фото.</p>
      <LevelLists label="Фото → ситуація YKI" noun={["ситуація", "ситуації", "ситуацій"]} testId="photo-situations" items={photoSituations.map(x => ({
        level: x.item.level, done: situationDone(x.item, known), unfinished: unfinished.has(x.item.id), row: (
          <li key={x.item.id}><button type="button" className="choice" data-opens={`situation:${x.item.id}`} onClick={() => onOpen(x)}>
            <span><UkWithFi text={x.item.title_uk} /></span>
            <small>{x.item.level} · {unfinished.has(x.item.id) ? "незавершене — продовжиться з того самого кроку" : situationDone(x.item, known) ? "уже пройдено · можна ще раз" : "факт із фото → повідомлення → нова ситуація"}</small>
          </button></li>
        ) }))} />
      <TrustNote many of={photoSituations.map(x => x.item)} />
    </section>
  );
}

function PictureMission({ m, repository, snapshot, initialDraft, onSaved, onExit, onHome, exitLabel = "До списку фото-місій" }: {
  m: Mission; repository: LearnerRepository; snapshot: Snap; initialDraft: PictureDraftRow | null;
  onSaved: (s: Snap) => void; onExit: () => void; onHome: () => void; exitLabel?: string;
}) {
  const { lesson, picture, audio, illustration, words } = m;
  // Shown only when this screen OPENED from a kept draft — not when a later save re-reads it (that is no restore).
  const [restoredAtOpen] = useState(() => Boolean(initialDraft));
  const [s, setS] = useState<PictureSession>(() => initialDraft?.session ?? startPicture(lesson));
  const latest = useRef(s); latest.current = s;
  const snap = useRef(snapshot); snap.current = snapshot;
  const [text, setText] = useState(initialDraft?.input ?? "");
  const inputRef = useRef(initialDraft?.input ?? "");
  const draftRevision = useRef(initialDraft?.revision ?? 0);
  const lastWritten = useRef(initialDraft ? JSON.stringify(picturePayload(initialDraft.session, initialDraft.input, m)) : "");
  const queue = useRef<Promise<void>>(Promise.resolve());
  const generation = useRef(0);
  const busy = useRef(false);
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState<"idle" | "dirty" | "saving" | "saved" | "error">(initialDraft ? "saved" : "idle");
  const [error, setError] = useState<string | null>(null);
  // Met for the first time in this run: only then the end compares it with an earlier photo (pictureRepeat.ts).
  const [firstMeeting] = useState(() => !knownTaskIds(snapshot.state).has(`${lesson.lesson_id}-transfer`));
  const heading = useRef<HTMLHeadingElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [rate, setRate] = useState<number>(NORMAL_RATE);
  const v = pictureView(s, lesson);
  useLayoutEffect(() => { startStep(heading.current); setRate(NORMAL_RATE); }, [s.phase]);     // a new step's player starts at 1×

  function checkpoint(state: PictureSession, input: string): Promise<void> {
    const payload = picturePayload(state, input, m);
    if (!validPictureDraft(payload, m)) return Promise.reject(new Error("INVALID_DRAFT"));
    const signature = JSON.stringify(payload);
    const next = queue.current.then(async () => {
      if (signature === lastWritten.current) return;
      setStatus("saving");
      const row = await repository.savePictureDraft(payload, snap.current.revision, draftRevision.current);
      draftRevision.current = row.revision;
      lastWritten.current = signature;
      setStatus("saved");
    });
    queue.current = next.catch(() => {});
    return next;
  }
  useEffect(() => {
    if (busy.current || s.phase === "done" || (s.phase === "look" && !text && draftRevision.current === 0)) return;
    const current = generation.current;
    return debouncedSave(() => {      // at the end of the pause, or at once when the learner leaves
      if (current !== generation.current) return;
      return checkpoint(latest.current, inputRef.current).catch(e => {
        setStatus("error");
        setError("Автозбереження не підтверджене (" + code(e) + "). " + writeFailureAdvice(e));
      });
    });
  }, [s, text, m]);

  function changeText(value: string) {
    inputRef.current = value; generation.current++;
    setText(value); setStatus("dirty"); setError(null);
  }
  function failed(e: unknown) {
    setStatus("error");
    setError("Збереження не підтверджене (" + code(e) + "). " + writeFailureAdvice(e));
  }
  function applyRate(next: number) {
    setRate(next);
    if (audioRef.current) { audioRef.current.playbackRate = next; audioRef.current.preservesPitch = true; }
  }
  /** Media rules (learn-task): before the first answer a slower voice is help — on record, durably, before it slows down. */
  async function speed(next: typeof NORMAL_RATE | typeof SUPPORT_RATE) {
    if (next === NORMAL_RATE || latest.current.phase !== "look" || latest.current.slower) { applyRate(next); return; }
    if (busy.current) return;
    let marked: PictureSession;
    try { marked = pictureReducer(latest.current, lesson, { type: "SLOWER" }); } catch { return; }
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      await checkpoint(marked, inputRef.current);
      latest.current = marked; setS(marked);
      applyRate(next);
    } catch (e) { failed(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function nextStage(event: PictureEvent) {
    if (busy.current) return;
    let next: PictureSession;
    try { next = pictureReducer(latest.current, lesson, event); }
    catch { setError("Спершу напиши відповідь фінською."); return; }
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      // The support/model cannot become visible before first attempt is durable.
      await checkpoint(next, "");
      latest.current = next; setS(next); inputRef.current = ""; setText("");
    } catch (e) { failed(e); }
    finally { busy.current = false; setWorking(false); }
  }
  /** Mark a word of this photo «повторити згодом» (a toggle): kept in the session and its device draft, scheduled by finish(). */
  function markWord(term: string) {
    if (busy.current) return;
    let next: PictureSession;
    try { next = pictureReducer(latest.current, lesson, { type: "MARK_WORD", term }); } catch { return; }
    latest.current = next; setS(next);
    void checkpoint(next, "").catch(failed);
  }
  async function finish() {
    if (busy.current) return;
    const exact = inputRef.current;
    let completed: PictureSession;
    try { completed = pictureReducer(latest.current, lesson, { type: "SUBMIT_TRANSFER", text: exact }); }
    catch { setError("Спершу напиши відповідь фінською."); return; }
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      await checkpoint(latest.current, exact);
      let nextState = snap.current.state;
      for (const ev of pictureEvidence(completed, lesson)) nextState = addDiagnostic(nextState, ev);
      if (words) nextState = scheduleMarkedWords(nextState, markedWordIds(words.id, completed.review, wordCards));   // in the same atomic write
      const saved = await repository.finishPictureDraft(nextState, snap.current.revision, draftRevision.current, lesson.lesson_id, exact);
      snap.current = saved; onSaved(saved);
      draftRevision.current = 0; lastWritten.current = "";
      latest.current = completed; setS(completed); inputRef.current = ""; setText(""); setStatus("saved");
    } catch (e) { failed(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function pause() {
    if (busy.current) return;
    const exact = s.phase === "look" || s.phase === "transfer" ? inputRef.current : "";
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      if (exact || draftRevision.current > 0) {
        await checkpoint(latest.current, exact);
        const back = await repository.readPictureDraft();
        if (!back || back.revision !== draftRevision.current ||
            JSON.stringify(picturePayload(back.session, back.input, m)) !== JSON.stringify(picturePayload(latest.current, exact, m)))
          throw new Error("READBACK_MISMATCH");
      }
      onHome();
    } catch (e) { failed(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function discard() {
    if (busy.current) return;
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      if (draftRevision.current > 0) await repository.discardPictureDraft(snap.current.revision, draftRevision.current);
      onExit();
    } catch (e) { failed(e); }
    finally { busy.current = false; setWorking(false); }
  }
  const title = audio
    ? { look: "Послухай і відповідай", support: "Приклади й перевірка", transfer: "Нова ситуація — без фото й запису", done: "Готово" }[s.phase]
    : { look: "Що на фото?", support: "Приклади й опис фото", transfer: "Нова ситуація — без фото", done: "Готово" }[s.phase];
  // The recording, learner-started; credit + licence beside it; an honest line on how it relates to the photo.
  // One task player (media rules): a task stimulus before the first answer, a free replay with the models after it.
  const voice = audio && v.audio_id === audio.id && (
    <div className="audio-box" data-testid="voice-source">
      {v.listen_fi && <p className="audio-label"><Icon name="listening" /> <span lang="fi">{v.listen_fi}</span></p>}
      <TaskAudio context={s.phase === "look" ? "learn-task" : "learn-after"} src={audio.url} audioRef={audioRef} label="Запис живого голосу"
        supportRecorded={() => latest.current.slower === true} onSlower={() => void speed(SUPPORT_RATE)} />
      <div className="actions" role="group" aria-label="Швидкість запису">
        <button type="button" className="btn secondary" disabled={working} aria-pressed={rate === NORMAL_RATE} onClick={() => void speed(NORMAL_RATE)}>1×</button>
        <button type="button" className="btn secondary" disabled={working} aria-pressed={rate === SUPPORT_RATE} onClick={() => void speed(SUPPORT_RATE)}>{s.phase === "look" ? "0,75× (підтримка)" : "0,75×"}</button>
      </div>
      {s.phase === "look" && <p className="muted">{s.slower ? "Повільніший запис — це допомога; так і збережеться біля твоєї відповіді." : "Слухати можна скільки завгодно. Повільніше — це допомога: так і збережеться біля відповіді."}</p>}
      <CreditLine c={audio.credit} />
      {lesson.audio_relation_uk && <p className="muted"><UkWithFi text={lesson.audio_relation_uk} /></p>}
    </div>
  );
  return (
    <section className="panel" data-accent="speaking" aria-labelledby="pmm-title" data-layout={v.showPicture ? "split" : undefined}>
      <Eyebrow accent="speaking">Навчання · {audio ? "голос і фото" : "фото-місія"}</Eyebrow>
      <h1 id="pmm-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={lesson.lesson_id} />
      {audio && lesson.title_uk && s.phase !== "transfer" && <p className="muted">{lesson.title_uk}</p>}
      <ThresholdRoute steps={[audio ? "Твоя відповідь" : "Твій опис", "Приклади", "Нова ситуація"]} current={{ look: 0, support: 1, transfer: 2, done: 3 }[s.phase]} accent="speaking" />
      <TrustNote of={m} />
      {restoredAtOpen && s.phase !== "done" && <p className="feedback" role="status">Незавершену фото-місію відновлено з цього пристрою.</p>}
      {/* Wide screen (IV2-10): the photo stays in view on the left while the learner writes about it on the right. */}
      <div className={v.showPicture ? "split" : undefined} data-testid="picture-layout">
      {v.showPicture && (
        <div className="split-source">
        <PhotoFigure picture={picture} />
        </div>
      )}
      <div className="split-task">
      {(s.phase === "look" || s.phase === "transfer") && (
        <form onSubmit={e => { e.preventDefault(); if (s.phase === "look") void nextStage({ type: "SUBMIT_FIRST", text: inputRef.current }); else void finish(); }} noValidate>
          {s.phase === "look" && voice}
          <p className="prompt" lang="fi">{v.prompt_fi}</p>
          {v.task_uk && <p className="muted">{v.task_uk}</p>}
          <label className="field" htmlFor="pm-text">{s.phase === "look" ? "Твоя відповідь фінською (без підказок)" : "Твоя відповідь фінською (без фото й підказок; без оцінки)"}</label>
          <textarea id="pm-text" className="answer" lang="fi" rows={3} maxLength={PICTURE_MAX_CHARS} disabled={working}
            value={text} onChange={e => changeText(e.target.value)} />
          <FinnishLetters target="pm-text" disabled={working} />
          <div className="actions"><button type="submit" className="btn" disabled={working}>{working ? "Зберігаю…" : s.phase === "look" ? "Готово" : "Зберегти й завершити"}</button></div>
        </form>
      )}
      {s.phase === "support" && v.models_fi && (
        <>
          <p><strong>Твоя відповідь:</strong> <span lang="fi">{v.first}</span></p>
          <div className="feedback">
            <p><strong>{audio?.model_source_note_uk ? "Фрази з матеріалу автора:" : "Як можна сказати:"}</strong></p>
            <ul lang="fi">{v.models_fi.map(x => <li key={x}>{x}</li>)}</ul>
            {audio?.model_source_note_uk && <div data-testid="publisher-script-credit"><p className="muted">{audio.model_source_note_uk}</p><CreditLine c={audio.credit} /></div>}
            {v.repair_fi && <p data-testid="voice-self-check"><strong>Перевір свою відповідь:</strong> <span lang="fi">{v.repair_fi}</span></p>}
            <p><strong>Що на фото, українською (лише на цьому кроці):</strong> {picture.alt_uk}</p>
          </div>
          {illustration && v.illustration_id === illustration.id && (
            <figure className="media-card picture-figure" data-testid="voice-illustration">
              <img src={illustration.url} alt={illustration.alt_uk} className="media-img" />
              {/* The scheme's words are tiny on a phone (an image of text, WCAG 1.4.5): the same words as text. */}
              <figcaption><p className="figure-text" lang="fi" data-testid="voice-illustration-text">{illustration.alt_fi}</p><CreditLine c={illustration.credit} /></figcaption>
            </figure>
          )}
          {words && <PhotoWordsList words={words} marked={s.review ?? []} disabled={working} onToggle={markWord} />}
          {voice && <details className="why"><summary>Послухати запис ще раз</summary>{voice}</details>}
          <p className="muted">Це приклади, не єдина правильна відповідь. Далі буде нова ситуація — {audio ? "без фото, запису й опису" : "без фото й опису"}.</p>
          <div className="actions"><button type="button" className="btn" disabled={working}
            onClick={() => void nextStage({ type: "CONTINUE" })}>Далі: нова ситуація</button></div>
        </>
      )}
      </div>
      </div>
      {s.phase !== "done" && (
        <>
          {error && <p className="feedback error" role="alert">{error}</p>}
          <p className="muted" role="status">{status === "dirty" ? "Є незбережені зміни." : status === "saving" ? "Зберігаю локально…" :
            status === "saved" ? "Чернетка збережена на цьому пристрої." : status === "error" ? "Чернетку не підтверджено." :
            "Збереження почнеться після першої відповіді."}</p>
          <div className="actions">
            <button type="button" className="btn secondary" disabled={working} onClick={() => void pause()}>Зберегти та вийти</button>
            {status !== "idle" && <DiscardDraft label="Відкинути чернетку" disabled={working} onConfirm={() => void discard()} />}
          </div>
        </>
      )}
      {s.phase === "done" && <OwnTextLook id="picture-own" texts={[s.transfer, s.first]} />}
      {s.phase === "done" && (
        <div className="feedback" role="status">
          <p><Icon name="ok" /> Збережено на цьому пристрої без оцінки: перша спроба й відповідь у новій ситуації.</p>
          {words && <WordsScheduled count={markedWordIds(words.id, s.review, wordCards).length} />}
          {v.later_fi && (() => {
            const r = pictureRecall(lesson, snapshot.state);
            return r.state === "upcoming" || r.state === "due"
              ? <p data-testid="voice-later"><strong>Ще раз, з пам'яті — {r.state === "due" ? "сьогодні" : whenUk(r.opens, localDate())}:</strong> <span lang="fi">{v.later_fi}</span>{" "}
                  <span className="muted">Місія повернеться в цьому списку й у «Сьогодні» — {audio ? "без фото, запису, прикладів" : "без фото, прикладів"} і твоєї сьогоднішньої відповіді. Нагадувань поза застосунком не буде.</span></p>
              : <p data-testid="voice-later"><strong>Ідея на інший день — без прикладів:</strong> <span lang="fi">{v.later_fi}</span> <span className="muted">Нагадування не буде.</span></p>;
          })()}
        </div>
      )}
      {s.phase === "done" && firstMeeting && <TwoDescriptions m={m} own={s.first} state={snapshot.state} />}
      {s.phase === "done" && <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>}
    </section>
  );
}

/**
 * The learner's own first descriptions of two photos of one place, the earlier at least a week old (domain
 * earlierDescription): each beside its photo, both made before any model. A comparison for the learner — no grade, no
 * count, no word on which is better. Nothing when there is no earlier photo.
 */
function TwoDescriptions({ m, own, state }: { m: Mission; own: string; state: LearnerState }) {
  const e = earlierDescription(m.lesson, pictureBank(state), state);
  const before = e && pictureMissions.find(x => x.lesson.lesson_id === e.lesson.lesson_id);
  if (!e || !before) return null;
  return (
    <section aria-labelledby="pm-two" data-testid="two-descriptions">
      <h2 id="pm-two">Два твої описи</h2>
      <p>Обидва без прикладів. Порівняй сам(а): що сьогодні вдалося сказати, чого тоді не було? Чого ще бракує?</p>
      <div className="two-descriptions">
        {[{ when: `${daysUk(e.days)} тому`, x: before, text: e.text }, { when: "Сьогодні", x: m, text: own }].map(d => (
          <div key={d.x.lesson.lesson_id}>
            <h3>{d.when}</h3>
            <PhotoFigure picture={d.x.picture} />
            <p lang="fi" className="own-description">{d.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * «Слова з цього фото» (domain photoWords.ts): things really visible on the photo, each in a sentence about it, with its
 * meaning there and the dictionary form — after the own description only, while the photo stays in view. A marked word
 * is in «Мій словник» and comes back from tomorrow, without the photo and without the meaning.
 */
function PhotoWordsList({ words, marked, disabled, onToggle }: { words: PhotoWords; marked: readonly string[]; disabled: boolean; onToggle: (term: string) => void }) {
  const sentence = (text: string, term: string) => {
    const at = glossMarks(text, [{ term_fi: term, gloss_uk: "-" }])?.[0]?.start ?? -1;
    return at < 0 ? text : <>{text.slice(0, at)}<mark className="photo-word">{term}</mark>{text.slice(at + term.length)}</>;
  };
  return (
    <section aria-labelledby="pm-words" data-testid="photo-words">
      <h2 id="pm-words">Слова з цього фото</h2>
      <p className="muted">Що видно на фото — у реченнях. Познач слова, які хочеш запам'ятати: вони з'являться в «Моєму словнику» і з завтрашнього дня повертатимуться на повторення.</p>
      <ul className="photo-words" aria-label="Слова з цього фото">
        {words.words.map(w => {
          // the dictionary form only when it says something new (another form or another meaning than the line above)
          const parts = glossBaseParts(w.base_uk);
          const base = parts && !(parts.length === 1 && parts[0]!.fi === w.term_fi && parts[0]!.uk === w.gloss_uk) ? parts : null;
          return (
            <li key={w.term_fi}>
              <p lang="fi">{sentence(w.sentence_fi, w.term_fi)}</p>
              <p><strong lang="fi">{w.term_fi}</strong> — {w.gloss_uk}</p>
              {base && <p className="muted">Словникова форма: {base.map((b, i) => <span key={b.fi}>{i > 0 ? "; " : ""}<span lang="fi">{b.fi}</span> — {b.uk}</span>)}</p>}
              <label className="radio"><input type="checkbox" checked={marked.includes(w.term_fi)} disabled={disabled} data-testid="mark-photo-word"
                onChange={() => onToggle(w.term_fi)} /> Повторити згодом</label>
            </li>
          );
        })}
      </ul>
      {marked.length > 0 && <p className="muted" role="status" data-testid="photo-words-marked">{marked.length === 1 ? "Позначено 1 слово" : `Позначено слів: ${marked.length}`} — збережеться разом із місією.</p>}
      <TrustNote of={words} />
    </section>
  );
}
