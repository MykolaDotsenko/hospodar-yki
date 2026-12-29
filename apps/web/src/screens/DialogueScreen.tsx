import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { addDiagnostic, dialogueEvidence, dialogueGlosses, dialogueOnRoute, dialogueText, dialogueReducer, dialogueView, startDialogue, DialogueError, DIALOGUE_MAX_CHARS, DIALOGUE_PLAN_FRAME_UK, DIALOGUE_PLAN_MAX_CHARS,
  type DialogueEvent, type DialogueItem, type DialogueSession, type LearnerState, type SelfJudgement, knownTaskIds } from "@hospodar/domain";
import { callNext, callSets } from "../content/phoneCalls.ts";
import { dealNext, dealSets } from "../content/deals.ts";
import { matterNext, matters } from "../content/matters.ts";
import { speakingTaskNext, speakingTasks } from "../content/speakingTasks.ts";
import { toldNext, toldSets } from "../content/toldStories.ts";
import { listenersNext, listenerSets } from "../content/twoListeners.ts";
import { clarificationAudio, dialogueByEar, dialogues, partnerAudio } from "../content/dialogues.ts";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { dialoguePayload, validDialogueDraft } from "../storage/dialogueDraft.ts";
import type { LearnerRepository, DialogueDraftRow } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { Eyebrow, ThresholdRoute } from "../ui/MissionChrome.tsx";
import { Icon } from "../ui/icons.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { StepUp } from "./StepUp.tsx";
import { InterlocutorShift } from "./InterlocutorShift.tsx";
import { MediationStep } from "./MediationStep.tsx";
import { countUk } from "../ui/formatUk.ts";
import { debouncedSave } from "../ui/leaveFlush.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { OwnTakeRecorder, useTakeUrl } from "../ui/OwnTake.tsx";
import { DiscardDraft } from "../ui/DiscardDraft.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { GlossBox, useWordGlosses } from "../ui/WordGlosses.tsx";
import { voicesOfFolder } from "../content/readers.ts";
import { timedNext, timedTalks } from "../content/timedTraining.ts";
import { TaskKind } from "../ui/TaskKind.tsx";

const VOICES = voicesOfFolder("dialogues", "Голос синтетичний, один диктор на всі ролі; записи ніхто не прослуховував.");

type Snap = { state: LearnerState; revision: number };
const JUDGE_UK: Record<SelfJudgement, string> = { same: "Те саме за змістом", partly: "Частково", different: "Інше" };
type Loaded = { kind: "loading" } | { kind: "ready"; draft: DialogueDraftRow | null; blocked: string | null };
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

/** An own spoken role-play (a few turns), cut off after three minutes; heard only in this tab. */
const DIALOGUE_TAKE_MAX_MS = 180_000;

export function DialogueScreen({ repository, snapshot, onSaved, onHome, initialId, back, onEcho, onSeries, onStories, onCalls, onDeals, onMatters, onTask, onListeners, onTimed }: { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void; initialId?: string | null;
  /** Opened as a step of a place's «Ціла справа»: leaving the task (done, save and exit, discard) returns to that place. */
  back?: { label: string; go: () => void };
  /** shadowing: the dialogues are text only, so the speaking area points to a live voice — the echo player of the media library. */
  onEcho?: () => void;
  /** «П'ять ситуацій поспіль»: short spoken reactions, one after another. */
  onSeries?: () => void;
  /** «Розкажи, як було»: one told story, or (null) their list. */
  onStories?: (id: string | null) => void;
  /** «Розмова телефоном»: one set of calls, or (null) their list. */
  onCalls?: (id: string | null) => void;
  /** «Домовитися»: talks where the learner has a card the partner does not know of. */
  onDeals?: (id: string | null) => void;
  /** «Справа на 20 хвилин»: one matter from its first offer to the change nobody planned. */
  onMatters?: (id: string | null) => void;
  /** «Від завдання до відповіді»: one situation, or (null) their list. */
  onTask?: (id: string | null) => void;
  /** «Двом слухачам» (pragmatic-speech-acts, yki-constructive-alignment): one matter told to two listeners, or the list of matters. */
  onListeners?: (id: string | null) => void;
  /** Four answers in a row with a practice clock («На час»). */
  onTimed?: (id: string | null) => void }) {
  const [selected, setSelected] = useState<DialogueItem | null>(() => dialogues.find(d => d.id === initialId) ?? null);
  // «На слух»: the partner's lines are heard before they are read. The learner's choice on this screen; not stored.
  const [byEar, setByEar] = useState(false);
  const [loaded, setLoaded] = useState<Loaded>({ kind: "loading" });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [run, setRun] = useState(0);
  const openDraft = loaded.kind === "ready" && !loaded.blocked ? loaded.draft : null;
  const shownId = dialogues.find(d => d.id === openDraft?.session.itemId)?.id ?? selected?.id;
  useSubScreen(loaded.kind === "loading" ? null : loaded.blocked ? "blocked" : shownId ? `dialogue:${shownId}` : "list");   // the list returns to the row of the dialogue just left
  useEffect(() => {
    let alive = true;
    void repository.readDialogueDraft().then(row => {
      if (!alive) return;
      const item = dialogues.find(d => d.id === row?.session?.itemId);
      const blocked = row && (!item || !validDialogueDraft({
        session: row.session, input: row.input, contentFingerprint: row.contentFingerprint,
      }, item) || row.learnerRevision !== snapshot.revision)
        ? "Незавершений діалог несумісний із матеріалом або прогресом. Відповіді приховано; чернетку не перезаписано." : null;
      if (row && !blocked && item) setSelected(item);
      setLoaded({ kind: "ready", draft: row, blocked });
    }).catch(e => {
      if (alive) {
        setLoadError(code(e));
        setLoaded({ kind: "ready", draft: null, blocked: "Не вдалося прочитати незавершений діалог. Нічого не перезаписано." });
      }
    });
    return () => { alive = false; };
  }, [repository, snapshot.revision]);

  async function discardBlocked() {
    if (loaded.kind !== "ready" || !loaded.draft || discarding) return;
    setDiscarding(true); setLoadError(null);
    try {
      await repository.discardDialogueDraft(snapshot.revision, loaded.draft.revision);
      setLoaded({ kind: "ready", draft: null, blocked: null }); setSelected(null);
    } catch (e) { setLoadError(code(e)); }
    finally { setDiscarding(false); }
  }
  if (loaded.kind === "loading") return <section className="panel" role="status">Перевіряю незавершений діалог…</section>;
  if (loaded.blocked) return (
    <section className="panel" aria-labelledby="dlg-blocked">
      <h1 id="dlg-blocked">Чернетка діалогу потребує уваги</h1>
      <p className="feedback warn" role="alert">{loaded.blocked}</p>
      {loadError && <p className="feedback error" role="alert">Помилка ({loadError}). Нічого не перезаписано.</p>}
      <div className="actions">
        {loaded.draft && <button type="button" className="btn danger" disabled={discarding || loaded.draft.learnerRevision !== snapshot.revision}
          onClick={() => void discardBlocked()}>Відкинути несумісну чернетку</button>}
        <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
      </div>
    </section>
  );
  const resume = loaded.draft ? dialogues.find(d => d.id === loaded.draft?.session.itemId) ?? null : null;
  const item = resume ?? selected;
  // The same conversation with the other decision: a new attempt from the first line (the finished one is saved already).
  const again = () => { setSelected(item); setLoaded({ kind: "ready", draft: null, blocked: null }); setRun(n => n + 1); };
  const clear = () => { setSelected(null); setLoaded({ kind: "ready", draft: null, blocked: null }); };
  if (item) return <Dialogue key={`${item.id}:${run}`} item={item} repository={repository} snapshot={snapshot}
    initialDraft={resume ? loaded.draft : null} onSaved={onSaved} onExit={back?.go ?? clear} onAgain={again} onHome={back?.go ?? onHome} exitLabel={back?.label}
    byEar={byEar && dialogueByEar(item)} />;
  const done = knownTaskIds(snapshot.state), story = toldNext(snapshot.state), phone = callNext(snapshot.state), deal = dealNext(snapshot.state), long = matterNext(snapshot.state), asked = speakingTaskNext(snapshot.state), matter = listenersNext(snapshot.state), quick = timedNext("speaking", snapshot.state);
  return (
    <section className="panel" data-accent="speaking" aria-labelledby="dl-title">
      <Eyebrow accent="speaking">Навчання · розмова</Eyebrow>
      <h1 id="dl-title">Діалоги: твоя репліка</h1>
      <p>Ти — один зі співрозмовників. Спершу пишеш свою репліку, потім бачиш, як сказано в сценарії — це один із можливих варіантів, не «правильна відповідь». Одного разу співрозмовник тебе не зрозуміє й попросить сказати інакше, а наприкінці умова ситуації зміниться.</p>
      <TrustNote many of={dialogues}>Без автоматичної оцінки.</TrustNote>
      {onSeries && <>
        <h2>Коротко й швидко</h2>
        <ul className="choices" aria-label="Коротко й швидко">
          <li><button type="button" className="choice" onClick={onSeries} data-testid="dialogue-to-series">
            <span>П'ять ситуацій поспіль</span><small>Прохання, відмова, скарга, порада: відповідаєш уголос, потім дивишся на себе</small>
          </button></li>
        </ul>
      </>}
      {onTask && <>
        <h2>Ситуації, як на іспиті</h2>
        <ul className="choices" aria-label="Ситуації, як на іспиті">
          {asked && <li><button type="button" className="choice" data-opens={`taskspeak:${asked.set.id}`} onClick={() => onTask(asked.set.id)}>
            <span>{asked.set.title_uk}</span><small>{asked.set.level} · {asked.due ? "сьогодні: нове завдання" : "знаходиш усе, що просять, відповідаєш уголос і перевіряєш себе"}</small>
          </button></li>}
          <li><button type="button" className="choice" data-opens="taskspeak:all" onClick={() => onTask(null)}>
            <span>Усі ситуації</span><small>{countUk(2 * speakingTasks.length, ["завдання", "завдання", "завдань"])}: умовити, поскаржитися, привітати, порадити</small>
          </button></li>
        </ul>
      </>}
      {onListeners && <>
        <h2>Двом слухачам</h2>
        <ul className="choices" aria-label="Двом слухачам">
          {matter && <li><button type="button" className="choice" data-opens={`listeners:${matter.set.id}`} onClick={() => onListeners(matter.set.id)}>
            <span>{matter.set.title_uk}</span><small>{matter.set.level} · {matter.due ? "сьогодні: нова справа" : "та сама справа близькій людині, потім установі"}</small>
          </button></li>}
          <li><button type="button" className="choice" data-opens="listeners:all" onClick={() => onListeners(null)}>
            <span>Усі справи</span><small>{countUk(2 * listenerSets.length, ["справа", "справи", "справ"])}: місто, робота, здоров'я, діти, служби, довкілля</small>
          </button></li>
        </ul>
      </>}
      {onTimed && <>
        <h2>На час</h2>
        <ul className="choices" aria-label="На час">
          {quick && <li><button type="button" className="choice" data-opens={`timed:${quick.set.id}`} onClick={() => onTimed(quick.set.id)}>
            <span>{quick.set.title_uk}</span><small>{quick.set.level} · {quick.due ? "сьогодні: нове завдання" : "чотири відповіді поспіль, як у тренувальному тесті"}</small>
          </button></li>}
          <li><button type="button" className="choice" data-opens="timed:all" onClick={() => onTimed(null)}>
            <span>Усі тренування</span><small>{countUk(timedTalks.length, ["тренування", "тренування", "тренувань"])} з годинником, до 20 хвилин; відлік можна не вмикати</small>
          </button></li>
        </ul>
      </>}
      {onMatters && <>
        <h2>Справа на 20 хвилин</h2>
        <ul className="choices" aria-label="Справа на 20 хвилин">
          {long && <li><button type="button" className="choice" data-opens={`matters:${long.set.id}`} onClick={() => onMatters(long.set.id)}>
            <span>{long.set.title_uk}</span><small>{long.set.level} · {long.due ? "сьогодні: розповісти з пам'яті" : "прочитати, прослухати, домовитися, написати"}</small>
          </button></li>}
          <li><button type="button" className="choice" data-opens="matters:all" onClick={() => onMatters(null)}>
            <span>Усі справи</span><small>{countUk(matters.length, ["справа", "справи", "справ"])}: робота, здоров'я, двір, житло</small>
          </button></li>
        </ul>
      </>}
      {onDeals && <>
        <h2>Домовитися</h2>
        <ul className="choices" aria-label="Домовитися">
          {deal && <li><button type="button" className="choice" data-opens={`deals:${deal.set.id}`} onClick={() => onDeals(deal.set.id)}>
            <span>{deal.set.title_uk}</span><small>{deal.set.level} · {deal.due ? "сьогодні: нова розмова" : "ти знаєш те, чого не знає співрозмовник, і вирішуєш"}</small>
          </button></li>}
          <li><button type="button" className="choice" data-opens="deals:all" onClick={() => onDeals(null)}>
            <span>Усі розмови</span><small>{countUk(2 * dealSets.length, ["розмова", "розмови", "розмов"])}, по дві на кожну тему</small>
          </button></li>
        </ul>
      </>}
      {onCalls && <>
        <h2>Телефоном</h2>
        <ul className="choices" aria-label="Телефоном">
          {phone && <li><button type="button" className="choice" data-opens={`calls:${phone.set.id}`} onClick={() => onCalls(phone.set.id)}>
            <span>{phone.set.title_uk}</span><small>{phone.set.level} · {phone.due ? "сьогодні: новий дзвінок" : "співрозмовник говорить, ти одразу відповідаєш"}</small>
          </button></li>}
          <li><button type="button" className="choice" data-opens="calls:all" onClick={() => onCalls(null)}>
            <span>Усі дзвінки</span><small>{countUk(2 * callSets.length, ["дзвінок", "дзвінки", "дзвінків"])}, по два на кожну тему</small>
          </button></li>
        </ul>
      </>}
      {onStories && <>
        <h2>Розповідь</h2>
        <ul className="choices" aria-label="Розповідь">
          {story && <li><button type="button" className="choice" data-opens={`told:${story.set.id}`} onClick={() => onStories(story.set.id)}>
            <span>{story.set.title_uk}</span><small>{story.set.level} · {story.due ? "сьогодні: твоя нова історія" : "послухай, що було раніше, і розкажи свою історію"}</small>
          </button></li>}
          <li><button type="button" className="choice" data-opens="told:all" onClick={() => onStories(null)}>
            <span>Усі історії</span><small>{countUk(toldSets.length, ["історія", "історії", "історій"])}, по одній на кожну тему</small>
          </button></li>
        </ul>
      </>}
      <h2 id="dl-mode">Репліки співрозмовника</h2>
      <div className="actions" role="group" aria-labelledby="dl-mode">
        <button type="button" className="btn secondary" aria-pressed={!byEar} onClick={() => setByEar(false)}>Текстом</button>
        <button type="button" className="btn secondary" aria-pressed={byEar} onClick={() => setByEar(true)}>На слух</button>
      </div>
      <p className="muted" data-testid="dialogue-mode-note">{byEar
        ? `Репліку співрозмовника спершу чуєш, відповідаєш — і лише тоді бачиш її текст. ${VOICES} Не розчув(ла) — покажи текст репліки.`
        : "Репліки співрозмовника бачиш текстом, як у листуванні."}</p>
      {[{ id: "dl-list", title: "Діалоги", note: null, of: dialogues.filter(d => !d.fork) },
        { id: "dl-decide", title: "Діалоги, де вирішуєш ти", of: dialogues.filter(d => d.fork),
          note: "Посеред розмови ти погоджуєшся або відмовляєшся, і далі вона йде за твоїм рішенням. Складніші за перші." }].filter(g => g.of.length > 0).map(g => (
        <div key={g.id}>
          <h2 id={g.id}>{g.title}</h2>
          {g.note && <p className="muted">{g.note}</p>}
          <ul className="choices" aria-labelledby={g.id}>
            {g.of.map(d => (
              <li key={d.id}><button type="button" className="choice" data-opens={`dialogue:${d.id}`} onClick={() => setSelected(d)}>
                <span lang="fi">{d.title_fi}</span><small>{done.has(`${d.id}-roleplay`) ? "уже пройдено" : `${countUk(d.turns.length, ["репліка", "репліки", "реплік"])} · ${countUk(d.questions.length, ["питання", "питання", "питань"])}`}</small>
              </button></li>
            ))}
          </ul>
        </div>
      ))}
      {onEcho && <>
        <h2>Вимова</h2>
        <ul className="choices" aria-label="Вимова">
          <li><button type="button" className="choice" onClick={onEcho} data-testid="to-echo">
            <span>Повторювати за живим голосом — фраза за фразою</span><small>Справжні записи з медіатеки · нічого не записується без твого дозволу й не оцінюється</small>
          </button></li>
        </ul>
      </>}
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

function Dialogue({ item, repository, snapshot, initialDraft, onSaved, onExit, onAgain, onHome, exitLabel, byEar }: {
  item: DialogueItem; repository: LearnerRepository; snapshot: Snap; initialDraft: DialogueDraftRow | null;
  onSaved: (s: Snap) => void; onExit: () => void; onAgain: () => void; onHome: () => void; exitLabel?: string;
  /** The partner's lines are heard first: a line's text appears once the learner has answered it, or on request. */
  byEar: boolean;
}) {
  // Lines whose text the learner asked to see (by ear only). Kept for this visit; nothing about listening is stored.
  const [shownText, setShownText] = useState<ReadonlySet<string>>(() => new Set());
  const showText = (key: string) => setShownText(prev => new Set(prev).add(key));
  // The pressed «Показати текст репліки» is gone with its recording: the text that came in its place takes the focus.
  const lines = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const last = [...shownText].pop();
    const el = last ? lines.current?.querySelector<HTMLElement>(`[data-line-text="${last}"]`) : null;
    if (el) { el.tabIndex = -1; el.focus({ preventScroll: true }); }
  }, [shownText]);
  // Shown only when this screen OPENED from a kept draft — not when a later save re-reads it (that is no restore).
  const [restoredAtOpen] = useState(() => Boolean(initialDraft));
  const [s, setS] = useState<DialogueSession>(() => initialDraft?.session ?? startDialogue(item));
  const latest = useRef(s); latest.current = s;
  const snap = useRef(snapshot); snap.current = snapshot;
  const [text, setText] = useState(initialDraft?.input ?? "");
  const inputRef = useRef(initialDraft?.input ?? "");
  const draftRevision = useRef(initialDraft?.revision ?? 0);
  const lastWritten = useRef(initialDraft ? JSON.stringify(dialoguePayload(initialDraft.session, initialDraft.input, item)) : "");
  const queue = useRef<Promise<void>>(Promise.resolve());
  const generation = useRef(0);
  const busy = useRef(false);
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState<"idle" | "dirty" | "saving" | "saved" | "error">(initialDraft ? "saved" : "idle");
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const v = dialogueView(s, item);
  // Optional own plan before the first own production (pre-task-planning): session only, hidden while replying, back after.
  const production = item.negotiation ? "roleplay" : "transfer";
  const [planStep, setPlanStep] = useState<"none" | "editing" | "done">("none");
  const planIntro = useRef<HTMLParagraphElement>(null), taskRef = useRef<HTMLDivElement>(null);
  const [voiceConsent, setVoiceConsent] = useState(false);              // own voice (LEARN-10): only after the own tick, only in this tab
  const [roleplayTake, setRoleplayTake] = useTakeUrl();
  const [transferTake, setTransferTake] = useTakeUrl();
  const [plan, setPlan] = useState("");
  const ownPlan = planStep === "done" && plan.trim() ? plan.trim() : null;
  const planForm = (
    <form className="plan-step" onSubmit={e => { e.preventDefault(); setPlanStep("done"); }} noValidate>
      <div className="prompt" lang="fi">{v.transfer_fi}</div>
      <p ref={planIntro} tabIndex={-1}>Короткий план перед розмовою. Без таймера й без оцінки. Коли почнеш відповідати, план сховається: говори з пам'яті. Він не зберігається — лише на цей раз.</p>
      <ol className="plan-frame">{DIALOGUE_PLAN_FRAME_UK.map(q => <li key={q}>{q}</li>)}</ol>
      <label className="field" htmlFor="dlg-plan">Твій план — ключові слова будь-якою мовою</label>
      <textarea id="dlg-plan" className="plan-notes" rows={3} maxLength={DIALOGUE_PLAN_MAX_CHARS} value={plan} onChange={e => setPlan(e.target.value)} />
      <div className="actions">
        <button type="submit" className="btn">План готовий — говорити</button>
        <button type="button" className="btn secondary" onClick={() => { setPlan(""); setPlanStep("done"); }}>Без плану</button>
      </div>
    </form>
  );
  const planOffer = s.phase === production && planStep === "none" && !text && (
    <div className="actions"><button type="button" className="btn secondary" onClick={() => setPlanStep("editing")}>Спершу скласти план (за бажанням)</button></div>
  );
  const planHiddenNote = s.phase === production && ownPlan && <p className="muted" data-testid="dialogue-plan-hidden">Твій план сховано, поки відповідаєш. Він повернеться після твоєї відповіді.</p>;
  const planBack = ownPlan && <p className="plan-back" data-testid="dialogue-plan"><strong>Твій план:</strong> {ownPlan}<br /><span className="muted">Порівняй: що з плану ти сказав(ла), а що можна додати?</span></p>;
  // A new phase starts at its heading. Inside a phase the focus follows what the last action brought, where it is: the
  // newest line of the conversation (also right after the own reply, when the reply field is gone), the comparison after
  // an own answer, then the next question. So on a phone the learner is not thrown back above the whole conversation
  // between two questions, and a keyboard or screen-reader user never lands on <body> (R10-02).
  const questionRef = useRef<HTMLSpanElement>(null);
  const compareRef = useRef<HTMLDivElement>(null);
  const lastPhase = useRef<string | null>(null);
  const said = Object.keys(s.replies).length, answered = Object.keys(s.answers).length;
  useLayoutEffect(() => {
    const samePhase = lastPhase.current === s.phase; lastPhase.current = s.phase;
    const target = !samePhase ? null
      : s.phase === "turns" ? document.querySelector<HTMLElement>(".dialogue .line:last-child")
      : s.phase === "questions" ? compareRef.current ?? questionRef.current : null;
    if (target) { target.tabIndex = -1; target.focus(); } else heading.current?.focus();
  }, [s.phase, s.turn, s.qIndex, s.repair, s.repairJudged, s.route, said, answered]);
  // The optional plan opens and closes inside one phase: its instruction takes the focus when it opens, the task when it
  // closes — the button the learner pressed is gone in both cases.
  useEffect(() => { (planStep === "editing" ? planIntro : planStep === "done" ? taskRef : null)?.current?.focus(); }, [planStep]);

  function checkpoint(state: DialogueSession, input: string) {
    const payload = dialoguePayload(state, input, item);
    if (!validDialogueDraft(payload, item)) return Promise.reject(new Error("INVALID_DRAFT"));
    const fingerprint = JSON.stringify(payload);
    const next = queue.current.then(async () => {
      if (fingerprint === lastWritten.current) return;
      setStatus("saving");
      const row = await repository.saveDialogueDraft(payload, snap.current.revision, draftRevision.current);
      draftRevision.current = row.revision; lastWritten.current = fingerprint; setStatus("saved");
    });
    queue.current = next.catch(() => {});
    return next;
  }
  useEffect(() => {
    if (busy.current || s.phase === "done" || (!text && draftRevision.current === 0)) return;
    const id = generation.current;
    return debouncedSave(() => {      // at the end of the pause, or at once when the learner leaves
      if (id !== generation.current) return;
      void checkpoint(latest.current, inputRef.current).catch(e => {
        setStatus("error"); setError("Автозбереження не підтверджене (" + code(e) + "). " + writeFailureAdvice(e));
      });
    });
  }, [s, text, item]);
  function changeText(next: string) {
    inputRef.current = next; generation.current++;
    setText(next); setError(null); setStatus("dirty");
  }
  function failed(e: unknown) {
    setStatus("error");
    setError("Збереження не підтверджене (" + code(e) + "). " + writeFailureAdvice(e));
  }
  async function transition(event: DialogueEvent) {
    if (busy.current) return;
    let next: DialogueSession;
    try { next = dialogueReducer(latest.current, item, event); }
    catch (e) { setError(e instanceof DialogueError && e.code === "EMPTY"
      ? "Спершу напиши щось (або пропусти репліку)." : "Цей крок зараз недоступний."); return; }
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      await checkpoint(next, "");
      latest.current = next; setS(next); inputRef.current = ""; setText("");
    } catch (e) { failed(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function finish(e: FormEvent) {
    e.preventDefault();
    if (busy.current) return;
    const exact = inputRef.current;
    let next: DialogueSession;
    try { next = dialogueReducer(latest.current, item, { type: "SUBMIT_TRANSFER", text: exact }); }
    catch { setError("Напиши свій план чи репліки."); return; }
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      await checkpoint(latest.current, exact);
      let st = snap.current.state;
      for (const ev of dialogueEvidence(next, item, { planned: Boolean(ownPlan) })) st = addDiagnostic(st, ev);
      const saved = await repository.finishDialogueDraft(st, snap.current.revision, draftRevision.current, item.id, exact);
      snap.current = saved; onSaved(saved);
      draftRevision.current = 0; lastWritten.current = "";
      latest.current = next; setS(next); inputRef.current = ""; setText(""); setStatus("saved");
    } catch (e) { failed(e); }
    finally { busy.current = false; setWorking(false); }
  }
  async function pause() {
    if (busy.current) return;
    const exact = inputRef.current;
    busy.current = true; setWorking(true); generation.current++; setError(null);
    try {
      await queue.current;
      if (exact || draftRevision.current) {
        await checkpoint(latest.current, exact);
        const back = await repository.readDialogueDraft();
        if (!back || back.revision !== draftRevision.current ||
            JSON.stringify(dialoguePayload(back.session, back.input, item)) !== JSON.stringify(dialoguePayload(latest.current, exact, item)))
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
      if (draftRevision.current) await repository.discardDialogueDraft(snap.current.revision, draftRevision.current);
      onExit();
    } catch (e) { failed(e); }
    finally { busy.current = false; setWorking(false); }
  }
  /**
   * By ear, while the conversation runs: the partner's newest line — the one the learner is about to answer — is a
   * recording without its text. The text comes with the learner's own reply (or when asked for: replies are never
   * scored, so the text is the learner's free choice). Earlier lines and the whole script after the turns are text.
   */
  const heardOnly = (l: { index: number; mine: boolean }) => byEar && !l.mine && s.phase === "turns" && l.index >= s.turn - 1
    && !((l.index + 1) in s.replies) && !shownText.has(`t${l.index}`) ? partnerAudio(item, l.index, s.route) : null;
  const title = { turns: "Розмова", questions: "Що ти зрозумів(ла)?", roleplay: "Твоя ситуація", transfer: item.negotiation ? "Умова змінилася" : "Твоя ситуація", done: "Готово" }[s.phase];
  // glosses: a word of a line that is already in view, its meaning on the learner's own tap. Nothing here is scored, and the
  // own reply comes before the script's line, so a meaning gives no answer away. By ear, a line has no words to tap until its text is shown.
  const route = s.route ?? null;
  const talk = useMemo(() => ({ text: dialogueText(item, route), glosses: dialogueGlosses(item, route) }), [item, route]);
  const words = useWordGlosses(talk.text, talk.glosses);
  const lineStart = (i: number) => dialogueOnRoute(item, route).turns.slice(0, i).reduce((n, t) => n + t.text_fi.length + 1, 0);
  const wordsInView = v.lines.some(l => l.text_fi !== null && !heardOnly(l) && words.marksIn(lineStart(l.index), l.text_fi.length));
  const closeWord = useRef(words.close); closeWord.current = words.close;
  useEffect(() => { closeWord.current(); }, [s.turn, s.phase]);                             // the next step of the talk starts without an open word
  const split = s.phase === "questions";                 // the conversation and a question about it: side by side on a wide screen

  return (
    <section className="panel" data-accent="speaking" aria-labelledby="dlg-title" data-layout={split ? "split" : undefined}>
      <Eyebrow accent="speaking">Навчання · розмова · <span lang="fi">{item.title_fi}</span></Eyebrow>
      <h1 id="dlg-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={item.id} />
      <ThresholdRoute steps={item.negotiation ? ["Розмова", "Що ти зрозумів(ла)", "Твоя ситуація", "Зміна умови"] : ["Розмова", "Що ти зрозумів(ла)", "Твоя ситуація"]}
        current={item.negotiation ? { turns: 0, questions: 1, roleplay: 2, transfer: 3, done: 4 }[s.phase] : { turns: 0, questions: 1, roleplay: 2, transfer: 2, done: 3 }[s.phase]} accent="speaking" />
      <TrustNote of={item} />
      {restoredAtOpen && s.phase !== "done" && <p className="feedback" role="status">Незавершений діалог відновлено з цього пристрою.</p>}

      {/* Wide screens, with the questions (IV2-10): the conversation on the left, the question beside it and following it
          down the page — the line where it is said and the comparison are in view together. One column on a phone. */}
      <div className={split ? "split task-follows" : undefined} data-testid="dialogue-layout">
        <div className={split ? "split-source" : undefined}>
          {v.situation_uk && (                                             // task-based: role and goal before the first own word
            <div className="situation" data-testid="dialogue-situation"><p><strong>Ситуація.</strong> {v.situation_uk}</p></div>
          )}
          {byEar && s.phase === "turns" && (
            <p className="muted" data-testid="dialogue-voice-note">Репліки співрозмовника — на слух. {VOICES} Не розчув(ла) — покажи текст репліки.</p>
          )}
          {s.phase !== "roleplay" && s.phase !== "transfer" && s.phase !== "done" && (
            <ol className="dialogue" aria-label="Репліки" ref={lines}>
              {v.lines.map(l => (
                <li key={l.index} className={`line ${l.mine ? "mine" : "npc"}${l.evidence ? " evidence" : ""}`}>
                  <span className="who">{l.mine ? "Ти" : "Співрозмовник"}</span>
                  {l.mine && l.reply !== null && (l.reply ? <p lang="fi">{l.reply}</p> : <p className="muted">(пропущено)</p>)}
                  {l.mine && l.reply === null && l.text_fi === null && <p className="muted">твоя черга — нижче</p>}
                  {l.clarification_fi && (() => {
                    const heard = byEar && l.repair === null && !shownText.has("clarify") ? clarificationAudio(l.clarification_fi) : null;
                    return heard ? (
                      <div className="npc-aside" data-testid="partner-by-ear">
                        <p className="who">Співрозмовник не зрозумів — послухай, що він каже:</p>
                        <TaskAudio context="library" src={heard} label="Запис репліки співрозмовника" hint="Можна показати текст репліки." />
                        <button type="button" className="btn secondary" onClick={() => showText("clarify")}>Показати текст репліки</button>
                      </div>
                    ) : <p className="npc-aside" data-line-text="clarify"><span className="who">Співрозмовник не зрозумів: </span><span lang="fi">{l.clarification_fi}</span></p>;
                  })()}
                  {l.repair && <p><span className="muted">Ти іншими словами: </span><span lang="fi">{l.repair}</span></p>}
                  {l.text_fi !== null && heardOnly(l) && (
                    <div data-testid="partner-by-ear">
                      <TaskAudio context="library" src={heardOnly(l)!} label="Запис репліки співрозмовника" hint="Можна показати текст репліки." />
                      <button type="button" className="btn secondary" onClick={() => showText(`t${l.index}`)}>Показати текст репліки</button>
                    </div>
                  )}
                  {l.text_fi !== null && !heardOnly(l) && (
                    <p className={l.mine ? "script" : undefined} data-line-text={`t${l.index}`}>
                      {l.mine && <span className="muted">У сценарії: </span>}
                      <span lang="fi">{l.evidence ? <span className="learning-cue">{words.withGlosses(l.text_fi, lineStart(l.index))}</span> : words.withGlosses(l.text_fi, lineStart(l.index))}</span>
                      {l.evidence && <span className="cue-label"> ← тут це сказано</span>}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
          {wordsInView && (s.phase === "turns" || s.phase === "questions") && <GlossBox g={words} draft={false} />}
        </div>
        <div className={split ? "split-task" : undefined}>
          {s.phase === "turns" && (v.awaitingReply ? (
            <form onSubmit={(e: FormEvent) => { e.preventDefault(); void transition({ type: "REPLY", text: inputRef.current }); }} noValidate>
              <label className="field" htmlFor="dlg-reply">Твоя репліка фінською — що ти скажеш?</label>
              {v.intent_uk && <p className="turn-goal" id="dlg-goal" data-testid="dialogue-goal"><span className="muted">Твоє завдання в цій репліці:</span> {v.intent_uk}</p>}
              <input id="dlg-reply" className="answer" lang="fi" autoComplete="off" disabled={working} maxLength={DIALOGUE_MAX_CHARS} value={text} onChange={e => changeText(e.target.value)}
                {...(v.intent_uk ? { "aria-describedby": "dlg-goal" } : {})} />
              <FinnishLetters target="dlg-reply" disabled={working} />
              <div className="actions">
                <button type="submit" className="btn" disabled={working}>Сказати</button>
                <button type="button" className="btn secondary" disabled={working} onClick={() => void transition({ type: "SKIP_REPLY" })}>Пропустити й подивитися сценарій</button>
              </div>
            </form>
          ) : v.awaitingRephrase ? (
            <form onSubmit={(e: FormEvent) => { e.preventDefault(); void transition({ type: "REPHRASE", text: inputRef.current }); }} noValidate>
              <label className="field" htmlFor="dlg-rephrase">Скажи те саме фінською іншими словами або простіше (зразок побачиш після цього)</label>
              <input id="dlg-rephrase" className="answer" lang="fi" autoComplete="off" disabled={working} maxLength={DIALOGUE_MAX_CHARS} value={text} onChange={e => changeText(e.target.value)} />
              <FinnishLetters target="dlg-rephrase" disabled={working} />
              <div className="actions"><button type="submit" className="btn" disabled={working}>Сказати інакше</button></div>
            </form>
          ) : v.awaitingRepairConfirm ? (
            <fieldset className="choices-set">
              <legend>Твій другий варіант передає той самий зміст, що й репліка у сценарії? <span className="muted">(оцінюєш ти — це не бал)</span></legend>
              <div className="actions">
                {(Object.keys(JUDGE_UK) as SelfJudgement[]).map(j => (
                  <button key={j} type="button" className="btn secondary" disabled={working} onClick={() => void transition({ type: "JUDGE_REPAIR", judgement: j })}>{JUDGE_UK[j]}</button>
                ))}
              </div>
            </fieldset>
          ) : v.decision ? (
            <fieldset className="choices-set" data-testid="dialogue-decision">
              <legend>{s.replies[s.turn] ? "Що ти вирішив(ла)?" : "Як би ти вирішив(ла)?"} <span className="muted">(обидва рішення добрі — від твого залежить, що співрозмовник скаже далі)</span></legend>
              <div className="actions">
                {v.decision.map(o => (
                  <button key={o.route} type="button" className="btn secondary" disabled={working} onClick={() => void transition({ type: "CHOOSE", route: o.route })}>{o.label_uk}</button>
                ))}
              </div>
            </fieldset>
          ) : (
            <div className="actions"><button type="button" className="btn" disabled={working} onClick={() => void transition({ type: "NEXT_TURN" })}>Далі</button></div>
          ))}

          {s.phase === "questions" && v.question && (v.question.model_fi === null ? (
            <form onSubmit={(e: FormEvent) => { e.preventDefault(); void transition({ type: "ANSWER", questionId: v.question!.id, text: inputRef.current }); }} noValidate>
              <label className="field" htmlFor="dlg-q"><span ref={questionRef} tabIndex={-1} className="question-focus"><span className="muted">Питання {v.question.n} з {v.question.of} · </span><span lang="fi">{v.question.prompt_fi}</span></span></label>
              <input id="dlg-q" className="answer" lang="fi" autoComplete="off" disabled={working} maxLength={DIALOGUE_MAX_CHARS} value={text} onChange={e => changeText(e.target.value)} />
              <FinnishLetters target="dlg-q" disabled={working} />
              <div className="actions"><button type="submit" className="btn" disabled={working}>Відповісти</button></div>
            </form>
          ) : (
            <div className="feedback" role="status" data-testid="dlg-q-compare" ref={compareRef} tabIndex={-1}>
              {/* the question stays: «means the same?» is judged against what was asked, not only against the model */}
              <p><span className="muted">Питання {v.question.n} з {v.question.of} · </span><span lang="fi">{v.question.prompt_fi}</span></p>
              <p><strong>Твоя відповідь:</strong> <span lang="fi">{v.question.answer}</span></p>
              <p><strong>Приклад відповіді:</strong> <span lang="fi">{v.question.model_fi}</span></p>
              <fieldset className="choices-set">
                <legend>Твоя відповідь означає те саме? <span className="muted">(оцінюєш ти — це не бал)</span></legend>
                <div className="actions">
                  {(Object.keys(JUDGE_UK) as SelfJudgement[]).map(j => (
                    <button key={j} type="button" className="btn secondary" disabled={working} onClick={() => void transition({ type: "JUDGE", questionId: v.question!.id, judgement: j })}>{JUDGE_UK[j]}</button>
                  ))}
                </div>
              </fieldset>
            </div>
          ))}
        </div>
      </div>

      {s.phase === production && planStep === "editing" && planForm}
      {s.phase === "roleplay" && planStep !== "editing" && (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); void transition({ type: "SUBMIT_ROLEPLAY", text: inputRef.current }); }} noValidate>
          <div className="prompt" lang="fi" ref={taskRef} tabIndex={-1}>{v.transfer_fi}</div>
          {planOffer}{planHiddenNote}
          <label className="field" htmlFor="dlg-roleplay">Твої репліки фінською (без оцінки). Після цього умова зміниться.</label>
          <textarea id="dlg-roleplay" className="answer" lang="fi" rows={4} disabled={working} maxLength={DIALOGUE_MAX_CHARS} value={text} onChange={e => changeText(e.target.value)} />
          <FinnishLetters target="dlg-roleplay" disabled={working} />
          <OwnTakeRecorder consent={voiceConsent} onConsent={setVoiceConsent} url={roleplayTake} onUrl={setRoleplayTake} maxMs={DIALOGUE_TAKE_MAX_MS}
            audioLabel="Твій запис ролі" deniedHint="Скажи свої репліки вголос без запису й запиши їх текстом."
            hint="Послухай себе: чи зрозуміла б тебе ця людина? Допиши або виправ текст, якщо хочеш. Запис зникне, коли закриєш діалог." />
          <div className="actions"><button type="submit" className="btn" disabled={working}>Далі</button></div>
        </form>
      )}

      {s.phase === "transfer" && !(production === "transfer" && planStep === "editing") && (
        <form onSubmit={e => void finish(e)} noValidate>
          {v.change_fi ? (
            <>
              <p className="muted">Ситуація: <span lang="fi">{v.transfer_fi}</span></p>
              <p><strong>Ти сказав(ла):</strong> <span lang="fi">{v.roleplay}</span></p>
              {roleplayTake && (
                <div className="audio-box" data-testid="own-take-roleplay">
                  <p className="muted">Твій запис ролі — послухай, як ти це сказав(ла), перш ніж відповісти по-новому.</p>
                  <audio controls preload="none" src={roleplayTake} aria-label="Твій запис ролі" />
                </div>
              )}
              {planBack}
              <div className="prompt" lang="fi">{v.change_fi}</div>
            </>
          ) : <><div className="prompt" lang="fi" ref={taskRef} tabIndex={-1}>{v.transfer_fi}</div>{planOffer}{planHiddenNote}</>}
          <label className="field" htmlFor="dlg-transfer">{v.change_fi ? "Що ти скажеш тепер? Фінською, без оцінки" : "Твої репліки фінською (можна потім сказати вголос; без оцінки)"}</label>
          <textarea id="dlg-transfer" className="answer" lang="fi" rows={4} disabled={working} maxLength={DIALOGUE_MAX_CHARS} value={text} onChange={e => changeText(e.target.value)} />
          <FinnishLetters target="dlg-transfer" disabled={working} />
          <OwnTakeRecorder consent={voiceConsent} onConsent={setVoiceConsent} url={transferTake} onUrl={setTransferTake} maxMs={DIALOGUE_TAKE_MAX_MS}
            audioLabel="Твій запис у зміненій ситуації" deniedHint="Скажи вголос без запису й запиши текстом."
            hint={`Послухай себе: ${v.change_fi ? "чи сказав(ла) ти, що змінилося і що тобі тепер потрібно?" : "чи зрозуміла б тебе ця людина?"} Запис зникне, коли закриєш діалог; зберігається лише текст.`} />
          <div className="actions"><button type="submit" className="btn" disabled={working}>{working ? "Зберігаю…" : "Зберегти й завершити"}</button></div>
        </form>
      )}

      {s.phase !== "done" && (
        <>
          {error && <p className="feedback error" role="alert">{error}</p>}
          <p className="muted" role="status">{status === "dirty" ? "Є незбережені зміни." : status === "saving" ? "Зберігаю локально…" :
            status === "saved" ? "Чернетка збережена на цьому пристрої." : status === "error" ? "Чернетку не підтверджено." : "Збереження почнеться після першої відповіді."}</p>
          <div className="actions">
            <button type="button" className="btn secondary" disabled={working} onClick={() => void pause()}>Зберегти та вийти</button>
            {status !== "idle" && <DiscardDraft label="Відкинути чернетку" disabled={working} onConfirm={() => void discard()} />}
          </div>
        </>
      )}
      {s.phase === "done" && (
        <div className="feedback" role="status">
          <p><Icon name="ok" /> Збережено на цьому пристрої без оцінки: відповіді на питання з твоєю самооцінкою{item.negotiation ? ", повторення іншими словами, твої репліки у своїй ситуації і відповідь на змінену умову" : " і твої репліки у своїй ситуації"}.</p>
          {!item.negotiation && planBack}
          {item.fork && <p>Ця розмова може піти інакше: спробуй ще раз і виріши по-іншому.</p>}
          <div className="actions">
            <button type="button" className="btn" onClick={onExit}>{exitLabel ?? "До списку діалогів"}</button>
            {item.fork && <button type="button" className="btn secondary" onClick={onAgain}>Та сама розмова — інше рішення</button>}
          </div>
        </div>
      )}
      {s.phase === "done" && <OwnTextLook id="dialogue-own" texts={[s.transfer, s.roleplay]} spoken />}
      {s.phase === "done" && (                                         // graduated-task-sequencing: the role-play grows by one move each step
        <StepUp card={{ id: item.id, kind: "dialogue", transferSkill: "speaking" }} situation={{ label_uk: "Твоя ситуація", text: item.roleplay_transfer_fi, lang: "fi" }}
          repository={repository} snapshot={snap.current} onSaved={s2 => { snap.current = s2; onSaved(s2); }} />
      )}
      {s.phase === "done" && (                                         // cefr-mediation-paraphrase: relay what was agreed to someone who was not there
        <MediationStep itemId={item.id} title_fi={item.title_fi} source="dialogue" text_fi={dialogueOnRoute(item, s.route).turns.map(t => `${t.speaker}: ${t.text_fi}`).join("\n")}
          repository={repository} snapshot={snap.current} onSaved={s2 => { snap.current = s2; onSaved(s2); }} />
      )}
      {s.phase === "done" && (                                         // pragmatic-speech-acts: the same role-play for a friend, a neighbour, an official
        <InterlocutorShift card={{ id: item.id, kind: "dialogue", attemptSkill: "speaking" }} situation={{ label_uk: "Твоя ситуація", text: item.roleplay_transfer_fi, lang: "fi" }}
          repository={repository} snapshot={snap.current} onSaved={s2 => { snap.current = s2; onSaved(s2); }} />
      )}
    </section>
  );
}
