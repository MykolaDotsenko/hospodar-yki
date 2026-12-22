import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceR08, completeMission, createR08Trial, dueCards, localDate, r08Draft, r08MeaningOf, r08MissionResult, r08ContrastSet, r08View, restoreR08Draft,
  R08_CHOICE_UK, R08_FAMILY_UK, type LearnerState, type R08Event, type R08Session, type R08Task } from "@hospodar/domain";
import { learnerR08Tasks } from "../content/r08.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { r08Drafts } from "../storage/practiceDrafts.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { useSubScreen } from "../ui/useSubScreen.ts";

type Snap = { state: LearnerState; revision: number };
/** A learner run saves through the ordinary mission store; a reviewer preview has none and records nothing. */
export interface R08Saving { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onNext: (() => void) | null }
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

/**
 * «Значення → форма» (R03/R08; explicit-context-grammar, structured-input-grammar, finnish-morph-contrast): the proofread
 * meaning → form tasks. A row is new, unfinished, due again today (1/3/7/14/30 after a wrong first form) or done.
 */
export function R08Screen({ repository, snapshot, onSaved, onHome, initialId }: { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void;
  initialId?: string | null }) {
  const [open, setOpen] = useState<R08Task | null>(() => learnerR08Tasks.find(t => t.id === initialId) ?? null);
  useSubScreen(open ? `r08:${open.id}` : "list");
  const today = localDate();
  // A finished run is a grammar mission: its card (kept beyond the recent history) or its record marks it as done.
  const known = new Set([...Object.keys(snapshot.state.cards), ...snapshot.state.attempts.map(a => a.taskId)]);
  const due = new Set(dueCards(snapshot.state, today).map(c => c.id));
  // Only a draft that would really be restored counts as unfinished (not one left behind by a run already saved).
  const stored = r08Drafts.read();
  const unfinished = new Set(learnerR08Tasks.filter(t => restoreR08Draft(stored[t.id], t, snapshot.state.attempts)).map(t => t.id));
  const rank = (t: R08Task) => unfinished.has(t.id) ? 0 : due.has(t.id) ? 1 : !known.has(t.id) ? 2 : 3;
  const ordered = [...learnerR08Tasks].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const next = ordered.find(t => t.id !== open.id && rank(t) < 3) ?? null;
    return <R08MissionScreen key={open.id} task={open} preview={false} onExit={() => setOpen(null)}
      saving={{ repository, snapshot, onSaved, onNext: next ? () => setOpen(next) : null }} />;
  }
  return (
    <section className="panel" data-accent="grammar" aria-labelledby="r08-list-title">
      <Eyebrow accent="grammar">Навчання · граматика</Eyebrow>
      <h1 id="r08-list-title">Значення → форма</h1>
      <p>Спершу вирішуєш, що означає ситуація: де? куди? звідки? заперечення? Потім пишеш форму слова сам(а). Значення і форма — дві окремі відповіді, тож видно, де саме буває помилка: у виборі відмінка чи в основі слова.</p>
      <TrustNote many of={learnerR08Tasks}>Нове речення в кінці не оцінюється автоматично.</TrustNote>
      <ul className="choices" aria-label="Завдання «значення → форма»">
        {ordered.map(t => (
          <li key={t.id}><button type="button" className="choice" data-opens={`r08:${t.id}`} onClick={() => setOpen(t)}>
            <span lang="fi">{t.prompt_fi}</span>
            <span className="choice-uk">{t.semantic_question_uk}</span>
            <small>{t.level ? `${t.level} · ` : ""}{unfinished.has(t.id) ? "незавершене — продовжиться з того самого кроку" : due.has(t.id) ? "повторити сьогодні" : known.has(t.id) ? lastNote(snapshot.state, t.id) : "ще не пройдено"}</small>
          </button></li>
        ))}
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** What the last saved run of a task says — meaning and form separately, never one score. */
function lastNote(state: LearnerState, id: string): string {
  const a = [...state.attempts].reverse().find(x => x.taskId === id);
  const m = a ? r08MeaningOf(a.grammarTag) : null;
  if (!a || !m) return "уже пройдено";            // the record left the recent history; its card still schedules it
  return `уже пройдено · значення: ${m.meaning === "ok" ? "так" : m.meaning === "other" ? "інше" : "з підказкою"} · форма: ${a.firstCorrect ? "з першої спроби" : "ще не та"}`;
}

/** R03/R08 meaning → form mission. In `preview` (reviewer) nothing is persisted; a learner run is saved at its end. */
export function R08MissionScreen({ task, preview, onExit, saving }: { task: R08Task; preview: boolean; onExit: () => void; saving?: R08Saving }) {
  // COG-11: an unfinished learner run continues where it was left; the replay keeps every first answer as it was.
  const [kept] = useState(() => (preview || !saving ? null : restoreR08Draft(r08Drafts.read()[task.id], task, saving.snapshot.state.attempts)));
  const [session, setSession] = useState<R08Session>(() => kept?.session ?? createR08Trial(task, { reviewerPreview: preview }));
  const [events, setEvents] = useState<R08Event[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const view = r08View(session, task);
  const learner = !preview && !!saving;
  // finnish-morph-contrast: the same word in its other meanings, only from tasks this learner already finished.
  const contrast = learner ? r08ContrastSet(task, learnerR08Tasks, new Set([...Object.keys(saving!.snapshot.state.cards), ...saving!.snapshot.state.attempts.map(a => a.taskId)])) : null;
  // The editor's cause of a wrong form; the research code (M01…M04) is for reviewers only, never a learner's label.
  const cause = (f: keyof typeof R08_FAMILY_UK) => preview ? R08_FAMILY_UK[f] : R08_FAMILY_UK[f].replace(/ \(M\d+\)/, "");
  useLayoutEffect(() => { heading.current?.focus(); }, [session.phase]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = r08Draft(task, events, input);
      if (d) r08Drafts.write(task.id, d); else r08Drafts.clear(task.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  const act = (ev: R08Event) => {
    setError(null);
    try { setSession(advanceR08(session, task, ev)); setEvents(e => [...e, ev]); setInput(""); }
    catch { setError("Спершу дай відповідь."); }
  };
  async function finish() {
    let done: R08Session;
    const ev: R08Event = { type: "SUBMIT_TRANSFER", answer: input };
    try { done = advanceR08(session, task, ev); }
    catch { setError("Спершу напиши речення."); return; }
    if (!learner) { setSession(done); setInput(""); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeMission(snapshot.state, r08MissionResult(done, task));
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      onSaved(verified); setSession(done); setEvents(e => [...e, ev]); setInput(""); setSaveState("saved");
      try { r08Drafts.clear(task.id); } catch { /* saved; a leftover draft older than this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твоє речення залишилося в полі. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (view.phase === "form") act({ type: "SUBMIT_FORM", answer: input });
    else if (view.phase === "repair") act(input.trim() ? { type: "SUBMIT_REPAIR", answer: input } : { type: "SKIP_REPAIR" });
    else if (view.phase === "feedback") act({ type: "CONTINUE" });
    else if (view.phase === "transfer") void finish();
  };
  const title = { meaning: "Що означає ця ситуація?", form: "Тепер форма", repair: "Спробуй виправити сам(а)", feedback: "Що вийшло", transfer: "Нова ситуація", done: "Готово" }[view.phase];

  return (
    <section className="panel" aria-labelledby="r08-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">Навчання · значення → форма</p>
      <h1 id="r08-title" ref={heading} tabIndex={-1}>{title}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; дані відповіді не змінюються.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {view.phase === "meaning" && (
        <>
          <p className="prompt" lang="fi">{view.contextFi}</p>
          <fieldset className="choices-set">
            <legend>{view.semanticQuestionUk}</legend>
            {view.options.map(o => (
              <button key={o} type="button" className="choice" onClick={() => act({ type: "CHOOSE_MEANING", choice: o })}>{R08_CHOICE_UK[o]}</button>
            ))}
          </fieldset>
          <p className="muted">Спершу обери значення — форму напишеш на наступному кроці.</p>
        </>
      )}

      {view.phase === "form" && (
        <form onSubmit={submit} noValidate>
          <p className="prompt" lang="fi">{view.promptFi}</p>
          <label className="field" htmlFor="r08-input">Впиши форму слова <span lang="fi">«{view.lemmaFi}»</span></label>
          <input id="r08-input" className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="r08-input" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn">Перевірити</button></div>
        </form>
      )}

      {view.phase === "repair" && (
        <form onSubmit={submit} noValidate>
          <p className="prompt" lang="fi">{view.promptFi}</p>
          <div className="feedback warn" role="status">
            <p><strong>Значення:</strong> {view.meaningCorrect === null ? "з підказкою" : view.meaningCorrect ? "обрано правильно" : "обрано інше"}. Тут: {R08_CHOICE_UK[view.meaningRelation]}.</p>
            {view.errorFamily && <p>{cause(view.errorFamily)}</p>}
            <p>Правильну форму покажемо після цієї спроби.</p>
          </div>
          <label className="field" htmlFor="r08-repair">Ще раз форма слова <span lang="fi">«{view.lemmaFi}»</span> (необов'язково, не оцінюється)</label>
          <input id="r08-repair" className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="r08-repair" />
          <div className="actions"><button type="submit" className="btn">{input.trim() ? "Перевірити ще раз" : "Показати правильну форму"}</button></div>
        </form>
      )}

      {view.phase === "feedback" && (
        <form onSubmit={submit} noValidate>
          <div className="feedback" role="status">
            <p><strong>Значення:</strong> {view.meaningCorrect === null ? "з підказкою" : view.meaningCorrect ? "правильно з першої спроби" : "обрано інше"}. Тут: {R08_CHOICE_UK[view.meaningRelation]}.</p>
            <p><strong>Перша форма:</strong> {view.formCorrect === null ? "з підказкою (не оцінюється)" : view.formCorrect ? "правильна з першої спроби" : "ще не та"}.</p>
            {view.repair && "answer" in view.repair && <p><strong>Самовиправлення:</strong> {view.repair.matchesKey ? "вийшло — це керована спроба, не самостійна" : "ще не та"}.</p>}
            <p lang="fi"><span className="learning-cue">{view.answerFi}</span></p>
            {view.stemCue && <p className="muted">Основа: <span lang="fi">{view.stemCue}</span></p>}
            <p>{view.explanationUk}</p>
          </div>
          {contrast && (contrast.shown.length > 0 || contrast.waiting > 0) && (
            <div className="r08-contrast" data-testid="r08-contrast">
              <p><strong>Те саме слово — інше значення</strong></p>
              {contrast.shown.length > 0 && <ul className="skill-lines" aria-label="Те саме слово в інших значеннях">
                {contrast.shown.map(c => <li key={c.taskId}><span lang="fi" className="learning-cue">{c.formFi}</span> — {R08_CHOICE_UK[c.relation]} <span className="muted" lang="fi">{c.promptFi}</span></li>)}
              </ul>}
              {contrast.waiting > 0 && <p className="muted">{contrast.shown.length > 0 ? "І ще в" : "Це слово є ще в"} {countUk(contrast.waiting, ["завданні", "завданнях", "завданнях"])} з іншим значенням — порівняєш, коли пройдеш {contrast.waiting === 1 ? "його" : "їх"}.</p>}
            </div>
          )}
          <div className="actions"><button type="submit" className="btn">Далі: нова ситуація</button></div>
        </form>
      )}

      {view.phase === "transfer" && (
        <form onSubmit={submit} noValidate>
          <p className="prompt" lang={/[\u0400-\u04FF]/.test(view.transferPromptFi) ? "uk" : "fi"}>{view.transferPromptFi}</p>   {/* the 14 editorial drafts ask this in Ukrainian */}
          <label className="field" htmlFor="r08-transfer">Твоє речення фінською (без зразка, не оцінюється автоматично)</label>
          <textarea id="r08-transfer" className="answer" lang="fi" rows={3} maxLength={1600} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="r08-transfer" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
        </form>
      )}

      {view.phase === "done" && (
        <div className="feedback" role="status" data-testid="r08-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."} Перша форма: {!view.independentForm ? "з підказкою" : session.firstForm?.correct ? "правильна з першої спроби" : "ще не та"}. Нове речення — без автоматичної оцінки.</p>
          {learner && saveState === "saved" && saving!.snapshot.state.cards[task.id] && (
            <p data-testid="r08-next-review">Наступне повторення цього завдання — {whenUk(saving!.snapshot.state.cards[task.id]!.due, localDate())}, без підказки{session.firstForm?.correct === false ? ": першу форму ще не знайдено самостійно" : ""}.</p>)}
          <div className="actions">
            {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступне завдання</button>}
            <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>До списку</button>
          </div>
        </div>
      )}
    </section>
  );
}
