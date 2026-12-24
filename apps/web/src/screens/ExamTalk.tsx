import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { voiceEvidenceOf, type ExamItem, type ExamSession, type SpeakingWindows } from "@hospodar/domain";
import { audioUrlFor } from "../content/exam.ts";
import type { ExamEvent } from "../exam/examMachine.ts";
import type { VoiceStore } from "../storage/voiceStore.ts";
import { Icon } from "../ui/icons.tsx";
import { useRecordingProblem } from "../ui/recording.ts";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { mmss, pickMime, signal, VoiceConsent } from "./ExamVoice.tsx";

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
 * In a run like the test day (`run`) the same component carries the whole speaking part: a task without a partner begins with
 * its preparation time, every answer ends at its own signal, and the next task comes by itself. There is no way to end an
 * answer early and no way to say it again.
 *
 * One component for the whole conversation: it stays mounted while the attempt moves from turn to turn, so the audio
 * element and the microphone the learner started stay the same.
 */
type Phase = "idle" | "prep" | "line" | "read" | "answer" | "saving" | "over";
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
  const voiced = item.line ?? turns.find(t => t.line)?.line;                // in a run the player is there from the start, so one press unlocks it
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
  const current = useRef({ item, session, revision });
  current.current = { item, session, revision };
  const running = phase !== "idle" && phase !== "over";
  useEffect(() => { onTalking(running); }, [running]);                     // eslint-disable-line react-hooks/exhaustive-deps

  /** Everything off at once: the sound, the microphone, the turn in hand. What was committed stays. */
  function silence() {
    goOn.current = false;
    audio.current?.pause();
    const t = talk.current; talk.current = null;
    if (!t) return;
    if (t.recorder) { t.recorder.onstop = null; if (t.recorder.state !== "inactive") t.recorder.stop(); }
    t.stream.getTracks().forEach(x => x.stop());
  }
  const made = useRef<string[]>([]);
  useEffect(() => () => { silence(); onTalking(false); made.current.forEach(u => URL.revokeObjectURL(u)); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  function stopTalk(text: string, error = false) {
    silence(); setQueue([]); setOnward(false); setPhase("idle"); setNotice({ text, error });
    requestAnimationFrame(() => status.current?.focus({ preventScroll: true }));
  }

  /** The turn in hand: a partner's line, or (in a run) the preparation time of a task without one. */
  function begin() {
    if (current.current.item.line) { playLine(); return; }
    setUntil(Date.now() + windows.prepSeconds * 1000); setPhase("prep");
  }
  /** The partner's line, from the learner's own press or as the next turn of the conversation that press started. */
  function playLine() {
    const a = audio.current;
    setAsText(false);
    if (!a || !src || problem === "unsupported" || problem === "offline_missing") { readInstead(); return; }
    setPhase("line");
    if (a.error) a.load();
    a.currentTime = 0;
    // AbortError: the line was stopped by the learner or the page, not refused by the device — its words stay unseen.
    void a.play().catch((e: unknown) => { if ((e as { name?: string } | null)?.name !== "AbortError") readInstead(); });
  }
  function readInstead() {
    setAsText(true);
    if (talk.current) { setUntil(Date.now() + READ_SECONDS * 1000); setPhase("read"); } else setPhase("idle");
  }
  function lineOver() { if (talk.current) answer(); else setPhase("idle"); }

  const noMic = run ? "Немає дозволу на мікрофон. Частину можна пройти письмово: напиши відповідь і перейди далі." : "Немає дозволу на мікрофон. Послухай репліку й напиши відповідь нижче.";
  async function start() {
    setNotice(null); setAsking(false);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNotice({ text: run ? "Цей браузер не підтримує запис. Частину можна пройти письмово: напиши відповідь і перейди далі." : "Цей браузер не підтримує запис. Послухай репліку й напиши відповідь нижче.", error: false });
      if (run && !run.started) run.onBegin();
      return;
    }
    try { talk.current = { stream: await navigator.mediaDevices.getUserMedia({ audio: true }), recorder: null, startedAt: 0 }; }
    catch { setNotice({ text: noMic, error: false }); if (run && !run.started) run.onBegin(); return; }
    if (run) unlock();
    if (run && !run.started) { goOn.current = true; run.onBegin(); return; }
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
    if (goOn.current) { goOn.current = false; begin(); }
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
    if (last) { silence(); setPhase("over"); requestAnimationFrame(() => status.current?.focus({ preventScroll: true })); return; }
    goOn.current = true;
    onNext();
  });
  useEffect(() => { if (goOn.current) { goOn.current = false; begin(); } else { setAsText(false); setNotice(null); } }, [item.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  const [, tick] = useState(0);
  const counting = phase === "answer" || phase === "read" || phase === "prep", left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  useEffect(() => {
    if (!counting) return;
    const t = setInterval(() => { if (Date.now() >= until) { if (phase === "answer") endAnswer(); else answer(); } else tick(x => x + 1); }, 250);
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
  const now = phase === "prep" ? "Valmistaudu. Nauhoitus alkaa merkkiäänestä." : phase === "line" ? "Kuuntele puheenvuoro." : phase === "read" ? "Lue puheenvuoro. Nauhoitus alkaa merkkiäänestä."
    : phase === "answer" ? "Vastaa nyt." : phase === "saving" ? "Vastaus tallentuu." : phase === "over" ? (run ? "Puhumisen osa päättyi." : "Keskustelu päättyi.") : "";
  const ownClips = Object.keys(clips).length > 0 && (
    <details className="why"><summary lang="fi">Kuuntele vastauksesi (vain tällä sivulla)</summary>
      {turns.map((t, i) => clips[t.id] && <figure className="player" key={t.id}><figcaption lang="fi">{run ? "Vastaus" : "Puheenvuoro"} {i + 1}</figcaption>
        <audio controls src={clips[t.id]} aria-label={`Vastauksesi ${i + 1}`} /></figure>)}
    </details>
  );
  const tasks = turns.map(t => t.sourceId).filter((x, i, a) => a.indexOf(x) === i), own = turns.filter(t => t.sourceId === item.sourceId);
  const statusBox = (<>
    {/* One place for what happens now, always there for a screen reader; empty until there is something to say. */}
    <div className="talk-status" ref={status} tabIndex={-1} role="status" data-testid="talk-status">
      {now ? <p className={`voice-status${phase === "answer" ? " warn" : ""}`} lang="fi">{now}</p>
        : notice && <p className={notice.error ? "feedback error" : "voice-status"} data-system-notice lang="uk">{notice.text}</p>}
    </div>
    {counting && <p className="talk-left" lang="fi" data-testid="talk-left">Aikaa {mmss(left)}</p>}
  </>);
  if (run) return (
    <div className="exam-item exam-talk" data-phase={begun ? phase : "intro"}>
      {src && <TaskAudio context="exam" bare src={src} label={`Puheenvuoro ${own.indexOf(item) + 1}`} audioRef={audio} onEnded={() => { if (phase === "line") lineOver(); }} onError={() => { if (phase === "line") readInstead(); }} />}
      {!begun ? <>
        {run.intro}
        <VoiceConsent session={session} disabled={off} send={send} />
        <p className="muted" data-system-notice lang="uk">Мікрофон увімкнеться після кнопки <span lang="fi">«Aloita osa»</span> і вимкнеться після останньої відповіді. Запис нікуди не надсилається.</p>
        <div className="actions"><button type="button" className="btn" disabled={off} onClick={() => void start()}>Aloita osa</button></div>
      </> : <>
        <p className="muted" lang="fi" data-testid="run-task">Tehtävä {tasks.indexOf(item.sourceId) + 1} / {tasks.length}{own.length > 1 && ` · ${item.line ? "puheenvuoro" : "tilanne"} ${own.indexOf(item) + 1} / ${own.length}`}</p>
        <div className="run-status">{statusBox}</div>
        {phase !== "over" && <>
          {item.heading && <h2 lang="fi">{item.heading}</h2>}
          {item.passage && <div className="exam-passage" lang="fi"><p>{item.passage}</p></div>}
          <p className="exam-prompt" lang="fi">{item.prompt}</p>
          {asText && <p className="exam-line" lang="fi" data-testid="talk-line">”{item.line!.text_fi}”</p>}
          {asText && <p className="voice-status warn" data-system-notice lang="uk">Репліка не прозвучала на цьому пристрої, тому її подано текстом.</p>}
          {!running && item.line && !asText && <button type="button" className="btn secondary" disabled={off} onClick={playLine}>Kuuntele puheenvuoro</button>}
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
