import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { addDiagnostic, answerPlaces, answerPlaceSegments, hasDiagnosticEvidence, keepFirstAttempts, markedWordIds, nextDictoglossCue, listeningEvidence, listeningReducer, listeningView, scheduleMarkedWords, startListening,
  rateVerdict, type LearnerState, type ListeningLesson, type ListeningSession, type ListeningEvent, type MediaContext, ListeningError, knownTaskIds } from "@hospodar/domain";
import { alternatesFor, anchorsFor, creditFor, cuesFor, glossesFor, lineCaptions, listeningLessons, liveVoiceOf, mediaFor, novellaLessons, sceneOf, talkAbout, talkLessons, videoLessonOf, videoLessons, type LiveVoice, type SpokenForm } from "../content/listening.ts";
import { briefSets, briefsNext } from "../content/briefs.ts";
import { fastNext, fastSets } from "../content/fastSpeech.ts";
import { realNext, realThemes } from "../content/realFinnish.ts";
import { stanceNext, stanceSets } from "../content/stance.ts";
import { heardTwice, twiceNext, twiceSets } from "../content/listenTwice.ts";
import { DictoglossRun } from "./DictoglossRun.tsx";
import { MediationStep } from "./MediationStep.tsx";
import { listeningPayload, validListeningDraft } from "../storage/listeningDraft.ts";
import type { LearnerRepository, ListeningDraftRow } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { Eyebrow, ThresholdRoute } from "../ui/MissionChrome.tsx";
import { Icon } from "../ui/icons.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { OwnTakeRecorder, useTakeUrl } from "../ui/OwnTake.tsx";
import type { RecordingProblem } from "../ui/recording.ts";
import { AudioNotesBack, AudioNotesBox, EMPTY_AUDIO_NOTES, type AudioNotesValue } from "../ui/AudioNotes.tsx";
import { countUk, durationUk } from "../ui/formatUk.ts";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { LevelLists } from "../ui/LevelLists.tsx";
import { places } from "../content/places.ts";
import { LineNow } from "../ui/LineNow.tsx";
import { NextByEar } from "../ui/NextByEar.tsx";
import { GlossBox, useWordGlosses, WordsScheduled } from "../ui/WordGlosses.tsx";
import { wordCards } from "../content/words.ts";
import { debouncedSave } from "../ui/leaveFlush.ts";
import { DiscardDraft } from "../ui/DiscardDraft.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { OwnSpeechText } from "../ui/OwnSpeechText.tsx";
import { TaskKind } from "../ui/TaskKind.tsx";
import { rowLabel } from "../content/taskLabels.ts";

const QUESTIONS = ["питання", "питання", "питань"] as const;
/** From this length on the screen advises listening in parts (an editorial threshold, not a measured one). */
const LONG_SECONDS = 210;
/** The transcript words a review may mark for later: the lesson's glossed words in this build. */
const glossTermsOf = (l: ListeningLesson) => glossesFor(l)?.glosses.map(g => g.term_fi) ?? [];

type Snap = { state: LearnerState; revision: number };
/** Before the answers the recording is a task stimulus (help is recorded); after them it is free (media rules). */
const mediaContext = (s: ListeningSession): MediaContext => s.phase === "listen" || s.phase === "questions" ? "learn-task" : "learn-after";
type Loaded = { kind: "loading" } | { kind: "ready"; draft: ListeningDraftRow | null; blocked: string | null };
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

export function ListeningScreen({ repository, snapshot, onSaved, onHome, initialId, back, onBriefs, onTwice, onFast, onStance, onReal }: {
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void;
  /** Opened from a place: start this lesson (an unfinished draft still wins and is resumed first). */
  initialId?: string | null;
  /** Opened as a step of a place's «Ціла справа»: leaving the task (done, save and exit, discard) returns to that place. */
  back?: { label: string; go: () => void };
  /** «Швидка розмовна фінська»: one set, or (null) their list. */ onFast?: ((id: string | null) => void) | undefined;
  /** «Ставлення й натяк»: one set, or (null) their list. */ onStance?: ((id: string | null) => void) | undefined;
  /** «Послухати двічі»: one set, or (null) their list. */ onTwice?: (id: string | null) => void;
  /** «Коротко на слух»: one set of short recordings, or (null) their list. */ onBriefs?: (id: string | null) => void;
  /** «Справжня фінська»: one theme, or (null) their list. */ onReal?: ((id: string | null) => void) | undefined;
}) {
  const [selected, setSelected] = useState<ListeningLesson | null>(() => listeningLessons.find(l => l.id === initialId) ?? null);
  const [loaded, setLoaded] = useState<Loaded>({ kind: "loading" });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [dicto, setDicto] = useState<{ lesson: ListeningLesson; cue: number } | null>(null);
  const openDraft = loaded.kind === "ready" && !loaded.blocked ? loaded.draft : null;
  const shownId = listeningLessons.find(l => l.id === openDraft?.session.lessonId)?.id ?? selected?.id;
  useSubScreen(loaded.kind === "loading" ? null : loaded.blocked ? "blocked"       // a recording starts at its top; the list returns to its row
    : shownId ? `lesson:${shownId}` : dicto ? `dicto:${dicto.lesson.id}` : "list");
  useEffect(() => {
    let alive = true;
    void repository.readListeningDraft().then(row => {
      if (!alive) return;
      const lesson = listeningLessons.find(l => l.id === row?.session?.lessonId);
      const blocked = row && (!lesson || !validListeningDraft({
        session: row.session, input: row.input, contentFingerprint: row.contentFingerprint,
      }, lesson, glossTermsOf(lesson)) || row.learnerRevision !== snapshot.revision)
        ? "Незавершене аудіювання несумісне з поточним матеріалом або прогресом. Підказки й результати приховано; чернетку не перезаписано." : null;
      if (row && !blocked && lesson) setSelected(lesson); // Preserve the done stage after atomic draft deletion.
      setLoaded({ kind: "ready", draft: row, blocked });
    }).catch(e => {
      if (alive) {
        setLoadError(code(e));
        setLoaded({ kind: "ready", draft: null, blocked: "Не вдалося прочитати чернетку аудіювання. Нічого не змінено." });
      }
    });
    return () => { alive = false; };
  }, [repository, snapshot.revision]);

  async function discardBlocked() {
    if (loaded.kind !== "ready" || !loaded.draft || discarding) return;
    setDiscarding(true); setLoadError(null);
    try {
      await repository.discardListeningDraft(snapshot.revision, loaded.draft.revision);
      setLoaded({ kind: "ready", draft: null, blocked: null }); setSelected(null);
    } catch (e) { setLoadError(code(e)); }
    finally { setDiscarding(false); }
  }

  if (loaded.kind === "loading") return <section className="panel" role="status">Перевіряю незавершене аудіювання…</section>;
  if (loaded.blocked) return (
    <section className="panel" aria-labelledby="ls-blocked">
      <h1 id="ls-blocked">Чернетка аудіювання потребує уваги</h1>
      <p className="feedback warn" role="alert">{loaded.blocked}</p>
      {loadError && <p className="feedback error" role="alert">Помилка читання або відкидання ({loadError}). Нічого не перезаписано.</p>}
      <div className="actions">
        {loaded.draft && <button type="button" className="btn danger"
          disabled={discarding || loaded.draft.learnerRevision !== snapshot.revision}
          onClick={() => void discardBlocked()}>Відкинути несумісну чернетку</button>}
        <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
      </div>
      {loaded.draft?.learnerRevision !== snapshot.revision && <p className="muted">Онови сторінку: прогрес з іншої вкладки не можна перезаписувати.</p>}
    </section>
  );
  const resume = loaded.draft ? listeningLessons.find(l => l.id === loaded.draft?.session.lessonId) ?? null : null;
  const lesson = resume ?? selected;
  const clear = () => { setSelected(null); setLoaded({ kind: "ready", draft: null, blocked: null }); };
  if (lesson) return <ListeningMission key={lesson.id} lesson={lesson} repository={repository} snapshot={snapshot}
    initialDraft={resume ? loaded.draft : null} onSaved={onSaved} onExit={back?.go ?? clear} onHome={back?.go ?? onHome} exitLabel={back?.label}
    onNext={id => setSelected(listeningLessons.find(l => l.id === id) ?? null)} />;
  if (dicto) {
    const cues = cuesFor(dicto.lesson);
    return <DictoglossRun key={`${dicto.lesson.id}-${dicto.cue}`} lesson={dicto.lesson} cue={cues[dicto.cue]!} cueIndex={dicto.cue} cueCount={cues.length}
      audioUrl={mediaFor(dicto.lesson).audio!} repository={repository} snapshot={snapshot} onSaved={onSaved} onExit={() => setDicto(null)} />;
  }
  const done = knownTaskIds(snapshot.state), brief = briefsNext(snapshot.state), twice = twiceNext(snapshot.state), fast = onFast ? fastNext(snapshot.state) : null, stance = onStance ? stanceNext(snapshot.state) : null, real = onReal ? realNext(snapshot.state) : null;
  // Captions written line by line are too short for a dictogloss passage.
  const dictoLessons = listeningLessons.filter(l => cuesFor(l).length > 0 && lineCaptions(l).length === 0 && mediaFor(l).audio !== null);
  const recordings = listeningLessons.filter(l => !liveVoiceOf(l));
  const heardUk = (l: ListeningLesson) => l.questions.every(q => hasDiagnosticEvidence(snapshot.state, q.id));
  return (
    <section className="panel" data-accent="listening" aria-labelledby="lst-title">
      <Eyebrow accent="listening">Навчання · аудіювання</Eyebrow>
      <h1 id="lst-title">Обери запис</h1>
      {onTwice && twiceSets.length > 0 && (
        <>
          <h2>Послухати двічі</h2>
          <p className="muted">Як на іспиті: питання, запис, відповіді, той самий запис удруге. Живі голоси: розповіді й розмови.</p>
          <ul className="choices" aria-label="Послухати двічі">
            {twice && <li><button type="button" className="choice" data-opens={`twice:${twice.set.id}`} onClick={() => onTwice(twice.set.id)}>
              <span>{twice.set.title_uk}</span>
              <small>{twice.set.level} · {twice.due ? "сьогодні: новий запис" : "чотири твердження й два короткі питання"}</small>
            </button></li>}
            <li><button type="button" className="choice" data-opens="twice:all" onClick={() => onTwice(null)}>
              <span>Усі записи</span>
              <small>{countUk(2 * twiceSets.length, ["запис", "записи", "записів"])}: шість розповідей і шість розмов, до кожної ще одна через тиждень</small>
            </button></li>
          </ul>
        </>
      )}
      {onBriefs && (
        <>
          <h2>Коротко на слух</h2>
          <p className="muted">Голосові повідомлення, оголошення, новини й реклама, до пів хвилини: про що йдеться і точні дані — час, ціна, номер.</p>
          <ul className="choices" aria-label="Коротко на слух">
            {brief && <li><button type="button" className="choice" data-opens={`briefs:${brief.set.id}`} onClick={() => onBriefs(brief.set.id)}>
              <span>{brief.set.title_uk}</span>
              <small>{brief.set.level} · {brief.due ? "перевірка сьогодні: нові записи" : "3 короткі записи, далі твоя відповідь"}</small>
            </button></li>}
            <li><button type="button" className="choice" data-opens="briefs:all" onClick={() => onBriefs(null)}>
              <span>Усі короткі записи</span>
              <small>{countUk(briefSets.length, ["набір", "набори", "наборів"])}, по одному на кожну тему</small>
            </button></li>
          </ul>
        </>
      )}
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
      {onFast && fastSets.length > 0 && (
        <>
          <h2>Швидка розмовна фінська</h2>
          <p className="muted">Уривки справжніх розмов: запис зупиняється, а ти записуєш останні почуті слова. Це важче за решту.</p>
          <ul className="choices" aria-label="Швидка розмовна фінська">
            {fast && <li><button type="button" className="choice" data-opens={`fast:${fast.set.id}`} onClick={() => onFast(fast.set.id)}>
              <span>{fast.set.title_uk}</span>
              <small>{fast.set.level} · {fast.due ? "сьогодні: новий уривок" : "наступний набір"}</small>
            </button></li>}
            <li><button type="button" className="choice" data-opens="fast:all" onClick={() => onFast(null)}>
              <span>Усі набори</span>
              <small>{countUk(fastSets.length, ["набір", "набори", "наборів"])}, до кожного ще один уривок через тиждень</small>
            </button></li>
          </ul>
        </>
      )}
      {onStance && stanceSets.length > 0 && (
        <>
          <h2>Ставлення й натяк</h2>
          <p className="muted">Справжні розповіді, де людина не каже прямо, що думає: жарт, скромність, обережна скарга. Орієнтовно рівень B2.1, за нашою оцінкою.</p>
          <ul className="choices" aria-label="Ставлення й натяк">
            {stance && <li><button type="button" className="choice" data-opens={`stance:${stance.set.id}`} onClick={() => onStance(stance.set.id)}>
              <span>{stance.set.title_uk}</span>
              <small>{stance.set.level} · {stance.due ? "сьогодні: інша людина" : "наступний набір"}</small>
            </button></li>}
            <li><button type="button" className="choice" data-opens="stance:all" onClick={() => onStance(null)}>
              <span>Усі набори</span>
              <small>{countUk(stanceSets.length, ["набір", "набори", "наборів"])}, до кожного ще одна людина через тиждень</small>
            </button></li>
          </ul>
        </>
      )}
      {videoLessons.length > 0 && (
        <>
          <h2>Живі люди на відео</h2>
          <p className="muted">Так говорять насправді: не з аркуша, зі своїм темпом, а дехто й розмовною мовою. Це важче за записи нижче — можна дивитися частинами, а субтитри відкрити як підтримку.</p>
          <ul className="choices" aria-label="Відео">
            {videoLessons.map(l => (
              <li key={l.id}><button type="button" className="choice" data-opens={`lesson:${l.id}`} onClick={() => setSelected(l)}>
                <span lang="fi">{l.title_fi}</span>
                <small>{rowLabel(l.id)} · {durationUk(l.duration_seconds)} · {countUk(l.questions.length, QUESTIONS)}{heardUk(l) ? " · уже переглянуто" : ""}</small>
              </button></li>
            ))}
          </ul>
        </>
      )}
      {talkLessons.length > 0 && (
        <>
          <h2>Жива розмова</h2>
          <p className="muted">Справжні розмови й розповіді: робота, навчання, діти, крамниці, подорожі, довкілля. Уривки до хвилини з невеликим. Говорять швидко й розмовною мовою, тож слухай кілька разів.</p>
          <LevelLists label="Жива розмова" noun={["уривок", "уривки", "уривків"]} testId="talks" items={talkLessons.map(l => ({
            level: l.level_target, done: heardUk(l), group: places.find(p => p.id === l.topic)!.title_uk, row: (
              <li key={l.id}><button type="button" className="choice" data-opens={`lesson:${l.id}`} onClick={() => setSelected(l)}>
                <span lang="fi">{l.title_fi}</span>
                <small>{talkAbout(l)} · {durationUk(l.duration_seconds)} · {countUk(l.questions.length, QUESTIONS)}{heardUk(l) ? " · уже прослухано" : ""}</small>
              </button></li>) }))} />
        </>
      )}
      {novellaLessons.length > 0 && (
        <>
          <h2>Новели живим голосом</h2>
          <p className="muted">Короткі історії простою фінською: навчання, робота, дім, дружба. Їх читає людина, повільніше, ніж говорять у житті. Довгу історію легше слухати частинами.</p>
          <LevelLists label="Новели" noun={["новела", "новели", "новел"]} testId="novellas" items={novellaLessons.map(l => ({
            level: l.level_target, done: heardUk(l), row: (
              <li key={l.id}><button type="button" className="choice" data-opens={`lesson:${l.id}`} onClick={() => setSelected(l)}>
                <span lang="fi">{l.title_fi}</span>
                <small>{durationUk(l.duration_seconds)} · {countUk(l.questions.length, QUESTIONS)}{heardUk(l) ? " · уже прослухано" : ""}</small>
              </button></li>) }))} />
        </>
      )}
      <h2>Аудіозаписи</h2>
      <p className="muted">Більшість записів цього списку синтезовано одним голосом (Piper TTS); «живий голос» — казка, яку читає людина (LibriVox, суспільне надбання). Синтезовані записи не є автентичним мовленням YKI.</p>
      <ul className="choices" aria-label="Аудіозаписи">
        {recordings.map(l => (
          <li key={l.id}><button type="button" className="choice" data-opens={`lesson:${l.id}`} onClick={() => setSelected(l)}>
            <span lang="fi">{l.title_fi}</span>
            <small>{rowLabel(l.id)} · {/tts/i.test(l.narrators_type) ? "синтетичний голос" : "живий голос"} · {durationUk(l.duration_seconds)} · {countUk(l.questions.length, QUESTIONS)}{heardUk(l) ? " · уже прослухано" : ""}</small>
          </button></li>
        ))}
      </ul>
      <h2>Диктоглос: відтвори уривок</h2>
      <p className="muted">Короткий уривок (~10 с) — послухай до двох разів, запиши фінською з пам'яті, потім порівняй з оригіналом. Без оцінки.</p>
      <ul className="choices" aria-label="Диктоглос">
        {dictoLessons.map(l => {
          const n = cuesFor(l).length, next = nextDictoglossCue(done, l.id, n);
          return (
            <li key={l.id}><button type="button" className="choice" data-opens={`dicto:${l.id}`} disabled={next === null} onClick={() => next !== null && setDicto({ lesson: l, cue: next })}>
              <span lang="fi">{l.title_fi}</span>
              <small>{next === null ? `усі ${n} уривків відтворено` : `уривок ${next + 1} з ${n}`}</small>
            </button></li>
          );
        })}
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** Words of an unscripted conversation as they are said: the learner recalls the written form first, then sees it (kirja-puhe). Nothing is kept. */
function SpokenForms({ forms }: { forms: SpokenForm[] }) {
  const [shown, setShown] = useState(false);
  return (
    <section aria-labelledby="sf-title" data-testid="spoken-forms">
      <h2 id="sf-title">Так кажуть — а як пишуть?</h2>
      <p className="muted">{shown ? "Обидві форми правильні: перша — у розмові, друга — на письмі й в офіційній ситуації." : "Ці форми щойно прозвучали. Спершу згадай, як їх пишуть, і лише потім перевір."}</p>
      <ul className="skill-lines">
        {forms.map(f => <li key={f.said_fi}><span lang="fi">{f.said_fi}</span>{shown && <> → <strong lang="fi">{f.written_fi}</strong></>}</li>)}
      </ul>
      {!shown && <div className="actions"><button type="button" className="btn secondary" onClick={() => setShown(true)}>Показати, як пишуть</button></div>}
    </section>
  );
}

/** After a real voice: the learner says the same kind of thing about themselves. Aloud, for themselves; nothing is kept or judged. */
function OwnTurn({ lesson }: { lesson: LiveVoice }) {
  const [consent, setConsent] = useState(false);
  const [url, setUrl] = useTakeUrl();
  return (
    <section className="stepup" aria-labelledby="ot-title" data-testid="own-turn">
      <h2 id="ot-title">Тепер ти: скажи вголос</h2>
      <p className="prompt" lang="fi">{lesson.speak_fi}</p>
      <details className="why"><summary>Завдання українською</summary><p>{lesson.speak_uk}</p></details>
      <p className="muted">Говори 1–2 хвилини, фінською. Оцінки немає; запис, якщо захочеш, лишається тільки в цій вкладці.</p>
      <OwnTakeRecorder consent={consent} onConsent={setConsent} url={url} onUrl={setUrl} maxMs={150_000} audioLabel="Твоя розповідь"
        hint="Послухай себе: чи зрозуміло, хто, що й чому? Можна сказати ще раз." deniedHint="Можна просто сказати вголос." />
      {url && <OwnSpeechText id="own-turn-text" url={url} />}
    </section>
  );
}

function ListeningMission({ lesson, repository, snapshot, initialDraft, onSaved, onExit, onHome, exitLabel, onNext }: {
  lesson: ListeningLesson; repository: LearnerRepository; snapshot: Snap; initialDraft: ListeningDraftRow | null;
  onSaved: (s: Snap) => void; onExit: () => void; onHome: () => void; exitLabel?: string;
  /** Opens another recording in place of this one. */ onNext: (lessonId: string) => void;
}) {
  // Shown only when this screen OPENED from a kept draft — not when a later save re-reads it (that is no restore).
  const [restoredAtOpen] = useState(() => Boolean(initialDraft));
  // LE-01: questions answered in an earlier listen had their keys shown then — this run repeats them as practice.
  const [metTwice] = useState(() => heardTwice(snapshot.state, lesson.id));
  const [answeredBefore] = useState(() => new Set(lesson.questions.filter(q => hasDiagnosticEvidence(snapshot.state, q.id)).map(q => q.id)));
  const [s, setS] = useState<ListeningSession>(() => initialDraft?.session ?? startListening(lesson));
  const latest = useRef(s); latest.current = s;
  const snap = useRef(snapshot); snap.current = snapshot;
  // strategic-audio-notes: the learner's own notes; session only, never stored or scored.
  const [notes, setNotes] = useState<AudioNotesValue>(EMPTY_AUDIO_NOTES);
  const [value, setValue] = useState(initialDraft?.input ?? "");
  const inputRef = useRef(initialDraft?.input ?? "");
  const draftRevision = useRef(initialDraft?.revision ?? 0);
  const lastWritten = useRef(initialDraft ? JSON.stringify(listeningPayload(initialDraft.session, initialDraft.input, lesson)) : "");
  const queue = useRef<Promise<void>>(Promise.resolve());
  const generation = useRef(0);
  const busy = useRef(false);
  const [working, setWorking] = useState(false);
  const [recProblem, setRecProblem] = useState<RecordingProblem | null>(null);
  const [status, setStatus] = useState<"idle" | "dirty" | "saving" | "saved" | "error">(initialDraft ? "saved" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [rate, setRate] = useState(initialDraft?.session.support.includes("slow") ? 0.75 : 1);
  const audioRef = useRef<HTMLAudioElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const v = listeningView(s, lesson);
  const media = mediaFor(lesson);
  // Other-tempo recordings (slower notice, faster inference text): only after the answers, to replay — never as the task.
  const alternates = alternatesFor(lesson);
  const [variant, setVariant] = useState<"normal" | "scaffold_slow" | "challenge_fast">("normal");
  const after = mediaContext(s) === "learn-after";
  const playing = after ? alternates.find(a => a.variant === variant) : undefined;   // undefined: the normal recording
  const src = playing?.url ?? media.audio;
  // evidence-guided-listening: where each answer is said in the recording that is playing (a slower one says it later) —
  // computed always, shown only in the review after the answers.
  const places = media.transcript ? answerPlaces(media.transcript, lesson.questions, lesson.duration_seconds, anchorsFor(lesson), playing?.tempo) : [];
  // glosses: a word's meaning on tap in the transcript — only in the review, after the own answers, so it changes no answer.
  const gloss = glossesFor(lesson);
  const glossUi = useWordGlosses(media.transcript ?? "", s.phase === "review" ? gloss?.glosses : null);
  const playFrom = (sec: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = sec;
    void a.play().catch(() => undefined);                // the learner pressed the button; a refused play changes nothing
  };
  // Listening in parts (UIO-02): before the keys the player never runs past the end of the current part; it stops there
  // with its position kept, so the recording goes on from the same place after the question.
  const part = v.part;
  const partEnd = part && !part.last ? part.endSeconds : null;
  const partHeard = useRef(false);
  const onPartEnd = (attempt = 0) => {
    const open = () => { const now = listeningView(latest.current, lesson).part; return Boolean(now && !now.heard && latest.current.phase === "listen"); };
    if (!open() || partHeard.current) return;
    partHeard.current = true;
    // The record must not be lost to a save that happens to be running at the boundary: try again shortly, a few times.
    void transition({ type: "PART_HEARD" }).finally(() => {
      partHeard.current = false;
      if (open() && attempt < 5) window.setTimeout(() => onPartEnd(attempt + 1), 400);
    });
  };
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !part) return;
    const onTime = () => {
      if (partEnd === null || a.currentTime < partEnd) return;
      a.pause();
      if (a.currentTime > partEnd + 0.3) a.currentTime = partEnd;      // a seek past the boundary comes back to it
      onPartEnd();
    };
    const onEnded = () => onPartEnd();
    a.addEventListener("timeupdate", onTime); a.addEventListener("ended", onEnded);
    return () => { a.removeEventListener("timeupdate", onTime); a.removeEventListener("ended", onEnded); };
  }, [part?.n, partEnd, s.phase]);
  const playPart = () => {
    const a = audioRef.current;
    if (!a || !part) return;
    // From where the recording stopped; from the start of the part after a reload, a replay or a seek elsewhere.
    if (part.heard || a.currentTime < part.startSeconds - 0.3 || a.currentTime >= part.endSeconds - 0.3) a.currentTime = part.startSeconds;
    void a.play().catch(() => undefined);                // the learner pressed the button; a refused play is named under the player
  };
  // The second listen (IV-04): one stretch of the recording from the learner's own button; it stops by itself at its end.
  const second = v.second;
  const stopAt = useRef<number | null>(null);
  const [heardAgain, setHeardAgain] = useState<string | null>(null);   // which place was just played: its button steps back behind the answer
  const playPassage = () => {
    const a = audioRef.current;
    if (!a || !second) return;
    stopAt.current = second.endSeconds; a.currentTime = second.startSeconds; setHeardAgain(second.id);
    void a.play().catch(() => { stopAt.current = null; });      // a refused play is named under the player
  };
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !second) return;
    const onTime = () => {
      const end = stopAt.current;
      if (end === null || a.currentTime < end) return;
      stopAt.current = null;
      if (a.currentTime < end + 1.5) a.pause();                  // further away: the learner moved on in the player, so it plays
    };
    a.addEventListener("timeupdate", onTime);
    return () => { a.removeEventListener("timeupdate", onTime); stopAt.current = null; a.pause(); };
  }, [second?.id]);
  const credit = creditFor(lesson);
  const video = videoLessonOf(lesson);                         // a real speaker on video: the same mission, with a picture
  const scene = sceneOf(lesson);
  const live = liveVoiceOf(lesson);                            // a real voice (a video, a story read aloud): its own note and turn
  const lines = video ? [] : lineCaptions(lesson);
  // A new phase starts at its heading; the next question of the same phase gets the focus itself, so on a phone the
  // learner stays at the question instead of being sent back above the whole text (and a screen reader reads it).
  const questionRef = useRef<HTMLSpanElement>(null);
  const outcomeRef = useRef<HTMLParagraphElement>(null);       // the second try is settled: what came out, in place of the form
  const lastPhase = useRef<string | null>(null);               // null until the first render: the screen opens at its heading
  useLayoutEffect(() => {
    const samePhase = lastPhase.current === s.phase; lastPhase.current = s.phase;
    if (samePhase && s.phase === "questions" && questionRef.current) questionRef.current.focus();
    else if (samePhase && second?.key && outcomeRef.current) outcomeRef.current.focus();
    else heading.current?.focus();
  }, [s.phase, s.index, second?.id, second?.outcome]);
  useEffect(() => {
    // Restored supported listening must not silently revert to standard speed.
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
      audioRef.current.preservesPitch = true;
    }
  }, [s.phase, rate]);

  function checkpoint(state: ListeningSession, input: string) {
    const payload = listeningPayload(state, input, lesson);
    if (!validListeningDraft(payload, lesson, glossTermsOf(lesson))) return Promise.reject(new Error("INVALID_DRAFT"));
    const fingerprint = JSON.stringify(payload);
    const next = queue.current.then(async () => {
      if (fingerprint === lastWritten.current) return;
      setStatus("saving");
      const row = await repository.saveListeningDraft(payload, snap.current.revision, draftRevision.current);
      draftRevision.current = row.revision; lastWritten.current = fingerprint;
      setStatus("saved");
    });
    queue.current = next.catch(() => {});
    return next;
  }
  useEffect(() => {
    if (busy.current || s.phase === "done" || (s.phase === "predict" && !value && draftRevision.current === 0)) return;
    const id = generation.current;
    return debouncedSave(() => {      // at the end of the pause, or at once when the learner leaves
      if (id !== generation.current) return;
      void checkpoint(latest.current, inputRef.current).catch(e => {
        setStatus("error"); setError("Автозбереження не підтверджене (" + code(e) + "). " + writeFailureAdvice(e));
      });
    });
  }, [s, value, lesson]);

  function changeValue(next: string) {
    inputRef.current = next; generation.current++; setValue(next); setStatus("dirty"); setError(null);
  }
  function handleError(e: unknown) {
    setStatus("error"); setError("Збереження не підтверджене (" + code(e) + "). " + writeFailureAdvice(e));
  }
  async function transition(event: ListeningEvent, afterSaved?: () => void) {
    if (busy.current) return;
    let next: ListeningSession;
    try { next = listeningReducer(latest.current, lesson, event); }
    catch (e) {
      setError(e instanceof ListeningError && e.code === "AUDIO_NOT_STARTED"
        ? (recProblem ? "Запис тут зараз не грає (див. повідомлення під плеєром). Можна відкрити текст запису — тоді відповіді з підтримкою, без оцінки."
          : listeningView(latest.current, lesson).part ? "Спершу дослухай цю частину до кінця (кнопка «Слухати частину»)."
          : "Спершу прослухай запис (кнопка ▶ у плеєрі).") : "Цей крок зараз недоступний або відповідь не обрана.");
      return;
    }
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      // Playing the recording again, or opening its text, does not take back a choice the learner has made but not sent.
      const kept = event.type === "AUDIO_STARTED" || event.type === "REQUEST_SUPPORT" ? inputRef.current : "";
      // No question, key, feedback or transcript becomes visible before a verified IndexedDB receipt.
      await checkpoint(next, kept);
      latest.current = next; setS(next); inputRef.current = kept; setValue(kept);
      afterSaved?.();
    } catch (e) { handleError(e); }
    finally { busy.current = false; setWorking(false); }
  }
  /** Mark a glossed transcript word «повторити згодом» (a toggle, review only): kept in the draft, scheduled by finish(). */
  function markWord(term: string) {
    if (busy.current) return;
    let next: ListeningSession;
    try { next = listeningReducer(latest.current, lesson, { type: "MARK_WORD", term }); } catch { return; }
    latest.current = next; setS(next);
    void checkpoint(next, inputRef.current).catch(handleError);
  }
  function setSpeed(speed: 1 | 0.75) {
    if (busy.current) return;
    const apply = () => {
      setRate(speed);
      if (audioRef.current) { audioRef.current.playbackRate = speed; audioRef.current.preservesPitch = true; }
    };
    // Media rules: slower is help only before the answers and only until it is on record; otherwise just play slower.
    if (rateVerdict(mediaContext(latest.current), speed, latest.current.support.includes("slow")) !== "support") { apply(); return; }
    // Attribute supported listening DURABLY before the player slows down.
    void transition({ type: "REQUEST_SUPPORT", kind: "slow" }, apply);
  }
  async function finish() {
    if (busy.current) return;
    let done: ListeningSession;
    try { done = listeningReducer(latest.current, lesson, { type: "FINISH" }); }
    catch { setError("Заверши всі питання перед збереженням."); return; }
    busy.current = true; setWorking(true); generation.current++; setError(null); setStatus("saving");
    try {
      await queue.current;
      await checkpoint(latest.current, "");
      let state = snap.current.state;
      for (const ev of keepFirstAttempts(state, listeningEvidence(done, lesson), heardTwice(state, lesson.id))) state = addDiagnostic(state, ev);
      state = scheduleMarkedWords(state, markedWordIds(lesson.id, done.review, wordCards));   // in the same atomic write
      const saved = await repository.finishListeningDraft(state, snap.current.revision, draftRevision.current, lesson.id);
      snap.current = saved; onSaved(saved);
      draftRevision.current = 0; lastWritten.current = "";
      latest.current = done; setS(done); inputRef.current = ""; setValue(""); setStatus("saved");
    } catch (e) { handleError(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function pause() {
    if (busy.current) return;
    const exact = ["predict", "questions", "second"].includes(s.phase) ? inputRef.current : "";
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      if (!(s.phase === "predict" && !exact && draftRevision.current === 0)) {
        await checkpoint(latest.current, exact);
        const back = await repository.readListeningDraft();
        if (!back || back.revision !== draftRevision.current ||
            JSON.stringify(listeningPayload(back.session, back.input, lesson)) !== JSON.stringify(listeningPayload(latest.current, exact, lesson)))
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
      if (draftRevision.current > 0) await repository.discardListeningDraft(snap.current.revision, draftRevision.current);
      onExit();
    } catch (e) { handleError(e); }
    finally { busy.current = false; setWorking(false); }
  }

  const titles = { predict: "Про що, на твою думку, буде запис?", listen: part ? `Слухай: частина ${part.n} з ${part.of}` : "Слухай", questions: v.question?.kind === "gist" ? "Головне: про що це?" : "Деталі",
    second: second ? `Послухай ще раз: питання ${second.questionNumber}` : "", feedback: "Що вийшло", review: "Послухай ще раз із текстом", done: "Готово" };
  const player = v.showPlayer && media.audio && (
    <div className="audio-box">
      {/* The player loads nothing ahead (preload="none") and so reads «0:00 / 0:00» until played: say the length here. */}
      <p className="audio-label"><Icon name="listening" /> <span lang="fi">{lesson.title_fi}</span> · {v.synthetic ? "синтетичний голос, один диктор" : live ? live.voice_uk : "живий голос, один читець (літературний текст, не розмовна B1)"} · <span data-testid="audio-length">{durationUk(lesson.duration_seconds)}</span></p>
      {credit && <p className="muted">{credit.line_uk ? <UkWithFi text={credit.line_uk} /> : <>{video ? "Відео:" : "Читає"} {credit.credit}</>} · {credit.licence}{credit.source && <> · <a href={credit.source} target="_blank" rel="noopener noreferrer">джерело</a></>}</p>}
      {/* Media rules: before the answers a slower speed by any route is help, recorded durably first (setSpeed). */}
      <TaskAudio keep context={mediaContext(s)} src={src!} audioRef={audioRef} onProblem={setRecProblem}
        {...(video ? { video: { poster: media.poster, captions: v.showTranscript ? media.subtitles : null }, label: `Відео: ${lesson.title_fi}` } : {})}
        hint={(s.phase === "listen" || s.phase === "questions") && !s.support.includes("transcript")
          ? `Зараз можна відкрити текст запису — кнопка «${video ? "Субтитри й текст" : "Показати текст"}» нижче; тоді відповіді збережуться з підтримкою, без оцінки.` : undefined}
        supportRecorded={() => latest.current.support.includes("slow")} onSlower={() => setSpeed(0.75)}
        onStarted={() => { if (["listen", "questions", "review"].includes(latest.current.phase)) void transition({ type: "AUDIO_STARTED" }); }}>
        {!video && v.allowSubtitles && media.subtitles && <track kind="subtitles" srcLang="fi" label="Suomi" src={media.subtitles} default />}
      </TaskAudio>
      {/* A sound player shows no captions of its own: the line being said, once the text may be seen (read-while-listen-scaffold). */}
      {lines.length > 0 && v.showTranscript && <LineNow key={s.phase} audioRef={audioRef} lines={lines} />}
      {(s.phase === "listen" || s.phase === "questions" || s.phase === "second" || s.phase === "review") && (
        <div className="actions" role="group" aria-label="Швидкість">
          <button type="button" className="btn secondary" disabled={working} aria-pressed={rate === 1} onClick={() => setSpeed(1)}>1×</button>
          <button type="button" className="btn secondary" disabled={working} aria-pressed={rate === 0.75} onClick={() => setSpeed(0.75)}>{mediaContext(s) === "learn-task" ? "0,75× (підтримка)" : "0,75×"}</button>
          {(s.phase === "listen" || s.phase === "questions") && !s.support.includes("transcript") && (
            <button type="button" className="btn secondary" disabled={working}
              onClick={() => void transition({ type: "REQUEST_SUPPORT", kind: "transcript" })}>{video ? "Субтитри й текст (підтримка)" : "Показати текст (підтримка)"}</button>
          )}
        </div>
      )}
      {after && s.phase !== "second" && alternates.length > 0 && (
        <div className="actions" role="group" aria-label="Інший темп запису">
          <button type="button" className="btn secondary" aria-pressed={variant === "normal"} onClick={() => setVariant("normal")}>Звичайний запис</button>
          {alternates.map(a => (
            <button key={a.variant} type="button" className="btn secondary" aria-pressed={variant === a.variant} onClick={() => setVariant(a.variant)}>
              {a.variant === "scaffold_slow" ? "Повільніший запис" : "Швидший запис"} ({String(a.tempo).replace(".", ",")}×)</button>
          ))}
        </div>
      )}
      {!v.independent && s.phase !== "second" && s.phase !== "review" && s.phase !== "done" && <p className="muted">З підтримкою відповіді зберігаються без оцінки — це не помилка.</p>}
    </div>
  );
  const notesBox = <AudioNotesBox notes={notes} onChange={setNotes} />;
  return (
    <section className="panel" data-accent="listening" aria-labelledby="lm-title">
      <Eyebrow accent="listening">Навчання · аудіювання</Eyebrow>
      <h1 id="lm-title" ref={heading} tabIndex={-1}>{titles[s.phase]}</h1>
      <TaskKind id={lesson.id} answered={s.phase === "done"} />
      <ThresholdRoute steps={["Прогноз", "Слухання", "Питання", "Перевірка", "З текстом"]} current={{ predict: 0, listen: 1, questions: 2, second: 3, feedback: 3, review: 4, done: 5 }[s.phase]} accent="listening" />
      <TrustNote of={lesson} />
      {restoredAtOpen && s.phase !== "done" && <p className="feedback" role="status">Незавершене аудіювання відновлено з цього пристрою.</p>}
      {scene && (s.phase === "predict" || s.phase === "listen") && <p data-testid="scene">{scene}</p>}
      {s.phase === "predict" && (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); void transition(inputRef.current.trim()
          ? { type: "SUBMIT_PREDICTION", text: inputRef.current } : { type: "SKIP_PREDICTION" }); }}>
          <p>Назва: <strong lang="fi">{lesson.title_fi}</strong>. Що ти очікуєш почути? (необов'язково)</p>
          <label className="field" htmlFor="pred">Твій прогноз (будь-якою мовою)</label>
          <input id="pred" className="answer" value={value} maxLength={400} disabled={working}
            onInput={e => { inputRef.current = e.currentTarget.value; }}
            onChange={e => changeValue(e.target.value)} />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={working}>
            {working ? "Зберігаю…" : value.trim() ? "Далі: слухати" : "Пропустити й слухати"}</button></div>
        </form>
      )}
      {/* The way of listening is chosen before the player, so nobody starts the recording without having seen it. */}
      {s.phase === "listen" && v.canChooseParts && (
        <div className="listen-mode" data-testid="listen-mode">
          <div className="actions" role="group" aria-label="Як слухати">
            <button type="button" className="btn secondary" disabled={working} aria-pressed={!part}
              onClick={() => void transition({ type: "LISTEN_IN_PARTS", on: false })}>Увесь запис, потім питання</button>
            <button type="button" className="btn secondary" disabled={working} aria-pressed={Boolean(part)}
              onClick={() => void transition({ type: "LISTEN_IN_PARTS", on: true })}>Частинами: питання після кожної частини</button>
          </div>
          {!part && lesson.duration_seconds >= LONG_SECONDS && <p className="muted" data-testid="long-note">Запис довгий. Якщо важко втримати все в пам'яті, слухай частинами: відповіді так само самостійні.</p>}
          {part && !part.heard && <p className="muted" data-testid="parts-note">Запис сам зупиниться наприкінці кожної частини, і ти одразу відповіси на питання про почуте. Потім запис піде далі з того самого місця. Тексту й ключів ти не бачиш, тож відповіді лишаються самостійними, як і після цілого запису.</p>}
        </div>
      )}
      {/* A video stays above its question (the picture must be in view); a sound player goes under it, so the question comes first. */}
      {second && video && player}
      {second && (
        <div data-testid="second-listen">
          {second.n === 1 && !second.key && <p>{second.of === 1 ? "Одна відповідь ще не збігається" : `Ще не збігаються відповіді: ${second.of}`}. Ключ поки закритий: послухай місце, де це сказано, і відповідай іще раз. Перші відповіді вже зафіксовано, друга не оцінюється.</p>}
          <p className="question-line"><span className="muted">Питання {second.questionNumber} · </span><strong lang="fi">{second.prompt_fi}</strong></p>
          {!second.key && <p>Перша відповідь: <span lang="fi">{second.first_fi}</span> — ні.</p>}
          {second.key && <p ref={outcomeRef} tabIndex={-1} className="feedback" data-testid="second-outcome">
            <strong>{second.outcome === "right" ? "Тепер правильно." : second.outcome === "wrong" ? "Знову ні." : "Ключ."}</strong>{" "}
            {second.outcome === "right" ? null : "Правильно: "}<span lang="fi"><span className="learning-cue">{second.key.key_fi}</span></span>
            {second.key.why_uk && <><br /><UkWithFi text={second.key.why_uk} /></>}
            {second.key.evidence_fi && <><br />У записі: <span lang="fi">«{second.key.evidence_fi}»</span></>}
          </p>}
          <div className="actions">
            <button type="button" className={second.key || heardAgain === second.id ? "btn secondary" : "btn"} disabled={working} onClick={playPassage}>
              {second.key ? "Послухати це місце з цитатою" : heardAgain === second.id ? "Послухати це місце ще раз" : "Послухати це місце"}</button>
            {second.key && <button type="button" className="btn" disabled={working} onClick={() => void transition({ type: "SECOND_NEXT" })}>
              {working ? "Зберігаю…" : second.n < second.of ? "Далі: наступна помилка" : "Далі: усі відповіді"}</button>}
          </div>
          {!second.key && (
            <form onSubmit={e => {
              e.preventDefault();
              if (!inputRef.current) { setError("Обери відповідь."); return; }
              void transition({ type: "SECOND_ANSWER", optionIndex: Number(inputRef.current) });
            }}>
              <fieldset className="choices-set" disabled={working}>
                <legend>Отже, яка відповідь?</legend>
                {second.choices.map(({ index, text_fi }) => (
                  <label key={index} className="radio"><input type="radio" name="lq2" checked={value === String(index)} onChange={() => changeValue(String(index))} /> <span lang="fi">{text_fi}</span></label>
                ))}
              </fieldset>
              {error && <p className="feedback error" role="alert">{error}</p>}
              <div className="actions">
                <button type="submit" className="btn" disabled={working}>{working ? "Зберігаю…" : "Відповісти ще раз"}</button>
                <button type="button" className="btn secondary" disabled={working} onClick={() => void transition({ type: "SECOND_KEY" })}>Показати ключ</button>
              </div>
            </form>
          )}
          {second.key && error && <p className="feedback error" role="alert">{error}</p>}
        </div>
      )}
      {!(second && video) && player}
      {v.showTranscript && media.transcript && (s.phase === "review" && places.length
        ? <div className="prompt transcript" lang="fi" data-testid="answer-places">
            {(() => {
              let offset = 0;
              return answerPlaceSegments(media.transcript, places).map((seg, i) => {
                const start = offset; offset += seg.text.length;
                return seg.questionNumber === null ? <span key={i}>{glossUi.withGlosses(seg.text, start)}</span> : (
                  <mark key={i} className="learning-cue evidence-span">{glossUi.withGlosses(seg.text, start)}<span className="cue-label" lang="uk"> ← питання {seg.questionNumber}</span></mark>
                );
              });
            })()}
          </div>
        : <div className="prompt transcript" lang="fi">{glossUi.withGlosses(media.transcript, 0)}</div>)}
      {s.phase === "review" && v.showTranscript && media.transcript && gloss && (
        <GlossBox g={glossUi} draft={gloss.draft} mark={{ marked: s.review ?? [], toggle: markWord, disabled: working }} />
      )}
      {live && v.showTranscript && <p className="muted" data-testid="captions-note">{live.captions_note_uk}</p>}
      {s.phase === "review" && v.showTranscript && !!live?.spoken_forms?.length && <SpokenForms forms={live.spoken_forms} />}
      {(s.phase === "listen" || s.phase === "questions") && notesBox}
      {s.phase === "listen" && !part && (
        <>
          <p>{video ? "Подивися відео повністю, не поспішай." : "Прослухай запис повністю, не поспішай."} Питання з'являться після цього.</p>
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="button" className="btn" disabled={working}
            onClick={() => void transition({ type: "BEGIN_QUESTIONS" })}>{working ? "Зберігаю…" : "До питань"}</button></div>
        </>
      )}
      {s.phase === "listen" && part && (
        <div data-testid="listen-part">
          {part.heard
            ? <p className="voice-status" role="status" data-testid="part-heard">Частину {part.n} прослухано. Можна послухати її ще раз або відповісти на питання.</p>
            : <p>{part.last ? "Це остання частина: запис дограє до кінця." : "Запис зупиниться сам наприкінці цієї частини."}</p>}
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions">
            {(part.heard || s.support.includes("transcript")) && <button type="button" className="btn" disabled={working}
              onClick={() => void transition({ type: "BEGIN_QUESTIONS" })}>{working ? "Зберігаю…" : part.questions > 1 ? "До питань" : "До питання"}</button>}
            <button type="button" className={part.heard ? "btn secondary" : "btn"} disabled={working} onClick={playPart}>
              {part.heard ? "Послухати частину ще раз" : `Слухати частину ${part.n}`}</button>
          </div>
        </div>
      )}
      {s.phase === "questions" && answeredBefore.size === 0 && metTwice && <p className="muted" data-testid="ls-met">Цей запис уже був у «Послухати двічі», разом із текстом. Тож відповіді збережуться як повторення, без балу.</p>}
      {s.phase === "questions" && answeredBefore.size > 0 && <p className="muted" data-testid="ls-repeat">Ти вже слухав(ла) цей запис: цього разу відповіді — повторення, без балу. Перші відповіді лишаються такими, як були.</p>}
      {s.phase === "questions" && v.question && (
        <form onSubmit={e => {
          e.preventDefault();
          if (!inputRef.current) { setError("Обери відповідь."); return; }
          void transition({ type: "ANSWER", questionId: v.question!.id, optionIndex: Number(inputRef.current) });
        }}>
          <fieldset className="choices-set" disabled={working}>
            <legend><span ref={questionRef} tabIndex={-1} className="question-focus"><span className="muted">Питання {v.question.n} з {v.question.of} · </span><span lang="fi">{v.question.prompt_fi}</span></span></legend>
            {v.question.choices.map(({ index, text_fi }) => (
              <label key={index} className="radio"><input type="radio" name="lq" checked={value === String(index)} onChange={() => changeValue(String(index))} /> <span lang="fi">{text_fi}</span></label>
            ))}
          </fieldset>
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={working}>{working ? "Зберігаю…" : "Відповісти"}</button></div>
        </form>
      )}
      {v.results && s.phase !== "done" && (
        <>
          <AudioNotesBack notes={notes} />
          <ol className="skill-lines">
            {v.results.map(r => (
              <li key={r.id}><span lang="fi">{r.prompt_fi}</span><br />
                {/* Name both after a miss: a bare key after «Ще не так» reads as the learner's own answer. */}
                {r.isCorrect
                  ? <><strong>{answeredBefore.has(r.id) ? "Збігається з ключем" : "Правильно"}</strong> · <span lang="fi"><span className="learning-cue">{r.key_fi}</span></span></>
                  : <><strong>Ще не так</strong> · твоя відповідь: <span lang="fi">{r.chosen_fi ?? "—"}</span> · ключ: <span lang="fi"><span className="learning-cue">{r.key_fi}</span></span>{r.rightOnSecond && <> · з другого разу на слух — правильно</>}</>}
                {answeredBefore.has(r.id) && <><br /><span className="muted" data-testid={`repeat-${r.id}`}>Повторення: на це питання ти вже відповідав(ла) — без балу.</span></>}
                {r.why_uk && <><br /><span className="muted"><UkWithFi text={r.why_uk} /></span></>}
                {s.phase === "review" && (() => {
                  const p = places.find(x => x.questionId === r.id);
                  return p ? <><br /><button type="button" className="link-btn" onClick={() => playFrom(p.seekSeconds)}>
                    Послухати, де це сказано (приблизно з {p.seekSeconds} с)</button></> : null;
                })()}
              </li>
            ))}
          </ol>
          {s.phase === "feedback" && <div className="actions"><button type="button" className="btn secondary" disabled={working}
            onClick={() => void transition({ type: "OPEN_REVIEW" })}>Послухати ще раз із текстом і субтитрами</button></div>}
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="button" className="btn" disabled={working}
            onClick={() => void finish()}>{working ? "Зберігаю…" : "Зберегти результат"}</button></div>
        </>
      )}
      {s.phase !== "done" && (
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
          {!v.discardable && <p className="muted" data-testid="no-discard">{second ? "Уже видно, де помилка" : "Ключі вже показано"}, тому перші відповіді лишаються твоїми: їх не відкидають. Можна зберегти й повернутися пізніше.</p>}
        </>
      )}
      {s.phase === "done" && (
        <div className="feedback" role="status">
          <p><Icon name="ok" /> Збережено на цьому пристрої. {answeredBefore.size > 0 ? "Це повторення: відповіді збережено без балу, перші лишаються такими, як були." : metTwice ? "Цей запис був знайомий, тож відповіді збережено без балу."
            : v.independent ? "Самостійні відповіді записано окремо для аудіювання." : "Відповіді з підтримкою збережено без оцінки."}</p>
          <WordsScheduled count={markedWordIds(lesson.id, s.review, wordCards).length} />
          <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel ?? "До списку записів"}</button></div>
        </div>
      )}
      {s.phase === "done" && live && <OwnTurn lesson={live} />}
      {s.phase === "done" && (
        <MediationStep itemId={lesson.id} title_fi={lesson.title_fi} source="listening" repository={repository} snapshot={snap.current}
          onSaved={saved => { snap.current = saved; onSaved(saved); }} />
      )}
      {s.phase === "done" && video && <NextByEar topic={(video as { topic?: string }).topic} level={video.level_target} state={snapshot.state} onOpen={onNext} />}
    </section>
  );
}
