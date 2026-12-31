import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceStance, completeStance, createStance, discoveryModeNow, checkSeen, discoveryStatus, emptyStanceInput, localDate, restoreStanceDraft, STANCE_AT, stanceClip, stanceDraft, stanceEnough, stanceOutcomes, stanceResult,
  type LearnerState, type StanceClip, type StanceEvent, type StanceInput, type StanceMode, type StanceResult, type StanceSession, type StanceSet } from "@hospodar/domain";
import { STANCE_NOTE_UK, stanceRecording, stanceSets } from "../content/stance.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { stanceDrafts } from "../storage/practiceDrafts.ts";
import { CreditLine } from "../ui/CreditLine.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { durationUk, whenUk } from "../ui/formatUk.ts";
import { ListenOnce } from "../ui/ListenOnce.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { PassageButton } from "../ui/PassageButton.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { GlossBox, useWordGlosses } from "../ui/WordGlosses.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { cap, OwnText } from "./taskRun.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";
import { rowLabel } from "../content/taskLabels.ts";

/**
 * «Ставлення й натяк» (evidence-guided-listening, yki-constructive-alignment, graduated-task-sequencing, spaced-retrieval;
 * packages/domain/src/stance.ts): the questions, one listening, three answers; then the passage in parts, the place where the
 * attitude is heard, and the answers once more; the key with the words that carry it; own Finnish beside a possible answer.
 * The text is never on the screen before the key.
 */
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** A part ends where its last word ends: speech goes on right behind it. */
const AIR = [0.02, 0.02] as const;
const EYEBROW = "Підготовка до YKI";

/** How the speaker sees it is said first and apart: it is what this exercise is about. */
function Result({ r, check = false }: { r: StanceResult; check?: boolean }) {
  const { questions: q, stance: s, place } = r;
  return (<>
    <p>Ставлення мовця: {s.first ? `зрозуміло ${check ? "" : "з першого разу"}`.trim() : !check && s.second ? "зрозуміло після другого прослуховування" : "ще не вдалося зрозуміти"}.</p>
    <p>Усі питання: {check ? "" : "з першого разу "}правильно {q.first} з {q.of}{q.second !== q.first ? `, після другого прослуховування — ${q.second}` : ""}.</p>
    {place !== null && <p>Місце, де це чути: {place ? "знайдено" : "інше, ніж вибрано"}.</p>}
  </>);
}
/** A question with its key and the words of the passage that carry it. */
function QuestionKey({ clip, at, own }: { clip: StanceClip; at: number; own?: { first: number; second: number } | undefined }) {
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
/** The words that give the attitude away. */
const Cues = ({ clip }: { clip: StanceClip }) => <ul className="skill-lines">{clip.cues.map(c => <li key={c.fi}><strong lang="fi">«{c.fi}»</strong> — <UkWithFi text={c.shows_uk} /></li>)}</ul>;
/** The whole talk with its text, part by part: only after the answers. */
function Passage({ clip, explain = true }: { clip: StanceClip; explain?: boolean }) {
  const words = useWordGlosses(clip.parts.map(p => p.text_fi).join(" "), explain && clip.glosses.length ? clip.glosses : null), r = stanceRecording(clip);
  return (<>
    <PassageButton src={r.src} span={[0, clip.seconds]} label="Послухати весь запис" about={clip.scene_uk} />
    <ol className="call-script">
      {clip.parts.map((p, i) => (
        <li key={p.from}>
          <p lang="fi">{words.withGlosses(p.text_fi, clip.parts.slice(0, i).reduce((n, x) => n + x.text_fi.length + 1, 0))}</p>
          <PassageButton src={r.src} span={[p.from, p.to]} air={AIR} label={`Послухати частину ${i + 1}`} about={clip.scene_uk} />
        </li>
      ))}
    </ol>
    {explain && clip.glosses.length > 0 && <GlossBox g={words} draft={false} />}
    <p className="muted"><UkWithFi text={STANCE_NOTE_UK} /></p>
    <CreditLine c={r.credit} />
  </>);
}
/** The three questions with their options; the first answers are given here, and changed here after the second listening. */
function Questions({ clip, input, missing, onPick }: { clip: StanceClip; input: StanceInput; missing: readonly number[]; onPick: (question: number, option: number) => void }) {
  return (<>
    {clip.questions.map((q, i) => (
      <fieldset key={q.fi} className="choices-set">
        <legend lang="fi">{q.fi}</legend>
        {q.options_fi.map((o, k) => <label key={o} className="radio"><input id={k === 0 ? `sn-q${i}` : undefined} type="radio" name={`sn-q${i}`} checked={input.options[i] === k} onChange={() => onPick(i, k)} /> <span lang="fi">{o}</span></label>)}
        {missing.includes(i) && <p className="twice-missing">Потрібна відповідь.</p>}
      </fieldset>
    ))}
  </>);
}

/** «Ставлення й натяк»: the sets, or one of them open. */
export function StanceScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: StanceSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: StanceSet; mode: StanceMode | null } | null>(() => {
    const set = stanceSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `stance:${open.set.id}` : "list");
  const drafts = stanceDrafts.read();
  const unfinished = new Set(stanceSets.filter(s => restoreStanceDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: StanceSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...stanceSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <StanceRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <StanceReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: StanceSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: інша людина";
    if (st.state === "waiting") return `інша людина — ${whenUk(st.opens, today)} · перечитати`;
    const o = stanceOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · через тиждень правильно ${o.questions.first} з ${o.questions.of}` : "пройдено"} · перечитати`;
  };
  return (
    <section className="panel" data-accent="listening" aria-labelledby="stance-list-title">
      <Eyebrow accent="listening">{EYEBROW} · слухання</Eyebrow>
      <h1 id="stance-list-title">Ставлення й натяк</h1>
      <p>Люди не завжди кажуть прямо, що думають. Вони хвалять жартом, скаржаться обережно, відмовляють без слова «ні». Тут ти слухаєш справжні розповіді, від пів хвилини до двох хвилин, і вчишся чути, як людина ставиться до того, про що говорить.</p>
      <p>Як це відбувається: спершу питання, потім одне прослуховування й три відповіді. Далі запис по частинах: ти шукаєш місце, де ставлення чути найкраще. Після ключа своїми словами пишеш, що людина думає і чому.</p>
      <TrustNote many of={stanceSets}>Рівня застосунок не визначає.</TrustNote>
      <ul className="choices" aria-label="Набори">
        {sets.map(s => { const clip = stanceClip(s, statusOf(s).state === "due" ? "check" : "discover"); return (
          <li key={s.id}><button type="button" className="choice" data-opens={`stance:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span>{s.title_uk}</span>
            <span className="choice-uk"><UkWithFi text={clip.scene_uk} /></span>
            <small>{rowLabel(s.id)} · {durationUk(clip.seconds)} · {note(s)}</small>
          </button></li>
        ); })}
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its two runs and after them: the talk met with its key; that of the check only once it was answered. */
function StanceReread({ set, state, onExit, exitLabel = "До списку" }: { set: StanceSet; state: LearnerState; onExit: () => void; exitLabel?: string | undefined }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = stanceOutcomes(set.id, state.attempts);
  const parts = [{ clip: set.main, title: "Перший запис", out: o.run, check: false }, ...(checkSeen(status) ? [{ clip: set.delayed_check.clip, title: "Через тиждень", out: o.check, check: true }] : [])];
  return (
    <section className="panel" data-accent="listening" aria-labelledby="stance-read-title">
      <p className="eyebrow">{EYEBROW} · ставлення й натяк</p>
      <h1 id="stance-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Інша людина — {whenUk(status.opens, localDate())}. Її запису тут не показано.</p>}
      <p><UkWithFi text={set.rule_uk} /></p>
      {parts.map((p, k) => (
        <div key={p.clip.id}>
          <h2>{p.title}</h2>
          <p><UkWithFi text={p.clip.scene_uk} /></p>
          {p.out && <Result r={p.out} check={p.check} />}
          <ol className="call-script">{p.clip.questions.map((q, i) => <li key={q.fi}><QuestionKey clip={p.clip} at={i} /></li>)}</ol>
          <h3>Слова, що видають ставлення</h3>
          <Cues clip={p.clip} />
          <h3>Що прозвучало</h3>
          <Passage clip={p.clip} explain={k === parts.length - 1} />
        </div>
      ))}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** One run. In `preview` (reviewer) nothing is persisted; a learner's run is saved at its end. */
export function StanceRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: StanceSet; mode: StanceMode; preview: boolean; onExit: () => void; exitLabel?: string | undefined; saving?: R08Saving }) {
  const learner = !preview && !!saving, check = mode === "check", clip = stanceClip(set, mode), recording = stanceRecording(clip);
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreStanceDraft(stanceDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<StanceSession>(() => kept?.session ?? createStance(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<StanceEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<StanceInput>(() => kept?.draft.input ?? emptyStanceInput());
  const [missing, setMissing] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null);
  const { phase } = session, result = stanceResult(session, set);

  useLayoutEffect(() => { startStep(heading.current); }, [phase]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = stanceDraft(set, mode, reviews, events, input);
      if (d) stanceDrafts.write(set.id, d); else stanceDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  function act(ev: StanceEvent) {
    const next = advanceStance(session, set, ev);
    setError(null); setMissing([]); setSession(next); setEvents(e => [...e, ev]);
    // The second look starts from the own answers.
    setInput({ ...emptyStanceInput(), options: next.phase === "again" ? [...next.first!] : clip.questions.map(() => null) });
  }
  const pick = (question: number, option: number) => { setMissing(m => m.filter(x => x !== question)); setInput(x => ({ ...x, options: x.options.map((v, j) => j === question ? option : v) })); };
  function answer(e: FormEvent) {
    e.preventDefault();
    const open = input.options.flatMap((o, i) => o === null ? [i] : []);
    if (open.length > 0) {
      setMissing(open); setError("Вибери відповідь на кожне питання, навіть якщо сумніваєшся.");
      document.getElementById(`sn-q${open[0]}`)?.focus();
      return;
    }
    if (phase === "again") {
      if (input.place === null) { setError("Вибери частину, де ставлення чути найкраще."); document.getElementById("sn-part0")?.focus(); return; }
      act({ type: "AGAIN", place: input.place, options: input.options as number[] });
    } else act({ type: "ANSWER", options: input.options as number[] });
  }
  function write(e: FormEvent) {
    e.preventDefault();
    if (!stanceEnough(input.text)) { setError("Напиши хоча б одне речення: що людина думає і чому."); document.getElementById("stance-own")?.focus(); return; }
    act({ type: "WRITE", text: input.text });
  }
  /** The last step: a learner's run is saved first and shown as saved only after an exact readback. */
  async function finish() {
    const ev: StanceEvent = { type: "CONTINUE" }, over = advanceStance(session, set, ev);
    if (!learner) { setSession(over); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeStance(snapshot.state, over, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(over); setEvents(e => [...e, ev]); setSaveState("saved");
      try { stanceDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твої відповіді залишилися на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }

  const title = { listen: check ? "Інша людина" : set.title_uk, ask: "Три відповіді", again: "Де це чути?", key: "Відповіді", own: "Своїми словами", compare: "Порівняй", done: "Готово" }[phase];
  const problem = error && <p className="feedback error" role="alert">{error}</p>;
  const save = <div className="actions"><button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish()}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>;

  return (
    <section className="panel" data-accent="listening" aria-labelledby="stance-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">{EYEBROW} · {check ? "перевірка через тиждень" : "ставлення й натяк"}</p>
      <h1 id="stance-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={set.id} answered={phase === "done"} />
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого місця.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {phase === "listen" && (<>
        <p><UkWithFi text={clip.scene_uk} /></p>
        <p>Прочитай питання: варіанти відповідей будуть після запису. Потім послухай один раз до кінця. Не все буде зрозуміло, і це нормально: лови, як людина ставиться до того, про що говорить.{check && " Правильні відповіді побачиш одразу після своїх."}</p>
        <ol className="stance-questions" data-testid="stance-questions">{clip.questions.map(q => <li key={q.fi} lang="fi">{q.fi}</li>)}</ol>
        <ListenOnce src={recording.src} span={[0, clip.seconds]} whole about={clip.scene_uk} heard={false} onHeard={() => act({ type: "HEARD" })} startLabel="Почати запис" doneText="Запис прозвучав." />
        <p className="muted">Відповіді відкриються, коли запис прозвучить до кінця.</p>
      </>)}

      {phase === "ask" && (
        <form onSubmit={answer} noValidate>
          <p>Запис прозвучав. Вибери відповіді{check ? "." : ": потім можна буде послухати ще раз і змінити їх."}</p>
          <Questions clip={clip} input={input} missing={missing} onPick={pick} />
          {problem}
          <div className="actions"><button type="submit" className="btn">{check ? "Показати відповіді" : "Далі: знайти місце"}</button></div>
        </form>
      )}

      {phase === "again" && (
        <form onSubmit={answer} noValidate>
          <p>Послухай запис по частинах, скільки разів потрібно. Де найкраще чути, як людина ставиться до того, про що говорить?</p>
          <fieldset className="choices-set stance-parts">
            <legend>Ставлення найкраще чути тут</legend>
            {clip.parts.map((p, i) => (
              <div key={p.from} className="stance-part">
                <label className="radio"><input id={`sn-part${i}`} type="radio" name="sn-part" checked={input.place === i} onChange={() => setInput(x => ({ ...x, place: i }))} /> Частина {i + 1}</label>
                <PassageButton src={recording.src} span={[p.from, p.to]} air={AIR} label="Послухати" about={`частина ${i + 1}`} />
              </div>
            ))}
          </fieldset>
          <h2>Твої відповіді</h2>
          <p>Тепер їх можна змінити.</p>
          <Questions clip={clip} input={input} missing={missing} onPick={pick} />
          {problem}
          <div className="actions"><button type="submit" className="btn">Показати відповіді</button></div>
        </form>
      )}

      {phase === "key" && (<>
        <p className="feedback" role="status">Правильно {check ? result.questions.first : result.questions.second} з {result.questions.of}.</p>
        <ol className="call-script">{clip.questions.map((q, i) => <li key={q.fi}><QuestionKey clip={clip} at={i} own={{ first: session.first![i]!, second: (session.second ?? session.first)![i]! }} /></li>)}</ol>
        <h2>Де чути ставлення</h2>
        {session.place !== null && <p>{clip.place.right.includes(session.place) ? `Так, частина ${session.place + 1}.` : `Твій вибір — частина ${session.place + 1}. Найкраще чути в частині ${clip.place.right.map(i => i + 1).join(" або ")}.`} <UkWithFi text={clip.place.why_uk} /></p>}
        <Cues clip={clip} />
        <p><UkWithFi text={set.rule_uk} /></p>
        <h2>Що прозвучало</h2>
        <Passage clip={clip} />
        {problem}
        {check ? save : <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: своїми словами</button></div>}
      </>)}

      {phase === "own" && (
        <form onSubmit={write} noValidate>
          <p>Напиши фінською одне–три речення: що ця людина думає про те, про що говорить, і чому. Не цитуй, а перекажи своїми словами.</p>
          <p lang="fi" className="brief-q">{clip.questions[STANCE_AT]!.fi}</p>
          <PassageButton src={recording.src} span={[0, clip.seconds]} label="Послухати весь запис" about={clip.scene_uk} />
          <label className="field" htmlFor="stance-own">Твоя відповідь</label>
          <textarea id="stance-own" className="answer" lang="fi" rows={4} autoComplete="off" spellCheck={false} maxLength={600} value={input.text} onChange={e => { const text = e.target.value; setInput(x => ({ ...x, text })); }} />
          <FinnishLetters target="stance-own" />
          {problem}
          <div className="actions"><button type="submit" className="btn">Порівняти</button></div>
        </form>
      )}

      {phase === "compare" && (<>
        <h2>Твоя відповідь</h2>
        <OwnText fi={session.own!} />
        <h2>Можлива відповідь</h2>
        <OwnText fi={clip.view_fi} />
        <h2>Що має бути у відповіді</h2>
        <ul className="skill-lines">{clip.need_uk.map(n => <li key={n}><UkWithFi text={n} /></li>)}</ul>
        <p>Слова можуть бути інші. Перевір, чи є в тебе ці думки.</p>
        {problem}
        {save}
      </>)}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="stance-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <Result r={result} check={check} />
          {learner && !check && savedDue && <p>{cap(whenUk(savedDue, localDate()))} — інша людина й новий запис.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
        </div>
        {session.own && <OwnTextLook id="stance-look" texts={[session.own]} />}
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний набір</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
      {phase !== "done" && <div className="actions"><button type="button" className="btn secondary" onClick={onExit}>{exitLabel}</button></div>}
    </section>
  );
}
