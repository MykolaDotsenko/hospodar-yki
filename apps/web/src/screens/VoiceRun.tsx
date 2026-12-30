import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceVoiceRun, completeVoiceRun, createVoiceRun, discoveryModeNow, checkSeen, discoveryStatus, lengthSlips, localDate, markShared, restoreVoiceDraft, voiceAt, voiceCounts,
  voiceDraft, voiceGapParts, voiceItems, voiceOutcomes, type LearnerState, type VoiceAnswer, type VoiceCounts, type VoiceEvent, type VoiceMode, type VoiceSentence, type VoiceSession,
  type VoiceSet } from "@hospodar/domain";
import { VOICE_CREDIT, sentenceVoiceCount, soundVoices } from "../content/soundAudio.ts";
import { voiceSets } from "../content/voiceSentences.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { voiceDrafts } from "../storage/practiceDrafts.ts";
import { CreditLine } from "../ui/CreditLine.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OwnTakeRecorder, useTakeUrl } from "../ui/OwnTake.tsx";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { VoiceButtons } from "../ui/VoiceButtons.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { Highlighted, Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { startStep } from "../ui/stepStart.ts";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const VOICES: [string, string, string] = ["голос", "голоси", "голосів"];
const SENTENCES: [string, string, string] = ["речення", "речення", "речень"];
const OWN_TAKE_MAX_MS = 30_000;
const countsUk = (c: VoiceCounts) => `Зміст зрозуміло одразу: ${c.meaning.right} з ${c.meaning.of}. Слова на слух: ${c.gaps.right} з ${c.gaps.of}.`;

/** A sentence after its answers: what was said, what it means, the learner's own two answers, and both voices again. */
function Answered({ set, mode, at, item, answer }: { set: VoiceSet; mode: VoiceMode; at: number; item: VoiceSentence; answer?: VoiceAnswer }) {
  const slips = answer?.gap && !answer.gap.correct ? lengthSlips(item.gap_fi, answer.gap.answer) : [];
  return (<div className="input-answered">
    <p className="prompt" lang="fi"><Highlighted text={item.text_fi} target={item.gap_fi} /></p>
    <p className="muted">{item.translation_uk}</p>
    {answer && !answer.correct && <p>Зміст: <span lang="fi">{item.options_fi[item.correct_index]}</span> Твоя відповідь: <span lang="fi">{item.options_fi[answer.option]}</span></p>}
    {answer?.gap && (answer.gap.correct
      ? <p>Пропущені слова записано правильно.</p>
      : <><p>У записі: <span lang="fi">{markShared(item.gap_fi, answer.gap.answer).map((w, i) => <span key={i}>{i > 0 && " "}{w.shared ? w.word : <mark className="discovery-target">{w.word}</mark>}</span>)}</span></p>
          <p>Твоє: <span lang="fi">{answer.gap.answer}</span></p></>)}
    {slips.map(x => <p key={x.said}>Довжина звука: прозвучало <span lang="fi">{x.said}</span>, у тебе <span lang="fi">{x.written}</span>.</p>)}
    <p className="muted"><Uk text={item.why_uk} /></p>
    <VoiceButtons voices={soundVoices(set.id, mode, at)} label={`Послухай ще раз: ${item.text_fi}`} whole="Усе речення" />
  </div>);
}

/** «Речення двома голосами»: the sets, or one of them open. */
export function VoiceScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: VoiceSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: VoiceSet; mode: VoiceMode | null } | null>(() => {
    const set = voiceSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `voices:${open.set.id}` : "list");
  const drafts = voiceDrafts.read();
  const unfinished = new Set(voiceSets.filter(s => restoreVoiceDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: VoiceSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...voiceSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <VoiceRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <VoiceReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: VoiceSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого кроку";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "перевірка сьогодні: нові речення";
    if (st.state === "waiting") return `перевірка на нових реченнях — ${whenUk(st.opens, today)} · послухати ще раз`;
    const o = voiceOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · через тиждень зміст ${o.meaning.right} з ${o.meaning.of}, слова ${o.gaps.right} з ${o.gaps.of}` : "пройдено"} · послухати ще раз`;
  };
  return (
    <section className="panel" data-accent="listening" aria-labelledby="voice-list-title">
      <Eyebrow accent="listening">Навчання · аудіювання</Eyebrow>
      <h1 id="voice-list-title">Речення двома голосами</h1>
      <p>Одне речення читають двоє різних людей. З першим голосом визнач, про що воно. З другим — допиши слова, яких бракує в тексті.</p>
      <TrustNote many of={voiceSets} />
      <ul className="choices" aria-label="Набори речень">
        {sets.map(s => (
          <li key={s.id}><button type="button" className="choice" data-opens={`voices:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span>{s.title_uk}</span>
            <span className="choice-uk">{s.focus_uk}</span>
            <small>{s.level} · {countUk(s.items.length, SENTENCES)}, {countUk(sentenceVoiceCount(s, "discover"), VOICES)} · {note(s)}</small>
          </button></li>
        ))}
      </ul>
      <p className="muted">Речення прочитали носії фінської; це читання вголос, не розмова. Записи звірено з текстом автоматично, на слух їх ніхто не перевіряв.</p>
      <CreditLine c={VOICE_CREDIT} />
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its runs and after them: the sentences met, in both voices; the check's only once it was answered. */
function VoiceReread({ set, state, onExit, exitLabel = "До списку" }: { set: VoiceSet; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = voiceOutcomes(set.id, state.attempts);
  const parts = [{ mode: "discover" as const, out: o.run, title: "Перший раз" }, ...(checkSeen(status) ? [{ mode: "check" as const, out: o.check, title: "Через тиждень, нові речення" }] : [])];
  return (
    <section className="panel" aria-labelledby="voice-read-title">
      <p className="eyebrow">Навчання · речення двома голосами</p>
      <h1 id="voice-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Перевірка на нових реченнях — {whenUk(status.opens, localDate())}. Їх тут не показано.</p>}
      {parts.map(p => (
        <div key={p.mode}>
          <h2>{p.title}</h2>
          {p.out && <p>{countsUk(p.out)}</p>}
          <ul className="skill-lines">{voiceItems(set, p.mode).map((i, at) => <li key={i.text_fi}><Answered set={set} mode={p.mode} at={at} item={i} /></li>)}</ul>
        </div>
      ))}
      <CreditLine c={VOICE_CREDIT} />
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** One sentence said aloud after its model; the take stays in this tab and is never judged. */
function SayAloud({ set, at, consent, onConsent }: { set: VoiceSet; at: number; consent: boolean; onConsent: (v: boolean) => void }) {
  const [url, setUrl] = useTakeUrl();
  const item = set.items[at]!;
  return (
    <li>
      <p className="prompt" lang="fi">{item.text_fi}</p>
      <VoiceButtons voices={soundVoices(set.id, "discover", at)} label={`Зразок: ${item.text_fi}`} whole="Усе речення" />
      <OwnTakeRecorder consent={consent} onConsent={onConsent} url={url} onUrl={setUrl} maxMs={OWN_TAKE_MAX_MS} audioLabel={`Твій запис: ${item.text_fi}`}
        deniedHint="Скажи речення вголос без запису." hint="Послухай себе, потім зразок: чи паузи й наголоси там само?" />
    </li>
  );
}

/**
 * One run of a set. In the first run each sentence is followed by its key; the check asks both new sentences first. In
 * `preview` (reviewer) nothing is persisted; a learner run is saved at its end.
 */
export function VoiceRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: VoiceSet; mode: VoiceMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreVoiceDraft(voiceDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<VoiceSession>(() => kept?.session ?? createVoiceRun(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<VoiceEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [sounded, setSounded] = useState<string | null>(null);              // the step whose recording really sounded
  const [slowed, setSlowed] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const items = voiceItems(set, session.mode), check = session.mode === "check", at = voiceAt(session), item = items[at], answer = session.answers[at];
  const step = `${session.phase}:${at}`, heardIt = sounded === step;
  const clip = session.phase === "listen" || session.phase === "gap" ? soundVoices(set.id, session.mode, at)[session.phase === "gap" ? 1 : 0] : undefined;
  useLayoutEffect(() => { startStep(heading.current); }, [session.phase, at]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = voiceDraft(set, session.mode, reviews, events, input);
      if (d) voiceDrafts.write(set.id, d); else voiceDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  const act = (ev: VoiceEvent) => {
    setError(null);
    try { setSession(advanceVoiceRun(session, set, ev)); setEvents(e => [...e, ev]); setInput(""); }
    catch { setError("Спершу напиши, що чуєш."); }
  };
  async function finish() {
    const ev: VoiceEvent = { type: "CONTINUE" }, done = advanceVoiceRun(session, set, ev);
    if (!learner) { setSession(done); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeVoiceRun(snapshot.state, done, set, sentenceVoiceCount(set, session.mode));
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(e => [...e, ev]); setSaveState("saved");
      try { voiceDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Відповіді залишилися на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const title = { listen: `Речення ${at + 1} з ${items.length}: про що воно?`, gap: "Той самий текст, інший голос", key: answer?.correct ? "Так, саме про це" : "Тут ішлося про інше",
    keys: "Речення перевірки", say: "Скажи сам(а)", done: "Готово" }[session.phase];
  const finishButton = <button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish()}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button>;
  const [before, after] = item && session.phase === "gap" ? voiceGapParts(item) : ["", ""];

  return (
    <section className="panel" aria-labelledby="voice-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Навчання · {check ? "перевірка через тиждень" : set.title_uk}</span></p>
      <h1 id="voice-title" ref={heading} tabIndex={-1}>{title}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; дані відповіді збережено.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {clip && (<>
        {check && at === 0 && session.phase === "listen" && <p>Нові речення на ту саму тему. Ключі — після останньої відповіді.</p>}
        {session.phase === "gap" && <p>Речення читає інша людина. Допиши слова, яких бракує.</p>}
        <TaskAudio key={`${step}:${clip.src}`} context="learn-task" src={clip.src} label="Запис речення" hint="Без звуку це завдання не зробити — повернися до нього пізніше."
          onStarted={() => setSounded(step)} onSlower={() => setSlowed(step)} />
        {slowed === step && <p className="muted" role="status">До відповіді запис звучить у звичайному темпі. Повільніше можна послухати після неї.</p>}
      </>)}

      {session.phase === "listen" && item && (<>
        <fieldset className="choices-set">
          <legend lang="fi">{item.question_fi}</legend>
          {item.options_fi.map((o, i) => (
            <button key={o} type="button" className="choice" disabled={!heardIt} aria-describedby={heardIt ? undefined : "voice-listen-first"} onClick={() => act({ type: "CHOOSE", option: i })}><span lang="fi">{o}</span></button>
          ))}
        </fieldset>
        <p className="muted" id="voice-listen-first">{heardIt ? "Можна послухати ще раз. Відповідь не можна буде змінити." : "Спершу послухай запис — тоді відкриються відповіді."}</p>
      </>)}

      {session.phase === "gap" && item && (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); act({ type: "SUBMIT_GAP", answer: input }); }} noValidate>
          <p className="prompt" lang="fi">{before}<span aria-hidden="true">________</span><span className="visually-hidden" lang="uk"> пропуск </span>{after}</p>
          <label className="field" htmlFor="voice-gap">Пропущені слова ({item.gap_fi.split(" ").length})</label>
          <input id="voice-gap" className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={400} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="voice-gap" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={!heardIt && !input}>{check ? "Готово, далі" : "Порівняти із записом"}</button></div>
        </form>
      )}

      {session.phase === "key" && item && (<>
        <div className="feedback" role="status"><Answered set={set} mode={session.mode} at={at} item={item} answer={answer} /></div>
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>{session.answers.length < items.length ? "Далі: нове речення" : "Далі: сказати вголос"}</button></div>
      </>)}

      {session.phase === "keys" && (<>
        <ul className="skill-lines">{items.map((i, n) => <li key={i.text_fi}><Answered set={set} mode="check" at={n} item={i} answer={session.answers[n]} /></li>)}</ul>
        {error && <p className="feedback error" role="alert">{error}</p>}
        <div className="actions">{finishButton}</div>
      </>)}

      {session.phase === "say" && (<>
        <p>Послухай речення. Потім кажи його вголос разом із голосом, а тоді — самостійно. Вимову тут не оцінюємо.</p>
        <ul className="skill-lines">{set.say.map(i => <SayAloud key={i} set={set} at={i} consent={consent} onConsent={setConsent} />)}</ul>
        {error && <p className="feedback error" role="alert">{error}</p>}
        <div className="actions">{finishButton}</div>
      </>)}

      {session.phase === "done" && (
        <div className="feedback" role="status" data-testid="voice-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>{countsUk(voiceCounts(session))} Різних голосів: {sentenceVoiceCount(set, session.mode)}.</p>
          {learner && !check && savedDue && <p>Перевірка — {whenUk(savedDue, localDate())}: {countUk(set.delayed_check.items.length, SENTENCES)}, яких ще не було.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
          <div className="actions">
            {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний набір</button>}
            <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
          </div>
        </div>
      )}
      <CreditLine c={VOICE_CREDIT} />
    </section>
  );
}
