import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { audioStateOf, instructionsDuring, listeningPace, listeningStepAt, pageAt, partRemainingSeconds, partSizeFi, partStarted, playsUsed, RUN_ORDER, runPages, runsByItself, speakingWindows,
  voiceEvidenceOf, type ExamInstructions, type ExamItem, type ExamProfile, type ExamRules, type ExamSession, type ExamSkill, type ListeningStep, type RecordingObservation, type RunPage } from "@hospodar/domain";
import { audioUrlFor } from "../content/exam.ts";
import type { ExamEvent } from "../exam/examMachine.ts";
import type { VoiceStore } from "../storage/voiceStore.ts";
import { SKILL_FI } from "../ui/MissionChrome.tsx";
import { recordingProblemUk, useRecordingProblem } from "../ui/recording.ts";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { AnswerField, ChoiceField } from "./ExamAnswer.tsx";
import { ExamTalk } from "./ExamTalk.tsx";
import { mmss, signal } from "./ExamVoice.tsx";

/**
 * «Як на іспиті» (EXAM-PILLAR-01/03/04, YKI-FID-02, TZ-EXAM-07/08/11): a rehearsal that runs like the test day. What it
 * follows and what is only this simulator's own rule stands in domain/examRun.ts and research/yki/28.
 *
 *  - Every part waits for «Aloita osa»: its clock starts there, and the screen before it is the break.
 *  - Reading and writing: one page per text or task with all its questions; back and forth until the part is closed.
 *  - Listening and speaking run by themselves from the first page to the last. The learner's own press starts the sound and
 *    the microphone; «Keskeytä» stops both. No way back, no way to hear or say it again.
 *  - Nothing here gives a hint, a key or a comment; the attempt itself, its storage and its results are the same as before.
 */
type Send = (e: ExamEvent) => void;
export function ExamRun({ items, session, revision, saving, ready, dirty, rules, profile, instructions, voiceStore, send, observe, onTalking, onHome, resumed, rulesList, children }: {
  items: ExamItem[]; session: ExamSession; revision: number;
  /** A step is being saved: nothing may be answered. */ saving: boolean;
  /** At rest: the next step may be saved. */ ready: boolean; dirty: boolean;
  rules: ExamRules; profile: ExamProfile | null; instructions: ExamInstructions; voiceStore: VoiceStore; send: Send;
  observe: (sourceId: string, state: RecordingObservation) => void; onTalking: (on: boolean) => void; onHome: () => void; resumed: boolean;
  /** The rules of this attempt, each with where it comes from. */ rulesList: ReactNode;
  /** Notices about saving and the closed lists every attempt has. */ children: ReactNode;
}) {
  const pages = useMemo(() => runPages(items), [items]);
  const page = pageAt(pages, session.index), skill = page.skill;
  const parts = RUN_ORDER.filter(k => pages.some(p => p.skill === k));
  const at = parts.indexOf(skill as typeof parts[number]), lastPart = at === parts.length - 1;
  const started = partStarted(session, skill);
  const left = partRemainingSeconds(session, skill, rules.partMinutes[skill], new Date());
  const [closing, setClosing] = useState(false), [byItself, setByItself] = useState(false);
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
      <p className="muted" lang="fi">{partSizeFi(part)}</p>
      <ul className="exam-ohje" lang="fi">{part.lines.map(l => <li key={l.id}>{l.fi}</li>)}</ul>
      <p lang="fi">{runsByItself(skill) ? "Kun aloitat osan, se etenee itsestään loppuun asti." : "Aika alkaa, kun aloitat osan."}</p>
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
      <div className="exam-bar">
        <span className="pill">Harjoituskoe · epävirallinen</span>
        <span>Osa {at + 1} / {parts.length}</span>
        {left !== null && <strong className="run-clock" aria-live="off" data-testid="part-time">Aikaa jäljellä {mmss(left)}</strong>}
      </div>
      <h1 id="ex-item" ref={top} tabIndex={-1} lang="fi">{SKILL_FI[skill]}</h1>
      {resumed && <p className="exam-resumed" role="status" lang="fi">Jatkat keskeytynyttä harjoitusta. Vastauksesi on tallennettu.</p>}
      {skill === "listening" ? (
        <ListeningPart key="listening" pages={pages.filter(p => p.skill === "listening")} page={page} session={session} rules={rules} started={started} ready={ready} saving={saving}
          send={send} observe={observe} onRunning={running} onNext={go} intro={intro} over={over} />
      ) : skill === "speaking" ? (
        <ExamTalk key="speaking" turns={items.filter(i => i.skill === "speaking")} item={page.items[0]!} session={session} revision={revision} voiceStore={voiceStore}
          windows={speakingWindows(profile, page.items[0]!)} send={send} ready={ready} onTalking={running} onNext={() => go(session.index + 1)}
          run={{ started, onBegin: () => send({ type: "PART_START", now: Date.now() }), intro, after: over,
            aside: <Questions page={page} session={session} rules={rules} disabled={saving} send={send} typed /> }} />
      ) : !started ? <>
        {intro}
        <div className="actions"><button type="button" className="btn" disabled={!ready} onClick={() => send({ type: "PART_START", now: Date.now() })}>Aloita osa</button></div>
      </> : <>
        <PageRow pages={pages.filter(p => p.skill === skill)} page={page} session={session} disabled={!ready} onGo={go} />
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
        <ul className="exam-ohje">{instructionsDuring(instructions, skill).map(l => <li key={l.id}>{l.fi}</li>)}</ul></details>}
      {!byItself && rulesList}
      {!byItself && <div className="actions"><button type="button" className="btn secondary" disabled={saving || dirty} onClick={onHome}>Keskeytä ja jatka myöhemmin</button></div>}
    </section>
  );
}

const answered = (session: ExamSession, i: ExamItem) => !!(session.answers[i.id] ?? "").trim() || !!voiceEvidenceOf(session, i.id);
const pageName = (skill: ExamSkill) => skill === "reading" ? "Teksti" : skill === "listening" ? "Äänite" : "Tehtävä";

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

/**
 * The listening part: read the questions, hear the recording, a pause, hear it again, finish the answers, the next one. The
 * questions stay on the page all the time, as on the sheet of the test. A play counts when the recording really sounds;
 * after a break in the attempt it goes on from there. A recording that cannot play stops the run and says so: no time and
 * no play is taken for it.
 */
type Now = ListeningStep | "idle" | "problem" | "over";
function ListeningPart({ pages, page, session, rules, started, ready, saving, send, observe, onRunning, onNext, intro, over }: {
  pages: RunPage[]; page: RunPage; session: ExamSession; rules: ExamRules; started: boolean; ready: boolean; saving: boolean; send: Send;
  observe: (sourceId: string, state: RecordingObservation) => void; onRunning: (on: boolean) => void; onNext: (index: number) => void; intro: ReactNode; over: ReactNode;
}) {
  const src = audioUrlFor(page.items[0]!.audioPath) ?? "", pace = useMemo(() => listeningPace(page.items), [page]);
  const audio = useRef<HTMLAudioElement>(null), status = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<Now>("idle"), [until, setUntil] = useState(0), [hearing, setHearing] = useState<1 | 2>(1);
  const [queue, setQueue] = useState<ExamEvent[]>([]), [onward, setOnward] = useState(false);
  const { problem, recheck } = useRecordingProblem(src || null);
  const live = useRef(false), counted = useRef("");   // the hearing already counted: a retry after a break in the sound costs nothing
  const running = now !== "idle" && now !== "over";
  useEffect(() => { onRunning(running); }, [running]);                     // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { live.current = false; audio.current?.pause(); onRunning(false); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const wait = (step: "read" | "between" | "answer") => { setUntil(Date.now() + pace[step] * 1000); setNow(step); };
  const enter = () => { const step = listeningStepAt(playsUsed(session, page.sourceId)); if (step === "play") play(1); else wait(step); };
  function play(n: 1 | 2) {
    const a = audio.current;
    setHearing(n); setNow("play");
    if (!a || !src || problem === "unsupported" || problem === "offline_missing") { failed(); return; }
    if (a.error) a.load();
    a.currentTime = 0;
    void a.play().catch((e: unknown) => { if ((e as { name?: string } | null)?.name !== "AbortError") failed(); });
  }
  function failed() { observe(page.sourceId, problem ?? "failed"); setNow("problem"); }
  /** «Aloita osa» and «Jatka osaa» are the learner's own press: they start the run, and iOS lets the player sound later. */
  function begin() {
    live.current = true;
    const a = audio.current;
    if (a && src) { a.muted = true; void a.play().then(() => { a.pause(); a.currentTime = 0; }, () => undefined).finally(() => { a.muted = false; }); }
    status.current?.focus({ preventScroll: true });                         // «Jatka osaa» is about to go
    if (started) enter(); else send({ type: "PART_START", now: Date.now() });
  }
  function stop() { live.current = false; audio.current?.pause(); status.current?.focus({ preventScroll: true }); setNow("idle"); }
  useEffect(() => { if (started && live.current) enter(); }, [started, page.sourceId]);   // eslint-disable-line react-hooks/exhaustive-deps
  // The pressed button, or the questions of the last recording, are gone: what happens now takes the focus in the same step.
  useLayoutEffect(() => { if (started && live.current) status.current?.focus({ preventScroll: true }); }, [started, page.sourceId]);
  // One step at a time: the attempt takes a new event only when the last one is saved.
  useEffect(() => {
    if (!ready) return;
    if (queue.length > 0) { const [first, ...rest] = queue; setQueue(rest); send(first!); return; }
    if (!onward) return;
    setOnward(false);
    const next = pages[pages.indexOf(page) + 1];
    if (next) onNext(next.first); else { live.current = false; status.current?.focus({ preventScroll: true }); setNow("over"); }
  });
  const [, tick] = useState(0), counting = now === "read" || now === "between" || now === "answer";
  useEffect(() => {
    if (!counting) return;
    const t = setInterval(() => {
      if (Date.now() < until) { tick(x => x + 1); return; }
      if (now === "answer") { setUntil(Infinity); signal(); setOnward(true); } else play(now === "read" ? 1 : 2);
    }, 250);
    return () => clearInterval(t);
  }, [counting, now, until]);                                              // eslint-disable-line react-hooks/exhaustive-deps
  const left = Number.isFinite(until) ? Math.max(0, Math.ceil((until - Date.now()) / 1000)) : 0;
  const says = now === "read" ? "Lue kysymykset. Äänite alkaa pian." : now === "play" ? `Äänite soi. ${hearing}. kuuntelu.` : now === "between" ? "Kuulet äänitteen pian uudelleen."
    : now === "answer" ? "Viimeistele vastauksesi. Sivu vaihtuu itsestään." : now === "over" ? "Kuuntelun osa päättyi." : "";
  return (<>
    {src && <TaskAudio context="exam" bare src={src} label={`Äänite ${page.n}`} audioRef={audio}
      onStarted={() => { const mine = `${page.sourceId}:${hearing}`;
        if (now !== "play" || counted.current === mine) return;
        counted.current = mine; observe(page.sourceId, "heard");
        if (playsUsed(session, page.sourceId) >= hearing) return;
        setQueue(q => [...q, { type: "AUDIO_PLAYED", sourceId: page.sourceId, allowed: rules.playsAllowed, now: Date.now() }]); }}
      onEnded={() => { if (now === "play") wait(hearing === 1 ? "between" : "answer"); }} onError={() => { if (now === "play") failed(); }} />}
    {!started ? <>
      {intro}
      <div className="actions"><button type="button" className="btn" disabled={!ready} onClick={begin}>Aloita osa</button></div>
    </> : <div data-testid="listening-run" data-now={now}>
      <p className="muted" data-testid="run-task">Äänite {page.n} / {page.of}</p>
      <div className="run-status">
        <div className="talk-status" ref={status} tabIndex={-1} role="status" data-testid="run-now">
          {says && <p className="voice-status">{says}</p>}
          {now === "problem" && <p className="voice-status warn" data-system-notice lang="uk">{recordingProblemUk(problem ?? "failed", src)} Прослуховування не витрачено, час зупинено.</p>}
          {now === "idle" && <p className="voice-status">Osa on keskeytetty.</p>}
        </div>
        {counting && <p className="talk-left" data-testid="talk-left">Aikaa {mmss(left)}</p>}
      </div>
      {now === "over" ? over : <>
        <div className="actions">
          {now === "idle" ? <button type="button" className="btn" disabled={!ready} onClick={begin}>Jatka osaa</button>
            : <button type="button" className="btn secondary" onClick={stop}>Keskeytä</button>}
          {now === "problem" && <>
            <button type="button" className="btn" onClick={() => { recheck(); audio.current?.load(); play(hearing); }}>Yritä uudelleen</button>
            <button type="button" className="btn secondary" onClick={() => wait("answer")}>Jatka ilman äänitettä</button>
          </>}
        </div>
        {page.items[0]!.heading && <h2>{page.items[0]!.heading}</h2>}
        <Questions key={page.sourceId} page={page} session={session} rules={rules} disabled={saving} send={send} from={page.first - pages[0]!.first + 1} />
      </>}
    </div>}
  </>);
}
