import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceMatter, completeMatter, createMatter, dealElsewhere, dealEnd, dealNode, dealNotes, discoveryModeNow, checkSeen, discoveryStatus, localDate, matterDraft, matterOutcomes, matterResult, matterStep, restoreMatterDraft, sentenceOf, startTalk,
  EMPTY_MATTER_INPUT, MATTER_STEPS, type BriefDetail, type CallDid, type CallWay, type FactFate, type LearnerState, type Matter, type MatterEvent, type MatterInput, type MatterMode, type MatterResult, type MatterSession } from "@hospodar/domain";
import { dealLine } from "../content/dealAudio.ts";
import { matters, matterVoice } from "../content/matters.ts";
import { places } from "../content/places.ts";
import { voicesOfFolder } from "../content/readers.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { matterDrafts } from "../storage/practiceDrafts.ts";
import { useCallTakes } from "../ui/callTakes.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { whenUk } from "../ui/formatUk.ts";
import { Icon } from "../ui/icons.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OWN_TAKE_CONSENT_UK, OwnTakeRecorder, useTakeUrl } from "../ui/OwnTake.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { PassageButton } from "../ui/PassageButton.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { HOW, Slip } from "./BriefRun.tsx";
import { DealCard, DealElsewhere, DealFateFields, DealFateKey, DealOwn, HeardKey, useDealTalk } from "./DealTalk.tsx";
import { Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** One answer in the talk is short; the answer of the other side and the story may take longer. */
const TURN_MAX_MS = 60_000, TELL_MAX_MS = 120_000;
const STEPS_UK = ["Прочитати три пропозиції", "Прослухати повідомлення", "Домовитися телефоном", "Написати, коли плани зміняться", "Відповісти з іншого боку"];
const DID: readonly [CallDid, string][] = [["yes", "Так"], ["partly", "Частково"], ["no", "Ні"]];
const DID_UK: Record<CallDid, string> = { yes: "так", partly: "частково", no: "ні" };
const of = (p: { right: number; of: number }) => `${p.right}\u00a0з\u00a0${p.of}`;
/** Read, heard, agreed and written are different results, said apart; nothing here is a score of the whole. */
const Result = ({ r }: { r: MatterResult }) => (
  <ul className="skill-lines" data-testid="matter-result">
    <li>Прочитано й порівняно правильно: {of(r.read)}.</li>
    {r.voice.of > 0 && <li>Почуто в повідомленні: {of(r.voice)}.</li>}
    {r.notes.of > 0 && <li>Почуто в розмові: {of(r.notes)}.</li>}
    <li>Доля твоїх умов визначена правильно: {of(r.card)}.</li>
    <li>У своїх текстах, на твою думку, сказано: {of(r.did)}.</li>
  </ul>
);
const placeUk = (m: Matter) => places.find(p => p.id === m.place)?.title_uk ?? "";
const Voice = () => <p className="muted">{voicesOfFolder("matters", "Повідомлення й розмови озвучує один синтетичний голос; на слух записи ніхто не перевіряв.")}</p>;
const Letter = ({ fi }: { fi: string }) => <p lang="fi" className="own-answer-text matter-letter">{fi}</p>;

/** Something came from somebody: who, the Finnish text, and its translation behind one press. */
function Message({ from, fi, uk }: { from?: string; fi: string; uk: string }) {
  return (<>
    {from && <p className="muted">{from}:</p>}
    <Letter fi={fi} />
    <details className="why"><summary>Переклад</summary><p><Uk text={uk} /></p></details>
  </>);
}

/** «Справа на 20 хвилин»: the matters, or one of them open. */
export function MatterScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (m: Matter) => discoveryStatus(m, snapshot.state, today);
  const [open, setOpen] = useState<{ matter: Matter; mode: MatterMode | null } | null>(() => {
    const matter = matters.find(m => m.id === initialId);
    return matter ? { matter, mode: discoveryModeNow(statusOf(matter)) } : null;
  });
  // A matter already settled, once more by other decisions: nothing of it is recorded.
  const [again, setAgain] = useState(false);
  useSubScreen(open ? `matters:${open.matter.id}${again ? ":again" : ""}` : "list");
  const drafts = matterDrafts.read();
  const unfinished = new Set(matters.filter(m => restoreMatterDraft(drafts[m.id], m, snapshot.state, today)).map(m => m.id));
  const rank = (m: Matter) => { const st = statusOf(m).state; return unfinished.has(m.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  if (open) {
    const exit = back?.go ?? (() => setOpen(null));
    if (again) return <MatterRun key={`${open.matter.id}:again`} matter={open.matter} mode="discover" unsaved="again" onExit={() => setAgain(false)} exitLabel="До справи" />;
    return open.mode
      ? <MatterRun key={`${open.matter.id}:${open.mode}`} matter={open.matter} mode={open.mode} onExit={exit} exitLabel={back?.label} saving={{ ...saving, onNext: null }} />
      : <MatterReread matter={open.matter} state={snapshot.state} onExit={exit} exitLabel={back?.label} onAgain={() => setAgain(true)} />;
  }
  const note = (m: Matter) => {
    const st = statusOf(m);
    if (unfinished.has(m.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: розповісти з пам'яті";
    if (st.state === "waiting") return `розповісти з пам'яті — ${whenUk(st.opens, today)} · переглянути ще раз`;
    return "пройдено · переглянути ще раз";
  };
  return (
    <section className="panel" data-accent="speaking" aria-labelledby="matters-list-title">
      <Eyebrow accent="speaking">Навчання · читання, слухання, говоріння, письмо</Eyebrow>
      <h1 id="matters-list-title">Справа на 20 хвилин</h1>
      <p>Одна життєва справа від початку до кінця. Те, про що ти домовишся на одному кроці, доведеться міняти на наступному. Можна зупинитися будь-де й продовжити потім.</p>
      <TrustNote many of={matters}>Програма не розпізнає, що ти кажеш, і не оцінює сказаного й написаного.</TrustNote>
      <ul className="choices" aria-label="Справи">
        {[...matters].sort((a, b) => rank(a) - rank(b)).map(m => (
          <li key={m.id}><button type="button" className="choice" data-opens={`matters:${m.id}`} onClick={() => setOpen({ matter: m, mode: discoveryModeNow(statusOf(m)) })}>
            <span>{m.title_uk}</span>
            <span className="choice-uk">{placeUk(m)}</span>
            <small>{m.level} · {note(m)}</small>
          </button></li>
        ))}
      </ul>
      <Voice />
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A matter between its two days and after them. */
function MatterReread({ matter: m, state, onExit, exitLabel = "До списку", onAgain }: { matter: Matter; state: LearnerState; onExit: () => void; exitLabel?: string; onAgain: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(m, state), o = matterOutcomes(m.id, state.attempts);
  return (
    <section className="panel" aria-labelledby="matter-read-title">
      <p className="eyebrow">Навчання · справа на 20 хвилин</p>
      <h1 id="matter-read-title" ref={heading} tabIndex={-1}>{m.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Розповісти цю справу з пам'яті — {whenUk(status.opens, localDate())}.</p>}
      {o.run && <Result r={o.run} />}
      <p><Uk text={m.role_uk} /> <Uk text={m.goal_uk} /></p>
      <DealCard deal={m.talk} />
      <div className="actions"><button type="button" className="btn secondary" onClick={onAgain}>Пройти справу інакше</button></div>
      <p className="muted">Для вправи: ця спроба не записується.</p>
      <h2>Коли плани змінилися</h2>
      <Message from={m.change.from_uk} fi={m.change.text_fi} uk={m.change.text_uk} />
      {m.change.ways.map(w => <details className="why" key={w.label_uk}><summary>Можливий лист: {w.label_uk.replace(/^./u, c => c.toLocaleLowerCase("uk"))}</summary><Letter fi={w.model_fi} /></details>)}
      {checkSeen(status) && <details className="why"><summary>Можлива розповідь з пам'яті</summary><Letter fi={m.later.model_fi} /></details>}
      <Voice />
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/**
 * One matter, or the story of it a week later. `unsaved`: a reviewer looks at it, or the learner goes through a settled
 * matter by other decisions; nothing is persisted then. Otherwise every step is kept on the device and the run saved at its end.
 */
export function MatterRun({ matter: m, mode, unsaved = null, onExit, exitLabel = "До списку", saving }: { matter: Matter; mode: MatterMode; unsaved?: "reviewer" | "again" | null; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !unsaved && !!saving, check = mode === "check";
  const reviews = saving?.snapshot.state.cards[m.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreMatterDraft(matterDrafts.read()[m.id], m, saving!.snapshot.state) : null));
  const [session, setSession] = useState<MatterSession>(() => kept?.session ?? createMatter(m, mode));
  const [events, setEvents] = useState<MatterEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<MatterInput>(() => kept?.draft.input ?? EMPTY_MATTER_INPUT);
  const [way, setWay] = useState<CallWay>("aloud");
  const [consent, setConsent] = useState(false);
  const [asking, setAsking] = useState(false);
  const sounded = input.heard === true;
  const [slowed, setSlowed] = useState(false);
  const [take, setTake] = useTakeUrl();
  /** The own look is done and the possible text stands beside the own one. */
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null), model = useRef<HTMLHeadingElement>(null);
  const own = useCallTakes(TURN_MAX_MS);
  const { phase } = session, step = matterStep(phase), aloud = session.way === "aloud";
  useLayoutEffect(() => { startStep(heading.current); }, [phase]);
  useEffect(() => { if (shown) model.current?.focus({ preventScroll: false }); }, [shown]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = matterDraft(m, mode, reviews, events, input);
      if (d) matterDrafts.write(m.id, d); else matterDrafts.clear(m.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершену справу: після перезавантаження вона почнеться заново."); }
  }, [events, input]);

  /** Takes the step, or says what is missing. */
  function act(ev: MatterEvent, missing = ""): boolean {
    let next: MatterSession;
    try { next = advanceMatter(session, m, ev); } catch (e) { if (!missing) throw e; setError(missing); return false; }
    setError(null); setSession(next); setEvents(e => [...e, ev]); setInput(EMPTY_MATTER_INPUT); setShown(false);
    return true;
  }
  const put = <K extends "breaks" | "notes" | "card" | "did">(key: K, i: number, value: MatterInput[K][number]) => setInput(x => { const list = [...x[key]] as MatterInput[K][number][]; while (list.length < i) list.push(""); list[i] = value; return { ...x, [key]: list }; });
  const setText = (text: string) => setInput(x => ({ ...x, text }));

  async function mic() { if (consent && own.mic !== "on") { setAsking(true); await own.open(); setAsking(false); } }
  const consentBox = own.supported && <label className="radio"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> <span>{OWN_TAKE_CONSENT_UK}</span></label>;
  const talkState = session.talk ?? startTalk(m.talk, session.way);
  const talk = useDealTalk({ deal: m.talk, talk: talkState, send: ev => void act(ev), text: input.text, onText: setText, own, heading, resume: { box: consentBox, busy: asking, go: () => void call() } });
  async function call() {
    if (asking) return;
    if (aloud) await mic();
    if (phase === "voiceKey") act({ type: "CONTINUE" });
    talk.start();
  }

  /** The last step: a learner's run is saved first and shown as saved only after an exact readback. */
  async function finish() {
    const ev: MatterEvent = { type: "LOOK", did: input.did as CallDid[] }, done = advanceMatter(session, m, ev);
    if (!learner) { setSession(done); setShown(false); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeMatter(snapshot.state, done, m);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[m.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(x => [...x, ev]); setSaveState("saved");
      try { matterDrafts.clear(m.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Написане залишилося на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }

  const problem = error && <p className="feedback error" role="alert">{error}</p>;
  const next = (label: string, go: () => void, off = false) => <div className="actions"><button type="button" className="btn" disabled={off} onClick={go}>{label}</button></div>;
  const others = m.read.offers.filter(o => o.id !== input.fits), voice = matterVoice(m), v = session.voice, again = phase === "voiceAgain";
  const asked = session.talk && step !== null && step >= 2 ? dealNotes(m.talk, session.talk.said, session.talk.at) : [];
  const cardText = (id: string) => m.card.find(f => f.id === id)!.uk;

  function submitRead(e: FormEvent) {
    e.preventDefault();
    if (!input.fits) { setError("Вибери пропозицію, яка підходить."); return; }
    if (others.some((_, i) => !input.breaks[i])) { setError("Познач для кожної іншої пропозиції, яка умова не виконується."); return; }
    act({ type: "READ", fits: input.fits, breaks: input.breaks.slice(0, 2) });
  }
  function submitVoice(e: FormEvent) {
    e.preventDefault();
    act(again ? { type: "VOICE_AGAIN", answers: v!.right.map((ok, i) => ok ? null : input.notes[i] ?? "") } : { type: "VOICE", answers: m.voice.details.map((_, i) => input.notes[i] ?? ""), read: input.read });
  }
  function submitFacts(e: FormEvent) {
    e.preventDefault();
    if (m.card.some((_, i) => !input.card[i])) { setError("Познач кожен рядок картки."); return; }
    act({ type: "FACTS", answers: asked.map((_, i) => input.notes[i] ?? ""), fates: input.card as FactFate[] });
  }

  const noteField = (n: BriefDetail, i: number, place: string | null) => (
    <div className={again ? "brief-again" : undefined} key={n.prompt_fi}>
      <label className="field" htmlFor={`matter-n${i}`}><span lang="fi">{n.prompt_fi}</span></label>
      {place !== null && <>
        {place && <p>Твоя відповідь: <span lang="fi">{place}</span></p>}
        <Slip detail={n} written={place} />
        <PassageButton src={voice.src} span={voice.sentences[sentenceOf(m.voice, n.evidence_fi)] ?? [0, voice.seconds]} about={n.prompt_fi} />
      </>}
      <input id={`matter-n${i}`} className="answer brief-field" lang="fi" inputMode={HOW[n.kind].mode} aria-describedby={`matter-h${i}`} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={60} value={input.notes[i] ?? ""} onChange={e => put("notes", i, e.target.value)} />
      <p className="muted brief-how" id={`matter-h${i}`}>{n.kind === "word" ? "коротко, фінською" : HOW[n.kind].uk}</p>
      {n.kind === "word" && <FinnishLetters target={`matter-n${i}`} />}
    </div>
  );
  /** The own words of a step: written, or said aloud with an optional take that stays in this tab. */
  const answer = (id: string, spoken: boolean, submit: () => void, cta: string) => spoken ? (<>
    <OwnTakeRecorder consent={consent} onConsent={setConsent} url={take} onUrl={setTake} maxMs={TELL_MAX_MS} audioLabel="Твоя відповідь" deniedHint="Скажи відповідь уголос без запису." hint="Послухай себе, перш ніж іти далі." />
    {next(cta, submit)}
  </>) : (
    <form onSubmit={e => { e.preventDefault(); submit(); }} noValidate>
      <label className="field" htmlFor={id}>Твій текст фінською</label>
      <textarea id={id} className="answer" lang="fi" rows={8} maxLength={1500} value={input.text} onChange={e => setText(e.target.value)} />
      <FinnishLetters target={id} />
      {problem}
      <div className="actions"><button type="submit" className="btn">{cta}</button></div>
    </form>
  );
  /** Own text or take → three questions about it → only then a possible text beside it. */
  const look = (id: string, text: string, spoken: boolean, checks: readonly string[], possible: string, cta: string, go: () => void) => (<>
    {spoken ? take ? <><p>Твоя відповідь:</p><audio controls preload="none" src={take} aria-label="Твоя відповідь" /></> : <p className="muted">Запису немає. Пригадай, що було сказано.</p>
      : <><p>Твій текст:</p><Letter fi={text} /></>}
    {!shown ? (
      <form onSubmit={e => { e.preventDefault(); if (checks.some((_, i) => !input.did[i])) { setError("Дай відповідь на кожне питання: так, частково чи ні."); return; } setError(null); setShown(true); }} noValidate>
        <p>{spoken ? "Послухай або пригадай себе" : "Перечитай свій текст"} і дай відповідь на три питання. Приклад буде після цього.</p>
        {checks.map((q, i) => (
          <fieldset className="choices-set call-did" key={q}><legend>{q}</legend>
            {DID.map(([d, label]) => <label key={d} className="radio"><input type="radio" name={`${id}-${i}`} checked={input.did[i] === d} onChange={() => put("did", i, d)} /> <span>{label}</span></label>)}
          </fieldset>
        ))}
        {problem}
        <div className="actions"><button type="submit" className="btn">Показати приклад</button></div>
      </form>
    ) : (<>
      <ul className="skill-lines">{checks.map((q, i) => <li key={q}>{q} <strong>{DID_UK[input.did[i] as CallDid] ?? ""}</strong></li>)}</ul>
      <h2 ref={model} tabIndex={-1}>Можливий варіант</h2>
      <p>Лише один із можливих. Візьми з нього фразу, якої тобі бракувало.</p>
      <Letter fi={possible} />
      {!spoken && <OwnTextLook id={`${id}-look`} texts={[text]} />}
      {problem}
      {next(saveState === "saving" ? "Зберігаю…" : cta, go, saveState === "saving")}
    </>)}
  </>);
  const looked = () => void act({ type: "LOOK", did: input.did as CallDid[] });
  const FEW = "Спершу напиши кілька слів.";

  const title = { ready: check ? "Розкажи з пам'яті" : m.title_uk, read: "Яка пропозиція підходить?", readKey: "Що підходить і чому", voice: "Голосове повідомлення", voiceAgain: "Послухай це місце ще раз", voiceKey: "Що прозвучало", talk: "Телефонна розмова",
    facts: "На чому ви зупинилися?", talkKey: "Про що ви домовилися", write: "Плани змінилися", chose: "Що ти вирішив(ла)?", writeLook: "Твоє рішення", reply: "Тепер ти з іншого боку", replyLook: "Твоя відповідь", tell: m.title_uk, tellLook: "Твоя розповідь", done: "Справу завершено" }[phase];
  return (
    <section className="panel" aria-labelledby="matter-title">
      {unsaved === "reviewer" && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Справа на 20 хвилин{step === null ? "" : ` · крок\u00a0${step + 1} з\u00a0${MATTER_STEPS.length}`}</span></p>
      <h1 id="matter-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={m.id} />
      {unsaved === "again" && phase === "ready" && <p className="feedback" role="status">Та сама справа для вправи. Виріши інакше; ця спроба не записується.</p>}
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершену справу відновлено з цього пристрою — з того самого місця. Записи голосу не зберігаються, тож їх уже немає.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}
      {talk.player}

      {phase === "ready" && (<>
        {check ? <p>Тиждень тому ти владнав(ла) справу «{m.title_uk}». Тепер розкажи про неї людині, яка нічого не знає.</p> : (<>
          <p><Uk text={m.role_uk} /></p>
          <p><strong>Мета:</strong> {m.goal_uk}</p>
          <DealCard deal={m.talk} />
          <h2>П'ять кроків</h2>
          <ol className="matter-steps">{STEPS_UK.map(s => <li key={s}>{s}</li>)}</ol>
          <p className="muted">Близько 20 хвилин. Можна зупинитися будь-де: справа продовжиться з того самого місця.</p>
        </>)}
        <fieldset className="choices-set"><legend>{check ? "Як розповідати" : "Як говорити з людьми"}</legend>
          <label className="radio"><input type="radio" name="matter-way" checked={way === "aloud"} onChange={() => setWay("aloud")} /> <span>Уголос</span></label>
          <label className="radio"><input type="radio" name="matter-way" checked={way === "written"} onChange={() => setWay("written")} /> <span>Письмово</span></label>
        </fieldset>
        {next("Почати", () => void act({ type: "BEGIN", way }))}
        {!check && <Voice />}
      </>)}

      {phase === "read" && (
        <form onSubmit={submitRead} noValidate>
          <p>{m.read.intro_uk}</p>
          <DealCard deal={m.talk} />
          {m.read.offers.map((o, i) => <article className="matter-offer" key={o.id}><h2><span className="muted">{i + 1}.</span> <span lang="fi">{o.title_fi}</span></h2><p lang="fi">{o.text_fi}</p></article>)}
          <fieldset className="choices-set"><legend>Яка пропозиція виконує всі твої умови?</legend>
            {m.read.offers.map(o => <label key={o.id} className="radio"><input type="radio" name="matter-fits" checked={input.fits === o.id} onChange={() => setInput(x => ({ ...x, fits: o.id, breaks: [] }))} /> <span lang="fi">{o.title_fi}</span></label>)}
          </fieldset>
          {input.fits && others.map((o, k) => (
            <fieldset className="choices-set deal-fate" key={o.id}><legend>Що не підходить у «<span lang="fi">{o.title_fi}</span>»?</legend>
              {m.card.map(f => <label key={f.id} className="radio"><input type="radio" name={`matter-breaks-${o.id}`} checked={input.breaks[k] === f.id} onChange={() => put("breaks", k, f.id)} /> <span>{f.uk}</span></label>)}
            </fieldset>
          ))}
          {problem}
          <div className="actions"><button type="submit" className="btn">Перевірити</button></div>
        </form>
      )}

      {phase === "readKey" && (<>
        {!session.read!.right.includes(false) && <p className="feedback" role="status">Усе правильно.</p>}
        <ul className="skill-lines brief-keys" data-testid="matter-read-key">
          {m.read.offers.map(o => {
            const bad = m.read.others.find(x => x.offer === o.id), mine = m.read.offers.filter(x => x.id !== session.read!.fits).findIndex(x => x.id === o.id);
            return (
              <li key={o.id}><p lang="fi" className="brief-q">{o.title_fi}</p>
                {bad ? <><p><strong>Не підходить.</strong> Твоя умова: {cardText(bad.breaks)}</p><p className="muted">У тексті: <span lang="fi">{bad.evidence_fi}</span></p></> : <p><strong>Підходить:</strong> виконує всі п'ять умов.</p>}
                {mine < 0 ? bad && <p>Твоя відповідь: підходить.</p> : (!bad || session.read!.breaks[mine] !== bad.breaks) && <p>Твоя відповідь: не підходить через умову «{cardText(session.read!.breaks[mine]!).replace(/\.$/, "")}».</p>}</li>
            );
          })}
        </ul>
        {next("Далі: повідомлення", () => void act({ type: "CONTINUE" }))}
      </>)}

      {phase === "voice" && (
        <form onSubmit={submitVoice} noValidate>
          <p><Uk text={m.voice.intro_uk} /></p>
          {input.read ? <Letter fi={m.voice.text_fi} />
            : <TaskAudio keep context="learn-task" src={voice.src} label="Голосове повідомлення" hint="Можна прочитати повідомлення замість слухання." onStarted={() => setInput(x => ({ ...x, heard: true }))} onSlower={() => setSlowed(true)} />}
          {slowed && !input.read && <p className="muted" role="status">До відповіді запис звучить у звичайному темпі. Повільніше можна послухати після неї.</p>}
          {input.read ? <p className="muted">Те, що прочитано, не рахується як почуте.</p>
            : <div className="actions"><button type="button" className="btn secondary" onClick={() => setInput(x => ({ ...x, read: true }))}>Прочитати замість слухати</button></div>}
          {m.voice.details.map((n, i) => noteField(n, i, null))}
          <div className="actions"><button type="submit" className="btn" disabled={!sounded && !input.read} aria-describedby={sounded || input.read ? undefined : "matter-listen-first"}>Перевірити</button></div>
          {!sounded && !input.read && <p className="muted" id="matter-listen-first">Кнопка відкриється, коли повідомлення зазвучить.</p>}
        </form>
      )}

      {again && (
        <form onSubmit={submitVoice} noValidate>
          <p>{v!.right.includes(true) ? "Решта правильно. " : ""}Ось де це сказано. Послухай і дай відповідь ще раз. Рахується лише перша спроба.</p>
          {m.voice.details.map((n, i) => v!.right[i] ? null : noteField(n, i, v!.first[i]!))}
          <div className="actions">
            <button type="submit" className="btn">Перевірити ще раз</button>
            <button type="button" className="btn secondary" onClick={() => act({ type: "SKIP_AGAIN" })}>Показати відповіді</button>
          </div>
        </form>
      )}

      {phase === "voiceKey" && (<>
        {!v!.right.includes(false) ? <p className="feedback" role="status">Усе записано правильно.</p> : v!.againRight && !v!.againRight.includes(false) && <p className="feedback" role="status">З другого разу все правильно. У підсумку рахується лише перша спроба.</p>}
        <HeardKey asked={m.voice.details} first={v!.first} right={v!.right} />
        <Message from={m.voice.from_uk} fi={m.voice.text_fi} uk={m.voice.text_uk} />
        <h2>Далі: розмова</h2>
        <p><Uk text={m.talk.situation_uk} /> {m.talk.goal_uk}</p>
        <DealCard deal={m.talk} level={3} />
        <p>Співрозмовник цього не знає. Якщо щось не підходить, скажи про це сам(а).</p>
        {aloud && consentBox}
        <div className="actions"><button type="button" className="btn" disabled={asking} onClick={() => void call()}><Icon name="speaking" /> Почати розмову</button></div>
      </>)}

      {phase === "talk" && talk.view}

      {phase === "facts" && (
        <form onSubmit={submitFacts} noValidate>
          <p>Запиши з пам'яті. Що не запам'яталося, лиши порожнім.</p>
          {asked.map((a, i) => noteField(a.note, i, null))}
          <h2>Що сталося з твоїми умовами?</h2>
          <p>Поступитися – теж рішення. Головне – помітити це.</p>
          <DealFateFields deal={m.talk} value={input.card} onPut={(i, x) => put("card", i, x)} />
          {problem}
          <div className="actions"><button type="submit" className="btn">Перевірити</button></div>
        </form>
      )}

      {phase === "talkKey" && (<>
        <p className="deal-end"><strong>Підсумок:</strong> {dealEnd(m.talk, session.talk!.at)!.agreed_uk}</p>
        <h2>Твої умови</h2>
        <DealFateKey deal={m.talk} said={session.talk!.said} first={session.facts!.fates} right={session.facts!.fatesRight} />
        <h2>Що ти почув(ла)</h2>
        <HeardKey asked={asked.map(a => a.note)} first={session.facts!.notes} right={session.facts!.notesRight} />
        <h2>Твої відповіді й можливі</h2>
        <ol className="call-script">
          {session.talk!.said.map((x, i) => {
            const n = dealNode(m.talk, x.node)!, line = dealLine(m.talk, n.id);
            return (
              <li key={n.id}>
                <p lang="fi">{n.partner_fi}</p>
                <p className="muted"><Uk text={n.partner_uk} /></p>
                <PassageButton src={line.src} span={[0, line.seconds]} label="Послухати" about={`репліка ${i + 1}`} />
                <DealOwn text={x.text} take={own.takes[i]} turn={i} way={session.way} />
                <p>{n.check_uk}</p>
                <p>Можлива відповідь: <strong lang="fi">{n.ways[x.way]!.model_fi}</strong></p>
              </li>
            );
          })}
        </ol>
        <DealElsewhere ways={dealElsewhere(session.talk!, m.talk)} />
        {next("Далі: що було потім", () => void act({ type: "CONTINUE" }))}
      </>)}

      {phase === "write" && (<>
        <p>{m.change.intro_uk}</p>
        <Message from={m.change.from_uk} fi={m.change.text_fi} uk={m.change.text_uk} />
        <DealCard deal={m.talk} />
        <p className="call-cue">{m.change.task_uk}</p>
        {answer("matter-write", false, () => void act({ type: "WRITE", text: input.text }, FEW), "Готово")}
      </>)}

      {phase === "chose" && (<>
        <p>Твій текст:</p>
        <Letter fi={session.text} />
        <p id="matter-ways">Вибери те, що найближче до твого листа.</p>
        <ul className="choices" aria-labelledby="matter-ways">
          {m.change.ways.map((w, i) => <li key={w.label_uk}><button type="button" className="choice" onClick={() => act({ type: "CHOSE", way: i })}><span className="choice-plain">{w.label_uk}</span></button></li>)}
        </ul>
      </>)}

      {phase === "writeLook" && look("matter-w", session.text, false, m.change.checks_uk, m.change.ways[session.chose!]!.model_fi, "Далі: з іншого боку", looked)}

      {phase === "reply" && (<>
        <p>{m.switch.role_uk}</p>
        <div className="deal-card"><h2>Знаєш лише ти</h2><ul>{m.switch.card.map(c => <li key={c}>{c}</li>)}</ul></div>
        <Message fi={m.switch.text_fi} uk={m.switch.text_uk} />
        <p className="call-cue">{m.switch.task_uk}</p>
        {answer("matter-reply", aloud, () => void act({ type: "REPLY", text: input.text }, FEW), "Готово")}
      </>)}

      {phase === "replyLook" && look("matter-r", session.reply, aloud, m.switch.checks_uk, m.switch.model_fi, "Завершити", () => void finish())}

      {phase === "tell" && (<>
        <p className="call-cue">{m.later.task_uk}</p>
        {answer("matter-tell", aloud, () => void act({ type: "TELL", text: input.text }, FEW), "Готово")}
      </>)}

      {phase === "tellLook" && look("matter-t", session.told, aloud, m.later.checks_uk, m.later.model_fi, "Завершити", () => void finish())}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="matter-done">
          <p>{unsaved === "reviewer" ? "Перегляд завершено. Нічого не збережено." : unsaved ? "Ця спроба не записується." : "Збережено на цьому пристрої."}</p>
          {learner && !check && savedDue && <p>{whenUk(savedDue, localDate()).replace(/^./u, c => c.toLocaleUpperCase("uk"))} — розповісти цю справу з пам'яті.</p>}
          {learner && check && <AfterCheck id={m.id} state={saving?.snapshot.state} done="Цю справу пройдено до кінця." />}
        </div>
        {check ? <p>У розповіді, на твою думку, сказано: {of(matterResult(session, m).did)}.</p> : <Result r={matterResult(session, m)} />}
        <p className="muted">Це не оцінка рівня: сказане й написане програма не перевіряє.</p>
        <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
      </>)}
    </section>
  );
}
