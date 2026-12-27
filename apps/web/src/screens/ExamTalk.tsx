import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { NAME_SECONDS, opensPage, PAGE_SECONDS, TALK_READ_SECONDS, talkCues, TASK_READ_SECONDS, voiceEvidenceOf, type ExamItem, type ExamSession, type RunCue, type SpeakingWindows } from "@hospodar/domain";
import { audioUrlFor } from "../content/exam.ts";
import { cueClip } from "../content/examVoice.ts";
import { readAttemptView } from "../exam/attemptView.ts";
import type { ExamEvent } from "../exam/examMachine.ts";
import { hush, readyVoice, sayClips, voiceLoudness } from "../exam/voiceGuide.ts";
import type { VoiceStore } from "../storage/voiceStore.ts";
import { Icon } from "../ui/icons.tsx";
import { useRecordingProblem } from "../ui/recording.ts";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { endSignal, mmss, pickMime, readySignal, signal, VoiceConsent } from "./ExamVoice.tsx";

/**
 * A conversation of the simulation whose partner is heard (EXAM-PILLAR-02/04, TZ-EXAM-11): the learner starts it once; from
 * then on a line sounds, a signal follows, the recording starts by itself, the practice window or «Valmis» ends it, and
 * the next line comes — the learner answers what was said, with no time to write an answer first.
 *
 *  - The microphone and the sound start only from the learner's own press; «Keskeytä keskustelu» stops both at once.
 *  - Every turn is a task of its own: its recording is stored (with consent) and committed before the next line sounds.
 *  - A line that cannot play here is shown as text and the conversation goes on; nobody loses a turn to a device.
 *  - Without a microphone a line can be heard alone and answered in writing.
 *  - The words of a line are otherwise not on the screen; they stand in the results. No grade, no feedback here.
 *
 * In a run like the test day (`run`) the same component carries the whole speaking part, in the order of the practice tests
 * of the Finnish National Agency for Education: the learner says the own name (ten seconds, never recorded), a task without
 * a partner begins with a moment to read it and then its preparation time, a conversation with a moment to read its
 * situation, a situation is read and then heard; every answer ends by itself, and the name is said once more at the end.
 * A voice says each of these moments (domain examVoice.ts), and the time of a moment starts after its sentence. There is
 * no way to end an answer early and no way to say it again.
 *
 * Between two tasks a signal sounds and the learner opens the next page with one press («what the practice test says about
 * the real one»). The part does not wait for it: after PAGE_SECONDS the next task is announced and its reading time runs
 * behind the closed page. When that time ends the page opens by itself, so nobody is recorded without seeing the task.
 *
 * One component for the whole conversation: it stays mounted while the attempt moves from turn to turn, so the audio
 * element and the microphone the learner started stay the same.
 */
type Phase = "idle" | "cue" | "name" | "turn" | "look" | "prep" | "line" | "read" | "answer" | "saving" | "over";
const READ_SECONDS = 10;

export function ExamTalk({ turns, item, session, revision, voiceStore, send, ready, onTalking, onNext, windows, run }: {
  turns: readonly ExamItem[]; item: ExamItem; session: ExamSession; revision: number; voiceStore: VoiceStore;
  send: (e: ExamEvent) => void;
  /** The attempt is at rest: nothing is being saved, so an answer may be stored or the next turn opened. */
  ready: boolean; onTalking: (on: boolean) => void; onNext: () => void; windows: SpeakingWindows;
  /** The whole speaking part, once started: what stands before the start, whether it has been started, and how to start it. */
  run?: { started: boolean; onBegin: () => void; intro: ReactNode; /** After the last answer. */ after: ReactNode; aside: ReactNode };
}) {
  const index = turns.findIndex(t => t.id === item.id), last = index === turns.length - 1;
  const heardOf = (t: ExamItem) => t.line ?? t.said;
  const voiced = heardOf(item) ?? turns.map(heardOf).find(Boolean);         // in a run the player is there from the start, so one press unlocks it
  const src = voiced ? audioUrlFor(voiced.path) ?? "" : "";
  const { problem } = useRecordingProblem(src || null);
  const audio = useRef<HTMLAudioElement>(null), status = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [asText, setAsText] = useState(false);                             // this line could not sound here
  const [until, setUntil] = useState(0);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [queue, setQueue] = useState<ExamEvent[]>([]);                     // sent one at a time, each when the attempt is at rest
  const [onward, setOnward] = useState(false);
  const [asking, setAsking] = useState(false);
  const [clips, setClips] = useState<Record<string, string>>({});          // page-only recordings of this conversation
  const talk = useRef<{ stream: MediaStream; recorder: MediaRecorder | null; startedAt: number } | null>(null);
  const goOn = useRef(false);
  const [ahead, setAhead] = useState<Phase>("idle");                       // what the voice is announcing while the phase is «cue»
  const named = useRef<"start" | "end" | null>(null);                      // which of the two name moments is on
  const [page, setPage] = useState<string | null>(null);                   // the task whose page the learner has open in a run
  const turned = useRef<(() => void) | null>(null);                        // what comes once the time to open the page is over
  const current = useRef({ item, session, revision });
  current.current = { item, session, revision };
  const running = phase !== "idle" && phase !== "over";
  useEffect(() => { onTalking(running); }, [running]);                     // eslint-disable-line react-hooks/exhaustive-deps

  /** Everything off at once: the sound, the microphone, the turn in hand. What was committed stays. */
  function silence() {
    goOn.current = false; turned.current = null; named.current = null;
    audio.current?.pause();
    if (run) hush();
    const t = talk.current; talk.current = null;
    if (!t) return;
    if (t.recorder) { t.recorder.onstop = null; if (t.recorder.state !== "inactive") t.recorder.stop(); }
    t.stream.getTracks().forEach(x => x.stop());
  }
  const made = useRef<string[]>([]);
  useEffect(() => () => { silence(); endSignal(); onTalking(false); made.current.forEach(u => URL.revokeObjectURL(u)); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  function stopTalk(text: string, error = false) {
    silence(); setQueue([]); setOnward(false); setPhase("idle"); setNotice({ text, error });
    requestAnimationFrame(() => status.current?.focus({ preventScroll: true }));
  }

  /** The voice says what comes, then it comes: at once where the voice is off, has nothing to say or cannot sound. */
  function announce(cues: readonly RunCue[], next: Phase, then: () => void) {
    if (!run || cues.length === 0 || !readAttemptView().voice) { then(); return; }
    setAhead(next); setPhase("cue");
    sayClips(cues.map(cueClip), then);
  }
  /**
   * The turn in hand. Alone, a conversation starts with its first line. In a run every task starts with a moment to read
   * it; for a task without a partner its preparation time follows.
   */
  function begin() {
    const now = current.current.item;
    if (now.line && !(run && opensPage(turns, now))) { playLine(); return; }
    const alone = !!run && !heardOf(now), next: Phase = alone ? "look" : "prep";
    announce(talkCues(turns, now, "read"), next, () => { setUntil(Date.now() + (now.line ? TALK_READ_SECONDS : alone ? TASK_READ_SECONDS : windows.prepSeconds) * 1000); setPhase(next); });
  }
  const prepare = () => announce(talkCues(turns, current.current.item, "prepare"), "prep", () => { setUntil(Date.now() + windows.prepSeconds * 1000); setPhase("prep"); });
  /** The signal for the next page; the part goes on with `next` when the learner opens it, or without it a moment later. */
  function turnPage(next: () => void) {
    if (!run) { next(); return; }
    turned.current = next;
    announce(["next-page"], "turn", () => { signal("page"); setUntil(Date.now() + PAGE_SECONDS * 1000); setPhase("turn"); });
    requestAnimationFrame(() => status.current?.focus({ preventScroll: true }));
  }
  function goPast() { const next = turned.current; turned.current = null; next?.(); }
  function openPage() {
    setPage(target);
    if (phase === "turn") goPast();
    requestAnimationFrame(() => status.current?.focus({ preventScroll: true }));
  }
  /** The name, as at the start and the end of the speaking part of the practice test: ten seconds, and nothing is recorded. */
  function sayName(at: "start" | "end") {
    named.current = at; if (at === "end") setPage("end");
    announce([at === "end" ? "name-end" : "name-start"], "name", () => { setUntil(Date.now() + NAME_SECONDS * 1000); setPhase("name"); });
    requestAnimationFrame(() => status.current?.focus({ preventScroll: true }));
  }
  function nameOver() {
    const at = named.current; named.current = null;
    if (at === "end") { setPhase("over"); if (readAttemptView().voice) sayClips([cueClip("over")], () => undefined); requestAnimationFrame(() => status.current?.focus({ preventScroll: true })); } else turnPage(begin);
  }
  /** The waiting is over: the partner speaks, the situation is heard, or the answer starts. */
  function waited() {
    const now = current.current.item;
    if (run && page !== now.sourceId) {                                    // the time to read is over: the page opens by itself
      setPage(now.sourceId);
      requestAnimationFrame(() => status.current?.focus({ preventScroll: true }));   // «Seuraava sivu» is gone
    }
    if (phase === "look") prepare();
    else if (phase === "prep" && heardOf(now)) announce(talkCues(turns, now, "sound"), "line", playLine); else announceAnswer();
  }
  /** The partner's line, from the learner's own press or as the next turn of the conversation that press started. */
  function playLine() {
    const a = audio.current;
    setAsText(false);
    if (!a || !src || !heardOf(current.current.item) || problem === "unsupported" || problem === "offline_missing") { readInstead(); return; }
    setPhase("line");
    if (a.error) a.load();
    a.currentTime = 0;
    // AbortError: the line was stopped by the learner or the page, not refused by the device — its words stay unseen.
    void a.play().catch((e: unknown) => { if ((e as { name?: string } | null)?.name !== "AbortError") readInstead(); });
  }
  function readInstead() {
    if (!current.current.item.line) { lineOver(); return; }                // a situation stands on the screen already: its answer simply starts
    setAsText(true);
    if (talk.current) { setUntil(Date.now() + READ_SECONDS * 1000); setPhase("read"); } else setPhase("idle");
  }
  function lineOver() { if (talk.current) announceAnswer(); else setPhase("idle"); }
  const announceAnswer = () => announce(phase === "read" ? [] : talkCues(turns, current.current.item, "answer"), "answer", answer);

  const noMic = run ? "Немає дозволу на мікрофон. Частину можна пройти письмово: напиши відповідь і перейди далі." : "Немає дозволу на мікрофон. Послухай репліку й напиши відповідь нижче.";
  async function start() {
    setNotice(null); setAsking(false);
    if (run) { voiceLoudness(1); readyVoice(cueClip("name-start")); readySignal(); setPage(run.started ? item.sourceId : null); }       // within the learner's own press
    // Found again after a reload with this answer already on the device: it is not said again, the part goes on after it.
    const said = !!run?.started && !!voiceEvidenceOf(session, item.id);
    if (said && last) { sayName("end"); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNotice({ text: run ? "Цей браузер не підтримує запис. Частину можна пройти письмово: напиши відповідь і перейди далі." : "Цей браузер не підтримує запис. Послухай репліку й напиши відповідь нижче.", error: false });
      if (run && !run.started) run.onBegin();
      return;
    }
    try { talk.current = { stream: await navigator.mediaDevices.getUserMedia({ audio: true }), recorder: null, startedAt: 0 }; }
    catch { setNotice({ text: noMic, error: false }); if (run && !run.started) run.onBegin(); return; }
    if (run) unlock();
    if (run && !run.started) { goOn.current = true; run.onBegin(); return; }
    if (said) { goOn.current = true; onNext(); return; }
    begin();
  }
  /** iOS lets a page play later only what the learner's own press has once started: the first line, unheard. */
  function unlock() {
    const a = audio.current;
    if (!a || !src || phase !== "idle") return;
    a.muted = true;
    void a.play().then(() => { a.pause(); a.currentTime = 0; }, () => undefined).finally(() => { a.muted = false; });
  }
  const begun = run?.started ?? true;
  useLayoutEffect(() => { if (run && begun) status.current?.focus({ preventScroll: true }); }, [begun]);   // «Aloita osa» is gone: what happens now takes its place; eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!run || !begun) return;
    if (goOn.current) { goOn.current = false; if (index === 0) sayName("start"); else begin(); }
  }, [begun]);   // eslint-disable-line react-hooks/exhaustive-deps
  function answer() {
    const t = talk.current;
    if (!t) return;
    signal();
    const mime = pickMime(), recorder = mime ? new MediaRecorder(t.stream, { mimeType: mime }) : new MediaRecorder(t.stream), chunks: Blob[] = [];
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => void keep(new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type || "audio/webm" }), performance.now() - t.startedAt);
    t.recorder = recorder; t.startedAt = performance.now();
    recorder.start();
    setUntil(Date.now() + windows.responseSeconds * 1000);
    setPhase("answer");
  }
  const endAnswer = () => { const r = talk.current?.recorder; if (r && r.state !== "inactive") r.stop(); };
  async function keep(blob: Blob, durationMs: number) {
    const { item: turn, session: now, revision: rev } = current.current;
    if (talk.current) talk.current.recorder = null;
    setPhase("saving");
    if (blob.size === 0) { stopTalk("Не вдалося створити запис (0 байт). Цю відповідь не зараховано; почни розмову з цієї репліки ще раз.", true); return; }
    if (now.voiceConsent) {
      try {
        const receipt = await voiceStore.saveClip({ sessionId: now.sessionId, taskId: turn.id, data: blob, mimeType: blob.type, durationMs, revision: rev + 1 });
        setQueue([{ type: "VOICE_STORED", itemId: turn.id, receipt, now: Date.now() }]); setOnward(true);
      } catch (e) { stopTalk(`Запис НЕ збережено на пристрої (${String((e as { code?: string })?.code ?? "SAVE_FAILED")}). Розмову зупинено.`, true); }
      return;
    }
    const url = URL.createObjectURL(blob); made.current.push(url);
    setClips(c => ({ ...c, [turn.id]: url }));
    setQueue([{ type: "VOICE_EPHEMERAL", itemId: turn.id, now: Date.now() }]); setOnward(true);
  }
  // One event at a time, and the next turn only after the answer is committed: the attempt ignores events while it saves.
  useEffect(() => {
    if (!ready) return;
    if (queue.length > 0) { const [first, ...rest] = queue; setQueue(rest); send(first!); return; }
    if (!onward) return;
    setOnward(false);
    if (last) { silence(); if (run) { named.current = "end"; turnPage(() => sayName("end")); } else { setPhase("over"); requestAnimationFrame(() => status.current?.focus({ preventScroll: true })); } return; }
    goOn.current = true;
    onNext();
  });
  useEffect(() => { if (goOn.current) { goOn.current = false; if (run && page !== item.sourceId) turnPage(begin); else begin(); } else { setAsText(false); setNotice(null); } }, [item.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  const [, tick] = useState(0);
  const counting = phase === "answer" || phase === "read" || phase === "prep" || phase === "look" || phase === "name" || phase === "turn", left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  useEffect(() => {
    if (!counting) return;
    // The time ends once: on a slow device the next tick may come before the screen has moved on.
    const t = setInterval(() => { if (Date.now() >= until) { clearInterval(t); if (phase === "answer") endAnswer(); else if (phase === "name") nameOver(); else if (phase === "turn") goPast(); else waited(); } else tick(x => x + 1); }, 250);
    return () => clearInterval(t);
  }, [counting, phase, until]);                                            // eslint-disable-line react-hooks/exhaustive-deps

  const stored = turns.filter(t => voiceEvidenceOf(session, t.id) === "stored" && session.voiceReceipts[t.id]);
  async function removeAll() {
    try {
      for (const t of stored) await voiceStore.deleteClip(session.voiceReceipts[t.id]!);
      setQueue(stored.map(t => ({ type: "VOICE_REMOVED" as const, itemId: t.id, now: Date.now() })));
      setAsking(false); setNotice({ text: "Записи цієї розмови видалено з пристрою.", error: false });
      requestAnimationFrame(() => status.current?.focus({ preventScroll: true }));
    } catch (e) { setNotice({ text: `Записи НЕ видалено (${String((e as { code?: string })?.code ?? "SAVE_FAILED")}).`, error: true }); }
  }
  const evidence = voiceEvidenceOf(session, item.id), off = !ready || queue.length > 0;
  const shown = phase === "cue" ? ahead : phase;                            // what the voice announces already stands on the screen
  /** Behind which page the part is going on: the next task, or the last moment with the name. */
  const target = named.current === "end" ? "end" : item.sourceId, closed = !!run && running && shown !== "name" && page !== target;
  const early = phase === "saving" || (phase === "cue" && ahead === "turn");  // the signal has not sounded yet
  const now = closed ? (early ? "Siirry seuraavalle sivulle merkkiäänen jälkeen." : "Siirry seuraavalle sivulle.") : shown === "name" ? `${named.current === "end" ? "Sano vielä etunimesi ja sukunimesi." : "Sano sukunimesi ja etunimesi."} Nimeä ei nauhoiteta.`
    : phase === "cue" && ahead === "answer" ? "Nauhoitus alkaa merkkiäänestä."
    : shown === "look" ? "Lue ensin tehtävä. Valmisteluaika alkaa kohta."
    : shown === "prep" ? (item.line ? "Lue tilanne. Keskustelu alkaa kohta." : item.said ? "Lue tilanne. Kuulet sen kohta." : "Valmistaudu. Nauhoitus alkaa merkkiäänestä.")
    : shown === "line" ? (item.line ? "Kuuntele puheenvuoro." : "Kuuntele tilanne. Nauhoitus alkaa merkkiäänestä.") : phase === "read" ? "Lue puheenvuoro. Nauhoitus alkaa merkkiäänestä."
    : phase === "answer" ? "Vastaa nyt." : phase === "saving" ? "Vastaus tallentuu." : phase === "over" ? (run ? "Puhumisen osa päättyi." : "Keskustelu päättyi.") : "";
  const ownClips = Object.keys(clips).length > 0 && (
    <details className="why"><summary lang="fi">Kuuntele vastauksesi (vain tällä sivulla)</summary>
      {turns.map((t, i) => clips[t.id] && <figure className="player" key={t.id}><figcaption lang="fi">{run ? "Vastaus" : "Puheenvuoro"} {i + 1}</figcaption>
        <audio controls src={clips[t.id]} aria-label={`Vastauksesi ${i + 1}`} /></figure>)}
    </details>
  );
  // As in the practice test, the two conversations are one task: tasks are counted by their kind.
  const kindOf = (t: ExamItem) => t.taskKind ?? t.sourceId, uniq = <T,>(x: T, i: number, a: T[]) => a.indexOf(x) === i;
  const tasks = turns.map(kindOf).filter(uniq), talks = turns.filter(t => kindOf(t) === kindOf(item)).map(t => t.sourceId).filter(uniq), own = turns.filter(t => t.sourceId === item.sourceId);
  const statusBox = (<>
    {/* One place for what happens now, always there for a screen reader; empty until there is something to say. */}
    <div className="talk-status" ref={status} tabIndex={-1} role="status" data-testid="talk-status">
      {now ? <p className={`voice-status${phase === "answer" ? " warn" : ""}`} lang="fi">{now}</p>
        : notice && <p className={notice.error ? "feedback error" : "voice-status"} data-system-notice lang="uk">{notice.text}</p>}
    </div>
    {/* In front of a closed page the line of the time keeps its place, so «Seuraava sivu» does not move under the finger. */}
    {closed && !(counting && phase !== "turn") && <p className="talk-left" aria-hidden="true">Aikaa 0:00</p>}
    {counting && phase !== "turn" && <p className="talk-left" lang="fi" data-testid="talk-left">Aikaa {mmss(left)}</p>}
  </>);
  if (run) return (
    <div className="exam-item exam-talk" data-phase={begun ? phase : "intro"}>
      {src && <TaskAudio context="exam" bare src={src} label={item.said ? `Tilanne ${own.indexOf(item) + 1}` : `Puheenvuoro ${own.indexOf(item) + 1}`} audioRef={audio} onEnded={() => { if (phase === "line") lineOver(); }} onError={() => { if (phase === "line") readInstead(); }} />}
      {!begun ? <>
        {run.intro}
        <VoiceConsent session={session} disabled={off} send={send} />
        <p className="muted" data-system-notice lang="uk">Мікрофон увімкнеться після кнопки <span lang="fi">«Aloita osa»</span> і вимкнеться після останньої відповіді. Запис нікуди не надсилається.</p>
        <div className="actions"><button type="button" className="btn" disabled={off} onClick={() => void start()}>Aloita osa</button></div>
      </> : <>
        {shown !== "name" && !closed && <p className="muted" lang="fi" data-testid="run-task">Tehtävä {tasks.indexOf(kindOf(item)) + 1} / {tasks.length}{talks.length > 1 && ` · keskustelu ${talks.indexOf(item.sourceId) + 1} / ${talks.length}`}{own.length > 1 && ` · ${item.line ? "puheenvuoro" : "tilanne"} ${own.indexOf(item) + 1} / ${own.length}`}</p>}
        <div className={closed ? "run-status closed" : "run-status"}>{statusBox}</div>
        {closed && <div className="actions"><button type="button" className="btn" data-testid="next-page" aria-disabled={early} onClick={() => { if (!early) openPage(); }}>Seuraava sivu</button></div>}
        {closed && <div className="actions"><button type="button" className="btn secondary" onClick={() => stopTalk("Частину зупинено. Її можна продовжити з цього завдання.")}>Keskeytä</button></div>}
        {phase !== "over" && shown !== "name" && !closed && <>
          {item.heading && <h2 lang="fi">{item.heading}</h2>}
          {item.passage && <div className="exam-passage" lang="fi"><p>{item.passage}</p></div>}
          <p className="exam-prompt" lang="fi">{item.prompt}</p>
          {asText && <p className="exam-line" lang="fi" data-testid="talk-line">”{item.line!.text_fi}”</p>}
          {asText && <p className="voice-status warn" data-system-notice lang="uk">Репліка не прозвучала на цьому пристрої, тому її подано текстом.</p>}
          {!running && heardOf(item) && !asText && <button type="button" className="btn secondary" disabled={off} onClick={playLine}>{item.line ? "Kuuntele puheenvuoro" : "Kuuntele tilanne"}</button>}
          {!running && run.aside}
          <div className="actions">
            {running ? <button type="button" className="btn secondary" onClick={() => stopTalk("Частину зупинено. Її можна продовжити з цього завдання.")}>Keskeytä</button> : <>
              <button type="button" className="btn" disabled={off} onClick={() => void start()}><Icon name="mic" /> Jatka osaa</button>
              <button type="button" className="btn secondary" disabled={off} onClick={() => { if (last) { setNotice(null); setPhase("over"); } else onNext(); }}>{last ? "Lopeta osa" : "Seuraava tehtävä"}</button>
            </>}
          </div>
        </>}
        {phase === "over" && <>{ownClips}{run.after}</>}
      </>}
    </div>
  );
  return (
    <div className="exam-item exam-talk" data-phase={phase}>
      <h2 lang="fi">{item.heading}</h2>
      <div className="exam-passage" lang="fi"><p>{item.passage}</p></div>
      <p className="muted" lang="fi">Puheenvuoro {index + 1} / {turns.length}</p>
      <p className="exam-prompt" lang="fi">{item.prompt}</p>
      {asText && <p className="exam-line" lang="fi" data-testid="talk-line">”{item.line!.text_fi}”</p>}
      {asText && <p className="voice-status warn" data-system-notice lang="uk">Репліка не прозвучала на цьому пристрої, тому її подано текстом.</p>}
      <TaskAudio context="exam" bare src={src} label={`Puheenvuoro ${index + 1}`} audioRef={audio} onEnded={lineOver} onError={() => { if (phase === "line") readInstead(); }} />
      {!running && phase !== "over" && <>
        <p className="muted" lang="fi">Kuulet toisen ihmisen puheenvuoron. Merkkiäänen jälkeen nauhoitus alkaa itsestään ja sinulla on {windows.responseSeconds} sekuntia aikaa vastata.
          {last ? "" : " Sitten kuulet seuraavan puheenvuoron."}{windows.source === "practice" ? " Aika on harjoitusaika: virallista vuoden 2027 aikaa ei ole vahvistettu." : ""}</p>
        <VoiceConsent session={session} disabled={off} send={send} />
      </>}
      {statusBox}
      {running ? (
        <div className="actions">
          {/* One button for the whole conversation, so the focus never falls off between the turns. */}
          <button type="button" className="btn" aria-disabled={phase !== "answer"} onClick={() => { if (phase === "answer") endAnswer(); }}>{phase === "answer" ? <><Icon name="stop" /> Valmis</> : "Odota"}</button>
          <button type="button" className="btn secondary" onClick={() => stopTalk("Розмову зупинено. Її можна продовжити з цієї репліки.")}>Keskeytä keskustelu</button>
        </div>
      ) : phase !== "over" && (
        <div className="actions">
          <button type="button" className="btn" disabled={off} onClick={() => void start()}><Icon name="mic" /> {evidence ? "Vastaa uudelleen tästä" : index > 0 ? "Jatka keskustelua" : "Aloita keskustelu"}</button>
          <button type="button" className="btn secondary" disabled={off} onClick={playLine}>Kuuntele vain puheenvuoro</button>
          {stored.length > 0 && !asking && <button type="button" className="btn secondary" disabled={off} onClick={() => setAsking(true)}>Poista nauhoitteet</button>}
        </div>
      )}
      {phase === "over" && ownClips}
      {asking && (
        <div className="actions" role="group" aria-label="Poista nauhoitteet">
          <button type="button" className="btn danger" disabled={off} onClick={() => void removeAll()}>Kyllä, poista nauhoitteet</button>
          <button type="button" className="btn secondary" onClick={() => setAsking(false)}>Peruuta</button>
        </div>
      )}
      {evidence && !running && phase !== "over" && <p className="voice-status" lang="fi">Vastaus on nauhoitettu.</p>}
    </div>
  );
}
