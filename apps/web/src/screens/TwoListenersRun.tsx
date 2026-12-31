import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { advanceListeners, completeListeners, createListeners, discoveryModeNow, checkSeen, discoveryStatus, emptyListenerInput, LISTENER_CHOICES, LISTENER_LOOK_ORDER, listenerDraft, listenerMatter, listenerMissing, listenerOutcomes, listenerResult, localDate, PRACTICE_SPEAKING_WINDOWS as TIME, restoreListenerDraft,
  type LearnerState, type ListenerChoice, type ListenerEvent, type ListenerInput, type ListenerLook, type ListenerMatter, type ListenerMode, type ListenerPhase, type ListenerResult, type ListenerSession, type ListenerSet, type SaidTurn } from "@hospodar/domain";
import { places } from "../content/places.ts";
import { listenerAudio, listenerSets, type ListenerVoice } from "../content/twoListeners.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { listenerDrafts } from "../storage/practiceDrafts.ts";
import { useCallTakes, type Take } from "../ui/callTakes.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { whenUk } from "../ui/formatUk.ts";
import { ListenOnce } from "../ui/ListenOnce.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OWN_TAKE_CONSENT_UK } from "../ui/OwnTake.tsx";
import { PassageButton } from "../ui/PassageButton.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { SpeakTurn } from "./SpeakTurn.tsx";
import { cap, OwnText } from "./taskRun.tsx";
import { OwnSpeechText } from "../ui/OwnSpeechText.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { voicesOfFolder } from "../content/readers.ts";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** Two minutes are plenty for any turn of this talk. */
const TAKE_MAX_MS = 120_000;
/** The takes of one run: to the first listener, to the second one, the answer to the question, and the second listener again. */
const CLOSE = 0, OFFICE = 1, REPLY = 2, AGAIN = 3;
const Voice = () => <p className="muted">{voicesOfFolder("two-listeners", "Обох слухачів і приклади озвучує один синтетичний голос; на слух записи ніхто не перевіряв.")}</p>;
/** Said wherever the key is explained: the key belongs to this talk, not to Finland. */
const Address = () => <p className="muted">У Фінляндії <span lang="fi">sinä</span> часто кажуть і незнайомим, це не помилка. Тут правило просте: відповідай так, як слухач щойно звернувся до тебе, і тримайся цього до кінця.</p>;
const toUk = (m: ListenerMatter, to: ListenerChoice) => cap(to === "both" ? "обом" : m[to].to_uk);
const lookUk = (m: ListenerMatter, look: ListenerLook): ReactNode => look === "address" ? <>З першим слухачем — <span lang="fi">sinä</span>, з другим — <span lang="fi">te</span>, і так до кінця</>
  : look === "told" ? <>Другий слухач дізнався від тебе, {m.tell_uk}</> : <>Другому слухачеві ввічливо сказано, чого ти хочеш</>;

/** The lines have a key; the three marks are the learner's own: two results, said apart. */
function Result({ r }: { r: ListenerResult }) {
  return (<>
    <p>Репліки: правильно {r.lines.right} з {r.lines.of}.</p>
    <p>У твоїх відповідях, за твоїми позначками, є {r.there.yes} з {r.there.of} потрібних речей. Запитання: {r.asked === "heard" ? "відповідь лише на слух" : "відповідь після прочитаного тексту"}.</p>
  </>);
}
/** A line or a possible answer: printed, with its recording. */
function Read({ m, what, fi, about, quiet = false }: { m: ListenerMatter; what: ListenerVoice; fi: string; about: string; /** While the learner speaks nothing may sound into the recording. */ quiet?: boolean }) {
  const r = listenerAudio(m, what);
  return <div className="said-line"><p lang="fi" className="own-answer-text">{fi}</p>{!quiet && <PassageButton src={r.src} span={[0, r.seconds]} label="Послухати" about={about} />}</div>;
}
/** How a listener opens the talk: from here the learner knows who it is and how one speaks here. */
function Opens({ m, who, quiet }: { m: ListenerMatter; who: "a" | "b"; quiet: boolean }) {
  return (<>
    <p>{who === "a" ? "Перший слухач" : "Другий слухач"} — {m[who].who_uk}. Розмову починає ця людина:</p>
    <Read m={m} what={who === "a" ? "opens-a" : "opens-b"} fi={m[who].opens_fi} about="перша репліка слухача" quiet={quiet} />
  </>);
}
const Situation = ({ m }: { m: ListenerMatter }) => <div className="task-text" lang="fi" data-testid="listener-matter"><p>{m.situation_fi}</p></div>;
const Words = ({ m }: { m: ListenerMatter }) => <ul className="skill-lines">{m.words.map(w => <li key={w.fi}><strong lang="fi">{w.fi}</strong> — <UkWithFi text={w.uk} /></li>)}</ul>;
/** One own answer: written, or heard back, or said without a recording. */
function Own({ said, take, label }: { said: SaidTurn | null; take: Take | undefined; label: string }) {
  if (said?.text) return <OwnText fi={said.text} />;
  return take ? <audio controls preload="none" src={take.url} aria-label={label} /> : <p className="muted">Запису немає. Пригадай, що було сказано.</p>;
}
/** Every line with the listener it fits and why; with `own`, beside the learner's answer. */
function LineKeys({ m, own }: { m: ListenerMatter; own?: readonly ListenerChoice[] | null }) {
  return (
    <ol className="call-script">
      {m.lines.map((l, i) => (
        <li key={l.fi}>
          <p lang="fi">{l.fi}</p>
          <p><strong>{toUk(m, l.to)}</strong>{own && <span className="muted"> · {own[i] === l.to ? "твоя відповідь правильна" : `твоя відповідь: ${toUk(m, own[i]!).toLocaleLowerCase("uk")}`}</span>}</p>
          <p><UkWithFi text={l.why_uk} /></p>
        </li>
      ))}
    </ol>
  );
}
/** One thing said to both, side by side: what has changed with the listener. */
function Shifts({ set }: { set: ListenerSet }) {
  return (
    <ol className="call-script">
      {set.shifts.map(s => (
        <li key={s.a_fi}>
          <p>{toUk(set.main, "a")}: <span lang="fi">{s.a_fi}</span></p>
          <p>{toUk(set.main, "b")}: <span lang="fi">{s.b_fi}</span></p>
          <p className="muted"><UkWithFi text={s.uk} /></p>
        </li>
      ))}
    </ol>
  );
}
function Models({ m }: { m: ListenerMatter }) {
  return (<>
    <h3>{toUk(m, "a")}</h3>
    <Read m={m} what="model-a" fi={m.models.a_fi} about="приклад для першого слухача" />
    <h3>{toUk(m, "b")}</h3>
    <Read m={m} what="model-b" fi={m.models.b_fi} about="приклад для другого слухача" />
    <h3>На запитання</h3>
    <p lang="fi">{m.ask.fi}</p>
    <p className="muted">{m.ask.uk}</p>
    <Read m={m} what="model-ask" fi={m.models.ask_fi} about="приклад відповіді на запитання" />
    <p className="muted">Приклади написано для цієї вправи. Це не зразки рівнів YKI.</p>
    <Voice />
  </>);
}

/** «Двом слухачам»: the matters, or one of them open. */
export function ListenersScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: ListenerSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: ListenerSet; mode: ListenerMode | null } | null>(() => {
    const set = listenerSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `listeners:${open.set.id}` : "list");
  const drafts = listenerDrafts.read();
  const unfinished = new Set(listenerSets.filter(s => restoreListenerDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: ListenerSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...listenerSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <ListenersRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <ListenersReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: ListenerSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: нова справа";
    if (st.state === "waiting") return `нова справа — ${whenUk(st.opens, today)} · перечитати`;
    const o = listenerOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · через тиждень у твоїх відповідях є ${o.there.yes} з ${o.there.of} потрібних речей` : "пройдено"} · перечитати`;
  };
  return (
    <section className="panel" data-accent="speaking" aria-labelledby="tl-list-title">
      <Eyebrow accent="speaking">Підготовка до YKI · говоріння</Eyebrow>
      <h1 id="tl-list-title">Двом слухачам</h1>
      <p>Про одну справу ти розповідаєш двічі: спершу близькій людині, потім тому, хто представляє установу. Далі чуєш запитання, якого не чекаєш, і відповідаєш одразу. Лише після цього — підказки, приклади й друга спроба.</p>
      <p>Навіщо: за опублікованими критеріями YKI на рівні 4 людина розрізняє ділове й розмовне мовлення та зважає на слухача, а на рівні 3 розрізняє їх ще не повністю. Відповідай уголос: так тренується і вибір слів, і швидкість.</p>
      <TrustNote many of={listenerSets}>Програма не розпізнає і не оцінює мовлення. Рівня вона не визначає.</TrustNote>
      <ul className="choices" aria-label="Справи">
        {sets.map(s => (
          <li key={s.id}><button type="button" className="choice" data-opens={`listeners:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span>{s.title_uk}</span>
            <span className="choice-uk">{places.find(p => p.id === s.place)?.title_uk}</span>
            <small>{s.level} · {note(s)}</small>
          </button></li>
        ))}
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its two runs and after them: the matters met with their keys; that of the check only once it was told. */
function ListenersReread({ set, state, onExit, exitLabel = "До списку" }: { set: ListenerSet; state: LearnerState; onExit: () => void; exitLabel?: string | undefined }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = listenerOutcomes(set.id, state.attempts);
  const parts = [{ m: set.main, r: o.run, first: true }, ...(checkSeen(status) ? [{ m: set.delayed_check.matter, r: o.check, first: false }] : [])];
  return (
    <section className="panel" data-accent="speaking" aria-labelledby="tl-read-title">
      <p className="eyebrow">Підготовка до YKI · двом слухачам</p>
      <h1 id="tl-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Нова справа — {whenUk(status.opens, localDate())}. Її тут не показано.</p>}
      {parts.map(p => (
        <div key={p.m.id}>
          {!p.first && <h2>Через тиждень: {p.m.title_uk}</h2>}
          {p.r && <Result r={p.r} />}
          <Situation m={p.m} />
          {p.first && <><h2>Що залежить від слухача</h2><Shifts set={set} /></>}
          <h2>Приклади</h2>
          <Models m={p.m} />
          <h2>Кому пасують репліки</h2>
          <LineKeys m={p.m} />
          <Address />
          <h2>Слова</h2>
          <Words m={p.m} />
        </div>
      ))}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** One run. In `preview` (reviewer) nothing is persisted; a learner's run is saved at its end, the voice never is. */
export function ListenersRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: ListenerSet; mode: ListenerMode; preview: boolean; onExit: () => void; exitLabel?: string | undefined; saving?: R08Saving }) {
  const learner = !preview && !!saving, check = mode === "check", m = listenerMatter(set, mode);
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreListenerDraft(listenerDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<ListenerSession>(() => kept?.session ?? createListeners(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<ListenerEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<ListenerInput>(() => kept?.draft.input ?? emptyListenerInput());
  const [missing, setMissing] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const own = useCallTakes(TAKE_MAX_MS);
  const [chosen, setChosen] = useState<"aloud" | "written">(() => input.text ? "written" : "aloud");
  const [timed, setTimed] = useState(false);
  const [consent, setConsent] = useState(false);
  const [running, setRunning] = useState(false);                              // preparing or speaking right now
  const [repeated, setRepeated] = useState(false);                            // the second listener has been told once more, not saved yet
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null);
  const { phase } = session, written = session.a ? !session.a.aloud : chosen === "written", lacking = listenerMissing(session);

  useLayoutEffect(() => { startStep(heading.current); }, [phase, repeated]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = listenerDraft(set, mode, reviews, events, input);
      if (d) listenerDrafts.write(set.id, d); else listenerDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  function act(ev: ListenerEvent) {
    const next = advanceListeners(session, set, ev);
    setError(null); setMissing([]); setSession(next); setEvents(e => [...e, ev]);
    setInput({ ...emptyListenerInput(), text: next.phase === "again" ? next.b!.text : "" });               // a written answer is gone on with
  }
  /** The last step: a learner's run is saved first and shown as saved only after an exact readback. */
  async function finish(ev: ListenerEvent) {
    const over = advanceListeners(session, set, ev);
    if (!learner) { setSession(over); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeListeners(snapshot.state, over, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(over); setEvents(e => [...e, ev]); setSaveState("saved");
      try { listenerDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твої відповіді залишилися на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  /** Every row needs an answer: the first empty one is named and takes the focus. */
  function rowsMissing(values: readonly unknown[], prefix: string, what: string): boolean {
    const open = values.flatMap((v, i) => v === null ? [i] : []);
    if (open.length === 0) return false;
    setMissing(open); setError(what);
    document.getElementById(`${prefix}${open[0]}`)?.focus();
    return true;
  }
  const submitLook = (e: FormEvent) => { e.preventDefault(); if (!rowsMissing(input.there, "tl-l", "Познач кожен пункт: є чи немає.")) act({ type: "LOOK", there: input.there as boolean[] }); };
  const submitLines = (e: FormEvent) => { e.preventDefault(); if (!rowsMissing(input.to, "tl-r", "Вибери слухача для кожної репліки, навіть якщо сумніваєшся.")) act({ type: "SORT", to: input.to as ListenerChoice[] }); };

  // The Ukrainian title of the new matter would translate its key word, and today there is no help: it is named only afterwards.
  const TITLE: Record<ListenerPhase, string> = { first: check ? "Нова справа" : m.title_uk, second: "Та сама справа, інший слухач", ask: "Запитання, якого не чекаєш", look: "Перевір свої відповіді", lines: "Кому це пасує?",
    key: "Що залежить від слухача", again: repeated ? "Порівняй дві спроби" : `Ще раз ${m.b.to_uk}`, done: "Готово" };
  const problem = error && <p className="feedback error" role="alert">{error}</p>;
  const saveLabel = (label: string) => saveState === "saving" ? "Зберігаю…" : label;
  const consentBox = own.supported && <label className="radio"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> <span>{OWN_TAKE_CONSENT_UK}</span></label>;
  /** One own turn: aloud, or written where speaking is not possible. */
  const say = (id: string, turn: number, label: string, onSaid: (said: { text?: string; aloud?: boolean }) => void, opts: { start?: string; button?: string; aside?: ReactNode; timed?: boolean; open?: boolean } = {}) => written ? (
    <form noValidate onSubmit={e => { e.preventDefault(); if (!input.text.trim()) { setError("Спершу напиши відповідь."); return; } onSaid({ text: input.text }); }}>
      <label className="field" htmlFor={id}>{label}</label>
      <textarea id={id} className="answer" lang="fi" rows={6} maxLength={4000} value={input.text} onChange={e => { const text = e.target.value; setInput(x => ({ ...x, text })); }} />
      <FinnishLetters target={id} />
      {problem}
      <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving" || opts.open === false}>{saveLabel(opts.button ?? "Далі")}</button>{opts.aside}</div>
    </form>
  ) : opts.open === false ? null : (<>
    {problem}
    <SpeakTurn key={id} own={own} turn={turn} timed={opts.timed ?? timed} consent={consent} start={opts.start ?? "Почати відповідь"} onRun={setRunning} onSaid={() => onSaid({ aloud: true })} aside={opts.aside} />
  </>);
  const ask = listenerAudio(m, "ask");

  return (
    <section className="panel" data-accent="speaking" aria-labelledby="tl-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">Підготовка до YKI · {check ? "перевірка через тиждень" : "двом слухачам"}</p>
      <h1 id="tl-title" ref={heading} tabIndex={-1}>{TITLE[phase]}</h1>
      <TaskKind id={set.id} />
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого місця. Записи голосу не зберігаються.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {phase === "first" && (<>
        <Situation m={m} />
        {!running && !check && <details className="why"><summary>Слова</summary><Words m={m} /></details>}
        <Opens m={m} who="a" quiet={running} />
        {!running && <p>Розкажи, що сталося і чого ти хочеш.{check && " Підказок сьогодні немає, приклади — наприкінці."}</p>}
        {!running && <fieldset className="choices-set"><legend>Як відповідати</legend>
          <label className="radio"><input type="radio" name="tl-way" checked={!written} onChange={() => setChosen("aloud")} /> <span>Уголос, як на іспиті</span></label>
          <label className="radio"><input type="radio" name="tl-way" checked={written} onChange={() => setChosen("written")} /> <span>Письмово, якщо говорити зараз не можна</span></label>
        </fieldset>}
        {!running && !written && <label className="radio"><input type="checkbox" checked={timed} onChange={e => setTimed(e.target.checked)} /> <span>Обмежити час: {TIME.prepSeconds} секунд на підготовку, {TIME.responseSeconds} — на відповідь. Це навчальний час, не час іспиту.</span></label>}
        {!running && !written && consentBox}
        {say("tl-a", CLOSE, "Твоя відповідь фінською", said => act({ type: "SAY", ...said }), { button: "Далі: інший слухач" })}
      </>)}

      {phase === "second" && (<>
        <Opens m={m} who="b" quiet={running} />
        <Situation m={m} />
        {!running && <p>Розкажи про ту саму справу цій людині.</p>}
        {say("tl-b", OFFICE, "Твоя відповідь фінською", said => act({ type: "SAY", ...said }))}
      </>)}

      {phase === "ask" && (<>
        {!running && <p>Другий слухач питає далі. Послухай один раз і відповідай одразу, кількома реченнями: про людей загалом, а не лише про себе.</p>}
        {!input.read && !running && <ListenOnce src={ask.src} span={[0, ask.seconds]} whole about="запитання другого слухача" heard={input.heard} onHeard={() => setInput(x => ({ ...x, heard: true }))} startLabel="Почути запитання" doneText="Запитання прозвучало. Відповідай." />}
        {input.read ? <Read m={m} what="ask" fi={m.ask.fi} about="запитання другого слухача" quiet={running} />
          : !running && <div className="actions"><button type="button" className="btn secondary" onClick={() => setInput(x => ({ ...x, read: true }))}>Прочитати запитання</button></div>}
        {say("tl-q", REPLY, "Твоя відповідь фінською", said => act({ type: "REPLY", ...said, read: input.read }), { start: "Відповісти", timed: false, open: input.heard || input.read })}
      </>)}

      {phase === "look" && (
        <form onSubmit={submitLook} noValidate>
          <p>{written ? "Перечитай" : "Послухай або пригадай"} свої відповіді й познач, що в них є. Правильної відповіді тут немає: це твоя власна перевірка.</p>
          <h2>{toUk(m, "a")}</h2>
          <Own said={session.a} take={own.takes[CLOSE]} label="Твоя відповідь першому слухачеві" />
          <h2>{toUk(m, "b")}</h2>
          <Own said={session.b} take={own.takes[OFFICE]} label="Твоя відповідь другому слухачеві" />
          <h2>На запитання</h2>
          <Own said={session.reply} take={own.takes[REPLY]} label="Твоя відповідь на запитання" />
          <div className="own-rows">
            {LISTENER_LOOK_ORDER.map((look, i) => (
              <div key={look} className="own-row" role="radiogroup" aria-labelledby={`tl-t${i}`} data-missing={missing.includes(i) || undefined}>
                <strong id={`tl-t${i}`}>{lookUk(m, look)}</strong>
                <span className="own-pair">{([[true, "Є"], [false, "Немає"]] as const).map(([v, name]) => (
                  <label key={name} className="radio"><input id={v ? `tl-l${i}` : undefined} type="radio" name={`tl-l${i}`} checked={input.there[i] === v}
                    onChange={() => { setMissing(x => x.filter(k => k !== i)); setInput(x => ({ ...x, there: x.there.map((o, k) => k === i ? v : o) })); }} /> <span>{name}</span></label>
                ))}</span>
              </div>
            ))}
          </div>
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі: шість реплік</button></div>
        </form>
      )}

      {phase === "lines" && (
        <form onSubmit={submitLines} noValidate className="letter-sort">
          <p>Перший слухач — {m.a.who_uk}. Другий — {m.b.who_uk}. Кому пасує кожна репліка саме в цій розмові?</p>
          {m.lines.map((l, i) => (
            <fieldset key={l.fi} className="choices-set">
              <legend lang="fi">{l.fi}</legend>
              {LISTENER_CHOICES.map(c => (
                <label key={c} className="radio"><input id={c === "a" ? `tl-r${i}` : undefined} type="radio" name={`tl-r${i}`} checked={input.to[i] === c}
                  onChange={() => { setMissing(x => x.filter(k => k !== i)); setInput(x => ({ ...x, to: x.to.map((o, k) => k === i ? c : o) })); }} /> <span>{toUk(m, c)}</span></label>
              ))}
              {missing.includes(i) && <p className="twice-missing">Потрібна відповідь.</p>}
            </fieldset>
          ))}
          {problem}
          <div className="actions"><button type="submit" className="btn">Перевірити</button></div>
        </form>
      )}

      {phase === "key" && (<>
        <p className="feedback" role="status">Правильно {listenerResult(session, set).lines.right} з {listenerResult(session, set).lines.of}.</p>
        <LineKeys m={m} own={session.sorted} />
        <Address />
        {!check && <><h2>Одне й те саме двічі</h2><Shifts set={set} /></>}
        <h2>Приклади</h2>
        <Models m={m} />
        {check && <><h2>Слова</h2><Words m={m} /></>}
        {problem}
        <div className="actions">{check ? <button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish({ type: "CONTINUE" })}>{saveLabel("Завершити")}</button>
          : <button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: ще раз {m.b.to_uk}</button>}</div>
      </>)}

      {phase === "again" && !repeated && (<>
        {!running && (lacking.length > 0 ? <>
          <p>За твоїми позначками, у першій спробі бракувало ось чого. Цього разу подбай і про це:</p>
          <ul className="skill-lines">{lacking.map(l => <li key={l}>{lookUk(m, l)}</li>)}</ul>
        </> : <p>За твоїми позначками, у першій спробі було все потрібне. {written ? "Тепер додай до відповіді одну причину." : "Тепер скажи те саме, не читаючи з екрана, і додай одну причину."}</p>)}
        <Opens m={m} who="b" quiet={running} />
        <Situation m={m} />
        {say("tl-again", AGAIN, "Твоя відповідь фінською", said => said.aloud ? setRepeated(true) : void finish(input.text.trim() === session.b!.text ? { type: "SKIP" } : { type: "SAY", ...said }),
          { button: "Зберегти й завершити", aside: written ? undefined : <button type="button" className="btn secondary" disabled={saveState === "saving"} onClick={() => void finish({ type: "SKIP" })}>{saveLabel("Завершити без повтору")}</button> })}
      </>)}

      {phase === "again" && repeated && (<>
        <h2>Перша спроба</h2>
        <Own said={session.b} take={own.takes[OFFICE]} label="Твоя перша спроба" />
        <h2>Друга спроба</h2>
        <Own said={{ text: "", aloud: true }} take={own.takes[AGAIN]} label="Твоя друга спроба" />
        <p className="muted">Записи зникнуть, коли закриєш це завдання.</p>
        {problem}
        <div className="actions">
          <button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish({ type: "SAY", aloud: true })}>{saveLabel("Зберегти й завершити")}</button>
          <button type="button" className="btn secondary" disabled={saveState === "saving"} onClick={() => setRepeated(false)}>Сказати ще раз</button>
        </div>
      </>)}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="listeners-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : written ? "Збережено на цьому пристрої." : "Збережено, що завдання виконано вголос. Самого голосу не збережено."}</p>
          <Result r={listenerResult(session, set)} />
          {learner && !check && savedDue && <p>{cap(whenUk(savedDue, localDate()))} — нова справа і два нові слухачі, без підказок.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
        </div>
        {written && <><h2>Твоя відповідь другому слухачеві</h2><OwnText fi={(session.again ?? session.b!).text} /><OwnTextLook id="listeners-look" texts={[(session.again ?? session.b!).text]} spoken /></>}
        {(own.takes[AGAIN] ?? own.takes[OFFICE]) && <OwnSpeechText id="listeners" url={(own.takes[AGAIN] ?? own.takes[OFFICE])!.url} />}
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступна справа</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
      {phase !== "done" && !running && <div className="actions"><button type="button" className="btn secondary" onClick={onExit}>{exitLabel}</button></div>}
    </section>
  );
}
