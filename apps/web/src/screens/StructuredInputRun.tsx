import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceInput, completeInput, contrastWords, createInput, inputAt, inputDraft, inputMeaning, inputOutcomes, inputPart, localDate, restoreInputDraft,
  type DiscoveryStatus, type InputChannel, type InputEvent, type InputForm, type InputItem, type InputMeaning, type InputMode, type InputSession, type InputSet,
  type LearnerState } from "@hospodar/domain";
import { inputAudio } from "../content/structuredInput.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { inputDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { whenUk } from "../ui/formatUk.ts";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { Highlighted, Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { startStep } from "../ui/stepStart.ts";
import { AfterCheck, AgainNote } from "../ui/checkAgain.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
export const meaningUk = (m: InputMeaning) => `${m.right} з ${m.of}${m.byEar > 0 ? ` (на слух — ${m.byEar})` : ""}`;

function Contrast({ set }: { set: InputSet }) {
  return (
    <ul className="skill-lines" aria-label="Закінчення і значення">
      {set.contrast.map((c, at) => <li key={c.fi}><span lang="fi">{contrastWords(set.contrast, at).map((w, i) => w.cue ? <mark key={i} className="discovery-target">{w.text}</mark> : w.text)}</span> — {c.uk}</li>)}
    </ul>
  );
}
function Rule({ set }: { set: InputSet }) {
  return <><Contrast set={set} /><p className="discovery-rule"><Uk text={set.rule_uk} /></p></>;
}
/** A sentence after its answer: the deciding word marked (bold + underline, not colour alone), what it means and why. */
function Answered({ item, chosen }: { item: InputItem; chosen?: number }) {
  return (<div className="input-answered">
    <p lang="fi"><Highlighted text={item.text_fi} target={item.cue_fi} /></p>
    <p>{item.question_uk} — {item.options_uk[item.correct_index]}.</p>
    {chosen !== undefined && chosen !== item.correct_index && <p>Твоя відповідь: {item.options_uk[chosen]}.</p>}
    <p className="muted"><Uk text={item.why_uk} /></p>
  </div>);
}
function Filled({ form }: { form: InputForm }) {
  const [before = "", after = ""] = form.prompt_fi.split("___");
  return (<>
    <p lang="fi">{before}<mark className="discovery-target">{form.answer_fi}</mark>{after}</p>
    <p className="muted">{form.translation_uk}</p>
  </>);
}

/** A set between its runs: sentences met, the contrast and the rule; the check's sentences only once it was answered. */
export function InputReread({ set, status, state, onExit, exitLabel = "До списку" }: { set: InputSet; status: DiscoveryStatus; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const o = inputOutcomes(set.id, state.attempts);
  const parts = [{ part: set as { items: InputItem[]; form: InputForm }, out: o.run, title: "Перший раз" },
    ...(status.state === "done" ? [{ part: set.delayed_check, out: o.check, title: "Через тиждень" }] : [])];
  return (
    <section className="panel" aria-labelledby="input-read-title">
      <p className="eyebrow">Навчання · що вирішує закінчення</p>
      <h1 id="input-read-title" ref={heading} tabIndex={-1}><Uk text={set.title_uk} /></h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Перевірка на нових реченнях — {whenUk(status.opens, localDate())}. Їх тут не показано.</p>}
      <Rule set={set} />
      {parts.map(p => (
        <div key={p.title}>
          <h2>{p.title}</h2>
          {p.out && <p>Зрозуміло одразу: {meaningUk(p.out.meaning)}. Форма: {p.out.form ? "правильна з першої спроби" : "ще не та"}.</p>}
          <ul className="skill-lines">
            {p.part.items.map(i => <li key={i.text_fi}><Answered item={i} /></li>)}
            <li><Filled form={p.part.form} /></li>
          </ul>
        </div>
      ))}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/**
 * One run of a set (structured-input-grammar). `byEar`: each sentence is heard first and its text comes with the key, or
 * on request (then the answer counts as read). In `preview` (reviewer) nothing is persisted; a learner run is saved at its end.
 */
export function StructuredInputRun({ set, mode, byEar, preview, onExit, exitLabel = "До списку", saving }: { set: InputSet; mode: InputMode; byEar: boolean; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreInputDraft(inputDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<InputSession>(() => kept?.session ?? createInput(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<InputEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [shown, setShown] = useState<number | null>(null);                    // the sentence whose text was asked for
  const [heard, setHeard] = useState<number | null>(null);                    // the sentence whose recording really sounded
  const [slowed, setSlowed] = useState<number | null>(null);                  // a slower speed was tried before the answer: it went back to 1×
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { items, form, transfer_prompt_uk } = inputPart(set, session.mode);
  const check = session.mode === "check";
  const at = inputAt(session), item = items[at];
  const audio = item ? inputAudio(set.id, session.mode, at) : null;
  const heardOnly = byEar && audio !== null && shown !== at;
  useLayoutEffect(() => { startStep(heading.current); }, [session.phase, at]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = inputDraft(set, session.mode, reviews, events, input);
      if (d) inputDrafts.write(set.id, d); else inputDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  const act = (ev: InputEvent) => {
    setError(null);
    try { setSession(advanceInput(session, set, ev)); setEvents(e => [...e, ev]); setInput(""); }
    catch { setError("Спершу дай відповідь."); }
  };
  async function finish() {
    const ev: InputEvent = { type: "SUBMIT_TRANSFER", answer: input };
    let done: InputSession;
    try { done = advanceInput(session, set, ev); }
    catch { setError("Спершу напиши свій текст."); return; }
    if (!learner) { setSession(done); setInput(""); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeInput(snapshot.state, done, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(e => [...e, ev]); setInput(""); setSaveState("saved");
      try { inputDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твій текст залишився в полі. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (session.phase === "form") act({ type: "SUBMIT_FORM", answer: input });
    else if (session.phase === "repair") act(input.trim() ? { type: "SUBMIT_REPAIR", answer: input } : { type: "SKIP_REPAIR" });
    else if (session.phase === "transfer") void finish();
  };
  const player = (label: string, hint?: string) => audio && <TaskAudio key={audio} context={session.phase === "meaning" ? "learn-task" : "learn-after"} src={audio} label={label} hint={hint}
    onStarted={() => setHeard(at)} onSlower={() => setSlowed(at)} />;
  const last = session.answers[session.answers.length - 1];
  const title = { meaning: `Речення ${at + 1} з ${items.length}`, key: last?.correct ? "Так, саме це" : "Тут інше значення", form: "Тепер напиши форму",
    repair: "Ще одна спроба", feedback: "Що вийшло", transfer: "Твій текст", done: "Готово" }[session.phase];
  const m = inputMeaning(session);

  return (
    <section className="panel" aria-labelledby="input-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Навчання · {check ? "перевірка через тиждень" : <Uk text={set.title_uk} />}</span></p>
      <h1 id="input-title" ref={heading} tabIndex={-1}>{title}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; дані відповіді не змінюються.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {session.phase === "meaning" && item && (
        <>
          {check && at === 0 && <p>Нові речення до правила, яке ти вже знаєш. Спершу твої відповіді — ключі й правило в кінці.</p>}
          {heardOnly ? (
            <div data-testid="input-by-ear">
              {player("Запис речення", "Можна показати текст речення.")}
              {heard !== at && <p className="muted" id="input-listen-first">Спершу послухай запис або покажи текст — тоді відкриються відповіді.</p>}
              {slowed === at && <p className="muted" role="status" data-testid="input-normal-tempo">До відповіді запис звучить у звичайному темпі. Повільніше можна послухати після неї.</p>}
              <div className="actions"><button type="button" className="btn secondary" onClick={() => setShown(at)}>Показати текст</button></div>
            </div>
          ) : <p className="prompt" lang="fi">{item.text_fi}</p>}
          <fieldset className="choices-set">
            <legend>{item.question_uk}</legend>
            {item.options_uk.map((o, i) => (
              <button key={o} type="button" className="choice" disabled={heardOnly && heard !== at} aria-describedby={heardOnly && heard !== at ? "input-listen-first" : undefined} onClick={() => act({ type: "CHOOSE", index: i, by: (heardOnly ? "ear" : "text") as InputChannel })}><span className="choice-plain"><Uk text={o} /></span></button>
            ))}
          </fieldset>
          <p className="muted">Відповідь не можна буде змінити.</p>
        </>
      )}

      {session.phase === "key" && item && last && (
        <>
          <div className="feedback" role="status"><Answered item={item} chosen={last.index} /></div>
          {player("Послухай це речення")}
          {at === 1 && <><h2>Правило</h2><Rule set={set} /></>}
          <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>
            {session.answers.length < items.length ? "Далі: нове речення" : "Далі: написати форму"}</button></div>
        </>
      )}

      {(session.phase === "form" || session.phase === "repair") && (
        <form onSubmit={submit} noValidate>
          <p>{form.situation_uk}</p>
          <p className="prompt" lang="fi">{form.prompt_fi}</p>
          {session.phase === "repair" && (
            <div className="feedback warn" role="status">
              <p>Ще не та форма. Порівняй закінчення і спробуй ще раз; правильну форму покажемо потім.</p>
              <Contrast set={set} />
              <details className="why"><summary>Прочитати правило</summary><p className="discovery-rule"><Uk text={set.rule_uk} /></p></details>
            </div>
          )}
          <label className="field" htmlFor="input-form">{session.phase === "repair" ? "Ще раз форма слова" : "Впиши форму слова"} <span lang="fi">«{form.lemma_fi}»</span>{session.phase === "repair" && " (необов'язково, не оцінюється)"}</label>
          <input id="input-form" key={session.phase} className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="input-form" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn">{session.phase === "form" ? "Перевірити" : input.trim() ? "Перевірити ще раз" : "Показати правильну форму"}</button></div>
        </form>
      )}

      {session.phase === "feedback" && (
        <>
          <div className="feedback" role="status">
            <p><strong>Зрозуміло одразу:</strong> {meaningUk(m)}.</p>
            <p><strong>Форма:</strong> {session.first?.correct ? "правильна з першої спроби" : "ще не та"}.</p>
            {session.repair && "answer" in session.repair && <p><strong>Самовиправлення:</strong> {session.repair.correct ? "вийшло — це керована спроба, не самостійна" : "ще не та"}.</p>}
            <Filled form={form} />
          </div>
          {check && <>
            <h2>Речення перевірки</h2>
            <ul className="skill-lines">{items.map((i, n) => <li key={i.text_fi}><Answered item={i} chosen={session.answers[n]!.index} /></li>)}</ul>
            {session.first?.correct && <><h2>Правило</h2><Rule set={set} /></>}
          </>}
          <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: твій текст</button></div>
        </>
      )}

      {session.phase === "transfer" && (
        <form onSubmit={submit} noValidate>
          <p className="prompt"><Uk text={transfer_prompt_uk} /></p>
          <label className="field" htmlFor="input-transfer">Твій текст фінською (без зразка, не оцінюється автоматично)</label>
          <textarea id="input-transfer" className="answer" lang="fi" rows={4} maxLength={1600} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="input-transfer" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
        </form>
      )}

      {session.phase === "done" && <OwnTextLook id="input-own" texts={[session.transfer?.answer ?? ""]} />}
      {session.phase === "done" && (
        <div className="feedback" role="status" data-testid="input-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>Зрозуміло одразу: {meaningUk(m)}. Форма: {session.first?.correct ? "правильна з першої спроби" : "ще не та"}. Твій текст — без автоматичної оцінки.</p>
          <p>Твій текст: <span lang="fi">{session.transfer?.answer}</span></p>
          {learner && !check && savedDue && <p>Перевірка — {whenUk(savedDue, localDate())}: спершу нові речення, правило після них.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
          <div className="actions">
            {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступне завдання</button>}
            <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
          </div>
        </div>
      )}
    </section>
  );
}
