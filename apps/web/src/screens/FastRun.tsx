import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceFast, completeFast, createFast, discoveryModeNow, checkSeen, discoveryStatus, emptyFastInput, FAST_STOPS, fastAt, fastClips, fastDraft, fastMissed, fastOutcomes, fastResult, fastStops, heardCount, heardWords, localDate, normalizeFinnish, restoreFastDraft, saidLine, standardLine,
  type FastClip, type FastEvent, type FastInput, type FastLine, type FastMode, type FastResult, type FastSession, type FastSet, type FastSound, type FastStop, type FastWord, type LearnerState } from "@hospodar/domain";
import { FAST_NOTE_UK, fastRecording, fastSets } from "../content/fastSpeech.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { fastDrafts } from "../storage/practiceDrafts.ts";
import { CreditLine } from "../ui/CreditLine.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, durationUk, whenUk } from "../ui/formatUk.ts";
import { ListenOnce } from "../ui/ListenOnce.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { PassageButton } from "../ui/PassageButton.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { GlossBox, useWordGlosses } from "../ui/WordGlosses.tsx";
import { Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { cap } from "./taskRun.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";
import { rowLabel } from "../content/taskLabels.ts";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** A place cut out of running speech ends where its last word ends. */
const AIR = [0.02, 0.02] as const;
const WORDS = ["слово", "слова", "слів"] as const;
const differs = (w: FastWord) => normalizeFinnish(w.said_fi) !== normalizeFinnish(w.standard_fi);

/** Understanding and the words heard: two counts beside each other, never one score. */
function Result({ r, check = false }: { r: FastResult; check?: boolean }) {
  const { questions: q, words: w, place: p } = r;
  return (<>
    <p>Питання до уривка: {check ? "" : "з першого разу "}правильно {q.first} з {q.of}{q.second !== q.first ? `, після другого прослуховування — ${q.second}` : ""}.</p>
    <p>Слова на зупинках: {check ? "" : "з першого разу "}почуто {w.first} з {w.of}{w.second > w.first ? `, після другого — ${w.second}` : ""}.</p>
    {p && <p>Інший уривок: почуто {p.right} з {p.of}.</p>}
  </>);
}
/** Only the words that sound otherwise than they are written. */
function Pairs({ words }: { words: readonly FastWord[] }) {
  const other = words.filter(differs);
  return other.length === 0 ? null : (
    <ul className="plain-list fast-pairs">{other.map((w, i) => <li key={`${w.said_fi}-${i}`}><span lang="fi">{w.said_fi}</span> = <span lang="fi">{w.standard_fi}</span></li>)}</ul>
  );
}
/** The line of a stop: as it was said, in standard Finnish, what it means; with the learner's own lines when there are any. */
function StopKey({ clip, stop, line }: { clip: FastClip; stop: FastStop; line?: FastLine | undefined }) {
  const first = line && heardWords(stop.words, line.first), second = line?.second != null ? heardWords(stop.words, line.second) : null;
  const lost = first ? stop.words.filter((_, i) => first[i] === "missed" && (!second || second[i] === "missed")) : [];
  const said = saidLine(stop), standard = standardLine(stop);
  return (<>
    <p>Сказано: <strong lang="fi">{said}</strong></p>
    {normalizeFinnish(said) !== normalizeFinnish(standard) && <p>Стандартною фінською: <span lang="fi">{standard}</span></p>}
    <p className="muted">{stop.meaning_uk}</p>
    {line && <p>Твій запис: {line.first ? <span lang="fi">{line.first}</span> : "порожньо"}{line.second !== null && <>; після другого разу: {line.second ? <span lang="fi">{line.second}</span> : "порожньо"}</>}</p>}
    {line && (lost.length === 0 ? <p>Почуто всі слова.</p> : <p>Не почуто: {lost.map((w, i) => <span key={`${w.said_fi}-${i}`}>{i > 0 && ", "}<span lang="fi">{w.said_fi}</span></span>)}.</p>)}
    {stop.note_uk && <p><Uk text={stop.note_uk} /></p>}
    <PassageButton src={fastRecording(clip).src} span={[stop.from, stop.to]} air={AIR} label="Послухати ще раз" about={stop.meaning_uk} />
  </>);
}
/** A question with its key and the words of the passage that carry it. */
function QuestionKey({ clip, at, own }: { clip: FastClip; at: number; own?: { first: number; second: number } | undefined }) {
  const q = clip.questions[at]!, right = q.correct_index;
  return (<>
    <p className="brief-q" lang="fi">{q.fi}</p>
    <p><strong lang="fi">{q.options_fi[right]}</strong>{own && <span className="muted"> · {own.first === right && own.second === right ? "твоя відповідь правильна"
      : own.second === right ? <>після другого прослуховування правильно, спершу: <span lang="fi">{q.options_fi[own.first]}</span></>
      : <>твоя відповідь: <span lang="fi">{q.options_fi[own.second]}</span></>}</span>}</p>
    <p><UkWithFi text={q.why_uk} /></p>
    <p className="muted">У записі: <span lang="fi">«{q.evidence_fi}»</span></p>
  </>);
}
const Sound = ({ s }: { s: FastSound }) => <><strong lang="fi">{s.said_fi}</strong> = <span lang="fi">{s.standard_fi}</span>. <Uk text={s.rule_uk} /></>;
/** The whole passage once more with its text: only after the answers. */
function Passage({ clip, explain = true }: { clip: FastClip; explain?: boolean }) {
  const words = useWordGlosses(clip.text_fi, explain && clip.glosses.length ? clip.glosses : null), r = fastRecording(clip);
  return (<>
    <PassageButton src={r.src} span={[0, clip.seconds]} label="Послухати весь уривок" about={clip.scene_uk} />
    <p lang="fi" className="own-answer-text">{words.withGlosses(clip.text_fi, 0)}</p>
    {explain && clip.glosses.length > 0 && <GlossBox g={words} draft={false} />}
    <p className="muted"><UkWithFi text={FAST_NOTE_UK} /></p>
    <CreditLine c={r.credit} />
  </>);
}

/** «Швидка розмовна фінська»: the sets, or one of them open. */
export function FastScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: FastSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: FastSet; mode: FastMode | null } | null>(() => {
    const set = fastSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `fast:${open.set.id}` : "list");
  const drafts = fastDrafts.read();
  const unfinished = new Set(fastSets.filter(s => restoreFastDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: FastSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...fastSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <FastRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <FastReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: FastSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: новий уривок";
    if (st.state === "waiting") return `новий уривок — ${whenUk(st.opens, today)} · перечитати`;
    const o = fastOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · через тиждень почуто слів: ${o.words.first} з ${o.words.of}` : "пройдено"} · перечитати`;
  };
  return (
    <section className="panel" data-accent="listening" aria-labelledby="fast-list-title">
      <Eyebrow accent="listening">Підготовка до YKI · слухання</Eyebrow>
      <h1 id="fast-list-title">Швидка розмовна фінська</h1>
      <p>Це уривки справжніх розмов: люди говорять без підготовки й зі звичайною швидкістю. Спершу ти слухаєш, що людина хоче сказати і як до цього ставиться. Потім запис зупиняється, а ти записуєш останні слова, які прозвучали.</p>
      <p>Навіщо: за опублікованими критеріями YKI на рівні 4 розуміють мовлення у звичайному темпі, а швидка розмовна мова ще може бути важкою. Часто слово знайоме, але в потоці його не впізнати: замість <span lang="fi">sitten kun</span> звучить <span lang="fi">sit ku</span>.</p>
      <TrustNote many of={fastSets}>Рівня застосунок не визначає.</TrustNote>
      <ul className="choices" aria-label="Набори">
        {sets.map(s => { const clip = fastClips(s, statusOf(s).state === "due" ? "check" : "discover")[0]!; return (
          <li key={s.id}><button type="button" className="choice" data-opens={`fast:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span>{s.title_uk}</span>
            <span className="choice-uk">{s.focus_uk}</span>
            <small>{rowLabel(s.id)} · {durationUk(clip.seconds)} · {note(s)}</small>
          </button></li>
        ); })}
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its two runs and after them: the passages met with their keys; that of the check only once it was answered. */
function FastReread({ set, state, onExit, exitLabel = "До списку" }: { set: FastSet; state: LearnerState; onExit: () => void; exitLabel?: string | undefined }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = fastOutcomes(set.id, state.attempts);
  const parts = [{ clip: set.main, title: "Перший уривок", out: o.run, check: false }, { clip: set.place, title: "Інший уривок", out: null, check: false }, ...(checkSeen(status) ? [{ clip: set.delayed_check.clip, title: "Через тиждень", out: o.check, check: true }] : [])];
  return (
    <section className="panel" data-accent="listening" aria-labelledby="fast-read-title">
      <p className="eyebrow">Підготовка до YKI · швидка розмовна фінська</p>
      <h1 id="fast-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Новий уривок — {whenUk(status.opens, localDate())}. Його тут не показано.</p>}
      <h2>Що впізнавати на слух</h2>
      <ul className="skill-lines">{set.sounds.map(s => <li key={s.said_fi}><Sound s={s} /></li>)}</ul>
      {parts.map((p, k) => (
        <div key={p.clip.id}>
          <h2>{p.title}</h2>
          <p><Uk text={p.clip.scene_uk} /></p>
          {p.out && <Result r={p.out} check={p.check} />}
          {p.clip.questions.length > 0 && <ol className="call-script">{p.clip.questions.map((q, i) => <li key={q.fi}><QuestionKey clip={p.clip} at={i} /></li>)}</ol>}
          <h3>На зупинках</h3>
          <ol className="call-script">{p.clip.stops.map(s => <li key={s.from}><StopKey clip={p.clip} stop={s} /></li>)}</ol>
          <h3>Що прозвучало</h3>
          <Passage clip={p.clip} explain={k === parts.length - 1} />
        </div>
      ))}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** One run. In `preview` (reviewer) nothing is persisted; a learner's run is saved at its end. */
export function FastRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: FastSet; mode: FastMode; preview: boolean; onExit: () => void; exitLabel?: string | undefined; saving?: R08Saving }) {
  const learner = !preview && !!saving, check = mode === "check", clip = fastClips(set, mode)[0]!, stops = fastStops(set, mode);
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreFastDraft(fastDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<FastSession>(() => kept?.session ?? createFast(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<FastEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<FastInput>(() => kept?.draft.input ?? emptyFastInput(set, mode));
  const [missing, setMissing] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null);
  const { phase } = session, at = fastAt(session), here = stops[at], line = session.lines[at], asking = phase === "listen" || phase === "settle";
  const last = phase === "heard" && session.lines.length === stops.length, result = fastResult(session, set);
  // The stops of the first passage are counted apart from those of the second one.
  const inPlace = !check && at >= FAST_STOPS, n = inPlace ? at - FAST_STOPS + 1 : at + 1, of = check ? stops.length : inPlace ? stops.length - FAST_STOPS : FAST_STOPS;

  useLayoutEffect(() => { startStep(heading.current); }, [phase, at]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = fastDraft(set, mode, reviews, events, input);
      if (d) fastDrafts.write(set.id, d); else fastDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  function act(ev: FastEvent) {
    const next = advanceFast(session, set, ev);
    setError(null); setMissing([]); setSession(next); setEvents(e => [...e, ev]);
    // The second try starts from the own line, the second hearing of the passage from the own answers.
    setInput({ options: next.phase === "settle" ? [...next.first!] : clip.questions.map(() => null), text: next.phase === "again" ? next.lines.at(-1)!.first : "", heard: false });
  }
  function answer(e: FormEvent) {
    e.preventDefault();
    const open = input.options.flatMap((o, i) => o === null ? [i] : []);
    if (open.length > 0) {
      setMissing(open); setError("Вибери відповідь на кожне питання, навіть якщо сумніваєшся.");
      document.getElementById(`fs-q${open[0]}`)?.focus();
      return;
    }
    act({ type: "ANSWER", options: input.options as number[] });
  }
  /** The last step: a learner's run is saved first and shown as saved only after an exact readback. */
  async function finish() {
    const ev: FastEvent = { type: "CONTINUE" }, over = advanceFast(session, set, ev);
    if (!learner) { setSession(over); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeFast(snapshot.state, over, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(over); setEvents(e => [...e, ev]); setSaveState("saved");
      try { fastDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твої відповіді залишилися на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }

  const title = { listen: check ? "Новий уривок" : set.title_uk, stop: `${inPlace ? "Інший уривок. " : ""}Зупинка ${n} з ${of}`, again: "Послухай ще раз", heard: "Що було сказано", settle: "Увесь уривок ще раз", key: "Відповіді", keys: "Відповіді", done: "Що вийшло" }[phase];
  const problem = error && <p className="feedback error" role="alert">{error}</p>;
  const missed = phase === "done" ? fastMissed(session, set) : [];
  const save = (label: string) => <div className="actions"><button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish()}>{saveState === "saving" ? "Зберігаю…" : label}</button></div>;

  return (
    <section className="panel" data-accent="listening" aria-labelledby="fast-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">Підготовка до YKI · {check ? "перевірка через тиждень" : "швидка розмовна фінська"}</p>
      <h1 id="fast-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={set.id} answered={phase === "done"} />
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого місця.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {asking && (
        <form onSubmit={answer} noValidate>
          <p><Uk text={clip.scene_uk} /></p>
          {phase === "listen" ? <p>Спершу прочитай питання, потім послухай один раз. Не все буде зрозуміло, і це нормально: лови головне.{check ? " Правильні відповіді побачиш наприкінці." : ""}</p>
            : <p>Тепер ти знаєш, які слова ховалися в потоці. Послухай усе разом і перевір свої відповіді: їх можна змінити.</p>}
          <ListenOnce key={phase} src={fastRecording(clip).src} span={[0, clip.seconds]} whole about={clip.scene_uk} heard={input.heard} onHeard={() => setInput(x => ({ ...x, heard: true }))}
            startLabel={phase === "listen" ? "Почати запис" : "Слухати вдруге"} doneText={phase === "listen" ? "Запис прозвучав. Вибери відповіді." : "Прозвучало вдруге. Перевір відповіді."} />
          {clip.questions.map((q, i) => (
            <fieldset key={q.fi} className="choices-set">
              <legend lang="fi">{q.fi}</legend>
              {q.options_fi.map((o, k) => <label key={o} className="radio"><input id={k === 0 ? `fs-q${i}` : undefined} type="radio" name={`fs-q${i}`} checked={input.options[i] === k}
                onChange={() => { setMissing(m => m.filter(x => x !== i)); setInput(x => ({ ...x, options: x.options.map((v, j) => j === i ? k : v) })); }} /> <span lang="fi">{o}</span></label>)}
              {missing.includes(i) && <p className="twice-missing">Потрібна відповідь.</p>}
            </fieldset>
          ))}
          {problem}
          <div className="actions"><button type="submit" className="btn" disabled={!input.heard} aria-describedby={input.heard ? undefined : "fast-listen-first"}>{phase === "listen" ? "Далі: зупинки" : "Показати відповіді"}</button></div>
          {!input.heard && <p className="muted" id="fast-listen-first">Кнопка відкриється, коли запис прозвучить до кінця.</p>}
        </form>
      )}

      {phase === "stop" && here && (
        <form onSubmit={e => { e.preventDefault(); act({ type: "WRITE", text: input.text }); }} noValidate>
          {inPlace && at === FAST_STOPS && <p><Uk text={here.clip.scene_uk} /> Цього уривка ще не було. Одна спроба на кожну зупинку.</p>}
          <p>Запис звучить кілька секунд і зупиняється. Запиши останні {countUk(here.stop.words.length, WORDS)}.{at === 0 && " Пиши так, як чуєш: розмовна форма так само правильна, як і стандартна."}</p>
          <ListenOnce key={at} src={fastRecording(here.clip).src} span={[here.stop.from, here.stop.to]} air={AIR} whole={false} about={`зупинка ${n}`} heard={input.heard} onHeard={() => setInput(x => ({ ...x, heard: true }))}
            startLabel="Почати запис" doneText="Запис зупинився. Допиши почуте." />
          <label className="field" htmlFor="fast-line">Останні слова ({here.stop.words.length})</label>
          <input id="fast-line" className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={200} value={input.text} onChange={e => { const text = e.target.value; setInput(x => ({ ...x, text })); }} />
          <FinnishLetters target="fast-line" />
          <div className="actions"><button type="submit" className="btn" disabled={!input.heard} aria-describedby="fast-empty">{check || inPlace ? "Далі" : "Перевірити"}</button></div>
          <p className="muted" id="fast-empty">{input.heard ? "Якщо не вдалося розібрати, запиши хоч одне слово або лиши поле порожнім." : "Кнопка відкриється, коли запис зупиниться."}</p>
        </form>
      )}

      {phase === "again" && here && line && (
        <form onSubmit={e => { e.preventDefault(); act({ type: "WRITE", text: input.text }); }} noValidate>
          <p>{heardCount(here.stop.words, line.first) > 0 ? "Почуті слова стоять на своїх місцях. Послухай ще стільки разів, скільки потрібно, і допиши решту." : "Поки що не впізнано жодного слова. Послухай ще стільки разів, скільки потрібно, і запиши бодай одне."}</p>
          <ul className="fast-line" aria-label="Почуте">{heardWords(here.stop.words, line.first).map((h, i) => <li key={i}>{h === "missed" ? <><span aria-hidden="true">…</span><span className="visually-hidden">пропущено</span></> : <span lang="fi">{here.stop.words[i]!.said_fi}</span>}</li>)}</ul>
          <PassageButton src={fastRecording(here.clip).src} span={[here.stop.from, here.stop.to]} air={AIR} label="Послухати ще раз" about={`зупинка ${n}`} />
          <label className="field" htmlFor="fast-line">Останні слова ({here.stop.words.length})</label>
          <input id="fast-line" className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={200} value={input.text} onChange={e => { const text = e.target.value; setInput(x => ({ ...x, text })); }} />
          <FinnishLetters target="fast-line" />
          <div className="actions"><button type="submit" className="btn">Показати, що сказано</button></div>
        </form>
      )}

      {phase === "heard" && here && (<>
        <div role="status"><StopKey clip={here.clip} stop={here.stop} line={line} /></div>
        {problem}
        {last ? save("Завершити") : <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>{at === FAST_STOPS - 1 ? "Далі: увесь уривок" : "Далі: наступна зупинка"}</button></div>}
      </>)}

      {(phase === "key" || phase === "keys") && (<>
        <p className="feedback" role="status">Правильно {check ? result.questions.first : result.questions.second} з {result.questions.of}.</p>
        <ol className="call-script">{clip.questions.map((q, i) => <li key={q.fi}><QuestionKey clip={clip} at={i} own={{ first: session.first![i]!, second: (session.second ?? session.first)![i]! }} /></li>)}</ol>
        {check && <><h2>На зупинках</h2><ol className="call-script">{stops.map((x, i) => <li key={x.stop.from}><StopKey clip={x.clip} stop={x.stop} line={session.lines[i]} /></li>)}</ol></>}
        <h2>Що прозвучало</h2>
        <Passage clip={clip} />
        <h2>Що впізнавати на слух</h2>
        <ul className="skill-lines">{set.sounds.map(s => <li key={s.said_fi}><Sound s={s} /></li>)}</ul>
        {problem}
        {check ? save("Завершити") : <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: інший уривок</button></div>}
      </>)}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="fast-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <Result r={result} check={check} />
          {learner && !check && savedDue && <p>{cap(whenUk(savedDue, localDate()))} — новий уривок і нові зупинки.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
        </div>
        {missed.length > 0 && (
          <div data-testid="fast-missed">
            <h2>Не впізнано з першого разу</h2>
            <p>Прочитай уголос обидві форми. Наступного разу слухай саме розмовну.</p>
            <Pairs words={missed} />
          </div>
        )}
        {!check && <details className="why"><summary>Текст іншого уривка</summary><Passage clip={set.place} /></details>}
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний набір</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
      {phase !== "done" && <div className="actions"><button type="button" className="btn secondary" onClick={onExit}>{exitLabel}</button></div>}
    </section>
  );
}
