import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceCall, callDraft, callOf, callOutcomes, callResult, completeCall, createCall, discoveryModeNow, checkSeen, discoveryStatus, localDate, noteTurn, pauseProfile, restoreCallDraft,
  type CallDid, type CallEvent, type CallInput, type CallMode, type CallResult, type CallSession, type CallSet, type CallWay, type LearnerState, type PhoneCall } from "@hospodar/domain";
import { CALL_FRAMES, CALL_STALL, callLine, callSets } from "../content/phoneCalls.ts";
import { places } from "../content/places.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { callDrafts } from "../storage/practiceDrafts.ts";
import { useCallTakes, type Take } from "../ui/callTakes.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { Icon } from "../ui/icons.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { decodeSpeech } from "../ui/ownSpeech.ts";
import { OWN_TAKE_CONSENT_UK, OwnTakeRecorder, useTakeUrl } from "../ui/OwnTake.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { PassageButton } from "../ui/PassageButton.tsx";
import { recordingProblemUk, useRecordingProblem } from "../ui/recording.ts";
import { TrustNote } from "../ui/TrustNote.tsx";
import { whenUk } from "../ui/formatUk.ts";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { HOW, Slip } from "./BriefRun.tsx";
import { Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { OwnSpeechText } from "../ui/OwnSpeechText.tsx";
import { voicesOfFolder } from "../content/readers.ts";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** One turn of a call is short; a longer take is cut off. */
const TURN_MAX_MS = 60_000, MESSAGE_MAX_MS = 90_000;
/** From here on a silence before the answer is worth a word (our own choice, not a norm). */
const SLOW_START_SECONDS = 5;
const EMPTY: CallInput = { text: "", notes: ["", "", ""], did: ["", "", "", "", "", ""], after: "" };
const DID: readonly [CallDid, string][] = [["yes", "Так"], ["partly", "Частково"], ["no", "Ні"]];
const DID_UK: Record<CallDid, string> = { yes: "сказано все", partly: "сказано не все", no: "не сказано" };
/** What was heard and what was said are two results, said apart. */
const resultUk = (r: CallResult) => `Почуто й записано правильно: ${r.notes.right} з ${r.notes.of}. Сказано все, що треба, на твою думку: ${r.did.yes} з ${r.did.of}.`;
const placeUk = (s: CallSet) => places.find(p => p.id === s.place)?.title_uk ?? "";
const Voice = () => <p className="muted">{voicesOfFolder("phone-calls", "Усіх співрозмовників озвучує один синтетичний голос; на слух записи ніхто не перевіряв.")}</p>;

/** The call written down: what the partner said, line by line, with a possible answer. */
function Script({ call }: { call: PhoneCall }) {
  return (
    <ol className="call-script">
      {call.turns.map((t, i) => (
        <li key={t.partner_fi}>
          <p lang="fi">{t.partner_fi}</p>
          <p className="muted"><Uk text={t.partner_uk} /></p>
          <PassageButton src={callLine(call, i).src} span={[0, callLine(call, i).seconds]} label="Послухати" about={`репліка ${i + 1}`} />
          <p>Можлива відповідь: <span lang="fi">{t.model_fi}</span></p>
        </li>
      ))}
    </ol>
  );
}
/** What was agreed, with the words of the call that say it; a first answer is named when it was another one. */
function Agreed({ call, notes }: { call: PhoneCall; notes?: CallSession["notes"] }) {
  return (
    <ul className="skill-lines brief-keys">
      {call.notes.map((n, i) => (
        <li key={n.prompt_fi}><p lang="fi" className="brief-q">{n.prompt_fi}</p>
          <p><strong lang="fi">{n.answer_fi}</strong> <span className="muted">— <span lang="fi">{n.evidence_fi}</span></span></p>
          {notes && !notes.right[i] && <p>Твоя перша відповідь: {notes.first[i] ? <span lang="fi">{notes.first[i]}</span> : "порожньо"}</p>}</li>
      ))}
    </ul>
  );
}
/** One own answer: written, or heard back, or said without a recording. */
function Own({ text, take, turn, way }: { text: string; take: Take | undefined; turn: number; way: CallWay | null }) {
  if (way === "written") return <p>Твоя відповідь: {text ? <span lang="fi">{text}</span> : "порожньо"}</p>;
  return take ? <><p>Твоя відповідь:</p><audio controls preload="none" src={take.url} aria-label={`Твоя відповідь на репліку ${turn + 1}`} /></>
    : <p className="muted">Запису цієї відповіді немає. Пригадай, що було сказано.</p>;
}

/** «Розмова телефоном»: the calls by theme, or one of them open. */
export function CallScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: CallSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: CallSet; mode: CallMode | null } | null>(() => {
    const set = callSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `calls:${open.set.id}` : "list");
  const drafts = callDrafts.read();
  const unfinished = new Set(callSets.filter(s => restoreCallDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: CallSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...callSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <CallRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <CallReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: CallSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: новий дзвінок";
    if (st.state === "waiting") return `новий дзвінок — ${whenUk(st.opens, today)} · переглянути ще раз`;
    const o = callOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · у другому дзвінку почуто й записано ${o.notes.right} з ${o.notes.of}` : "пройдено"} · переглянути ще раз`;
  };
  return (
    <section className="panel" data-accent="speaking" aria-labelledby="calls-list-title">
      <Eyebrow accent="speaking">Навчання · розмова</Eyebrow>
      <h1 id="calls-list-title">Розмова телефоном</h1>
      <p>Співрозмовник говорить, ти одразу відповідаєш, і розмова йде далі. Потім записуєш, про що домовлено, і слухаєш власні відповіді.</p>
      <TrustNote many of={callSets}>Програма не розпізнає, що ти кажеш, і не оцінює цього.</TrustNote>
      <ul className="choices" aria-label="Дзвінки за темами">
        {sets.map(s => (
          <li key={s.id}><button type="button" className="choice" data-opens={`calls:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span>{s.title_uk}</span>
            <span className="choice-uk">{placeUk(s)}</span>
            <small>{s.level} · {note(s)}</small>
          </button></li>
        ))}
      </ul>
      <Voice />
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its two calls and after them: the calls met, written down; the second only once it was made. */
function CallReread({ set, state, onExit, exitLabel = "До списку" }: { set: CallSet; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = callOutcomes(set.id, state.attempts);
  const part = (call: PhoneCall, r: CallResult | null) => (<>
    {r && <p>{resultUk(r)}</p>}
    <p><Uk text={call.situation_uk} /></p>
    <Script call={call} />
    <h2>Про що домовлено</h2>
    <Agreed call={call} />
  </>);
  return (
    <section className="panel" aria-labelledby="call-read-title">
      <p className="eyebrow">Навчання · розмова телефоном</p>
      <h1 id="call-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Новий дзвінок на цю тему — {whenUk(status.opens, localDate())}.</p>}
      {part(set.call, o.run)}
      {checkSeen(status) && <><h2>Другий дзвінок: {set.delayed_check.call.title_uk}</h2>{part(set.delayed_check.call, o.check)}</>}
      <Voice />
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/**
 * One phone call. The learner's own press starts it; from then on each line of the partner follows the learner's «Готово» or,
 * when the learner has chosen practice windows, the end of the window. In `preview` (reviewer) nothing is persisted; a
 * learner's run is saved at its end.
 */
export function CallRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: CallSet; mode: CallMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreCallDraft(callDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<CallSession>(() => kept?.session ?? createCall(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<CallEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<CallInput>(() => kept ? { ...kept.draft.input, notes: EMPTY.notes.map((_, i) => kept.draft.input.notes[i] ?? ""), did: EMPTY.did.map((_, i) => kept.draft.input.did[i] ?? "") } : EMPTY);
  const [way, setWay] = useState<CallWay>("aloud");
  const [timed, setTimed] = useState(false);
  const [consent, setConsent] = useState(false);
  // Where the call stands: not running yet (also after a reload), the partner's line, the own turn, a line that did not play.
  const [line, setLine] = useState<"still" | "partner" | "mine" | "failed">("still");
  const [asked, setAsked] = useState(0);
  const [read, setRead] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const [starts, setStarts] = useState<Record<number, number>>({});
  const [message, setMessage] = useTakeUrl();
  const [aloud, setAloud] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null), audio = useRef<HTMLAudioElement>(null), field = useRef<HTMLTextAreaElement>(null), lineText = useRef<HTMLParagraphElement>(null);
  const own = useCallTakes(TURN_MAX_MS);
  const call = callOf(set, session.mode), check = session.mode === "check", phase = session.phase;
  const at = Math.min(session.said.length, call.turns.length - 1), turn = call.turns[at]!, src = callLine(call, at).src;
  const { problem, failed, recheck } = useRecordingProblem(phase === "call" ? src : null);
  useLayoutEffect(() => { startStep(heading.current); }, [phase]);
  // A button of the call that has gone takes the focus with it: it returns to the text that came, or to the heading.
  useLayoutEffect(() => { if (phase === "call" && document.activeElement === document.body) (lineText.current ?? heading.current)?.focus({ preventScroll: true }); }, [line, read, asked]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = callDraft(set, session.mode, reviews, events, input);
      if (d) callDrafts.write(set.id, d); else callDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершену розмову: після перезавантаження вона почнеться заново."); }
  }, [events, input]);
  // The practice window runs only in the own turn.
  useEffect(() => {
    if (phase !== "call" || line !== "mine" || !session.timed) { setLeft(null); return; }
    const until = Date.now() + turn.seconds * 1000;
    setLeft(turn.seconds);
    const id = window.setInterval(() => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 250);
    return () => window.clearInterval(id);
  }, [phase, line, at, session.timed]);
  useEffect(() => { if (left === 0) said(); }, [left]);
  // How long the partner waited: read from the own takes on the device, once the call is over.
  useEffect(() => {
    if (phase !== "look") return;
    let on = true;
    void (async () => {
      for (const [i, t] of Object.entries(own.takes)) {
        try {
          const { samples, rate } = await decodeSpeech(t.sound), p = pauseProfile(samples, rate);
          if (on && typeof p === "object") setStarts(x => ({ ...x, [i]: p.runs[0]!.start }));
        } catch { /* this browser cannot read its own recording: the answer is still there to be heard */ }
      }
    })();
    return () => { on = false; };
  }, [phase, own.takes]);

  const act = (ev: CallEvent) => { setError(null); setSession(advanceCall(session, set, ev)); setEvents(e => [...e, ev]); setInput(EMPTY); };
  /** The partner's line `i`: after the learner's own press, or when a window the learner has chosen is over. */
  function play(i: number) {
    const a = audio.current;
    if (!a) return;
    setLine("partner");
    a.src = callLine(call, i).src;
    a.play().catch((e: unknown) => { if ((e as { name?: string })?.name !== "AbortError") { failed(); setLine("failed"); } });
  }
  const mine = () => { setLine("mine"); own.begin(at); if (session.way === "written") field.current?.focus({ preventScroll: true }); };
  async function dial() {
    if (asking) return;
    if (way === "aloud" && consent && own.mic !== "on") { setAsking(true); await own.open(); setAsking(false); }
    if (phase === "ready") act({ type: "DIAL", way, timed: way === "aloud" && timed });
    play(at);
  }
  function said() {
    if (line !== "mine") return;
    own.end();
    const last = at === call.turns.length - 1;
    act({ type: "SAID", text: input.text, asked, read });
    setAsked(0); setRead(false);
    if (last) { setLine("still"); own.close(); } else play(at + 1);
  }
  function repeat() {
    if (line !== "mine") return;
    own.end(false);
    setAsked(n => n + 1); recheck();
    play(at);
  }
  /** The last step of a run: a learner's run is saved first and shown as saved only after an exact readback. */
  async function finish(ev: CallEvent) {
    const done = advanceCall(session, set, ev);
    if (!learner) { setSession(done); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeCall(snapshot.state, done, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(x => [...x, ev]); setInput(EMPTY); setSaveState("saved");
      try { callDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Написане залишилося на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const put = (i: number, value: string) => setInput(x => ({ ...x, notes: x.notes.map((v, k) => k === i ? value : v) }));
  function submitNotes(e: FormEvent) {
    e.preventDefault();
    const right = session.notes?.right;
    act(right ? { type: "NOTES_AGAIN", answers: right.map((ok, i) => ok ? null : input.notes[i] ?? "") } : { type: "NOTES", answers: call.notes.map((_, i) => input.notes[i] ?? "") });
  }
  function submitLook(e: FormEvent) {
    e.preventDefault();
    if (input.did.some(d => d === "")) { setError("Познач кожну відповідь: так, частково чи ні."); return; }
    act({ type: "LOOK", did: input.did as CallDid[] });
  }
  function submitMessage(e: FormEvent) {
    e.preventDefault();
    const ev: CallEvent = { type: "AFTER", answer: input.after, aloud: aloud || !!message };
    if (!input.after.trim() && !ev.aloud) { setError("Спершу залиш повідомлення: вголос або письмово."); return; }
    void finish(ev);
  }

  const notes = session.notes, again = phase === "notesAgain", heard = !notes?.right.includes(false), repaired = !!notes?.againRight && !notes.againRight.includes(false);
  const title = { ready: call.title_uk, call: call.title_uk, notes: "Про що домовлено?", notesAgain: "Послухай ці місця ще раз", look: "Твої відповіді", models: "Можливі відповіді", after: "Щось змінилося", done: "Готово" }[phase];
  const slow = Object.values(starts).some(s => s >= SLOW_START_SECONDS);
  const written = session.way === "written", saveLabel = saveState === "saving" ? "Зберігаю…" : "Завершити";
  const problemText = error && <p className="feedback error" role="alert">{error}</p>;
  const noteField = (i: number) => {
    const n = call.notes[i]!;
    return (
      <div className={again ? "brief-again" : undefined} key={n.prompt_fi}>
        <label className="field" htmlFor={`call-n${i}`}><span lang="fi">{n.prompt_fi}</span></label>
        {again && <>
          {notes!.first[i] && <p>Твоя відповідь: <span lang="fi">{notes!.first[i]}</span></p>}
          <Slip detail={n} written={notes!.first[i]!} />
          <PassageButton src={callLine(call, noteTurn(call, n)).src} span={[0, callLine(call, noteTurn(call, n)).seconds]} label="Послухати цю репліку" about={n.prompt_fi} />
        </>}
        <input id={`call-n${i}`} className="answer brief-field" lang="fi" inputMode={HOW[n.kind].mode} aria-describedby={`call-h${i}`} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={60} value={input.notes[i] ?? ""} onChange={e => put(i, e.target.value)} />
        <p className="muted brief-how" id={`call-h${i}`}>{n.kind === "word" ? "коротко, фінською" : HOW[n.kind].uk}</p>
        {n.kind === "word" && <FinnishLetters target={`call-n${i}`} />}
      </div>
    );
  };
  const consentBox = own.supported && <label className="radio"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> <span>{OWN_TAKE_CONSENT_UK}</span></label>;

  return (
    <section className="panel" aria-labelledby="call-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>{phase === "call" ? `Розмова телефоном · репліка\u00a0${at + 1}\u00a0з\u00a0${call.turns.length}` : "Навчання · розмова телефоном"}</span></p>
      <h1 id="call-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={set.id} answered={phase === "done"} />
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершену розмову відновлено з цього пристрою — з того самого місця. Записи голосу не зберігаються, тож їх уже немає.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}
      {/* The partner's voice: no controls, one line at a time, started by the learner's own button (or window). */}
      <audio ref={audio} preload="none" data-media-context="learn-task" onEnded={mine} onRateChange={e => { if (e.currentTarget.playbackRate !== 1) e.currentTarget.playbackRate = 1; }} onError={() => { if (phase === "call") { failed(); setLine("failed"); } }} />

      {phase === "ready" && (<>
        <p><Uk text={call.situation_uk} /></p>
        <p><strong>Мета:</strong> {call.goal_uk}</p>
        {!check && <>
          <h2>Про що буде мова</h2>
          <ol className="call-plan">{call.turns.map(t => <li key={t.cue_uk}>{t.cue_uk}</li>)}</ol>
          <details className="why"><summary>Фрази для телефону</summary><ul className="skill-lines">{CALL_FRAMES.map(f => <li key={f.fi}><p lang="fi">{f.fi}</p><p className="muted">{f.uk}</p></li>)}</ul></details>
        </>}
        <fieldset className="choices-set"><legend>Як відповідати</legend>
          <label className="radio"><input type="radio" name="call-way" checked={way === "aloud"} onChange={() => setWay("aloud")} /> <span>Уголос, як у справжній розмові</span></label>
          <label className="radio"><input type="radio" name="call-way" checked={way === "written"} onChange={() => setWay("written")} /> <span>Письмово</span></label>
        </fieldset>
        {way === "aloud" && <>
          <label className="radio"><input type="checkbox" checked={timed} onChange={e => setTimed(e.target.checked)} /> <span>Обмежити час: на відповідь 10–25 секунд, потім розмова йде далі сама. Це навчальний час, а не правило іспиту.</span></label>
          {consentBox}
        </>}
        <p className="muted">Реплік на екрані не видно, але можна попросити повторити.{check ? " Це новий дзвінок, тому плану й готових фраз немає." : ""}</p>
        <div className="actions"><button type="button" className="btn" disabled={asking} onClick={() => void dial()}><Icon name="speaking" /> {call.incoming ? "Відповісти на дзвінок" : "Подзвонити"}</button></div>
        <Voice />
      </>)}

      {phase === "call" && (<>
        {own.mic === "denied" && <p className="feedback warn" role="alert">Мікрофон недоступний або доступ не дозволено. Розмова йде без запису: відповідай уголос.</p>}
        {line === "still" && (<>
          <p>Розмову перервано. Співрозмовник повторить останню репліку.</p>
          {!written && consentBox}
          <div className="actions"><button type="button" className="btn" disabled={asking} onClick={() => void dial()}><Icon name="speaking" /> Продовжити розмову</button></div>
        </>)}
        {line === "failed" && (
          <div className="feedback warn" role="alert" data-testid="recording-problem">
            <p>{recordingProblemUk(problem ?? "failed", src)}</p>
            <div className="actions">
              <button type="button" className="btn secondary" onClick={() => { recheck(); play(at); }}>Спробувати ще раз</button>
              <button type="button" className="btn secondary" onClick={() => { setRead(true); mine(); }}>Прочитати репліку</button>
            </div>
          </div>
        )}
        {line !== "still" && (<>
          <p role="status" className="call-now" data-line={line}>{line === "partner" ? "Говорить співрозмовник" : line === "mine" ? own.recording ? "Твоя черга. Іде запис" : "Твоя черга" : ""}
            {left !== null && <span className="call-left" aria-hidden="true">{left} с</span>}</p>
          <p className="call-cue">{turn.cue_uk}</p>
          {read && <p lang="fi" ref={lineText} tabIndex={-1} className="own-answer-text" data-testid="call-line-text">{turn.partner_fi}</p>}
          {written && <>
            <label className="field" htmlFor="call-text">Твоя відповідь фінською</label>
            <textarea id="call-text" ref={field} className="answer" lang="fi" rows={3} maxLength={400} value={input.text} onChange={e => setInput(x => ({ ...x, text: e.target.value }))} />
            <FinnishLetters target="call-text" />
          </>}
          {!session.timed && line === "mine" && !written && <p className="muted">Орієнтовно {turn.seconds} секунд.</p>}
          <div className="actions">
            <button type="button" className="btn" aria-disabled={line !== "mine"} onClick={said}>{at === call.turns.length - 1 ? "Готово, кінець розмови" : "Готово, слухаю далі"}</button>
            <button type="button" className="btn secondary" aria-disabled={line !== "mine"} onClick={repeat}><Icon name="play" /> Попросити повторити</button>
            {asked > 0 && !read && line !== "failed" && <button type="button" className="btn secondary" aria-disabled={line !== "mine"} onClick={() => { if (line === "mine") setRead(true); }}>Прочитати репліку</button>}
          </div>
          {!read && <p className="muted">Не все зрозуміло? Скажи <span lang="fi">Anteeksi, en ihan ymmärtänyt</span> і попроси повторити.</p>}
          {read && <p className="muted">Те, що прочитано, не рахується як почуте.</p>}
        </>)}
      </>)}

      {(phase === "notes" || again) && (
        <form onSubmit={submitNotes} noValidate>
          <p>{again ? `${notes!.right.includes(true) ? "Решта правильно. " : ""}Ось репліки, де це сказано. Рахується лише перша спроба.` : "Запиши з пам'яті. Що не запам'яталося, лиши порожнім."}</p>
          {call.notes.map((_, i) => again && notes!.right[i] ? null : noteField(i))}
          <div className="actions">
            <button type="submit" className="btn">{again ? "Перевірити ще раз" : "Перевірити"}</button>
            {again && <button type="button" className="btn secondary" onClick={() => act({ type: "SKIP_AGAIN" })}>Показати відповіді</button>}
          </div>
        </form>
      )}

      {phase === "look" && (
        <form onSubmit={submitLook} noValidate>
          {repaired && <p className="feedback" role="status">З другого разу все правильно. У підсумку рахується лише перша спроба.</p>}
          {heard && <p className="feedback" role="status">Усе, про що домовлено, записано правильно.</p>}
          <h2>Про що домовлено</h2>
          <Agreed call={call} notes={notes} />
          <h2>Що сказано у відповідь</h2>
          <p>{written ? "Перечитай" : "Послухай"} себе й дай відповідь на питання під кожною реплікою. Приклади будуть після цього.</p>
          {slow && <p className="feedback" role="status">На одну з відповідей довелося довго чекати. Щоб виграти час, скажи: <span lang="fi">{CALL_STALL.fi}</span></p>}
          <ol className="call-script">
            {call.turns.map((t, i) => (
              <li key={t.partner_fi}>
                <p lang="fi">{t.partner_fi}</p>
                <p className="muted"><Uk text={t.partner_uk} /></p>
                <Own text={session.said[i]!.text} take={own.takes[i]} turn={i} way={session.way} />
                {starts[i] !== undefined && <p className="muted">До першого слова: приблизно {Math.round(starts[i]!)} с.</p>}
                <fieldset className="choices-set call-did"><legend>{t.check_uk}</legend>
                  {DID.map(([d, label]) => <label key={d} className="radio"><input type="radio" name={`call-did-${i}`} checked={input.did[i] === d} onChange={() => setInput(x => ({ ...x, did: x.did.map((v, k) => k === i ? d : v) }))} /> <span>{label}</span></label>)}
                </fieldset>
              </li>
            ))}
          </ol>
          {problemText}
          <div className="actions"><button type="submit" className="btn">Показати приклади</button></div>
        </form>
      )}

      {phase === "models" && (<>
        <p>Це лише один із можливих варіантів. Візьми з нього фразу, якої тобі бракувало, і скажи її вголос.</p>
        <ol className="call-script">
          {call.turns.map((t, i) => (
            <li key={t.partner_fi}>
              <p lang="fi">{t.partner_fi}</p>
              <Own text={session.said[i]!.text} take={own.takes[i]} turn={i} way={session.way} />
              <p className="muted">На твою думку: {DID_UK[session.did![i]!]}.</p>
              <p>Можлива відповідь: <strong lang="fi">{t.model_fi}</strong></p>
            </li>
          ))}
        </ol>
        {written && <OwnTextLook id="call-look" texts={[session.said.map(s => s.text).filter(Boolean).join("\n")]} spoken />}
        {problemText}
        <div className="actions"><button type="button" className="btn" disabled={saveState === "saving"} onClick={() => check ? void finish({ type: "CONTINUE" }) : act({ type: "CONTINUE" })}>{check ? saveLabel : "Далі: щось змінилося"}</button></div>
      </>)}

      {phase === "after" && (<>
        <p><Uk text={set.after_uk} /></p>
        <OwnTakeRecorder consent={consent} onConsent={setConsent} url={message} onUrl={setMessage} maxMs={MESSAGE_MAX_MS} audioLabel="Запис твого повідомлення" deniedHint="Скажи повідомлення вголос без запису."
          hint="Послухай себе: чи ясно, хто дзвонить, що змінилося і чого ти просиш?" />
        <label className="radio"><input type="checkbox" checked={aloud} onChange={e => setAloud(e.target.checked)} /> <span>Повідомлення сказано вголос</span></label>
        <form onSubmit={submitMessage} noValidate>
          <label className="field" htmlFor="call-after">Або напиши його фінською. Повідомлення не оцінюється</label>
          <textarea id="call-after" className="answer" lang="fi" rows={4} maxLength={1600} value={input.after} onChange={e => setInput(x => ({ ...x, after: e.target.value }))} />
          <FinnishLetters target="call-after" />
          {problemText}
          <div className="actions">
            <button type="submit" className="btn" disabled={saveState === "saving"}>{saveLabel}</button>
            <button type="button" className="btn secondary" disabled={saveState === "saving"} onClick={() => void finish({ type: "SKIP_AGAIN" })}>Завершити без повідомлення</button>
          </div>
        </form>
      </>)}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="call-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>{resultUk(callResult(session, set))}</p>
          {learner && !check && savedDue && <p>{whenUk(savedDue, localDate()).replace(/^./u, c => c.toLocaleUpperCase("uk"))} — новий дзвінок на цю тему, без плану.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цю тему завершено." />}
        </div>
        {session.after?.answer && <><h2>Твоє повідомлення</h2><p lang="fi" className="own-answer-text">{session.after.answer}</p><OwnTextLook id="call-after-look" texts={[session.after.answer]} spoken /></>}
        {message && !session.after?.answer && <OwnSpeechText id="call-message" url={message} />}
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний дзвінок</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
    </section>
  );
}
