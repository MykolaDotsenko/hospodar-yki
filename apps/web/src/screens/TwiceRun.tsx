import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceTwice, completeTwice, createTwice, discoveryModeNow, checkSeen, discoveryStatus, emptyTwiceInput, localDate, restoreTwiceDraft, twiceAnswerSeconds, TWICE_PACE, twiceChange, twiceDraft, twiceEmpty, twiceOf, twiceOutcomes, twiceResult, twiceToCompare,
  type LearnerState, type TwiceAnswer, type TwiceEvent, type TwiceInput, type TwiceItem, type TwiceKind, type TwiceListen, type TwiceLook, type TwiceMode, type TwiceResult, type TwiceSession, type TwiceSet } from "@hospodar/domain";
import { TWICE_KIND, twiceMet, twicePlace, twiceRecording, twiceSets } from "../content/listenTwice.ts";
import { places } from "../content/places.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { twiceDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { ListenOnce } from "../ui/ListenOnce.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { PassageButton } from "../ui/PassageButton.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { GlossBox, useWordGlosses } from "../ui/WordGlosses.tsx";
import { durationUk, whenUk } from "../ui/formatUk.ts";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";
import { rowLabel } from "../content/taskLabels.ts";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const placeUk = (s: TwiceSet) => places.find(p => p.id === s.place)?.title_uk ?? "";
const nums = (at: readonly number[]) => at.map(i => i + 1).join(", ").replace(/, (?=\d+$)/, " і ");
const claimFi = (holds: boolean) => holds ? "Oikein" : "Väärin";
const LOOKS: { value: TwiceLook; uk: string }[] = [{ value: "yes", uk: "Так" }, { value: "partly", uk: "Частково" }, { value: "no", uk: "Ні" }];

/** Statements have a key; the open answers are the learner's own comparison: two results, never one score (E03-G02). */
function Result({ r }: { r: TwiceResult }) {
  const { claims: c, open: o } = r;
  return (<>
    <p>Твердження: після першого разу правильно {c.first} з {c.of}, після другого — {c.second} з {c.of}.</p>
    <p>Відповіді словами, за твоїм порівнянням: збігається {o.yes} з {o.of}{o.partly > 0 ? `, частково — ${o.partly}` : ""}.</p>
  </>);
}

/** «Послухати двічі»: the sets, or one of them open. */
export function TwiceScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: TwiceSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: TwiceSet; mode: TwiceMode | null } | null>(() => {
    const set = twiceSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `twice:${open.set.id}` : "list");
  const drafts = twiceDrafts.read();
  const unfinished = new Set(twiceSets.filter(s => restoreTwiceDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: TwiceSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...twiceSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <TwiceRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <TwiceReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: TwiceSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого кроку";
    if (st.state === "new") return twiceMet(snapshot.state, s, "discover") ? "запис уже знайомий із «Записів і розмов»" : "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: новий запис";
    if (st.state === "waiting") return `новий запис — ${whenUk(st.opens, today)} · перечитати`;
    const o = twiceOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · через тиждень твердження ${o.claims.second} з ${o.claims.of}` : "пройдено"} · перечитати`;
  };
  return (
    <section className="panel" data-accent="listening" aria-labelledby="twice-list-title">
      <Eyebrow accent="listening">Підготовка до YKI · слухання</Eyebrow>
      <h1 id="twice-list-title">Послухати двічі</h1>
      <p>Спершу читаєш питання, далі запис звучить двічі, як на іспиті. Після першого разу відповідаєш, після другого перевіряєш себе. Потім пояснення до кожної відповіді.</p>
      <TrustNote many of={twiceSets} />
      {(["story", "talk"] as TwiceKind[]).map(kind => {
        const of = sets.filter(s => s.kind === kind);
        return of.length === 0 ? null : (
          <div key={kind}>
            <h2 id={`twice-${kind}`}>{TWICE_KIND[kind].title_uk}</h2>
            <p className="muted">{TWICE_KIND[kind].about_uk}</p>
            <ul className="choices" aria-labelledby={`twice-${kind}`}>
              {of.map(s => { const r = twiceRecording(s.listen); return (
                <li key={s.id}><button type="button" className="choice" data-opens={`twice:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
                  <span>{s.title_uk}</span>
                  <span className="choice-uk">{placeUk(s)}</span>
                  <small>{rowLabel(s.id)} · {durationUk(r.span[1] - r.span[0])} · {note(s)}</small>
                </button></li>
              ); })}
            </ul>
          </div>
        );
      })}
      <p className="muted">Це тренувальні завдання, їх написано для застосунку. Скільки часу на відповідь і чи можна ставити запис на паузу на самому іспиті, на його сторінці не сказано.</p>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** Whose voice it is and under which licence, as in the recording's own lesson. */
function Voice({ listen }: { listen: TwiceListen }) {
  const { credit, voice_uk } = twiceRecording(listen);
  return <p className="muted">{credit ? <><UkWithFi text={(credit.line_uk ?? credit.credit).replace(/\.$/, "")} />. Ліцензія {credit.licence}.{credit.source && <> <a href={credit.source} target="_blank" rel="noreferrer">Джерело</a></>}</> : voice_uk}</p>;
}
/** The whole passage once more, with its text and the words explained in it: only after the answers. */
function Passage({ listen, explain = true }: { listen: TwiceListen; /** One explained text on a page: they share the box of meanings. */ explain?: boolean }) {
  const r = twiceRecording(listen), words = useWordGlosses(r.text, explain ? r.glosses : null);
  return (<>
    <PassageButton src={r.src} span={r.span} label="Послухати весь уривок" about={listen.scene_uk} />
    <p lang="fi" className="own-answer-text">{words.withGlosses(r.text, 0)}</p>
    {explain && r.glosses && <GlossBox g={words} draft={false} />}
    <p className="muted">{r.note_uk}</p>
  </>);
}
/** One question with its key: what the learner answered, why it is so, and where it is said. */
function Key({ listen, item, n, first, second }: { listen: TwiceListen; item: TwiceItem; n: number; first?: TwiceAnswer | undefined; second?: TwiceAnswer | undefined }) {
  const place = twicePlace(listen, item.evidence_fi), own = second !== undefined;
  const said = (a: TwiceAnswer | undefined) => typeof a === "boolean" ? <span lang="fi">{claimFi(a)}</span> : a ? <span lang="fi">{a}</span> : "порожньо";
  const changed = own && first !== second;
  return (<>
    <p className="brief-q"><span className="twice-n">{n + 1}.</span> <span lang="fi">{item.fi}</span></p>
    {item.kind === "claim" ? <>
      <p><strong lang="fi">{claimFi(item.holds)}</strong>{own && <span className="muted"> · {second === item.holds ? "твоя відповідь правильна" : <>твоя відповідь: {said(second)}</>}{changed && <>, після першого разу: {said(first)}</>}</span>}</p>
      <p><Uk text={item.why_uk} /></p>
    </> : <>
      {own && <p>Твоя відповідь: {said(second)}{changed && first ? <span className="muted">, після першого разу: {said(first)}</span> : null}</p>}
      <p>Можна так: <strong lang="fi">{item.answer_fi}</strong> <span className="muted">Головне: <Uk text={item.need_uk} />.</span></p>
    </>}
    <p className="muted">У записі: <span lang="fi">«{item.evidence_fi}»</span></p>
    {place && <PassageButton src={twiceRecording(listen).src} span={place} about={item.fi} />}
  </>);
}

/** A set between its runs and after them: the recording met with its key and text; that of the check only once it was answered. */
function TwiceReread({ set, state, onExit, exitLabel = "До списку" }: { set: TwiceSet; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = twiceOutcomes(set.id, state.attempts);
  const parts = [{ mode: "discover" as const, out: o.run, title: "Перший запис" }, ...(checkSeen(status) ? [{ mode: "check" as const, out: o.check, title: "Через тиждень, новий запис" }] : [])];
  return (
    <section className="panel" aria-labelledby="twice-read-title">
      <p className="eyebrow">Підготовка до YKI · послухати двічі</p>
      <h1 id="twice-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Новий запис — {whenUk(status.opens, localDate())}. Його тут не показано.</p>}
      {parts.map((p, k) => { const listen = twiceOf(set, p.mode); return (
        <div key={p.mode}>
          <h2>{p.title}</h2>
          <p><Uk text={listen.scene_uk} /></p>
          {p.out && <Result r={p.out} />}
          <ol className="call-script">{listen.items.map((x, i) => <li key={x.fi}><Key listen={listen} item={x} n={i} /></li>)}</ol>
          <h3>Що прозвучало</h3>
          <Passage listen={listen} explain={k === parts.length - 1} />
          <Voice listen={listen} />
        </div>
      ); })}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/**
 * One run of a set: questions → the recording once → answers → once more → answers checked → keys. In `preview` (reviewer)
 * nothing is persisted; a learner run is saved at its end.
 */
export function TwiceRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: TwiceSet; mode: TwiceMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving, listen = twiceOf(set, mode), rec = twiceRecording(listen);
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreTwiceDraft(twiceDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [met] = useState(() => learner && twiceMet(saving!.snapshot.state, set, mode));
  const [session, setSession] = useState<TwiceSession>(() => kept?.session ?? createTwice(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<TwiceEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<TwiceInput>(() => kept?.draft.input ?? emptyTwiceInput(listen));
  const [missing, setMissing] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null);
  const { phase } = session, check = mode === "check", listening = phase === "first" || phase === "second";
  const pace = input.pace === true, seconds = twiceAnswerSeconds(listen);
  const [reading, setReading] = useState<number>(TWICE_PACE.read);           // to read the questions before the first listening
  useLayoutEffect(() => { startStep(heading.current); }, [phase, input.pace === null]);
  // The practice pace: time to read, the recording, time to answer, the recording again. It runs only while the page is looked at.
  const counting = listening && pace && (input.heard || (phase === "first" && reading > 0));
  useEffect(() => {
    if (!counting) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (input.heard) setInput(x => ({ ...x, left: Math.max(0, (x.left ?? seconds) - 1) })); else setReading(r => Math.max(0, r - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [counting, input.heard]);
  useEffect(() => { if (listening && pace && input.heard && input.left === 0) hand(true); }, [input.left]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = twiceDraft(set, mode, reviews, events, input);
      if (d) twiceDrafts.write(set.id, d); else twiceDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input.answers, input.unsure, input.looks, input.heard, input.pace, input.left === null ? null : Math.floor(input.left / 5)]);

  const act = (ev: TwiceEvent, next: TwiceInput) => { setError(null); setMissing([]); setSession(advanceTwice(session, set, ev)); setEvents(e => [...e, ev]); setInput(next); };
  const answer = (i: number, a: TwiceAnswer) => { setMissing(m => m.filter(x => x !== i)); setInput(x => ({ ...x, answers: x.answers.map((v, k) => k === i ? a : v) })); };
  const doubt = (i: number, on: boolean) => setInput(x => ({ ...x, unsure: on ? [...x.unsure, i] : x.unsure.filter(k => k !== i) }));
  const blank = (answers: readonly TwiceAnswer[]) => listen.items.flatMap((_, i) => answers[i] === null || answers[i] === "" ? [i] : []);
  /** What the second listening is for: the empty places and the ones the learner was not sure about. */
  const watch = session.first ? [...new Set([...blank(session.first), ...session.unsure])].sort((a, b) => a - b) : [];

  function submit(e: FormEvent) { e.preventDefault(); hand(false); }
  /** The answers as they stand go on: by the learner's press, or because the time of the practice pace is up. */
  function hand(up: boolean) {
    const next = { ...input, heard: false, left: null };
    if (phase === "first") { act({ type: "FIRST", answers: input.answers, unsure: input.unsure, pace }, next); return; }
    if (up) { act({ type: "SECOND", answers: input.answers, pace: true, up: true }, next); return; }
    const empty = twiceEmpty(listen, input.answers);
    if (empty.length > 0) {
      setMissing(empty); setError(`Без відповіді: ${nums(empty)}. Вибери щось у кожному твердженні, навіть якщо сумніваєшся.`);
      document.getElementById(`tl-${empty[0]}-yes`)?.focus();
      return;
    }
    act({ type: "SECOND", answers: input.answers, pace }, next);
  }
  async function finish(e: FormEvent) {
    e.preventDefault();
    const own = twiceToCompare(session, listen), open = own.filter(i => input.looks[i] === null);
    if (open.length > 0) { setMissing(open); setError(`Порівняй свою відповідь: ${nums(open)}.`); document.getElementById(`tl-look-${open[0]}-yes`)?.focus(); return; }
    const ev: TwiceEvent = { type: "LOOK", looks: input.looks }, done = advanceTwice(session, set, ev);
    if (!learner) { setSession(done); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeTwice(snapshot.state, done, set, new Date(), met);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(x => [...x, ev]); setSaveState("saved");
      try { twiceDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твої відповіді залишилися на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }

  const title = { first: "Перше прослуховування", second: "Друге прослуховування", keys: "Відповіді", done: "Що вийшло" }[phase];
  const change = session.second ? twiceChange(session, set) : null, result = twiceResult(session, set);
  return (
    <section className="panel" aria-labelledby="twice-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Підготовка до YKI · {check ? "перевірка через тиждень" : set.title_uk}</span></p>
      <h1 id="twice-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={set.id} answered={phase === "done"} />
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; дані відповіді збережено.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {listening && input.pace === null && (<>
        <p><Uk text={listen.scene_uk} /></p>
        <p>Запис прозвучить двічі. Між прослуховуваннями й після них є час відповісти.</p>
        <h2 id="twice-pace">У якому темпі?</h2>
        <ul className="choices" aria-labelledby="twice-pace">
          <li><button type="button" className="choice" data-pace="test" onClick={() => setInput(x => ({ ...x, pace: true }))}><span>У темпі тренувального тесту</span>
            <small>{TWICE_PACE.read} секунд прочитати питання, далі запис починається сам; після кожного разу {seconds} секунд на відповіді</small></button></li>
          <li><button type="button" className="choice" data-pace="own" onClick={() => setInput(x => ({ ...x, pace: false }))}><span>У своєму темпі</span><small>без відліку, запис запускаєш ти</small></button></li>
        </ul>
        <p className="muted">Тренувальний тест — безкоштовний тест на сторінках іспиту: там дають близько 10 секунд на твердження і до 20 на відповідь словами. Чи буде на самому іспиті так само, не оголошено. Відлік можна прибрати будь-коли.</p>
      </>)}
      {listening && input.pace !== null && (
        <form onSubmit={submit} noValidate>
          <p><Uk text={listen.scene_uk} /></p>
          {met && phase === "first" && <p className="muted" data-testid="twice-met">Цей запис уже був у «Записах і розмовах», тож це повторення.</p>}
          {phase === "first"
            ? <p>Спершу прочитай усі питання. Відповідати можна під час запису й після нього; чого не вдалося почути, лиши порожнім.</p>
            : <p>{watch.length > 0 ? <strong>Слухай насамперед: {nums(watch)}.</strong> : "Усе заповнено. Перевір кожну відповідь."} Відповіді можна змінити. На іспиті за неправильну відповідь балів не знімають, тож не лишай порожніх.</p>}
          {pace && <div className="timed-bar">
            <p className="pack-clock" role="timer"><span>{input.heard ? "На відповіді ще\u00a0" : phase === "first" && reading > 0 ? "Прочитай питання. Запис почнеться за\u00a0" : "Слухай"}</span>
              {(input.heard || (phase === "first" && reading > 0)) && <span data-testid="twice-left" className={input.heard && (input.left ?? seconds) <= 10 ? "pack-last" : undefined}>{input.heard ? input.left ?? seconds : reading}{"\u00a0"}с</span>}</p>
            <button type="button" className="btn secondary" onClick={() => { setInput(x => ({ ...x, pace: false, left: null })); heading.current?.focus({ preventScroll: true }); }}>Прибрати відлік</button>
          </div>}
          <p className="visually-hidden" role="status">{pace && input.heard && (input.left ?? seconds) <= 10 ? "Лишилося десять секунд." : ""}</p>
          <ListenOnce auto={pace && !input.heard && (phase === "second" || reading === 0)} src={rec.src} span={rec.span} whole={rec.whole} about={listen.scene_uk} heard={input.heard} onHeard={() => setInput(x => ({ ...x, heard: true, left: x.pace ? seconds : null }))}
            startLabel={phase === "first" ? "Почати запис" : "Слухати вдруге"} doneText={phase === "first" ? "Запис прозвучав. Допиши відповіді." : "Прозвучало вдруге. Перевір відповіді."} />
          <ol className="call-script twice-items">
            {listen.items.map((x, i) => {
              const box = phase === "first"
                ? <label className="radio"><input type="checkbox" checked={input.unsure.includes(i)} onChange={e => doubt(i, e.target.checked)} /> <span>не певно</span></label>
                : watch.includes(i) ? <p className="muted">{session.unsure.includes(i) ? "Було не певно" : "Було порожньо"}</p> : null;
              return (
                <li key={x.fi}>
                  {x.kind === "claim" ? (
                    <fieldset className="choices-set call-did">
                      <legend><span className="twice-n">{i + 1}.</span> <span lang="fi">{x.fi}</span></legend>
                      {[true, false].map(v => (
                        <label key={String(v)} className="radio"><input id={`tl-${i}-${v ? "yes" : "no"}`} type="radio" name={`tl-${i}`} checked={input.answers[i] === v} onChange={() => answer(i, v)} /> <span lang="fi">{claimFi(v)}</span></label>
                      ))}
                      {box}
                      {missing.includes(i) && <p className="twice-missing">Потрібна відповідь.</p>}
                    </fieldset>
                  ) : (<>
                    <label className="field" htmlFor={`tl-${i}`}><span className="twice-n">{i + 1}.</span> <span lang="fi">{x.fi}</span></label>
                    <input id={`tl-${i}`} className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={160} value={String(input.answers[i] ?? "")} onChange={e => answer(i, e.target.value)} />
                    <FinnishLetters target={`tl-${i}`} />
                    {box}
                  </>)}
                </li>
              );
            })}
          </ol>
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={!input.heard} aria-describedby={input.heard ? undefined : "twice-listen-first"}>{phase === "first" ? "Далі: слухати вдруге" : "Показати відповіді"}</button></div>
          {!input.heard && <p className="muted" id="twice-listen-first">Кнопка відкриється, коли запис прозвучить до кінця.</p>}
        </form>
      )}

      {phase === "keys" && change && (
        <form onSubmit={e => void finish(e)} noValidate>
          <p className="feedback" role="status">Твердження: після першого разу правильно {result.claims.first} з {result.claims.of}, після другого — {result.claims.second}.</p>
          <ol className="call-script">
            {listen.items.map((x, i) => (
              <li key={x.fi}>
                <Key listen={listen} item={x} n={i} first={session.first![i]} second={session.second![i]} />
                {x.kind === "open" && session.second![i] && (
                  <fieldset className="choices-set call-did">
                    <legend>Чи є у твоїй відповіді головне? Форма слова тут не важлива.</legend>
                    {LOOKS.map(l => <label key={l.value} className="radio"><input id={`tl-look-${i}-${l.value}`} type="radio" name={`tl-look-${i}`} checked={input.looks[i] === l.value}
                      onChange={() => { setMissing(m => m.filter(k => k !== i)); setInput(v => ({ ...v, looks: v.looks.map((y, k) => k === i ? l.value : y) })); }} /> <span>{l.uk}</span></label>)}
                    {missing.includes(i) && <p className="twice-missing">Порівняй цю відповідь.</p>}
                  </fieldset>
                )}
              </li>
            ))}
          </ol>
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
        </form>
      )}

      {phase === "done" && change && (<>
        <div className="feedback" role="status" data-testid="twice-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <Result r={result} />
          {session.pace && <p>У темпі тренувального тесту.</p>}
          {met && <p>Запис був знайомий, тож це повторення, а не перша спроба.</p>}
          {learner && !check && savedDue && <p>Новий запис — {whenUk(savedDue, localDate())}.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
        </div>
        <Advice change={change} sureWrong={result.sureWrong} />
        <h2>Що прозвучало</h2>
        <Passage listen={listen} />
        <Voice listen={listen} />
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний набір</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
      {phase !== "done" && <div className="actions"><button type="button" className="btn secondary" onClick={onExit}>{exitLabel}</button></div>}
    </section>
  );
}

/** What the answers show and what to do next time: only what this run itself shows, one line for each. */
function Advice({ change, sureWrong }: { change: NonNullable<ReturnType<typeof twiceChange>>; sureWrong: number }) {
  const { fixed, spoiled, believed, missed, empty } = change;
  if (fixed.length + spoiled.length + believed.length + missed.length + empty.length === 0) return <p data-testid="twice-advice">Усі твердження правильні вже з першого разу. Другий раз слухай так само: щоб перевірити, а не щоб міняти.</p>;
  return (
    <div data-testid="twice-advice">
      <h2>На що звернути увагу</h2>
      <ul className="skill-lines">
        {empty.length > 0 && <li>{nums(empty)}: порожньо, бо час вийшов. Це про темп, а не про розуміння. Познач відповідь одразу, як почуєш, навіть якщо сумніваєшся: другий раз покаже, чи міняти.</li>}
        {believed.length > 0 && <li>{nums(believed)}: здалося правдою, але в записі не так. Почути знайоме слово замало: перевір, що саме про нього сказано.</li>}
        {missed.length > 0 && <li>{nums(missed)}: це правда, але сказана іншими словами, ніж у записі. Слухай зміст, а не те саме слово.</li>}
        {fixed.length > 0 && <li>{nums(fixed)}: після другого разу стало правильно. Друге прослуховування тут допомогло.</li>}
        {spoiled.length > 0 && <li>{nums(spoiled)}: перша відповідь була правильна. Міняй її, лише коли справді почуто інше.</li>}
        {sureWrong > 0 && <li>Неправильних відповідей, які здавалися певними: {sureWrong}. Другий раз перевіряй і те, у чому не сумніваєшся.</li>}
      </ul>
    </div>
  );
}
