import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceLongReading, completeLongReading, knownTaskIds, longAnswerText, longChoices, longCorrect, longCounts, longDraft, longEvidence, longKey, longMissed, longParts, longPrompt, longRepairAt, longText, longTrap, longTrapProfile,
  noLongPicks, openAnswer, placeOfTheme, restoreLongDraft, startLongReading, LONG_ANSWER_MAX, LONG_OWN_MAX, LongReadingError,
  type LearnerState, type LongAnswer, type LongEvent, type LongQuestion, type LongSession, type LongText, type LongTrap, type ReadingJudgement } from "@hospodar/domain";
import { LONG_TEXT_MINUTES, longTexts } from "../content/longTexts.ts";
import { places } from "../content/places.ts";
import { partsNext } from "../content/wordParts.ts";
import { draftCount } from "../content/release.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { longDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { LevelLists } from "../ui/LevelLists.tsx";
import { LongTextView, TRAP } from "../ui/LongTextView.tsx";
import { Eyebrow, ThresholdRoute } from "../ui/MissionChrome.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { PaneJump } from "../ui/PaneJump.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { GlossBox, useWordGlosses } from "../ui/WordGlosses.tsx";
import { countUk } from "../ui/formatUk.ts";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";

type Snap = { state: LearnerState; revision: number };
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const TEXTS: [string, string, string] = ["текст", "тексти", "текстів"], WORDS: [string, string, string] = ["слово", "слова", "слів"], TIMES: [string, string, string] = ["раз", "рази", "разів"];
const cap = (x: string) => x[0]!.toUpperCase() + x.slice(1);
const JUDGE_UK: Record<ReadingJudgement, string> = { same: "Те саме за змістом", partly: "Частково", different: "Інше" };
const placeTitle = (t: LongText) => places.find(p => p.id === placeOfTheme(t.theme))?.title_uk ?? "";

/** «Довгі тексти»: the list by level, or one text open. */
export function LongReadingScreen({ repository, snapshot, onSaved, onHome, initialId, back, onWordParts, preview = false }: {
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void; initialId?: string | null;
  back?: { label: string; go: () => void } | undefined;
  /** Opens the next set of «З чого складене слово»: how to understand a long word one has not met. */ onWordParts?: (setId: string) => void;
  /** A reviewer's walk in a sandbox: no draft is kept on this device. */ preview?: boolean;
}) {
  const [open, setOpen] = useState<LongText | null>(() => longTexts.find(t => t.id === initialId) ?? null);
  useSubScreen(open ? `longread:${open.id}` : "list");
  const known = knownTaskIds(snapshot.state), done = (t: LongText) => known.has(`${t.id}-transfer`);
  if (open) {
    const next = longTexts.find(t => t.id !== open.id && t.level === open.level && !done(t)) ?? longTexts.find(t => t.id !== open.id && !done(t)) ?? null;
    return <LongReadingRun key={open.id} text={open} repository={repository} snapshot={snapshot} onSaved={onSaved} preview={preview}
      onExit={back?.go ?? (() => setOpen(null))} exitLabel={back?.label} onNext={next && !back ? () => setOpen(next) : null} />;
  }
  const drafts = longDrafts.read(), profile = longTrapProfile(snapshot.state.diagnostics, longTexts), word = onWordParts ? partsNext(snapshot.state) : null;
  return (
    <section className="panel" data-accent="reading" aria-labelledby="long-list-title">
      <Eyebrow accent="reading">Навчання · читання</Eyebrow>
      <h1 id="long-list-title">Довгі тексти</h1>
      <p>Оголошення, листування, новина, інтерв'ю, дві протилежні думки: такі тексти й у житті читають цілком. До кожного шість питань — про головне, про подробиці й про те, що мається на увазі.</p>
      <p>Спершу відповідаєш на все. Потім для кожної помилки шукаєш у тексті речення, яке її вирішує, і відповідаєш ще раз.</p>
      <TrustNote many of={longTexts}>Довжина текстів і кількість питань — наш вибір, а не правило YKI.</TrustNote>
      {profile && <div className="feedback" data-testid="long-trap">
        <p>Що найчастіше збиває тебе в цих текстах: <strong>{TRAP[profile.trap].name}</strong> — {countUk(profile.count, TIMES)} із {profile.of}.</p>
        <p><UkWithFi text={TRAP[profile.trap].advice} /></p>
      </div>}
      {word && <ul className="choices" aria-label="Перед текстом"><li><button type="button" className="choice" data-opens={`parts:${word.set.id}`} onClick={() => onWordParts!(word.set.id)}>
        <span>Як зрозуміти довге незнайоме слово</span>
        <small>{word.due ? "перевірка сьогодні: нові слова" : "з чого воно складене · п'ять слів у реченнях, потім утворюєш свої"}</small>
      </button></li></ul>}
      <LevelLists label="Довгі тексти" noun={TEXTS} testId="long-level" items={longTexts.map(t => {
        const unfinished = restoreLongDraft(drafts[t.id], t, snapshot.state) !== null;
        return { level: t.level, done: done(t), unfinished, row: (
          <li key={t.id}><button type="button" className="choice" data-opens={`longread:${t.id}`} onClick={() => setOpen(t)}>
            <span lang="fi">{t.title_fi}</span>
            <span className="choice-uk">{t.genre_uk} · {placeTitle(t).toLowerCase()}</span>
            <small>{countUk(t.word_count, WORDS)} · ≈{LONG_TEXT_MINUTES} хв{unfinished ? " · незавершене — продовжиться з того самого кроку" : done(t) ? " · уже прочитано" : ""}</small>
          </button></li>) };
      })} />
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** One question with its buttons (or the field of the open one). */
function QuestionField({ q, n, value, onChange }: { q: LongQuestion; n: number; value: LongAnswer | null; onChange: (v: LongAnswer) => void }) {
  const choices = longChoices(q), id = `long-q${n}`;
  if (!choices) return <>
    <label className="field long-open" htmlFor={id}><span className="muted">{n}. </span><span lang="fi">{longPrompt(q)}</span></label>
    <textarea id={id} className="answer" lang="fi" rows={2} spellCheck={false} maxLength={LONG_ANSWER_MAX} value={String(value ?? "")} onChange={e => onChange(e.target.value)} />
    <FinnishLetters target={id} />
    <p className="muted">Коротко, фінською. Якщо не знаєш, залиш порожнім.</p>
  </>;
  return (
    <fieldset className="choices-set">
      <legend><span className="muted">{n}. {q.type === "true_false" && "Правда чи ні? "}</span><span lang="fi">{longPrompt(q)}</span></legend>
      {choices.map(c => <label key={c.text_fi} className="radio"><input type="radio" name={id} checked={value === c.value} onChange={() => onChange(c.value)} /> <span lang="fi">{c.text_fi}</span></label>)}
    </fieldset>
  );
}

/** Why the options that are not the key do not fit. */
function OtherOptions({ q, except }: { q: LongQuestion; except: LongAnswer }) {
  if (q.type !== "choice") return null;
  const rest = q.options.filter((o, i) => o.trap && i !== except);
  return <details><summary>{rest.length > 1 ? "Чому не інші варіанти" : "Чому не інший варіант"}</summary>
    <ul className="plain-list">{rest.map(o => <li key={o.text_fi}><span lang="fi">{o.text_fi}</span> — {TRAP[o.trap!].name}. <UkWithFi text={o.why_uk} /></li>)}</ul></details>;
}
const keyReason = (q: LongQuestion) => q.type === "choice" ? q.options.find(o => !o.trap)!.why_uk : q.type === "true_false" ? q.why_uk : "";
const wrongReason = (q: LongQuestion, a: LongAnswer) => q.type === "choice" ? q.options[a as number]!.why_uk : "";

function LongReadingRun({ text, repository, snapshot, onSaved, onExit, exitLabel, onNext, preview }: {
  text: LongText; repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onExit: () => void; exitLabel?: string | undefined; onNext: (() => void) | null; preview: boolean;
}) {
  const [kept] = useState(() => preview ? null : restoreLongDraft(longDrafts.read()[text.id], text, snapshot.state));
  // LE-01: fixed at open, so the note does not flip once this run is saved.
  const [readBefore] = useState(() => knownTaskIds(snapshot.state).has(`${text.id}-transfer`));
  const [s, setS] = useState<LongSession>(() => kept?.session ?? startLongReading(text));
  const [events, setEvents] = useState<LongEvent[]>(() => kept?.draft.events ?? []);
  const [picks, setPicks] = useState<(LongAnswer | null)[]>(() => kept?.draft.picks ?? noLongPicks(text));
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [unit, setUnit] = useState<number | null>(null);
  const [again, setAgain] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null), textTitle = useRef<HTMLHeadingElement>(null), questionsTitle = useRef<HTMLHeadingElement>(null);
  const glosses = useWordGlosses(longText(text), text.glosses);
  useLayoutEffect(() => { startStep(heading.current); }, [s.phase, s.repairs.length]);
  useEffect(() => {
    if (preview || saveState === "saved") return;
    try {
      const d = longDraft(text, events, s.phase === "answer" ? picks : noLongPicks(text), input);
      if (d) longDrafts.write(text.id, d); else longDrafts.clear(text.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, picks, input]);

  const act = (e: LongEvent, otherwise: string) => {
    setError(null);
    try { setS(advanceLongReading(s, text, e)); setEvents(x => [...x, e]); setUnit(null); setAgain(null); } catch { setError(otherwise); }
  };
  async function finish(ev: FormEvent) {
    ev.preventDefault();
    const e: LongEvent = { type: "OWN", text: input };
    let done: LongSession;
    try { done = advanceLongReading(s, text, e); } catch { setError("Спершу напиши свій текст."); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    try {
      const next = completeLongReading(snapshot.state, done, text);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      onSaved(verified); setS(done); setEvents(x => [...x, e]); setSaveState("saved");
      if (!preview) try { longDrafts.clear(text.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твій текст залишився в полі. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const missed = longMissed(s, text), at = longRepairAt(s, text), q = text.questions[at], repair = s.repairs.at(-1), counts = longCounts(s, text);
  const needed = text.questions.filter(x => x.type !== "open"), chosen = text.questions.filter((x, i) => x.type !== "open" && picks[i] !== null).length;
  const answered = chosen + (String(picks[text.questions.length - 1] ?? "").trim() ? 1 : 0);
  const where = q ? longEvidence(text, q)! : null;
  const parts = longParts(text), partTitle = where && ["heading", "question"].includes(parts[where.part - 1]?.kind ?? "") ? parts[where.part - 1]!.lines[0]!.text : null;
  const openQ = text.questions.at(-1)!, open = openAnswer(s, text);
  const title = { answer: "Прочитай і відповідай", repair: `Питання ${at + 1}: подивись іще раз`, repair_key: `Питання ${at + 1}: що вирішує`, review: "Розбір усіх питань", own: "Твій текст — без цього тексту", done: "Готово" }[s.phase];
  const errorNote = error && <p className="feedback error" role="alert">{error}</p>;
  const marks = new Map<number, number[]>();
  if (s.phase === "review") for (const [i, x] of text.questions.entries()) { const u = longEvidence(text, x)!.unit; marks.set(u, [...(marks.get(u) ?? []), i + 1]); }
  const quote = (x: LongQuestion) => { const e = longEvidence(text, x)!; return e.near.find(n => n.unit === e.unit)!.text; };

  return (
    <section className="panel" data-accent="reading" data-layout={s.phase === "answer" ? "split" : undefined} aria-labelledby="long-title">
      <Eyebrow accent="reading">Навчання · довгі тексти</Eyebrow>
      <h1 id="long-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={text.id} answered={s.phase === "done"} />
      <ThresholdRoute steps={["Питання", "Розбір", "Твій текст"]} current={{ answer: 0, repair: 1, repair_key: 1, review: 1, own: 2, done: 3 }[s.phase]} accent="reading" />
      {s.phase === "answer" && <TrustNote of={text}>Навчальний текст: люди, фірми й місця вигадані.</TrustNote>}
      {kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене читання відновлено з цього пристрою — з того самого кроку.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {s.phase === "answer" && (<>
        <p><strong>Як читати.</strong> <UkWithFi text={text.tip_uk} /></p>
        {readBefore && <p className="muted" data-testid="long-repeat">Цей текст уже пройдено, тож нові відповіді — повторення, без балу. Перші лишаються такими, як були.</p>}
        <div className="split">
          <div className="split-source"><LongTextView text={text} titleRef={textTitle} /></div>
          <div className="split-task" data-pane="questions">
            <form onSubmit={e => { e.preventDefault(); act({ type: "ANSWER", answers: picks }, "Дай відповідь на кожне питання з вибором."); }} noValidate>
              <h2 id="long-questions" ref={questionsTitle} tabIndex={-1}>Питання</h2>
              <p className="muted">У будь-якому порядку. Відповіді можна змінювати, доки не натиснеш «Звірити».</p>
              {text.questions.map((x, i) => <QuestionField key={x.id} q={x} n={i + 1} value={picks[i] ?? null} onChange={v => { setError(null); setPicks(p => p.map((y, k) => k === i ? v : y)); }} />)}
              {errorNote}
              <div className="actions"><button type="submit" className="btn" disabled={chosen < needed.length} aria-describedby="long-chosen">Звірити відповіді</button></div>
              <p className="muted" id="long-chosen">{chosen < needed.length ? `Вибрано ${chosen} з ${needed.length}. ` : ""}Значення слів відкриються після відповідей.</p>
            </form>
          </div>
          <PaneJump text={textTitle} questions={questionsTitle} answered={answered} of={text.questions.length} />
        </div>
      </>)}

      {s.phase === "repair" && q && where && (<>
        <p className="muted">Помилка {s.repairs.length + 1} з {missed.length}</p>
        <p className="prompt" lang="fi">{longPrompt(q)}</p>
        <div className="feedback" data-testid="long-why">
          <p>Твоя відповідь: <strong lang="fi">{longAnswerText(q, s.answers[at]!)}</strong></p>
          <p>Чому вона не підходить: {TRAP[longTrap(q, s.answers[at]!)!].name}. <UkWithFi text={wrongReason(q, s.answers[at]!)} /></p>
        </div>
        <form onSubmit={e => { e.preventDefault(); act({ type: "REPAIR", unit: unit ?? -1, choice: again }, "Вибери речення й відповідь."); }} noValidate>
          <fieldset className="choices-set">
            <legend>{q.kind === "main" ? "Котре речення найкраще показує головне?" : "Котре речення вирішує?"} Воно в цій частині тексту{partTitle && <>: <span lang="fi">{partTitle}</span></>}</legend>
            {where.near.map(n => <label key={n.unit} className="radio"><input type="radio" name="long-unit" checked={unit === n.unit} onChange={() => { setUnit(n.unit); setError(null); }} /> <span lang="fi">{n.text}</span></label>)}
          </fieldset>
          {q.type === "choice" && <fieldset className="choices-set">
            <legend>Отже, яка відповідь?</legend>
            {longChoices(q)!.filter(c => c.value !== s.answers[at]).map(c => <label key={c.text_fi} className="radio"><input type="radio" name="long-again" checked={again === c.value} onChange={() => { setAgain(c.value as number); setError(null); }} /> <span lang="fi">{c.text_fi}</span></label>)}
          </fieldset>}
          {errorNote}
          <div className="actions"><button type="submit" className="btn" disabled={unit === null || (q.type === "choice" && again === null)}>Перевірити</button></div>
        </form>
        <details className="part-rest"><summary>Увесь текст</summary><LongTextView text={text} /></details>
      </>)}

      {s.phase === "repair_key" && q && repair && (<>
        <div className="feedback" role="status" data-testid="long-repair-key">
          <p>{repair.found ? "Речення знайдено." : "Вирішує інше речення."}{repair.correct !== null && (repair.correct ? " Тепер відповідь правильна." : " Відповідь теж інша.")}</p>
          <p><mark className="learning-cue evidence-span" lang="fi">{quote(q)}</mark></p>
        </div>
        <p><span lang="fi">{longPrompt(q)}</span></p>
        <p>Правильно: <strong lang="fi">{longAnswerText(q, longKey(q))}</strong></p>
        <p className="muted"><UkWithFi text={keyReason(q)} /></p>
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" }, "")}>{s.repairs.length < missed.length ? "Далі: наступна помилка" : "Далі: усі питання"}</button></div>
      </>)}

      {s.phase === "review" && (<>
        <div className="feedback" role="status" data-testid="long-counts"><p>{resultUk(counts)}</p></div>
        <ol className="skill-lines">
          {text.questions.map((x, i) => {
            const a = s.answers[i]!, right = longCorrect(x, a);
            return (
              <li key={x.id}><p><span className="muted">{i + 1}. </span><span lang="fi">{longPrompt(x)}</span></p>
                {x.type === "open" ? (<>
                  <p>Твоя відповідь: {open ? <span lang="fi">{open}</span> : "немає"}</p>
                  <p>Приклад: <strong lang="fi">{x.model_answer_fi}</strong></p>
                  <p className="muted">У тексті: <span lang="fi">«{quote(x)}»</span></p>
                </>) : (<>
                  <p>{right ? "Правильно" : "Перша відповідь — ні"}: <strong lang="fi">{longAnswerText(x, longKey(x))}</strong></p>
                  <p className="muted"><UkWithFi text={keyReason(x)} /></p>
                </>)}
                <OtherOptions q={x} except={right ? -1 : a} />
              </li>);
          })}
        </ol>
        {open && <fieldset className="choices-set" data-testid="long-judge">
          <legend>Твоя відповідь на питання {text.questions.length} означає те саме, що й приклад? <span className="muted">(оцінюєш ти — це не бал)</span></legend>
          <p><span lang="fi">«{open}»</span> — <span lang="fi">«{(openQ as { model_answer_fi: string }).model_answer_fi}»</span></p>
          <div className="actions">{(Object.keys(JUDGE_UK) as ReadingJudgement[]).map(j => <button key={j} type="button" className="btn secondary" aria-pressed={s.judged === j} onClick={() => act({ type: "JUDGE", judgement: j }, "")}>{JUDGE_UK[j]}</button>)}</div>
        </fieldset>}
        <h2>Перечитай текст</h2>
        <p className="muted">Підкреслено речення, які вирішують питання. Після читання — твій власний текст, уже без цього.</p>
        <LongTextView text={text} marks={marks} glosses={glosses} />
        <GlossBox g={glosses} draft={draftCount([text]) > 0} />
        {errorNote}
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" }, "Спершу порівняй свою відповідь із прикладом.")}>Далі: твій текст</button></div>
      </>)}

      {s.phase === "own" && (
        <form onSubmit={e => void finish(e)} noValidate>
          <p className="prompt" lang="fi">{text.own_fi}</p>
          <label className="field" htmlFor="long-own">Твій текст фінською. Він не оцінюється автоматично.</label>
          <textarea id="long-own" className="answer" lang="fi" rows={6} maxLength={LONG_OWN_MAX} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="long-own" />
          {errorNote}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving" || !input.trim()}>{saveState === "saving" ? "Зберігаю…" : "Зберегти й завершити"}</button></div>
        </form>
      )}

      {s.phase === "done" && <OwnTextLook id="long-own" texts={[s.own]} />}
      {s.phase === "done" && (
        <div className="feedback" role="status" data-testid="long-done">
          <p>{preview ? "Перегляд завершено." : "Збережено на цьому пристрої."} {readBefore ? "Відповіді записано як повторення, без балу." : resultUk(counts)}</p>
          {missed.length > 0 && <TrapsNow traps={missed.map(i => longTrap(text.questions[i]!, s.answers[i]!)!)} />}
          <div className="actions">
            {onNext && <button type="button" className="btn" onClick={onNext}>Наступний текст</button>}
            <button type="button" className={onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel ?? "До списку текстів"}</button>
          </div>
        </div>
      )}
    </section>
  );
}

const resultUk = (c: { right: number; of: number; repaired: number; missed: number }) =>
  `З першої спроби правильно ${c.right} з ${c.of}.${c.missed > 0 ? ` Після повторного пошуку в тексті — ще ${c.repaired} з ${c.missed}.` : ""}`;

/** What misled the learner in this text, each kind once, with what to do about it. */
function TrapsNow({ traps }: { traps: LongTrap[] }) {
  return <><p>Що збило цього разу:</p><ul className="plain-list">{[...new Set(traps)].map(t => <li key={t}><strong>{cap(TRAP[t].name)}.</strong> <UkWithFi text={TRAP[t].advice} /></li>)}</ul></>;
}
