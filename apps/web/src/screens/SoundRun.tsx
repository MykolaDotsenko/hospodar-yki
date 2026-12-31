import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceSound, completeSound, createSound, discoveryModeNow, checkSeen, discoveryStatus, lengthLetters, lengthSlips, localDate, markShared, restoreSoundDraft, soundAt,
  soundDraft, soundHeard, soundOutcomes, soundPairOf, soundPart, type LearnerState, type SoundEvent, type SoundItem, type SoundLength, type SoundMode, type SoundPair,
  type SoundSession, type SoundSet } from "@hospodar/domain";
import { SOUND_CREDIT, soundVoiceCount, soundVoices } from "../content/soundAudio.ts";
import { soundSets } from "../content/soundLength.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { soundDrafts } from "../storage/practiceDrafts.ts";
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
const PHRASES: [string, string, string] = ["фраза", "фрази", "фраз"];
const OWN_TAKE_MAX_MS = 15_000;

/** A word with the letters marked whose length decides (bold + underline, not colour alone). */
function Word({ word, other }: { word: string; other: string }) {
  return <span lang="fi">{lengthLetters(word, other).map((l, i) => l.cue ? <mark key={i} className="discovery-target">{l.text}</mark> : l.text)}</span>;
}
function Pairs({ pairs }: { pairs: readonly SoundPair[] }) {
  return (
    <ul className="skill-lines" aria-label="Коротке і довге">
      {pairs.map(p => <li key={p.short_fi}><Word word={p.short_fi} other={p.long_fi} /> — {p.short_uk}; <Word word={p.long_fi} other={p.short_fi} /> — {p.long_uk}</li>)}
    </ul>
  );
}
function Rule({ set }: { set: SoundSet }) {
  return <><p className="discovery-rule"><Uk text={set.rule_uk} /></p><Pairs pairs={set.pairs} /></>;
}
/** A phrase after its answer: what was said, what it means, and the same phrase in every voice. */
function Answered({ set, mode, at, item, heard }: { set: SoundSet; mode: SoundMode; at: number; item: SoundItem; heard?: SoundLength }) {
  const { pair, said } = soundPairOf(set, item)!;
  const [word, other] = said === "short" ? [pair.short_fi, pair.long_fi] : [pair.long_fi, pair.short_fi];
  return (<div className="input-answered">
    <p className="prompt" lang="fi"><Highlighted text={item.text_fi} target={item.target_fi} /></p>
    <p className="muted">{item.translation_uk}</p>
    <p>Прозвучало <Word word={word} other={other} /> — {said === "short" ? pair.short_uk : pair.long_uk}.</p>
    {heard && heard !== said && <p>Твоя відповідь: <Word word={other} other={word} /> — {said === "short" ? pair.long_uk : pair.short_uk}.</p>}
    <p className="muted"><Uk text={item.why_uk} /></p>
    <VoiceButtons voices={soundVoices(set.id, mode, at)} label={`Послухай ще раз: ${item.text_fi}`} />
  </div>);
}
const heardUk = (h: { right: number; of: number }) => `${h.right} з ${h.of}`;

/** «Довгі й короткі звуки»: the sets, or one of them open. */
export function SoundScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: SoundSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: SoundSet; mode: SoundMode | null } | null>(() => {
    const set = soundSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `sound:${open.set.id}` : "list");
  const drafts = soundDrafts.read();
  const unfinished = new Set(soundSets.filter(s => restoreSoundDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: SoundSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...soundSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <SoundRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <SoundReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: SoundSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого кроку";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "перевірка сьогодні: нові фрази, нові голоси";
    if (st.state === "waiting") return `перевірка з новими голосами — ${whenUk(st.opens, today)} · послухати фрази ще раз`;
    const o = soundOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · нові голоси через тиждень: ${heardUk(o.heard)}` : "пройдено"} · послухати фрази ще раз`;
  };
  return (
    <section className="panel" data-accent="listening" aria-labelledby="sound-list-title">
      <Eyebrow accent="listening">Навчання · аудіювання</Eyebrow>
      <h1 id="sound-list-title">Довгі й короткі звуки</h1>
      <p><span lang="fi">Sitä</span> чи <span lang="fi">siitä</span>? <span lang="fi">Auton</span> чи <span lang="fi">autoon</span>? У фінській довжина звука змінює слово. Послухай живі голоси й визнач, що прозвучало.</p>
      <TrustNote many of={soundSets} />
      <ul className="choices" aria-label="Набори звуків">
        {sets.map(s => (
          <li key={s.id}><button type="button" className="choice" data-opens={`sound:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span><Uk text={s.title_uk} /></span>
            <span className="choice-uk"><Uk text={s.focus_uk} /></span>
            <small>{s.level} · {countUk(soundVoiceCount(s, "discover"), VOICES)} · {note(s)}</small>
          </button></li>
        ))}
      </ul>
      <p className="muted">Фрази прочитали носії фінської; це читання вголос, не розмова. Записи звірено з текстом автоматично, на слух їх ніхто не перевіряв.</p>
      <CreditLine c={SOUND_CREDIT} />
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its runs and after them: the phrases met, in all their voices; the check's only once it was answered. */
function SoundReread({ set, state, onExit, exitLabel = "До списку" }: { set: SoundSet; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = soundOutcomes(set.id, state.attempts);
  const parts = [{ mode: "discover" as const, out: o.run, title: "Перший раз" }, ...(checkSeen(status) ? [{ mode: "check" as const, out: o.check, title: "Через тиждень, нові голоси" }] : [])];
  return (
    <section className="panel" aria-labelledby="sound-read-title">
      <p className="eyebrow">Навчання · довгі й короткі звуки</p>
      <h1 id="sound-read-title" ref={heading} tabIndex={-1}><Uk text={set.title_uk} /></h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Перевірка з новими голосами — {whenUk(status.opens, localDate())}. Її фраз тут не показано.</p>}
      <Rule set={set} />
      {parts.map(p => (
        <div key={p.mode}>
          <h2>{p.title}</h2>
          {p.out && <p>Розрізнено одразу: {heardUk(p.out.heard)}. Слово на письмі: {p.out.written ? "правильно" : "ще не так"}.</p>}
          <ul className="skill-lines">{soundPart(set, p.mode).items.map((i, at) => <li key={i.text_fi}><Answered set={set} mode={p.mode} at={at} item={i} /></li>)}</ul>
        </div>
      ))}
      <CreditLine c={SOUND_CREDIT} />
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** One phrase said aloud beside its model; the take stays in this tab and is never judged. */
function SayAloud({ set, at, consent, onConsent }: { set: SoundSet; at: number; consent: boolean; onConsent: (v: boolean) => void }) {
  const [url, setUrl] = useTakeUrl();
  const item = set.items[at]!;
  return (
    <li>
      <p className="prompt" lang="fi"><Highlighted text={item.text_fi} target={item.target_fi} /></p>
      <VoiceButtons voices={soundVoices(set.id, "discover", at)} label={`Зразок: ${item.text_fi}`} />
      <OwnTakeRecorder consent={consent} onConsent={onConsent} url={url} onUrl={setUrl} maxMs={OWN_TAKE_MAX_MS} audioLabel={`Твій запис: ${item.text_fi}`}
        deniedHint="Скажи фразу вголос без запису." hint="Послухай себе, потім зразок: чи довгий звук у тебе справді довший?" />
    </li>
  );
}

/**
 * One run of a set. In the first run each answer is followed by its key; the check asks all four new phrases first. In
 * `preview` (reviewer) nothing is persisted; a learner run is saved at its end.
 */
export function SoundRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: SoundSet; mode: SoundMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreSoundDraft(soundDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<SoundSession>(() => kept?.session ?? createSound(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<SoundEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [sounded, setSounded] = useState<string | null>(null);              // the phrase whose recording really sounded
  const [slowed, setSlowed] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { items, dictation } = soundPart(set, session.mode);
  const check = session.mode === "check", at = soundAt(session), item = items[at];
  const place = session.phase === "write" ? "w" as const : at, clip = session.phase === "listen" || session.phase === "write" ? soundVoices(set.id, session.mode, place)[0] : undefined;
  const heardIt = sounded === `${session.phase}:${place}`;
  useLayoutEffect(() => { startStep(heading.current); }, [session.phase, at]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = soundDraft(set, session.mode, reviews, events, input);
      if (d) soundDrafts.write(set.id, d); else soundDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  const act = (ev: SoundEvent) => {
    setError(null);
    try { setSession(advanceSound(session, set, ev)); setEvents(e => [...e, ev]); setInput(""); }
    catch { setError("Спершу напиши, що чуєш."); }
  };
  async function finish() {
    const ev: SoundEvent = { type: "CONTINUE" }, done = advanceSound(session, set, ev);
    if (!learner) { setSession(done); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeSound(snapshot.state, done, set, soundVoiceCount(set, session.mode));
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(e => [...e, ev]); setSaveState("saved");
      try { soundDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Відповіді залишилися на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const last = session.answers[session.answers.length - 1], h = soundHeard(session), pair = item ? soundPairOf(set, item)!.pair : null;
  const slips = session.written ? lengthSlips(dictation.text_fi, session.written.answer) : [];
  const title = { listen: `Фраза ${at + 1} з ${items.length}`, key: last?.correct ? "Так, саме це слово" : "Тут інше слово", write: "Тепер напиши, що чуєш", written: "Порівняй із записом",
    say: "Скажи сам(а)", done: "Готово" }[session.phase];
  const finishButton = <button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish()}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button>;

  return (
    <section className="panel" aria-labelledby="sound-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Навчання · {check ? "перевірка через тиждень" : <Uk text={set.title_uk} />}</span></p>
      <h1 id="sound-title" ref={heading} tabIndex={-1}>{title}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; дані відповіді збережено.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {(session.phase === "listen" || session.phase === "write") && clip && (<>
        {check && at === 0 && session.phase === "listen" && <p>Нові фрази, голоси, яких у цьому наборі ще не було. Ключі — після останньої відповіді.</p>}
        {session.phase === "write" && <p>Одна фраза без вибору. Слухай скільки потрібно й запиши її всю: довгий звук — дві літери.</p>}
        <TaskAudio key={clip.src} context="learn-task" src={clip.src} label="Запис фрази" hint="Без звуку це завдання не зробити — повернися до нього пізніше."
          onStarted={() => setSounded(`${session.phase}:${place}`)} onSlower={() => setSlowed(clip.src)} />
        {slowed === clip.src && <p className="muted" role="status">До відповіді запис звучить у звичайному темпі. Повільніше можна послухати після неї.</p>}
      </>)}

      {session.phase === "listen" && pair && (<>
        <fieldset className="choices-set">
          <legend>Яке слово прозвучало?</legend>
          {(["short", "long"] as const).map(l => (
            <button key={l} type="button" className="choice" disabled={!heardIt} aria-describedby={heardIt ? undefined : "sound-listen-first"} onClick={() => act({ type: "CHOOSE", heard: l })}>
              <span lang="fi">{l === "short" ? pair.short_fi : pair.long_fi}</span>
            </button>
          ))}
        </fieldset>
        <p className="muted" id="sound-listen-first">{heardIt ? "Можна послухати ще раз. Відповідь не можна буде змінити." : "Спершу послухай запис — тоді відкриються відповіді."}</p>
      </>)}

      {session.phase === "key" && item && last && (<>
        <div className="feedback" role="status"><Answered set={set} mode={session.mode} at={at} item={item} heard={last.heard} /></div>
        {at === 1 && <><h2>На що зважати</h2><Rule set={set} /></>}
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>{session.answers.length < items.length ? "Далі: нова фраза" : "Далі: написати почуте"}</button></div>
      </>)}

      {session.phase === "write" && (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); act({ type: "SUBMIT_WRITTEN", answer: input }); }} noValidate>
          <label className="field" htmlFor="sound-written">Фраза фінською</label>
          <input id="sound-written" className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={400} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="sound-written" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={!heardIt && !input}>Порівняти із записом</button></div>
        </form>
      )}

      {session.phase === "written" && session.written && (<>
        <div className="feedback" role="status">
          <p>У записі: <span lang="fi">{markShared(dictation.text_fi, session.written.answer).map((w, i) => <span key={i}>{i > 0 && " "}{w.shared ? w.word : <mark className="discovery-target">{w.word}</mark>}</span>)}</span></p>
          <p>Твоє: <span lang="fi">{session.written.answer}</span></p>
          <p className="muted">{dictation.translation_uk}</p>
          {slips.map(x => <p key={x.said}>Довжина звука: прозвучало <Word word={x.said} other={x.written} />, у тебе <Word word={x.written} other={x.said} />.</p>)}
          <p>{session.written.correct ? <>Слово <span lang="fi">{dictation.target_fi}</span> записано правильно.</> : <>Головне слово тут — <span lang="fi">{dictation.target_fi}</span>.</>} {slips.length === 0 && "Позначені слова в тебе інші або пропущені; якщо позначок немає, усе збіглося."}</p>
          <VoiceButtons voices={soundVoices(set.id, session.mode, "w")} label="Послухай написану фразу ще раз" />
        </div>
        {check && <><h2>Фрази перевірки</h2>
          <ul className="skill-lines">{items.map((i, n) => <li key={i.text_fi}><Answered set={set} mode="check" at={n} item={i} heard={session.answers[n]!.heard} /></li>)}</ul></>}
        {error && <p className="feedback error" role="alert">{error}</p>}
        <div className="actions">{check ? finishButton : <button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: сказати вголос</button>}</div>
      </>)}

      {session.phase === "say" && (<>
        <p>Послухай і повтори вголос тим самим темпом. Почути різницю й вимовити її — дві окремі навички; вимову тут не оцінюємо.</p>
        <ul className="skill-lines">{set.say.map(i => <SayAloud key={i} set={set} at={i} consent={consent} onConsent={setConsent} />)}</ul>
        {error && <p className="feedback error" role="alert">{error}</p>}
        <div className="actions">{finishButton}</div>
      </>)}

      {session.phase === "done" && (
        <div className="feedback" role="status" data-testid="sound-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>Розрізнено одразу: {heardUk(h)}. Слово з коротким звуком — {heardUk(h.short)}, з довгим — {heardUk(h.long)}. Різних голосів: {soundVoiceCount(set, session.mode)}.</p>
          <p>Слово на письмі: {session.written?.correct ? "правильно" : "ще не так"}.</p>
          {learner && !check && savedDue && <p>Перевірка — {whenUk(savedDue, localDate())}: {countUk(set.delayed_check.items.length, PHRASES)} з новими голосами.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
          <div className="actions">
            {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний набір</button>}
            <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
          </div>
        </div>
      )}
      <CreditLine c={SOUND_CREDIT} />
    </section>
  );
}
