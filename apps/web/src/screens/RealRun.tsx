import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceReal, checkGap, completeReal, createReal, discoveryModeNow, discoveryStatus, localDate, realAt, realDraft, realGapText, realOutcomes, realPieces, realResult, restoreRealDraft,
  type LearnerState, type RealAnswer, type RealEvent, type RealInput, type RealMode, type RealPiece, type RealQuestion, type RealResult, type RealSession, type RealTheme } from "@hospodar/domain";
import { places } from "../content/places.ts";
import { realAudio, realCredit, realGlosses, realThemes } from "../content/realFinnish.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { realDrafts } from "../storage/practiceDrafts.ts";
import { CreditLine } from "../ui/CreditLine.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { whenUk } from "../ui/formatUk.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { PassageButton } from "../ui/PassageButton.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { GlossBox, useWordGlosses } from "../ui/WordGlosses.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** Reading, listening and forms are said apart (E03-G02): there is no total. */
const resultUk = (r: RealResult) => [["Читання", r.read], ["Аудіювання", r.hear], ["Слова й форми", r.gaps] as const].flatMap(([name, c]) => (c as { of: number }).of ? [`${name as string}: ${(c as { right: number }).right} з ${(c as { of: number }).of}.`] : []).join(" ");
const placeUk = (t: RealTheme) => places.find(p => p.id === t.place)?.title_uk ?? "";
const EMPTY: RealInput = { picks: [null, null], words: [] };
const isRead = (p: RealPiece) => p.kind === "read";

/** The text of a piece; the words that answer its questions are marked once they may be seen, and then words open their meaning. */
function PieceText({ piece, show, words = false }: { piece: RealPiece; show: readonly RealQuestion[]; words?: boolean }) {
  const glosses = useWordGlosses(piece.text_fi, words ? realGlosses(piece) : null);
  const spans = show.map(q => { const at = piece.text_fi.indexOf(q.evidence_fi); return [at, at + q.evidence_fi.length] as [number, number]; }).sort((a, b) => a[0] - b[0])
    .reduce<[number, number][]>((out, [a, b]) => { const last = out[out.length - 1]; if (last && a <= last[1]) last[1] = Math.max(last[1], b); else out.push([a, b]); return out; }, []);
  const parts: { from: number; to: number; mark: boolean }[] = [];
  let at = 0;
  for (const [a, b] of spans) { if (a > at) parts.push({ from: at, to: a, mark: false }); parts.push({ from: a, to: b, mark: true }); at = b; }
  if (at < piece.text_fi.length) parts.push({ from: at, to: piece.text_fi.length, mark: false });
  return (<>
    {piece.note_uk && <p className="muted">{piece.note_uk}</p>}
    <p lang="fi" className="reading-text">{parts.map(p => { const text = glosses.withGlosses(piece.text_fi.slice(p.from, p.to), p.from); return p.mark ? <mark key={p.from} className="learning-cue">{text}</mark> : <span key={p.from}>{text}</span>; })}</p>
    {words && <GlossBox g={glosses} draft={false} />}
  </>);
}
/** A piece after its answers: the keys with the learner's own first answers, then the whole text or recording with its words. */
function Answered({ piece, answer, folded = false }: { piece: RealPiece; answer?: RealAnswer | undefined; folded?: boolean }) {
  const text = <><PieceText piece={piece} show={piece.questions} words />{!isRead(piece) && <TaskAudio context="learn-after" src={realAudio(piece).src} label={`Ще раз: ${piece.title_uk}`} />}<CreditLine c={realCredit(piece)} /></>;
  return (<>
    <ul className="skill-lines brief-keys">
      {piece.questions.map((q, i) => (
        <li key={q.prompt_fi}><p lang="fi" className="brief-q">{q.prompt_fi}</p>
          <p><strong lang="fi">{q.options_fi[q.correct_index]}</strong>{answer?.right[i] && <span className="muted"> · твоя відповідь правильна</span>}</p>
          {answer && !answer.right[i] && <p>Твоя перша відповідь: <span lang="fi">{q.options_fi[answer.first[i]!]}</span>{answer.again?.[i] === q.correct_index && <span className="muted"> · з другого разу правильно</span>}</p>}
          <p className="muted"><UkWithFi text={q.why_uk} /></p></li>
      ))}
    </ul>
    {folded ? <details className="why"><summary>{isRead(piece) ? "Текст" : "Запис і його текст"} з поясненими словами</summary>{text}</details> : text}
  </>);
}
/** The sentences of the theme with their key; the learner's own words beside those that were missed. */
function GapKeys({ theme, words }: { theme: RealTheme; words?: readonly string[] | null | undefined }) {
  return (
    <ul className="skill-lines" data-testid="real-gap-keys">{theme.gaps.map((g, i) => { const own = words?.[i], right = own !== undefined && checkGap(g, own); return (
      <li key={realGapText(g)}>
        <p lang="fi">{g.before_fi}<strong className="learning-cue">{g.answer_fi}</strong>{g.after_fi}</p>
        {own !== undefined && <p>{right ? "Правильно з першого разу." : own ? <>Твоя відповідь: <span lang="fi">{own}</span></> : "Поле лишилося порожнім."}</p>}
        {g.accepted_fi.length > 0 && <p className="muted">Так само правильно: <span lang="fi">{g.accepted_fi.join(", ")}</span></p>}
        <p className="muted"><UkWithFi text={g.why_uk} /></p>
      </li>); })}
    </ul>
  );
}

/** «Справжня фінська»: the nine themes, or one of them open. */
export function RealScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (t: RealTheme) => discoveryStatus(t, snapshot.state, today);
  const [open, setOpen] = useState<{ theme: RealTheme; mode: RealMode | null } | null>(() => {
    const theme = realThemes.find(t => t.id === initialId);
    return theme ? { theme, mode: discoveryModeNow(statusOf(theme)) } : null;
  });
  useSubScreen(open ? `real:${open.theme.id}` : "list");
  const drafts = realDrafts.read();
  const unfinished = new Set(realThemes.filter(t => restoreRealDraft(drafts[t.id], t, snapshot.state, today)).map(t => t.id));
  const rank = (t: RealTheme) => { const st = statusOf(t).state; return unfinished.has(t.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const themes = [...realThemes].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = themes.find(t => t.id !== open.theme.id && rank(t) < 3) ?? null;
    return open.mode
      ? <RealRun key={`${open.theme.id}:${open.mode}`} theme={open.theme} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ theme: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <RealReread theme={open.theme} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (t: RealTheme) => {
    const st = statusOf(t);
    if (unfinished.has(t.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "3 тексти, 2 записи, 5 речень";
    if (st.state === "due") return "сьогодні: новий текст і новий запис";
    const run = realOutcomes(t.id, snapshot.state.attempts).run;
    return `${run ? `${resultUk(run)} ` : ""}${st.state === "waiting" ? `Нові текст і запис — ${whenUk(st.opens, today)}.` : "Пройдено, можна перечитати."}`;
  };
  return (
    <section className="panel" aria-labelledby="real-list-title">
      <Eyebrow accent="reading">Читання й аудіювання</Eyebrow>
      <h1 id="real-list-title">Справжня фінська</h1>
      <p>Блоги, новини, оголошення й розмови, які писали й говорили не для підручника. Одна тема — десять питань і п'ять речень, приблизно чверть години.</p>
      <TrustNote many of={realThemes} />
      <ul className="choices" aria-label="Теми">
        {themes.map(t => (
          <li key={t.id}><button type="button" className="choice" data-opens={`real:${t.id}`} onClick={() => setOpen({ theme: t, mode: discoveryModeNow(statusOf(t)) })}>
            <span>{t.title_uk}</span>
            <small>{t.level} · {note(t)}</small>
          </button></li>
        ))}
      </ul>
      <Sources />
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}
const Sources = () => <p className="muted">Тексти — уривки фінських блогів, новин і статей за 2007–2011 роки з відкритого корпусу, без виправлень. У записах говорять люди; слова записів програма звірила зі звуком, на слух їх ніхто не звіряв. Автора названо біля кожного уривка.</p>;

/** A theme between its runs and after them; the pieces of the check only once they were answered. */
function RealReread({ theme, state, onExit, exitLabel = "До списку" }: { theme: RealTheme; state: LearnerState; onExit: () => void; exitLabel?: string | undefined }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(theme, state), o = realOutcomes(theme.id, state.attempts);
  const parts = [{ mode: "discover" as const, out: o.run, title: "Перший раз" }, ...(status.state === "done" ? [{ mode: "check" as const, out: o.check, title: "Через тиждень" }] : [])];
  return (
    <section className="panel" aria-labelledby="real-read-title">
      <p className="eyebrow">Справжня фінська · {placeUk(theme)}</p>
      <h1 id="real-read-title" ref={heading} tabIndex={-1}>{theme.title_uk}</h1>
      {status.state === "waiting" && <p className="feedback" role="status">Новий текст і новий запис — {whenUk(status.opens, localDate())}. Їх тут не показано.</p>}
      {parts.map(p => (
        <div key={p.mode}>
          <h2>{p.title}</h2>
          {p.out && <p>{resultUk(p.out)}</p>}
          {realPieces(theme, p.mode).map(x => <details key={x.id} className="why"><summary>{x.title_uk} · {x.genre_uk}</summary><Answered piece={x} /></details>)}
        </div>
      ))}
      <h2>Слова й форми</h2>
      <GapKeys theme={theme} />
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/**
 * One run of a theme. Every piece: own answers, a second look at the very place of a miss, the key with the whole text. The
 * check asks both new pieces first. In `preview` (reviewer) nothing is persisted; a learner's run is saved at its end.
 */
export function RealRun({ theme, mode, preview, onExit, exitLabel = "До списку", saving }: { theme: RealTheme; mode: RealMode; preview: boolean; onExit: () => void; exitLabel?: string | undefined; saving?: R08Saving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[theme.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreRealDraft(realDrafts.read()[theme.id], theme, saving!.snapshot.state) : null));
  const [session, setSession] = useState<RealSession>(() => kept?.session ?? createReal(theme, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<RealEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<RealInput>(() => kept?.draft.input ?? EMPTY);
  // The recording that really sounded. Answers kept from an earlier visit were given after listening, so they stay open.
  const [sounded, setSounded] = useState<number | null>(() => kept?.session.phase === "piece" && kept.draft.input.picks.some(p => p !== null) ? realAt(kept.session) : null);
  const [slowed, setSlowed] = useState<number | null>(null);
  const [missing, setMissing] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null);
  const pieces = realPieces(theme, session.mode), check = session.mode === "check", { phase } = session, at = realAt(session), piece = pieces[at], answer = session.answers[at];
  const read = !!piece && isRead(piece), ready = read || sounded === at;
  const missed = phase === "again" && answer ? answer.right.flatMap((ok, i) => ok ? [] : [i]) : [];

  useLayoutEffect(() => { startStep(heading.current); }, [phase, at]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = realDraft(theme, session.mode, reviews, events, input);
      if (d) realDrafts.write(theme.id, d); else realDrafts.clear(theme.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  const act = (ev: RealEvent) => { setError(null); setMissing([]); setSession(advanceReal(session, theme, ev)); setEvents(e => [...e, ev]); setInput(EMPTY); };
  const pick = (i: number, k: number) => { setMissing(m => m.filter(x => x !== i)); setInput(x => ({ ...x, picks: [0, 1].map(n => n === i ? k : x.picks[n] ?? null) })); };
  function answerNow(e: FormEvent) {
    e.preventDefault();
    const asked = phase === "again" ? missed : [0, 1], open = asked.filter(i => (input.picks[i] ?? null) === null);
    if (open.length) { setMissing(open); setError(open.length === asked.length && open.length > 1 ? "Обери відповідь на обидва питання." : "Одне питання лишилося без відповіді."); document.getElementById(`real-${open[0]}-0`)?.focus(); return; }
    act(phase === "again" ? { type: "ANSWER_AGAIN", picks: [0, 1].map(i => missed.includes(i) ? input.picks[i]! : null) } : { type: "ANSWER", picks: input.picks as number[] });
  }
  function write(e: FormEvent) {
    e.preventDefault();
    const words = theme.gaps.map((_, i) => input.words[i] ?? "");
    if (!words.some(w => w.trim())) { setError("Спробуй хоча б одне речення. Чого не знаєш, лиши порожнім."); document.getElementById("real-w0")?.focus(); return; }
    act({ type: "WRITE", words });
  }
  /** The last step: a learner's run is saved first and shown as saved only after an exact readback. */
  async function finish() {
    const ev: RealEvent = { type: "CONTINUE" }, over = advanceReal(session, theme, ev);
    if (!learner) { setSession(over); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeReal(snapshot.state, over, theme);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[theme.id]?.due ?? null);
      onSaved(verified); setSession(over); setEvents(x => [...x, ev]); setSaveState("saved");
      try { realDrafts.clear(theme.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твої відповіді лишаються на цьому екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }

  const title = { piece: piece?.title_uk ?? "", again: read ? "Подивись на це місце ще раз" : "Послухай це місце ще раз", key: answer?.right.includes(false) ? "Відповіді" : "Усе правильно", keys: "Що вийшло", gaps: "Слова й форми", gapkey: "Слова й форми: відповіді", done: "Готово" }[phase];
  const problem = error && <p className="feedback error" role="alert">{error}</p>;
  const last = <button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish()}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button>;
  const question = (q: RealQuestion, i: number) => (
    <fieldset className="choices-set" key={q.prompt_fi}>
      <legend lang="fi">{q.prompt_fi}</legend>
      {phase === "again" && answer && <>
        <p>Не «<span lang="fi">{q.options_fi[answer.first[i]!]!.replace(/\.$/, "")}</span>».</p>
        {!read && piece && q.span && <PassageButton src={realAudio(piece).src} span={q.span} about={q.prompt_fi} />}
      </>}
      {q.options_fi.map((o, k) => phase === "again" && answer?.first[i] === k ? null : (
        <label key={o} className="radio"><input id={`real-${i}-${k}`} type="radio" name={`real-${i}`} checked={(input.picks[i] ?? null) === k} onChange={() => pick(i, k)} /> <span lang="fi">{o}</span></label>))}
      {missing.includes(i) && <p className="twice-missing">Потрібна відповідь.</p>}
    </fieldset>
  );

  return (
    <section className="panel" data-accent={piece && phase !== "gaps" && phase !== "gapkey" && phase !== "done" ? (read ? "reading" : "listening") : undefined} aria-labelledby="real-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>{check ? "Через тиждень" : theme.title_uk}{["piece", "again", "key"].includes(phase) ? ` · ${at + 1} з ${pieces.length}: ${piece!.genre_uk}` : ""}</span></p>
      <h1 id="real-title" ref={heading} tabIndex={-1}>{title}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого місця.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {phase === "piece" && piece && (
        <form onSubmit={answerNow} noValidate>
          {check && at === 0 && <p>Новий текст і новий запис. Відповіді — після обох.</p>}
          {read ? <PieceText piece={piece} show={[]} /> : <>
            <p className="muted">Спершу прочитай питання, тоді слухай. Можна кілька разів і з паузами.</p>
            <TaskAudio keep key={piece.id} context="learn-task" src={realAudio(piece).src} label={piece.title_uk} hint="Без звуку це завдання не зробити — повернися до нього пізніше." onStarted={() => setSounded(at)} onSlower={() => setSlowed(at)} />
            {slowed === at && <p className="muted" role="status">До відповіді запис звучить у звичайному темпі. Повільніше можна послухати після неї.</p>}
          </>}
          {piece.questions.map(question)}
          {problem}
          <div className="actions"><button type="submit" className="btn" disabled={!ready} aria-describedby={ready ? undefined : "real-listen-first"}>{check ? "Готово, далі" : "Перевірити"}</button></div>
          {!ready && <p className="muted" id="real-listen-first">Кнопка відкриється, коли запис зазвучить.</p>}
        </form>
      )}

      {phase === "again" && piece && (
        <form onSubmit={answerNow} noValidate>
          <p>{missed.length < 2 ? "Друга відповідь правильна. " : ""}{read ? "У тексті позначено, де про це сказано." : "Ось де про це сказано."} Дай відповідь ще раз. Рахується лише перша спроба.</p>
          {read && <PieceText piece={piece} show={missed.map(i => piece.questions[i]!)} />}
          {missed.map(i => question(piece.questions[i]!, i))}
          {problem}
          <div className="actions">
            <button type="submit" className="btn">Перевірити ще раз</button>
            <button type="button" className="btn secondary" onClick={() => act({ type: "SKIP_AGAIN" })}>Показати відповіді</button>
          </div>
        </form>
      )}

      {phase === "key" && piece && (<>
        <Answered key={piece.id} piece={piece} answer={answer} />
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>{session.answers.length === pieces.length ? "Далі: слова й форми" : isRead(pieces[at + 1]!) ? "Далі: текст" : "Далі: запис"}</button></div>
      </>)}

      {phase === "keys" && (<>
        <p className="feedback" role="status">{resultUk(realResult(session, theme))}</p>
        {pieces.map((p, i) => <div key={p.id}><h2>{p.title_uk}</h2><Answered piece={p} answer={session.answers[i]} folded /></div>)}
        {problem}
        <div className="actions">{last}</div>
      </>)}

      {phase === "gaps" && (
        <form onSubmit={write} noValidate>
          <p>П'ять речень із текстів, які щойно були перед тобою. Постав слово в потрібну форму.</p>
          <ol className="call-script">
            {theme.gaps.map((g, i) => (
              <li key={realGapText(g)}>
                <p lang="fi" id={`real-s${i}`}>{g.before_fi}<span aria-hidden="true">______</span><span className="visually-hidden" lang="uk"> пропуск </span>{g.after_fi}</p>
                <label className="field" htmlFor={`real-w${i}`}><strong lang="fi">{g.base_fi}</strong> · {g.hint_uk}</label>
                <input id={`real-w${i}`} className="answer brief-field" lang="fi" aria-describedby={`real-s${i}`} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={60} value={input.words[i] ?? ""}
                  onChange={e => { const v = e.target.value; setInput(x => ({ ...x, words: theme.gaps.map((_, n) => n === i ? v : x.words[n] ?? "") })); }} />
                <FinnishLetters target={`real-w${i}`} />
              </li>
            ))}
          </ol>
          {problem}
          <div className="actions"><button type="submit" className="btn">Перевірити</button></div>
        </form>
      )}

      {phase === "gapkey" && (<>
        <GapKeys theme={theme} words={session.words} />
        {problem}
        <div className="actions">{last}</div>
      </>)}

      {phase === "done" && (
        <div className="feedback" role="status" data-testid="real-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>{resultUk(realResult(session, theme))}</p>
          {learner && !check && savedDue && <p>Новий текст і новий запис на цю тему — {whenUk(savedDue, localDate())}.</p>}
          {learner && check && <p>Цю тему завершено.</p>}
          <div className="actions">
            {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступна тема</button>}
            <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
          </div>
        </div>
      )}
    </section>
  );
}
