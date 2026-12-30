import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { hearingSeconds, hearingStepAt, hearingSteps, instructionsDuring, pageAt, PART_BEGINS, partRemainingSeconds, partSizeFi, partStarted, playsUsed, RUN_LEAST_WORDS, RUN_ORDER, runPages, runsByItself, speakingWindows,
  voiceEvidenceOf, type ExamInstructions, type ExamItem, type ExamProfile, type ExamRules, type ExamSession, type ExamSkill, type HearingStep, type InstructionPart, type RecordingObservation, type RunPage } from "@hospodar/domain";
import { audioSecondsFor, audioUrlFor } from "../content/exam.ts";
import { hearingPartsFor } from "../content/examHearing.ts";
import { cueClip, partSaid } from "../content/examVoice.ts";
import type { ExamEvent } from "../exam/examMachine.ts";
import type { VoiceStore } from "../storage/voiceStore.ts";
import { SKILL_FI } from "../ui/MissionChrome.tsx";
import { recordingProblemUk, useRecordingProblem } from "../ui/recording.ts";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { AnswerField, ChoiceField } from "./ExamAnswer.tsx";
import { ExamTalk } from "./ExamTalk.tsx";
import { InstructionLines, useSpokenInstructions } from "./ExamSpoken.tsx";
import { mmss } from "./ExamVoice.tsx";
import { hush, sayClips, voiceLoudness } from "../exam/voiceGuide.ts";
import { ATTEMPT_COLOURS, ATTEMPT_TEXTS, leaveAttemptView, readAttemptView, showAttemptView, type AttemptColours, type AttemptText } from "../exam/attemptView.ts";

/**
 * «Як на іспиті» (EXAM-PILLAR-01/03/04, YKI-FID-02, TZ-EXAM-07/08/11): a simulation that runs like the test day. What it
 * follows and what is only this simulator's own rule stands in domain/examRun.ts and research/yki/28 and 29.
 *
 *  - Every part waits for «Aloita osa»: its clock starts there, and the screen before it is the break.
 *  - Reading, listening and writing: one page per text, recording or task with all its questions; back and forth until
 *    the part is closed. The time left can be hidden.
 *  - A recording is started by the learner, once. It then runs through both hearings and the pauses for answering; it can
 *    be stopped, never wound back.
 *  - A voice reads the instructions before a part when asked, and in listening and speaking says what to do now, as in the
 *    practice tests; «Asetukset» puts it off. Every sentence stands on the screen, and a pause starts after its sentence.
 *  - Speaking runs by itself from the first task to the last: no way back, no way to say it again.
 *  - Nothing here gives a hint, a key or a comment; the attempt itself, its storage and its results are the same as before.
 */
type Send = (e: ExamEvent) => void;
export function ExamRun({ items, session, revision, saving, ready, dirty, rules, profile, instructions, voiceStore, send, observe, onTalking, onHome, resumed, changed, rulesList, children }: {
  items: ExamItem[]; session: ExamSession; revision: number;
  /** A step is being saved: nothing may be answered. */ saving: boolean;
  /** At rest: the next step may be saved. */ ready: boolean; dirty: boolean;
  rules: ExamRules; profile: ExamProfile | null; instructions: ExamInstructions; voiceStore: VoiceStore; send: Send;
  observe: (sourceId: string, state: RecordingObservation) => void; onTalking: (on: boolean) => void; onHome: () => void; resumed: boolean; /** The notice of an attempt that goes on after a break. */ changed: ReactNode;
  /** The rules of this attempt, each with where it comes from. */ rulesList: ReactNode;
  /** Notices about saving and the closed lists every attempt has. */ children: ReactNode;
}) {
  const pages = useMemo(() => runPages(items), [items]);
  const page = pageAt(pages, session.index), skill = page.skill;
  const parts = RUN_ORDER.filter(k => pages.some(p => p.skill === k));
  const at = parts.indexOf(skill as typeof parts[number]), lastPart = at === parts.length - 1;
  const started = partStarted(session, skill);
  const left = partRemainingSeconds(session, skill, rules.partMinutes[skill], new Date());
  const [closing, setClosing] = useState(false), [byItself, setByItself] = useState(false), [clockOff, setClockOff] = useState(false), [options, setOptions] = useState(false);
  // The look chosen inside an attempt holds while the attempt is on the screen, and the app's own comes back after it.
  useEffect(() => { showAttemptView(readAttemptView(), false); return leaveAttemptView; }, []);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null), hearings = useRef<Record<string, HearingPlace>>({});
  const top = useRef<HTMLHeadingElement>(null);
  const go = (index: number) => send({ type: "GOTO", index, now: Date.now() });
  const finish = () => { send({ type: "REQUEST_FINISH" }); send({ type: "CONFIRM_FINISH", now: Date.now() }); };
  const endPart = () => { setClosing(false); if (lastPart) finish(); else go(pages.find(p => p.skill === parts[at + 1])!.first); };
  // A new page or part starts at its heading. While a part runs by itself the learner stays where the hands are.
  const place = `${skill}:${started}:${page.first}`, came = useRef<string | null>(null);
  useEffect(() => {
    const before = came.current; came.current = place;
    setClosing(false);
    window.scrollTo(0, 0);
    if (before !== null && started && runsByItself(skill)) return;         // there the line «what happens now» has the focus
    top.current?.focus({ preventScroll: true });
  }, [place]);                                                             // eslint-disable-line react-hooks/exhaustive-deps
  const running = (on: boolean) => { setByItself(on); onTalking(on); };

  const part = instructions.parts.find(p => p.skill === skill)!;
  const ended = at > 0 ? parts[at - 1]! : null;
  const ranOut = ended && partRemainingSeconds(session, ended, rules.partMinutes[ended], new Date()) === 0;
  const intro = (
    <div data-testid="run-intro">
      {ended && <p lang="fi">Osa {SKILL_FI[ended]} on päättynyt{ranOut ? ", koska aika loppui" : ""}. Siihen ei voi enää palata. Voit pitää nyt tauon.</p>}
      <PartInstructions key={skill} part={part} begins={runsByItself(skill) ? PART_BEGINS.itself : rules.partMinutes[skill] ? PART_BEGINS.clock : null} />
    </div>
  );
  const over = (
    <div className="exam-notice" data-testid="run-over">
      <p lang="fi">{lastPart ? "Koe on päättynyt." : `Seuraavaksi: ${SKILL_FI[parts[at + 1]!]}.`}</p>
      <div className="actions"><button type="button" className="btn" disabled={!ready} onClick={endPart}>{lastPart ? "Näytä tulokset" : "Jatka"}</button></div>
    </div>
  );
  return (
    <section className="panel exam exam-run" aria-labelledby="ex-item" translate="no" data-exam-attempt data-skill={skill} lang="fi">
      <div className="run-top">
        <div className="exam-bar">
          <span className="pill">Harjoituskoe · epävirallinen</span>
          <span>Osa {at + 1} / {parts.length}</span>
          {left !== null && <span className="run-time">
            {!clockOff && <strong className="run-clock" aria-live="off" data-testid="part-time">Aikaa jäljellä {mmss(left)}</strong>}
            <button type="button" className="run-clock-switch" aria-pressed={clockOff} data-testid="part-time-switch" onClick={() => setClockOff(x => !x)}>{clockOff ? "Näytä aika" : "Piilota aika"}</button>
          </span>}
          <button type="button" className="run-clock-switch" aria-expanded={options} aria-controls="run-options" data-testid="attempt-options-switch" onClick={() => setOptions(x => !x)}>Asetukset</button>
        </div>
        <div ref={setSlot} />
      </div>
      <h1 id="ex-item" ref={top} tabIndex={-1} lang="fi">{SKILL_FI[skill]}</h1>
      {options && <AttemptOptions />}
      {resumed && changed}
      {skill === "speaking" ? (
        <ExamTalk key="speaking" turns={items.filter(i => i.skill === "speaking")} item={page.items[0]!} session={session} revision={revision} voiceStore={voiceStore}
          windows={speakingWindows(profile, page.items[0]!)} send={send} ready={ready} onTalking={running} onNext={() => go(session.index + 1)}
          run={{ started, onBegin: () => send({ type: "PART_START", now: Date.now() }), intro, after: over,
            aside: <Questions page={page} session={session} rules={rules} disabled={saving} send={send} typed /> }} />
      ) : !started ? <>
        {intro}
        <div className="actions"><button type="button" className="btn" disabled={!ready} onClick={() => send({ type: "PART_START", now: Date.now() })}>Aloita osa</button></div>
      </> : <>
        <PageRow pages={pages.filter(p => p.skill === skill)} page={page} session={session} disabled={!ready} onGo={go} />
        {skill === "listening" && <>
          {page.items[0]!.heading && <h2>{page.items[0]!.heading}</h2>}
          <Hearing key={page.sourceId} page={page} from={page.first - pages.find(p => p.skill === skill)!.first + 1} session={session} rules={rules} ready={ready} send={send} observe={observe} places={hearings} slot={slot} />
        </>}
        <div className={`run-page${page.items[0]!.passage ? " with-text" : ""}`}>
          {page.items[0]!.passage && (
            <div className="run-text" tabIndex={0} role="region" aria-labelledby="run-heading">
              <h2 id="run-heading">{page.items[0]!.heading}</h2>
              <div className="exam-passage">{page.items[0]!.passage.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
            </div>
          )}
          <Questions key={page.sourceId} page={page} session={session} rules={rules} disabled={saving} send={send} from={page.first - pages.find(p => p.skill === skill)!.first + 1} />
        </div>
        {closing ? <EndPart pages={pages.filter(p => p.skill === skill)} session={session} last={lastPart} disabled={!ready} onGo={i => { setClosing(false); if (i !== session.index) go(i); }} onEnd={endPart} onStay={() => setClosing(false)} />
          : <div className="actions">
            <button type="button" className="btn secondary" disabled={!ready || page.n === 1} onClick={() => go(pages[pages.indexOf(page) - 1]!.first)}>Edellinen</button>
            {page.n < page.of ? <button type="button" className="btn" disabled={!ready} onClick={() => go(pages[pages.indexOf(page) + 1]!.first)}>Seuraava</button>
              : <button type="button" className="btn" disabled={!ready} onClick={() => setClosing(true)}>Lopeta osa</button>}
          </div>}
      </>}
      {children}
      {started && <details className="exam-rules" data-testid="exam-instructions-again"><summary>Ohjeet</summary>
        <InstructionLines lines={instructionsDuring(instructions, skill)} /></details>}
      {!byItself && rulesList}
      {!byItself && <div className="actions"><button type="button" className="btn secondary" disabled={saving || dirty} onClick={onHome}>Keskeytä ja jatka myöhemmin</button></div>}
    </section>
  );
}

/** What the learner reads, and may hear, before a part: its size, how it works and what starts it. */
function PartInstructions({ part, begins }: { part: InstructionPart; begins: string | null }) {
  const { now, control } = useSpokenInstructions(partSaid(part, begins));
  return (<>
    <p className="muted" lang="fi">{partSizeFi(part)}</p>
    {control}
    <InstructionLines lines={part.lines} now={now} />
    {begins && <p lang="fi">{begins}</p>}
  </>);
}

const answered = (session: ExamSession, i: ExamItem) => !!(session.answers[i.id] ?? "").trim() || !!voiceEvidenceOf(session, i.id);
const pageName = (skill: ExamSkill) => skill === "reading" ? "Teksti" : skill === "listening" ? "Äänite" : "Tehtävä";

/**
 * The size of the text and the colours, set from inside the attempt as in the practice tests of the Finnish National Agency
 * for Education (exam/attemptView.ts). Nothing here touches the tasks, the time or the answers.
 */
function AttemptOptions() {
  const [view, setView] = useState(readAttemptView);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.focus({ preventScroll: false }); }, []);
  const put = (next: typeof view) => { setView(next); showAttemptView(next); };
  return (
    <div className="run-options" id="run-options" ref={box} tabIndex={-1} role="group" aria-label="Asetukset" data-testid="attempt-options">
      <div><label htmlFor="run-text">Tekstin koko</label>
      <select id="run-text" value={view.text} onChange={e => put({ ...view, text: e.target.value as AttemptText })}>{ATTEMPT_TEXTS.map(t => <option key={t.id} value={t.id}>{t.fi}</option>)}</select></div>
      <div><label htmlFor="run-colours">Värit</label>
      <select id="run-colours" value={view.colours} onChange={e => put({ ...view, colours: e.target.value as AttemptColours })}>{ATTEMPT_COLOURS.map(c => <option key={c.id} value={c.id}>{c.fi}</option>)}</select></div>
      <div><label htmlFor="run-voice">Ohjeiden ääni</label>
      <select id="run-voice" value={view.voice ? "on" : "off"} onChange={e => put({ ...view, voice: e.target.value === "on" })}><option value="on">Päällä</option><option value="off">Pois</option></select></div>
    </div>
  );
}

/** Which page is open and how much of each is answered: a plain row, the same for every part with a way back. */
function PageRow({ pages, page, session, disabled, onGo }: { pages: RunPage[]; page: RunPage; session: ExamSession; disabled: boolean; onGo: (index: number) => void }) {
  return (
    <nav className="run-pages" aria-label="Osan sivut">
      {pages.map(p => {
        const done = p.items.filter(i => answered(session, i)).length;
        return <button key={p.first} type="button" aria-current={p === page ? "page" : undefined} disabled={disabled && p !== page} onClick={() => { if (p !== page) onGo(p.first); }}>
          {pageName(p.skill)} {p.n}<small>{p.items.length > 1 ? `${done} / ${p.items.length}` : done ? "vastattu" : "tyhjä"}</small></button>;
      })}
    </nav>
  );
}

/** All questions of one page, numbered through the part; the answers go to the attempt as they are given. */
function Questions({ page, session, rules, disabled, send, from = 1, typed = false }: { page: RunPage; session: ExamSession; rules: ExamRules; disabled: boolean; send: Send; from?: number;
  /** A spoken task answered in writing, because nothing can be recorded here. */ typed?: boolean }) {
  return (
    <div className="run-questions">
      {page.items.map((item, i) => {
        const answer = session.answers[item.id] ?? "";
        const set = (value: string) => {
          send({ type: "ANSWER", itemId: item.id, value, now: Date.now() });
          if (item.options) send({ type: "AUTOSAVE" });                    // one tap, not typing: kept at once
        };
        if (item.options) return <ChoiceField key={item.id} item={item} answer={answer} onAnswer={set} disabled={disabled} n={from + i} />;
        const own = item.skill === "writing" || typed;
        return (
          <div key={item.id} className="run-open">
            {!typed && item.skill === "writing" && <p className="exam-prompt">{item.prompt}</p>}
            {!typed && item.skill === "writing" && item.textKind && <p data-testid="least-words">Kirjoita vähintään {RUN_LEAST_WORDS[item.textKind]} sanaa.</p>}
            <AnswerField item={item} rows={item.skill === "reading" || item.skill === "listening" ? 2 : undefined} answer={answer} onAnswer={set} rules={rules} disabled={disabled} label={own ? "Vastauksesi" : `${from + i}. ${item.prompt}`}
              onComposeStart={() => send({ type: "COMPOSE_START", itemId: item.id })} onComposeEnd={value => send({ type: "COMPOSE_END", itemId: item.id, value, now: Date.now() })} />
          </div>
        );
      })}
    </div>
  );
}

/** Before a part closes for good: what is still empty, and the way there. */
function EndPart({ pages, session, last, disabled, onGo, onEnd, onStay }: { pages: RunPage[]; session: ExamSession; last: boolean; disabled: boolean; onGo: (index: number) => void; onEnd: () => void; onStay: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.focus(); }, []);
  const empty = pages.map(p => ({ p, n: p.items.filter(i => !answered(session, i)).length })).filter(x => x.n > 0);
  return (
    <div role="alertdialog" aria-labelledby="run-end" className="exam-notice" ref={box} tabIndex={-1} data-testid="run-end">
      <p id="run-end"><strong>Haluatko lopettaa tämän osan?</strong> Osaan ei voi palata.</p>
      {empty.length === 0 ? <p>Olet vastannut kaikkiin tehtäviin.</p> : <>
        <p>Vastaamatta:</p>
        <ul className="run-empty">{empty.map(({ p, n }) => <li key={p.first}>{pageName(p.skill)} {p.n}{p.items.length > 1 && `: ${n} ${n === 1 ? "tehtävä" : "tehtävää"}`}{" "}
          <button type="button" className="btn secondary" disabled={disabled} onClick={() => onGo(p.first)}>Siirry: {pageName(p.skill).toLowerCase()} {p.n}</button></li>)}</ul>
      </>}
      <div className="actions">
        <button type="button" className="btn" disabled={disabled} onClick={onEnd}>{last ? "Lopeta koe" : "Lopeta osa"}</button>
        <button type="button" className="btn secondary" onClick={onStay}>Jatka osaa</button>
      </div>
    </div>
  );
}

/** How loud the recordings of this attempt play: set once, kept from recording to recording while the page lives. */
let loudness = 1;
/** On iPhone and iPad a page cannot set the loudness (it reads back as 1): there the device's own buttons do it, and no slider is shown. */
function pageSetsLoudness(): boolean {
  const probe = document.createElement("audio");
  probe.volume = 0.5;
  return probe.volume === 0.5;
}

/**
 * One recording of the listening part, as in the official practice test (research/yki/29): the learner starts it, once.
 * It then runs by itself — time to read the questions, the whole recording, and the second hearing, in parts with the
 * answer time after each part where the recording can be cut honestly, else whole. It can be stopped and goes on from the
 * same place; it cannot be wound back or started again. The questions stay on the page all the time and can be answered
 * and changed until the part ends.
 *
 * A hearing counts when the recording really sounds; after a break in the attempt a hearing that was begun is used. A
 * recording that cannot play says so and takes no hearing. Leaving the page stops the recording; its place is kept while
 * the part is open.
 */
export interface HearingPlace { step: number; /** Seconds left of a pause, or the place in the recording. */ rest: number | null; done: boolean }
type Now = "new" | "run" | "stopped" | "problem" | "done";
const range = (a: number, b: number) => a === b ? `kysymys ${a}` : `kysymykset ${a}–${b}`;
function Hearing({ page, from, session, rules, ready, send, observe, places, slot }: {
  page: RunPage; /** The number of the page's first question in the part. */ from: number; session: ExamSession; rules: ExamRules; ready: boolean; send: Send;
  observe: (sourceId: string, state: RecordingObservation) => void; places: MutableRefObject<Record<string, HearingPlace>>; slot: HTMLElement | null;
}) {
  const id = page.sourceId, src = audioUrlFor(page.items[0]!.audioPath) ?? "";
  const parts = useMemo(() => hearingPartsFor(id, page.items.map(i => i.id)), [id, page]);
  const steps = useMemo(() => hearingSteps(page.items, parts), [page, parts]);
  const kept = useRef(places.current[id] ?? (at => at === 0 ? null : { step: at, rest: null, done: at >= steps.length })(hearingStepAt(steps, playsUsed(session, id)))).current;
  const audio = useRef<HTMLAudioElement>(null), status = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<Now>(kept ? kept.done ? "done" : "stopped" : "new"), [at, setAt] = useState(kept?.step ?? 0), [until, setUntil] = useState(0);
  const [queue, setQueue] = useState<ExamEvent[]>([]);
  const { problem, recheck } = useRecordingProblem(src || null);
  const rest = useRef<number | null>(kept?.rest ?? null), counted = useRef(0);   // the hearing already counted: a retry after a break in the sound costs nothing
  const lead = useRef<number | null>(null), [saying, setSaying] = useState(false);   // the voice is saying what comes next; the step itself has not begun
  const live = useRef({ now, at, until }); live.current = { now, at, until };
  const step: HearingStep | undefined = steps[at];
  // Leaving the page stops the sound and keeps the place: before the player leaves the document, or its place is lost.
  useLayoutEffect(() => () => {
    const { now, at, until } = live.current, a = audio.current, s = steps[at];
    const saying = lead.current !== null;
    a?.pause(); quiet();
    if (now === "new") return;
    places.current[id] = now === "done" ? { step: steps.length, rest: null, done: true }
      : { step: at, rest: now !== "run" ? rest.current : saying ? null : s?.kind === "play" ? a?.currentTime ?? null : Math.max(0, (until - Date.now()) / 1000), done: false };
  }, []);                                                                  // eslint-disable-line react-hooks/exhaustive-deps

  function quiet() { if (lead.current !== null) { hush(lead.current); lead.current = null; setSaying(false); } }
  function failed() { observe(id, problem ?? "failed"); setNow("problem"); }
  function sound(place: number) {
    const a = audio.current;
    if (!a || !src || problem === "unsupported" || problem === "offline_missing") { failed(); return; }
    if (a.error) a.load();
    a.currentTime = place;
    void a.play().catch((e: unknown) => { if ((e as { name?: string } | null)?.name !== "AbortError") failed(); });
  }
  /** Enters a step: a pause counts down, a stretch of the recording sounds; `resume` is where it was stopped. */
  function enter(i: number, resume: number | null = null) {
    const s = steps[i];
    rest.current = null;
    if (!s) { setAt(steps.length); setNow("done"); return; }
    const begin = () => { lead.current = null; setSaying(false); if (s.kind === "play") sound(resume ?? s.from ?? 0); else setUntil(Date.now() + (resume ?? s.seconds ?? 0) * 1000); };
    setAt(i); setNow("run"); quiet();
    if (resume !== null || !s.cue || !readAttemptView().voice) { begin(); return; }
    setUntil(0); setSaying(true); voiceLoudness(loudness);
    lead.current = -1;                                                     // before the first sentence sounds
    const talk = sayClips(s.cue.map(cueClip), begin);
    if (lead.current !== null) lead.current = talk;                        // null: nothing could be said, the step has begun
  }
  /** The learner's own press starts or continues the recording, and iOS lets the player sound after the pauses. */
  function press() {
    const a = audio.current;
    if (a && src && (steps[at]?.kind !== "play" || (rest.current === null && readAttemptView().voice))) { a.muted = true; void a.play().then(() => { if (lead.current !== null || steps[live.current.at]?.kind !== "play") a.pause(); }, () => undefined).finally(() => { a.muted = false; }); }
    status.current?.focus({ preventScroll: true });                         // the pressed button is about to go
    enter(at, rest.current);
  }
  function stop() {
    const a = audio.current;
    rest.current = lead.current !== null ? null : step?.kind === "play" ? a?.currentTime ?? null : Math.max(0, (until - Date.now()) / 1000);
    a?.pause(); quiet(); status.current?.focus({ preventScroll: true }); setNow("stopped");
  }
  // One step at a time: the attempt takes a counted hearing only when the last event is saved.
  useEffect(() => { if (audio.current) audio.current.volume = loudness; }, [src]);
  useEffect(() => { if (ready && queue.length > 0) { const [first, ...later] = queue; setQueue(later); send(first!); } });
  const [slider] = useState(pageSetsLoudness);
  const [, tick] = useState(0), running = now === "run" && !!step;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      const { at, until } = live.current, s = steps[at], a = audio.current;
      if (!s || lead.current !== null || (s.kind !== "play" && until === 0)) return;
      if (s.kind !== "play") { if (Date.now() < until) tick(x => x + 1); else enter(at + 1); }
      else if (a && s.to != null && !a.paused && a.currentTime >= s.to - 0.25) { a.pause(); enter(at + 1); }   // the part ends in the silence before the next sentence
    }, 200);
    return () => clearInterval(t);
  }, [running, at]);                                                       // eslint-disable-line react-hooks/exhaustive-deps

  const numbers = (items: readonly string[]) => { const n = page.items.flatMap((x, i) => items.includes(x.id) ? [from + i] : []); return range(n[0]!, n[n.length - 1]!); };
  const of = parts ? ` ${step?.part} / ${parts.length}` : "";
  const says = now === "new" ? `Äänitettä ei ole vielä käynnistetty. Kuulet sen kaksi kertaa${parts ? ": ensin kokonaan, sitten osissa" : ""}.`
    : now === "done" ? "Äänite on kuunneltu. Voit muuttaa vastauksiasi, kunnes osa päättyy."
    : now === "stopped" ? "Äänite on pysäytetty." : now === "problem" || !step ? ""
    : step.kind === "play" ? `Äänite soi. ${step.hearing}. kuuntelu${step.part ? `, osa${of}` : ""}.`
    : step.kind === "answer" ? step.part ? `Vastausaika: osa${of}, ${numbers(parts![step.part - 1]!.items)}.` : "Vastausaika."
    : step.part ? `Osa${of}. Lue ${numbers(parts![step.part - 1]!.items)}.` : at === 0 ? "Lue kysymykset. Äänite alkaa pian." : "Kuulet äänitteen pian uudelleen.";
  const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  const line = (
    <div className="run-status" data-testid="listening-run" data-now={now === "run" ? step!.kind : now} data-saying={saying ? "" : undefined} data-step={at}>
      <div className="talk-status" ref={status} tabIndex={-1} role="status" data-testid="run-now">
        {says && <p className="voice-status">{says}</p>}
        {now === "problem" && <p className="voice-status warn" data-system-notice lang="uk">{recordingProblemUk(problem ?? "failed", src)} Прослуховування не витрачено.</p>}
      </div>
      {running && step!.kind !== "play" && until > 0 && <p className="talk-left" data-testid="talk-left">Aikaa {mmss(left)}</p>}
    </div>
  );
  return (<>
    {src && <TaskAudio context="exam" bare src={src} label={`Äänite ${page.n}`} audioRef={audio}
      onStarted={() => {
        const { now, at } = live.current, hearing = steps[at]?.hearing;
        if (now !== "run" || lead.current !== null || !hearing || counted.current >= hearing) return;
        counted.current = hearing; observe(id, "heard");
        if (playsUsed(session, id) < hearing) setQueue(q => [...q, { type: "AUDIO_PLAYED", sourceId: id, allowed: rules.playsAllowed, now: Date.now() }]);
      }}
      onEnded={() => { const { now, at } = live.current; if (now === "run" && lead.current === null && steps[at]?.kind === "play") enter(at + 1); }}
      onError={() => { const { now, at } = live.current; if (now === "run" && lead.current === null && steps[at]?.kind === "play") failed(); }} />}
    {slot ? createPortal(line, slot) : line}
    <div className="actions">
      {now === "new" && <button type="button" className="btn" onClick={press}>Käynnistä äänite</button>}
      {now === "stopped" && <button type="button" className="btn" onClick={press}>Jatka äänitettä</button>}
      {now === "run" && <button type="button" className="btn secondary" onClick={stop}>Pysäytä äänite</button>}
      {now === "problem" && <>
        <button type="button" className="btn" onClick={() => { recheck(); audio.current?.load(); enter(at, rest.current); }}>Yritä uudelleen</button>
        <button type="button" className="btn secondary" onClick={() => enter(steps.length)}>Jatka ilman äänitettä</button>
      </>}
    </div>
    {src && slider && <label className="run-volume">Äänenvoimakkuus
      <input type="range" min={0} max={100} step={10} defaultValue={Math.round(loudness * 100)} data-testid="run-volume"
        onChange={e => { loudness = Number(e.target.value) / 100; if (audio.current) audio.current.volume = loudness; voiceLoudness(loudness); }} /></label>}
    <ul className="hearing-plan muted" data-testid="hearing-plan">
      <li>Kesto vastausaikoineen noin {Math.ceil(hearingSeconds(steps, audioSecondsFor(id) ?? 0) / 60)} min.</li>
      {parts ? parts.map((p, i) => <li key={i} aria-current={now === "run" && step?.part === i + 1 ? "step" : undefined}>Osa {i + 1}: {numbers(p.items)}, vastausaika {steps.find(x => x.kind === "answer" && x.part === i + 1)!.seconds} s</li>)
        : <li>Kuulet koko äänitteen kaksi kertaa. Vastausaika lopuksi {steps[steps.length - 1]!.seconds} s.</li>}
    </ul>
  </>);
}
