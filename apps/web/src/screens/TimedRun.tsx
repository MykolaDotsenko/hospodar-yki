import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { advanceTimed, completeTimed, createTimed, discoveryModeNow, checkSeen, discoveryStatus, emptyTimedInput, localDate, ownSentences, restoreTimedDraft, taskPoints, timedAdvice, timedChoices, timedDraft, timedLeft, timedMissing, timedOutcomes, timedResult,
  timedRound, timedRoundMinutes, timedToRepeat, timedWindow, TIMED_MIN_WORDS, type LearnerState, type TimedAdvice, type TimedClock, type TimedEvent, type TimedInput, type TimedMode, type TimedResult, type TimedSession, type TimedSet, type TimedTask } from "@hospodar/domain";
import { places } from "../content/places.ts";
import { voicesOfFolder } from "../content/readers.ts";
import { genresUk, rowLabel } from "../content/taskLabels.ts";
import { timedAnswerAudio, timedSets } from "../content/timedTraining.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { timedDrafts } from "../storage/practiceDrafts.ts";
import { useCallTakes, type Take } from "../ui/callTakes.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, durationUk, whenUk } from "../ui/formatUk.ts";
import { Icon } from "../ui/icons.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { useEarlierReady } from "../ui/OwnRepeats.tsx";
import { OwnSpeechText } from "../ui/OwnSpeechText.tsx";
import { OWN_TAKE_CONSENT_UK } from "../ui/OwnTake.tsx";
import { OwnTextCues } from "../ui/OwnTextCues.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { TaskKind } from "../ui/TaskKind.tsx";
import { useEarlyCheck } from "../ui/TextCheck.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { AfterCheck, AgainNote } from "../ui/checkAgain.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { SpeakTurn } from "./SpeakTurn.tsx";
import { cap, OwnText, TaskAgain, TaskText, wordsIn } from "./taskRun.tsx";

/**
 * «На час» (packages/domain/src/timedTraining.ts): one text, or four spoken answers in a row, with a practice clock the
 * learner may take away at any moment. While the time runs there is the task, the own answer and the clock, nothing else; all
 * help comes after it, whole. A voice stays in this tab only, and nothing here grades an answer.
 */
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** An own take is cut off after five minutes: longer than any of these answers. */
const TAKE_MAX_MS = 300_000;
/** The place of the answer given once more, after the four of the round. */
const AGAIN = 4;
const WORDS = ["слово", "слова", "слів"] as const;
const KIND_UK: Record<TimedTask["kind"], string> = { friend: "Повідомлення знайомій людині", office: "Повідомлення установі", opinion: "Думка", tell: "Розповідь", situation: "Ситуація" };
const GROUPS = [{ id: "writing", title_uk: "Письмо: один текст" }, { id: "speaking", title_uk: "Говоріння: чотири відповіді поспіль" }] as const;
const leftUk = (seconds: number) => seconds > 60 ? `${Math.ceil(seconds / 60)} хв` : `${seconds} с`;
const placeUk = (s: TimedSet) => places.find(p => p.id === s.place)?.title_uk ?? "";
const taskName = (t: TimedTask) => `${KIND_UK[t.kind]}: ${t.title_uk}`;
const VOICE_UK = "Озвучує один синтетичний голос; на слух записи ніхто не перевіряв.";

type ResultShown = Omit<TimedResult, "empty">;
/** What stands in the answer is the learner's own mark; the time and the number of words are only counted. */
function Result({ r, set, tasks }: { r: ResultShown; set: TimedSet; tasks: readonly TimedTask[] }) {
  const { points: p } = r, timed = r.time > 0;
  return (<>
    <p>З того, що просили, за твоєю позначкою: {timed ? "за відведений час" : "з першого разу"} {p.first} з {p.of}{p.last > p.first ? `, після доповнення ${p.last} з ${p.of}` : ""}.</p>
    {set.skill === "writing"
      ? <p>{countUk(r.words, WORDS)}, а просили щонайменше {TIMED_MIN_WORDS[set.kind as "friend"]}. Час: {durationUk(r.seconds[0]!)}{timed ? ` з ${r.time} хв` : ", без відліку"}{r.up > 0 ? "; текст зупинив відлік" : ""}.</p>
      : <ul className="skill-lines">{tasks.map((t, k) => <li key={t.id}>{taskName(t)} — {r.seconds[k] ? <>{durationUk(r.seconds[k]!)}{timed ? ` з ${timedWindow(t.kind, r.time).answer}` : ""}</> : "без відповіді"}</li>)}</ul>}
  </>);
}
/** One thing about the use of time; a place the clock left empty is never called a language mistake. */
function Advice({ what, set, timed }: { what: TimedAdvice; set: TimedSet; timed: boolean }) {
  const text = set.skill === "writing", UK: Record<TimedAdvice, string> = {
    empty: text ? "Текст лишився порожнім. Наступного разу почни з одного простого речення на кожне прохання, а подробиці додай потім." : "Є завдання без відповіді. Наступного разу скажи хоча б одне просте речення на кожне прохання.",
    plan: "Час вийшов раніше, ніж до цього дійшла черга. Це про розподіл часу, а не про мову. Наступного разу спершу коротко дай усе, що просять, а подробиці додай потім.",
    reread: text ? "Дещо пропущено, хоча час іще був. Перш ніж закінчити, перечитай завдання й знайди кожне прохання у своєму тексті." : "Дещо пропущено, хоча час іще був. Під час підготовки назви подумки кожне прохання й кажи їх по черзі.",
    short: "Усе сказано, але довша відповідь зайняла менш ніж половину часу. Додай причину або приклад: «koska…», «esimerkiksi…».",
    late: "Усе, що просили, є, але перечитати часу не лишилося. Наступного разу залиш на це дві-три хвилини.",
    check: "Усе, що просили, є, і лишилося багато часу. Віддай його перевірці: закінчення слів, зв'язок між реченнями.",
    good: timed ? "Усе, що просили, є, і часу вистачило." : "Усе, що просили, є. Наступного разу спробуй із відліком.",
  };
  return <><h2>Що взяти з собою</h2><p data-testid="timed-advice"><UkWithFi text={what === "reread" && !timed ? UK.reread.replace(", хоча час іще був", "") : UK[what]} /></p></>;
}
/** A possible answer; a spoken one can be heard. */
function Model({ task, spoken }: { task: TimedTask; spoken: boolean }) {
  return <>{spoken && <TaskAudio context="learn-after" src={timedAnswerAudio(task).src} label={`Можлива відповідь: ${task.title_uk}`} hint="Текст відповіді — нижче." />}<OwnText fi={task.model_fi} /></>;
}
/** All the help at once (DEC-08): what was asked, useful words, a possible answer. */
function Help({ task, spoken, missing }: { task: TimedTask; spoken: boolean; missing: readonly number[] }) {
  return (<>
    <h2>Що просили</h2>
    <ul className="skill-lines">{taskPoints(task).map((p, i) => <li key={p.fi}><strong>{cap(p.uk)}</strong>{missing.includes(i) && <span className="muted"> · бракує</span>}<p lang="fi">{p.fi}</p></li>)}</ul>
    <h2>Слова, які тут пригодяться</h2>
    <ul className="skill-lines">{task.words.map(w => <li key={w.fi}><strong lang="fi">{w.fi}</strong> — {w.uk}</li>)}</ul>
    <details className="why"><summary>{spoken ? "Можлива відповідь" : "Можливий текст"}</summary><Model task={task} spoken={spoken} />{spoken && <p className="muted">{voicesOfFolder("timed-answers", VOICE_UK)}</p>}</details>
  </>);
}

/** «На час»: the trainings of both skills, or one of them open. */
export function TimedScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: TimedSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: TimedSet; mode: TimedMode | null } | null>(() => {
    const set = timedSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `timed:${open.set.id}` : "list");
  const drafts = timedDrafts.read();
  const unfinished = new Set(timedSets.filter(s => restoreTimedDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: TimedSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = timedSets.filter(s => s.skill === open.set.skill && s.id !== open.set.id && rank(s) < 3).sort((a, b) => rank(a) - rank(b))[0] ?? null;
    return open.mode
      ? <TimedRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <TimedReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: TimedSet) => {
    const st = statusOf(s);
    return unfinished.has(s.id) ? "незавершене — продовжиться з того самого місця" : st.state === "new" ? "ще не пройдено" : st.state === "due" ? "сьогодні: нове завдання"
      : st.state === "waiting" ? `нове завдання — ${whenUk(st.opens, today)} · перечитати` : "пройдено · перечитати";
  };
  return (
    <section className="panel" aria-labelledby="timed-list-title">
      <Eyebrow accent="writing">Підготовка до YKI · тренування</Eyebrow>
      <h1 id="timed-list-title">На час</h1>
      <p>Одне коротке тренування: завдання, годинник і твоя відповідь. Коли час вийде, побачиш, що встигаєш, а що ні, і доповниш відповідь уже без відліку, з усіма підказками.</p>
      <TrustNote many of={timedSets}>Відповідь ніхто не оцінює: ти сам(а) позначаєш, що в ній є.</TrustNote>
      {GROUPS.map(g => (
        <div key={g.id}>
          <h2 id={`timed-${g.id}`}>{g.title_uk}</h2>
          <ul className="choices" aria-labelledby={`timed-${g.id}`}>
            {timedSets.filter(s => s.skill === g.id).sort((a, b) => rank(a) - rank(b)).map(s => (
              <li key={s.id}><button type="button" className="choice" data-opens={`timed:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
                <span>{s.title_uk}</span>
                <span className="choice-uk">{s.skill === "writing" ? KIND_UK[s.run.tasks[0]!.kind] : placeUk(s)}</span>
                <small>{s.skill === "writing" ? rowLabel(s.id) : `${genresUk(s.run.tasks.map(t => t.id))} · ${s.level}`} · {note(s)}</small>
              </button></li>
            ))}
          </ul>
        </div>
      ))}
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its two rounds and after them; the second round only once it was done. */
function TimedReread({ set, state, onExit, exitLabel = "До списку" }: { set: TimedSet; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null), spoken = set.skill === "speaking";
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = timedOutcomes(set.id, state.attempts);
  const part = (mode: TimedMode, r: ResultShown | null) => { const { tasks } = timedRound(set, mode); return <>
    {r && <Result r={r} set={set} tasks={tasks} />}
    {tasks.map(t => <div key={t.id}><h3>{taskName(t)}</h3><TaskText task={t} /><Model task={t} spoken={spoken} /></div>)}
  </>; };
  return (
    <section className="panel" aria-labelledby="timed-read-title">
      <p className="eyebrow">Підготовка до YKI · на час</p>
      <h1 id="timed-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Нове завдання — {whenUk(status.opens, localDate())}. Його тут не показано.</p>}
      <h2>Перше тренування</h2>{part("discover", o.run)}
      {checkSeen(status) && <><h2>Через тиждень</h2>{part("check", o.check)}</>}
      {spoken && <p className="muted">{voicesOfFolder("timed-answers", VOICE_UK)}</p>}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** One of the four spoken answers: time to think, then time to speak. With the clock each part ends by itself and the next task follows. */
function TimedTurn({ task, pace, own, turn, onDone, onClockOff }: { task: TimedTask; /** Null: no clock. */ pace: number | null; own: ReturnType<typeof useCallTakes>; turn: number; onDone: (said: boolean, seconds: number, clock: TimedClock) => void; onClockOff: () => void }) {
  const [stage, setStage] = useState<"prep" | "speaking">("prep"), [left, setLeft] = useState<number | null>(null);
  const began = useRef(0), line = useRef<HTMLParagraphElement>(null), over = useRef(false);
  useEffect(() => {
    if (pace === null) { setLeft(null); return; }
    const w = timedWindow(task.kind, pace), seconds = stage === "prep" ? w.prep : w.answer, until = Date.now() + seconds * 1000;
    setLeft(seconds);
    const id = window.setInterval(() => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 250);
    return () => window.clearInterval(id);
  }, [stage, pace]);
  useEffect(() => { if (left !== 0) return; if (stage === "prep") speak(); else done(true, "up"); }, [left]);
  function speak() { setLeft(null); setStage("speaking"); began.current = Date.now(); own.begin(turn); line.current?.focus({ preventScroll: true }); }
  function done(said: boolean, clock: "on" | "up") {
    if (over.current) return;                                             // the clock and a press at the same moment end it once
    over.current = true; own.end();
    onDone(said, said ? Math.max(1, Math.round((Date.now() - began.current) / 1000)) : 0, pace === null ? "off" : clock);
  }
  return (<>
    <TaskText task={task} />
    {own.mic === "denied" && <p className="feedback warn" role="alert">Мікрофон недоступний або доступ не дозволено. Відповідай уголос без запису.</p>}
    <p role="status" ref={line} tabIndex={-1} className="call-now" data-line={stage === "speaking" ? "mine" : "partner"} data-testid="timed-now">
      {stage === "prep" ? "Підготовка: подумай, що скажеш" : own.recording ? "Говори. Іде запис" : "Говори вголос"}
      {left !== null && <span className="call-left" aria-hidden="true" data-testid="timed-left">{left} с</span>}</p>
    <div className="actions">
      {stage === "prep" ? <button type="button" className="btn" onClick={speak}>Говорити зараз</button> : <button type="button" className="btn" onClick={() => done(true, "on")}><Icon name="stop" /> Готово</button>}
      {stage === "prep" && <button type="button" className="btn secondary" onClick={() => done(false, "on")}>Пропустити</button>}
      {pace !== null && <button type="button" className="btn secondary" onClick={() => { line.current?.focus({ preventScroll: true }); onClockOff(); }}>Прибрати відлік</button>}
    </div>
  </>);
}
/** «є / немає» for the points of one spoken answer. */
function Marks({ id, task, rows, at, onMark, open }: { id: string; task: TimedTask; rows: readonly number[]; at: readonly (number | null)[]; onMark: (i: number, v: number) => void; /** Points without a mark, once «Далі» was pressed. */ open: boolean }) {
  return (
    <div className="own-rows">
      {rows.map(i => { const p = taskPoints(task)[i]!; return (
        <div key={i} className="own-row" role="radiogroup" aria-labelledby={`${id}-${i}`}>
          <span id={`${id}-${i}`}><strong>{cap(p.uk)}</strong>{open && (at[i] ?? null) === null && <span className="twice-missing"> Познач.</span>}</span>
          <span className="own-pair">{([[0, "Є"], [-1, "Немає"]] as const).map(([v, name]) => <label key={name} className="radio"><input type="radio" id={`${id}-${i}-${v === 0 ? "yes" : "no"}`} name={`${id}-${i}`} checked={at[i] === v} onChange={() => onMark(i, v)} /> <span>{name}</span></label>)}</span>
        </div>); })}
    </div>
  );
}
function Own({ take, label }: { take: Take | undefined; label: string }) {
  return take ? <audio controls preload="none" src={take.url} aria-label={label} /> : <p className="muted">Запису немає. Пригадай, що було сказано.</p>;
}

export function TimedRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: TimedSet; mode: TimedMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving, spoken = set.skill === "speaking", check = mode === "check", { tasks } = timedRound(set, mode);
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreTimedDraft(timedDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [before] = useState(() => (learner && check ? timedOutcomes(set.id, saving!.snapshot.state.attempts).run : null));
  const [session, setSession] = useState<TimedSession>(() => kept?.session ?? createTimed(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<TimedEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<TimedInput>(() => kept?.draft.input ?? emptyTimedInput(timedRound(set, mode)));
  const [pick, setPick] = useState<number | null>(null);                     // the sentence chosen for one point, before «Далі»
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const [consent, setConsent] = useState(false), [going, setGoing] = useState(false), [asking, setAsking] = useState(false), [open, setOpen] = useState(false);
  const [repeating, setRepeating] = useState(false);                          // the one answer is being said again right now
  const own = useCallTakes(TAKE_MAX_MS), busy = useRef(false), alive = useRef(true), heading = useRef<HTMLHeadingElement>(null), waiting = useRef<TimedEvent | null>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const { phase } = session, turn = session.first.length, left = phase === "work" && !spoken ? timedLeft(session.time, input) : null;
  const text = session.first[0]?.text ?? "", repeat = input.again ?? (session.look ? timedToRepeat(session) : 0), task = tasks[phase === "work" && spoken ? Math.min(turn, tasks.length - 1) : session.fixed?.task ?? (spoken ? repeat : 0)]!;
  const points = taskPoints(task), missing = session.look ? timedMissing(session, session.fixed?.task ?? repeat) : [];
  // Writing: the points still to be shown in the text — all of them, then only the ones that were missing.
  const asked = phase === "again" ? missing : points.map((_, i) => i), at = input.at[spoken ? session.fixed?.task ?? 0 : 0]!, step = spoken ? 0 : asked.findIndex(i => at[i] === null), shown = phase === "again" ? session.fixed!.text : text;
  useLayoutEffect(() => { startStep(heading.current); }, [phase, turn, going, phase === "look" || phase === "again" ? step : 0]);
  useEarlyCheck(!spoken && turn > 0 ? text : null, !spoken && input.text !== "");
  useEarlierReady(!spoken && input.text !== "");
  // The time of a text runs only while the page is looked at.
  useEffect(() => {
    if (phase !== "work" || spoken) return;
    const tick = window.setInterval(() => { if (document.visibilityState === "visible") setInput(x => ({ ...x, seconds: Math.min(x.seconds + 1, 9999) })); }, 1000);
    return () => window.clearInterval(tick);
  }, [phase]);
  useEffect(() => { if (left === 0) hand("up"); }, [left]);
  const fifths = Math.floor(input.seconds / 5);                             // the time is kept every five seconds, a letter at once
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = timedDraft(set, mode, reviews, events, input);
      if (d) timedDrafts.write(set.id, d); else timedDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене тренування: після перезавантаження воно почнеться заново."); }
  }, [events, input.text, input.at, input.again, input.clock, fifths]);

  /** One step or several at once; the last step of a learner's run is saved first and shown only after an exact readback. */
  function act(...evs: TimedEvent[]) {
    const next = evs.reduce((s, e) => advanceTimed(s, set, e), session);
    if (next.phase === "done" && learner) { waiting.current = evs[0]!; void save(next, evs); return; }
    setError(null); setPick(null); setOpen(false); setSession(next); setEvents(e => [...e, ...evs]);
    if (next.phase === "look" || next.phase === "fix" || next.phase === "again") setInput(x => ({ ...x, clock: false, at: emptyTimedInput(timedRound(set, mode)).at, text: next.phase === "fix" ? next.first[0]!.text : x.text }));
  }
  async function save(done: TimedSession, evs: TimedEvent[]) {
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeTimed(snapshot.state, done, set, new Date());
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next)) throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(e => [...e, ...evs]); setSaveState("saved"); waiting.current = null;
      try { timedDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle"); setError(`Не збережено (${code(err)}). ${spoken ? "Твої позначки залишилися" : "Твій текст залишився"} на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const submit = (go: () => string | void) => (e: FormEvent) => { e.preventDefault(); const problem = go(); if (problem) setError(problem); };
  const mark = (k: number, i: number, v: number) => setInput(x => ({ ...x, at: x.at.map((r, n) => n === k ? r.map((y, m) => m === i ? v : y) : r) }));

  /* ---------- writing ---------- */
  /** The first text goes as it stands; an empty page the clock took has nothing to be looked at. */
  function hand(clock: "on" | "up") {
    if (phase !== "work" || spoken) return;
    const ev: TimedEvent = { type: "TEXT", text: input.text, seconds: input.seconds, clock: left === null ? "off" : clock };
    if (input.text.trim()) act(ev); else act(ev, { type: "LOOK", at: [points.map(() => -1)] });
  }
  const submitText = submit(() => { if (!input.text.trim()) return "Спершу напиши текст."; hand("on"); });
  const submitPick = submit(() => {
    if (pick === null) return "Познач речення або «У тексті цього немає».";
    const row = at.map((x, i) => i === asked[step] ? pick : x);
    if (step === asked.length - 1) act(phase === "look" ? { type: "LOOK", at: [row as number[]] } : { type: "AGAIN", at: row.map((x, i) => missing.includes(i) ? x : null) });
    else { mark(0, asked[step]!, pick); setPick(null); setError(null); }
  });
  const submitFix = submit(() => { act(!input.text.trim() || input.text.trim() === text ? { type: "SKIP" } : { type: "FIX", task: 0, text: input.text }); });

  /* ---------- speaking ---------- */
  /** The microphone is asked for before the time runs, and only after the consent tick. */
  async function run(ev?: TimedEvent) {
    if (asking) return;
    setAsking(true);
    if (consent && own.mic !== "on") await own.open();
    if (!alive.current) return;
    setAsking(false); if (ev) { act(ev); setInput(x => ({ ...x, clock: (ev as { time?: number | null }).time != null })); } setGoing(true);
  }
  function said(ok: boolean, seconds: number, clock: TimedClock) {
    if (turn === tasks.length - 1) { own.close(); setGoing(false); }
    act({ type: "TURN", said: ok, seconds, clock });
  }
  const firstOpen = () => tasks.flatMap((t, k) => session.first[k]!.aloud ? taskPoints(t).flatMap((_, i) => input.at[k]![i] === null ? [`ct-${k}-${i}-yes`] : []) : [])[0];
  const submitMarks = submit(() => {
    const empty = firstOpen();
    if (empty) { setOpen(true); document.getElementById(empty)?.focus(); return "Познач кожен пункт: є чи немає."; }
    act({ type: "LOOK", at: tasks.map((t, k) => taskPoints(t).map((_, i) => session.first[k]!.aloud ? input.at[k]![i]! : -1)) });
  });
  const submitAgain = submit(() => {
    const empty = missing.find(i => at[i] === null);
    if (empty !== undefined) { setOpen(true); document.getElementById(`ct-again-${empty}-yes`)?.focus(); return "Познач кожен пункт: є чи немає."; }
    act({ type: "AGAIN", at: at.map((x, i) => missing.includes(i) ? x : null) });
  });
  const consentBox = own.supported && <label className="radio"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> <span>{OWN_TAKE_CONSENT_UK}</span></label>;

  const problem = error && <p className="feedback error" role="alert">{error}</p>, saveLabel = (label: string) => saveState === "saving" ? "Зберігаю…" : label;
  const field = (label: string) => (<>
    <label className="field" htmlFor="ct-text">{label}</label>
    <textarea id="ct-text" className="answer" lang="fi" rows={10} maxLength={4000} spellCheck={false} value={input.text} onChange={e => setInput(x => ({ ...x, text: e.target.value }))} />
    <FinnishLetters target="ct-text" />
    <p className="muted">Слів: {wordsIn(input.text)}. Просять щонайменше {TIMED_MIN_WORDS[set.kind as "friend"]}.</p>
  </>);
  const title: Record<TimedSession["phase"], ReactNode> = {
    start: spoken ? "Чотири відповіді поспіль" : KIND_UK[task.kind], work: spoken ? going ? `Завдання ${turn + 1} з ${tasks.length}` : "Говоріння зупинено" : "Пиши",
    look: spoken ? "Що є у твоїх відповідях?" : `Покажи у своєму тексті: ${step + 1} з ${asked.length}`, fix: spoken ? "Одна відповідь ще раз, без відліку" : "Тепер без відліку",
    again: spoken ? "Що додалося?" : `Покажи нове: ${step + 1} з ${asked.length}`, done: "Готово" };
  const choice = (time: number | null, name: string, about: string) => (
    <li key={String(time)}><button type="button" className="choice" data-time={time ?? 0} disabled={asking} onClick={() => { const ev: TimedEvent = { type: "START", time }; if (spoken) void run(ev); else { act(ev); setInput(x => ({ ...x, clock: time !== null, seconds: 0 })); } }}><span>{name}</span><small>{about}</small></button></li>);
  const [quick, calm] = timedChoices(set), result = session.look ? timedResult(session) : null;

  return (
    <section className="panel timed" data-accent={set.skill} aria-labelledby="timed-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">Підготовка до YKI · {check ? "перевірка через тиждень" : "на час"}</p>
      <h1 id="timed-title" ref={heading} tabIndex={-1}>{title[phase]}</h1>
      {!spoken && <TaskKind id={set.id} answered={phase === "done"} />}
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене тренування відновлено з цього пристрою — з того самого місця.{spoken ? " Записів голосу застосунок не зберігає." : " Поки його не було на екрані, час не йшов."}</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {phase === "start" && (<>
        {spoken ? <p>Розповідь, дві ситуації й думка. Після кожного завдання є час подумати й час говорити, далі одразу йде наступне. Екран веде сам, натискати нічого не треба.</p>
          : <p>Завдання з'явиться, коли почнеться час: прочитати його теж треба встигнути. Просять щонайменше {TIMED_MIN_WORDS[set.kind as "friend"]} слів.</p>}
        {spoken && consentBox}
        {before && <p className="muted">Минулого разу: {before.points.first} з {before.points.of} {before.time > 0 ? "за відведений час" : "без відліку"}.</p>}
        <h2 id="timed-time">Скільки часу взяти?</h2>
        <ul className="choices" aria-labelledby="timed-time">
          {spoken ? <>
            {choice(quick!, "Як у тренувальному тесті", `близько ${timedRoundMinutes(quick!)} хвилин на все`)}
            {choice(calm!, "У півтора раза більше", `близько ${timedRoundMinutes(calm!)} хвилин на все`)}
          </> : <>
            {choice(quick!, `${quick} хвилин`, "швидше, ніж у тренувальному тесті")}
            {choice(calm!, `${calm} хвилин`, "приблизно темп тренувального тесту: там 60 хвилин на три тексти")}
          </>}
          {choice(null, "Без відліку", "на перший раз або коли годинник заважає")}
        </ul>
        <p className="muted">Це тренування. Тренувальний тест — безкоштовний тест на сторінках іспиту; чи буде на самому іспиті так само, не оголошено. Відлік можна прибрати будь-коли.</p>
      </>)}

      {phase === "work" && !spoken && (
        <form onSubmit={submitText} noValidate>
          {left !== null && <div className="timed-bar">
            <p className="pack-clock" role="timer"><span>Ще </span><span data-testid="timed-left" className={left <= 60 ? "pack-last" : undefined}>{leftUk(left)}</span></p>
            <button type="button" className="btn secondary" onClick={() => { setInput(x => ({ ...x, clock: false })); heading.current?.focus({ preventScroll: true }); }}>Прибрати відлік</button>
          </div>}
          <p className="visually-hidden" role="status">{left === null ? "" : left <= 60 ? "Лишилася одна хвилина." : left <= 300 ? "Лишилося п'ять хвилин." : ""}</p>
          <TaskText task={task} />
          {field("Твій текст фінською")}
          {problem}
          <div className="actions"><button type="submit" className="btn">Готово</button></div>
        </form>
      )}
      {phase === "work" && spoken && (going
        ? <TimedTurn key={turn} task={task} pace={input.clock ? session.time : null} own={own} turn={turn} onDone={said} onClockOff={() => setInput(x => ({ ...x, clock: false }))} />
        : <>
          <p>Лишилося завдань: {tasks.length - turn}. Поточне почнеться від початку.</p>
          {consentBox}
          <div className="actions"><button type="button" className="btn" disabled={asking} onClick={() => void run()}>Продовжити</button></div>
        </>)}

      {(phase === "look" || phase === "again") && !spoken && step >= 0 && (
        <form onSubmit={submitPick} noValidate>
          {phase === "look" && session.first[0]!.up && step === 0 && <p className="feedback" role="status">Час вийшов. Текст збережено таким, як був.</p>}
          <fieldset className="choices-set"><legend>Просили: {points[asked[step]!]!.uk}. Яке твоє речення це робить?</legend>
            {ownSentences(shown).map((s, i) => <label key={i} className="radio"><input type="radio" name="ct-at" checked={pick === i} onChange={() => setPick(i)} /> <span lang="fi">{s}</span></label>)}
            <label className="radio"><input type="radio" name="ct-at" checked={pick === -1} onChange={() => setPick(-1)} /> <span>У тексті цього немає</span></label>
          </fieldset>
          <TaskAgain task={task} />
          {problem}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveLabel("Далі")}</button></div>
        </form>
      )}
      {phase === "look" && spoken && (
        <form onSubmit={submitMarks} noValidate>
          <p>{Object.keys(own.takes).length > 0 ? "Послухай себе й познач, що з потрібного сказано." : "Пригадай свої відповіді й познач, що з потрібного сказано."}</p>
          {tasks.map((t, k) => { const a = session.first[k]!; return (
            <div key={t.id} className="timed-look">
              <h2>{taskName(t)}</h2>
              {a.aloud ? <>
                <Own take={own.takes[k]} label={`Твоя відповідь: ${t.title_uk}`} />
                {session.time !== null && <p className="muted">{durationUk(a.seconds)} з {timedWindow(t.kind, session.time).answer}{a.up ? "; відповідь зупинив відлік" : ""}</p>}
                <Marks id={`ct-${k}`} task={t} rows={taskPoints(t).map((_, i) => i)} at={input.at[k]!} onMark={(i, v) => mark(k, i, v)} open={open} />
              </> : <p>Без відповіді.</p>}
              <TaskAgain task={t} />
            </div>); })}
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі</button></div>
        </form>
      )}

      {phase === "fix" && !spoken && (<>
        {session.first[0]!.up && !text && <p className="feedback" role="status">Час вийшов, а текст лишився порожнім. Напиши його тепер спокійно.</p>}
        <p>{missing.length > 0 ? "Допиши, чого бракує, і зміни, що хочеш." : "Усе, що просили, є. Перечитай і зміни, що хочеш."} Перший текст збережеться таким, як був.</p>
        <TaskAgain task={task} />
        <Help task={task} spoken={false} missing={missing} />
        {text && <OwnTextCues draft={text} kind={set.kind === "office" ? "formal" : set.kind === "opinion" ? "opinion" : "message"} now={input.text} />}
        <form onSubmit={submitFix} noValidate>
          {field("Твій текст")}
          {problem}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveLabel(missing.length > 0 && input.text.trim() && input.text.trim() !== text ? "Далі: показати нове" : "Зберегти й завершити")}</button></div>
        </form>
      </>)}
      {phase === "fix" && spoken && (<>
        <p>{missing.length > 0 ? "Тут бракувало найбільше. Скажи цю відповідь ще раз, уже з підказками." : "Скажи одну з відповідей ще раз: додай причину, приклад або подробицю."}</p>
        {!repeating && <fieldset className="choices-set"><legend>Яку відповідь повторити</legend>
          {tasks.map((t, k) => { const n = timedMissing(session, k).length; return <label key={t.id} className="radio"><input type="radio" name="ct-which" checked={repeat === k} onChange={() => setInput(x => ({ ...x, again: k }))} /> <span>{taskName(t)}{n > 0 && <span className="muted"> · бракує: {n}</span>}</span></label>; })}
        </fieldset>}
        <TaskAgain key={`${task.id}-task`} task={task} />
        <Help key={task.id} task={task} spoken missing={missing} />
        {!repeating && consentBox}
        {problem}
        {waiting.current?.type === "FIX" && error
          ? <div className="actions"><button type="button" className="btn" onClick={() => act(waiting.current!)}>Зберегти ще раз</button></div>
          : <SpeakTurn own={own} turn={AGAIN} timed={false} consent={consent} start="Сказати ще раз" onRun={setRepeating} onSaid={() => act({ type: "FIX", task: repeat, aloud: true })}
              aside={<button type="button" className="btn secondary" disabled={saveState === "saving"} onClick={() => act({ type: "SKIP" })}>{saveLabel("Завершити без повтору")}</button>} />}
      </>)}
      {phase === "again" && spoken && (
        <form onSubmit={submitAgain} noValidate>
          <Own take={own.takes[AGAIN]} label="Твоя відповідь ще раз" />
          <Marks id="ct-again" task={task} rows={missing} at={at} onMark={(i, v) => mark(session.fixed!.task, i, v)} open={open} />
          {problem}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveLabel("Зберегти й завершити")}</button></div>
        </form>
      )}

      {phase === "done" && result && (<>
        <div className="feedback" role="status" data-testid="timed-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : spoken ? "Збережено, що тренування виконано вголос. Самого голосу не збережено." : "Збережено на цьому пристрої."}</p>
          <Result r={result} set={set} tasks={tasks} />
          {before && <p>Минулого разу: {before.points.first} з {before.points.of}. Завдання були різні, тож це орієнтир, а не оцінка.</p>}
          {learner && !check && savedDue && <p>Нове завдання такого виду — {whenUk(savedDue, localDate())}.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
        </div>
        <Advice what={timedAdvice(session, set)} set={set} timed={session.time !== null} />
        {!spoken && <><h2>Твій текст</h2>{session.fixed ? <OwnText fi={session.fixed.text} /> : text && <OwnText fi={text} />}{session.fixed && text && <details className="why"><summary>Перший текст</summary><OwnText fi={text} /></details>}</>}
        {spoken && session.fixed && own.takes[AGAIN] && <><h2>Послухай, що змінилося</h2>
          <h3>Перша відповідь</h3><Own take={own.takes[session.fixed.task]} label="Твоя перша відповідь" /><h3>Відповідь ще раз</h3><Own take={own.takes[AGAIN]} label="Твоя відповідь ще раз" />
          <OwnSpeechText id="timed" url={own.takes[AGAIN]!.url} /></>}
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступне тренування</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
      {phase !== "done" && !going && <div className="actions"><button type="button" className="btn secondary" onClick={onExit}>{exitLabel}</button></div>}
    </section>
  );
}
