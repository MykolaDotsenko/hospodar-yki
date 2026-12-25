import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceBriefs, briefAt, briefDraft, briefMissed, briefOutcomes, briefResult, briefsOf, completeBriefs, createBriefs, detailSlip, discoveryModeNow, discoveryStatus, localDate, restoreBriefDraft, sentenceOf,
  type Brief, type BriefAnswer, type BriefDetail, type BriefEvent, type BriefInput, type BriefMode, type BriefResult, type BriefSession, type BriefSet, type DetailKind, type LearnerState } from "@hospodar/domain";
import { briefAudio, briefSets, GENRE_UK } from "../content/briefs.ts";
import { places } from "../content/places.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { briefDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OwnTakeRecorder, useTakeUrl } from "../ui/OwnTake.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { PassageButton } from "../ui/PassageButton.tsx";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { OwnSpeechText } from "../ui/OwnSpeechText.tsx";
import { voicesOfFolder } from "../content/readers.ts";
import { startStep } from "../ui/stepStart.ts";
import { genresUk } from "../content/taskLabels.ts";
import { TaskKind } from "../ui/TaskKind.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const RECORDINGS: [string, string, string] = ["запис", "записи", "записів"];
const OWN_TAKE_MAX_MS = 90_000;
/** What a recording is about and the exact things are two results, said apart (E03-G02: never one score). */
const resultUk = (r: BriefResult) => `Про що запис: ${r.gist.right} з ${r.gist.of}. Точні дані: ${r.details.right} з ${r.details.of}.`;
const placeUk = (s: BriefSet) => places.find(p => p.id === s.place)?.title_uk ?? "";
/** How each kind of thing is written; the example is never the key of a recording (briefs.test.ts). */
export const HOW: Record<DetailKind, { uk: string; mode: "text" | "decimal" | "numeric" | "tel" }> = {
  time: { uk: "час цифрами, наприклад 14.05", mode: "decimal" }, hours: { uk: "з котрої до котрої, наприклад 7–19", mode: "text" }, date: { uk: "день і місяць, наприклад 24.6.", mode: "text" },
  price: { uk: "сума цифрами, наприклад 12 або 12,30", mode: "decimal" }, phone: { uk: "лише цифри", mode: "tel" }, number: { uk: "число цифрами", mode: "numeric" }, word: { uk: "слово фінською", mode: "text" },
};
const EMPTY: BriefInput = { gist: null, details: ["", "", ""], reply: "" };

/** What the answer itself shows about a miss; the key is never in it. */
export function Slip({ detail, written }: { detail: BriefDetail; written: string }) {
  const slip = detailSlip(detail, written);
  return <p data-testid="detail-slip" data-slip={slip ?? "none"}>{slip === "empty" ? "Поле лишилося порожнім. Тепер прозвучить саме це речення."
    : slip === "kind" ? `Тут потрібне інше: ${HOW[detail.kind].uk}.`
    : slip === "half" ? <>Перевір годину. <span lang="fi">Puoli</span> каже, що до названої години ще пів години.</>
    : slip === "side" ? <>Хвилини ті самі. Перевір, що там: <span lang="fi">yli</span> – після названої години, <span lang="fi">vaille</span> – до неї.</>
    : slip === "order" ? "Цифри ті самі, але порядок інший."
    : slip === "part" ? { hours: "Одна з двох годин правильна.", date: "Правильне щось одне: день або місяць.", time: "Година правильна. Перевір хвилини.", price: "Євро правильні. Перевір центи.", phone: "", number: "", word: "" }[detail.kind]
    : slip === "digit" ? "Майже: не збігається одна цифра."
    : slip === "dots" ? "Майже: перевір крапки над ä та ö."
    : "Прозвучало інше."}</p>;
}
/** The text of a recording with the places that answered its questions. */
function Marked({ brief }: { brief: Brief }) {
  const spans = [brief.gist, ...brief.details].map(x => { const at = brief.text_fi.indexOf(x.evidence_fi); return [at, at + x.evidence_fi.length] as [number, number]; }).sort((a, b) => a[0] - b[0])
    .reduce<[number, number][]>((out, [a, b]) => { const last = out[out.length - 1]; if (last && a <= last[1]) last[1] = Math.max(last[1], b); else out.push([a, b]); return out; }, []);
  return <p lang="fi" className="own-answer-text">{spans.map(([a, b], i) => <span key={a}>{brief.text_fi.slice(i ? spans[i - 1]![1] : 0, a)}<mark className="discovery-target">{brief.text_fi.slice(a, b)}</mark></span>)}{brief.text_fi.slice(spans[spans.length - 1]![1])}</p>;
}
/** The sentence of a recording that answers a question, once more. */
function Place({ brief, evidence, about }: { brief: Brief; evidence: string; about: string }) {
  const { src, sentences } = briefAudio(brief), span = sentences[sentenceOf(brief, evidence)];
  return span ? <PassageButton src={src} span={span} about={about} /> : null;
}
/** A recording after its answers: every question with its key and the learner's own first answer, the text, the translation. */
function Answered({ brief, answer, inList = false }: { brief: Brief; answer?: BriefAnswer; inList?: boolean }) {
  const { gist } = brief, Sub = inList ? "h3" : "h2";
  return (
    <div className="input-answered">
      <ul className="skill-lines brief-keys">
        <li><p lang="fi" className="brief-q">{gist.prompt_fi}</p>
          <p><strong lang="fi">{gist.options_fi[gist.correct_index]}</strong></p>
          {answer && !answer.gistRight && <p>Твоя перша відповідь: <span lang="fi">{gist.options_fi[answer.first.gist]}</span></p>}
          <p className="muted"><Uk text={gist.why_uk} /></p></li>
        {brief.details.map((d, i) => (
          <li key={d.prompt_fi}><p lang="fi" className="brief-q">{d.prompt_fi}</p>
            <p><strong lang="fi">{d.answer_fi}</strong> <span className="muted">— <span lang="fi">{d.evidence_fi}</span></span></p>
            {answer && !answer.detailsRight[i] && <p>Твоя перша відповідь: {answer.first.details[i] ? <span lang="fi">{answer.first.details[i]}</span> : "порожньо"}</p>}</li>
        ))}
      </ul>
      <Sub>Що прозвучало</Sub>
      <Marked brief={brief} />
      <p className="muted"><Uk text={brief.translation_uk} /></p>
      <TaskAudio context="learn-after" src={briefAudio(brief).src} label={`Ще раз: ${brief.gist.prompt_fi}`} />
    </div>
  );
}

/** «Коротко на слух»: the sets, or one of them open. */
export function BriefScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: BriefSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: BriefSet; mode: BriefMode | null } | null>(() => {
    const set = briefSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `briefs:${open.set.id}` : "list");
  const drafts = briefDrafts.read();
  const unfinished = new Set(briefSets.filter(s => restoreBriefDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: BriefSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...briefSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <BriefRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <BriefReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: BriefSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого кроку";
    if (st.state === "new") return "ще не пройдено";
    if (st.state === "due") return "перевірка сьогодні: нові записи";
    if (st.state === "waiting") return `перевірка на нових записах — ${whenUk(st.opens, today)} · послухати ще раз`;
    const o = briefOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · через тиждень зміст ${o.gist.right} з ${o.gist.of}, точні дані ${o.details.right} з ${o.details.of}` : "пройдено"} · послухати ще раз`;
  };
  return (
    <section className="panel" data-accent="listening" aria-labelledby="brief-list-title">
      <Eyebrow accent="listening">Навчання · аудіювання</Eyebrow>
      <h1 id="brief-list-title">Коротко на слух</h1>
      <p>Голосове повідомлення, оголошення, новина, реклама — до пів хвилини. Зрозумій, про що йдеться, і запиши точне: час, ціну, номер.</p>
      <TrustNote many of={briefSets} />
      <ul className="choices" aria-label="Набори коротких записів">
        {sets.map(s => (
          <li key={s.id}><button type="button" className="choice" data-opens={`briefs:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span>{s.title_uk}</span>
            <span className="choice-uk">{placeUk(s)}</span>
            <small>{genresUk(s.briefs.map(b => b.id))} · {s.level} · {note(s)}</small>
          </button></li>
        ))}
      </ul>
      <Voice />
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}
const Voice = () => <p className="muted">{voicesOfFolder("short-recordings", "Усі записи читає один синтетичний голос, без шуму довкола; на слух їх ніхто не перевіряв. Живі голоси — в інших записах аудіювання.")}</p>;

/** A set between its runs and after them: the recordings met with their text; those of the check only once it was answered. */
function BriefReread({ set, state, onExit, exitLabel = "До списку" }: { set: BriefSet; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = briefOutcomes(set.id, state.attempts);
  const parts = [{ mode: "discover" as const, out: o.run, title: "Перший раз" }, ...(status.state === "done" ? [{ mode: "check" as const, out: o.check, title: "Через тиждень, нові записи" }] : [])];
  return (
    <section className="panel" aria-labelledby="brief-read-title">
      <p className="eyebrow">Навчання · коротко на слух</p>
      <h1 id="brief-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      {status.state === "waiting" && <p className="feedback" role="status">Перевірка на нових записах — {whenUk(status.opens, localDate())}. Їх тут не показано.</p>}
      {parts.map(p => (
        <div key={p.mode}>
          <h2>{p.title}</h2>
          {p.out && <p>{resultUk(p.out)}</p>}
          <ul className="skill-lines">{briefsOf(set, p.mode).map(b => <li key={b.id}><p><Uk text={b.situation_uk} /></p><Answered brief={b} inList /></li>)}</ul>
        </div>
      ))}
      <Voice />
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/**
 * One run of a set. In the first run each recording is followed by a second try on what was missed and by its key; the check
 * asks both new recordings first. In `preview` (reviewer) nothing is persisted; a learner run is saved at its end.
 */
export function BriefRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: BriefSet; mode: BriefMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreBriefDraft(briefDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<BriefSession>(() => kept?.session ?? createBriefs(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<BriefEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<BriefInput>(() => kept ? { ...kept.draft.input, details: [0, 1, 2].map(i => kept.draft.input.details[i] ?? "") } : EMPTY);
  // The recording that really sounded. Answers kept from an earlier visit were given after listening, so they stay open.
  const [sounded, setSounded] = useState<number | null>(() => kept?.session.phase === "listen" && (kept.draft.input.gist !== null || kept.draft.input.details.some(Boolean)) ? briefAt(kept.session) : null);
  const [slowed, setSlowed] = useState<number | null>(null);
  const [consent, setConsent] = useState(false);
  const [take, setTake] = useTakeUrl();
  const [aloud, setAloud] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const briefs = briefsOf(set, session.mode), check = session.mode === "check", { phase } = session, at = briefAt(session), brief = briefs[at], answer = session.answers[at];
  const heardIt = sounded === at;
  const missed = answer && phase === "again" ? briefMissed(answer) : null;
  useLayoutEffect(() => { startStep(heading.current); }, [phase, at]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = briefDraft(set, session.mode, reviews, events, input);
      if (d) briefDrafts.write(set.id, d); else briefDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  const act = (ev: BriefEvent) => { setError(null); setSession(advanceBriefs(session, set, ev)); setEvents(e => [...e, ev]); setInput(EMPTY); };
  const write = (i: number, value: string) => setInput(x => ({ ...x, details: x.details.map((d, k) => k === i ? value : d) }));
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!brief) return;
    if (input.gist === null && (phase === "listen" || missed?.gist)) { setError(phase === "listen" ? "Обери відповідь на перше питання." : "Обери інший варіант у першому питанні або натисни «Показати відповіді»."); return; }
    const details = brief.details.map((_, i) => input.details[i] ?? "");
    act(phase === "listen" ? { type: "ANSWER", gist: input.gist!, details } : { type: "ANSWER_AGAIN", gist: missed!.gist ? input.gist : null, details: details.map((d, i) => missed!.details.includes(i) ? d : null) });
  }
  async function finish(e: FormEvent) {
    e.preventDefault();
    const ev: BriefEvent = { type: "SUBMIT_REPLY", answer: input.reply, aloud: aloud || !!take };
    let done: BriefSession;
    try { done = advanceBriefs(session, set, ev); }
    catch { setError("Спершу скажи або напиши свою відповідь."); return; }
    if (!learner) { setSession(done); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeBriefs(snapshot.state, done, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(x => [...x, ev]); setInput(EMPTY); setSaveState("saved");
      try { briefDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твоя відповідь залишилася на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const allRight = !!answer && answer.gistRight && !answer.detailsRight.includes(false);
  const repaired = !!answer?.again && answer.again.gistRight !== false && !answer.again.detailsRight.includes(false);
  const title = { listen: `Запис ${at + 1} з ${briefs.length}: ${brief ? GENRE_UK[brief.genre] : ""}`, again: "Послухай це місце ще раз", key: allRight ? "Усе точно" : repaired ? "Тепер усе точно" : "Відповіді й текст", keys: "Що вийшло", reply: "Твоя відповідь", done: "Готово" }[phase];
  const reply = check ? set.delayed_check : set, call = briefs[briefs.length - 1]!;

  const options = (b: Brief, without: number | null) => (
    <fieldset className="choices-set">
      <legend lang="fi">{b.gist.prompt_fi}</legend>
      {without !== null && <><p>Не «<span lang="fi">{b.gist.options_fi[without]}</span>».</p><Place brief={b} evidence={b.gist.evidence_fi} about={b.gist.prompt_fi} /></>}
      {b.gist.options_fi.map((o, i) => i === without ? null : (
        <label key={o} className="radio"><input type="radio" name="brief-gist" checked={input.gist === i} onChange={() => setInput(x => ({ ...x, gist: i }))} /> <span lang="fi">{o}</span></label>
      ))}
    </fieldset>
  );
  /** On the second try what was written and the place to hear come between the question and its field: listen first, then write. */
  const field = (d: BriefDetail, i: number, own: string | null = null) => (<>
    <label className="field" htmlFor={`brief-d${i}`}><span lang="fi">{d.prompt_fi}</span></label>
    {own !== null && brief && <>
      {own && <p>Твоя відповідь: <span lang="fi">{own}</span></p>}
      <Slip detail={d} written={own} />
      <Place brief={brief} evidence={d.evidence_fi} about={d.prompt_fi} />
    </>}
    <input id={`brief-d${i}`} className="answer brief-field" lang="fi" inputMode={HOW[d.kind].mode} aria-describedby={`brief-h${i}`} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={60} value={input.details[i] ?? ""} onChange={e => write(i, e.target.value)} />
    <p className="muted brief-how" id={`brief-h${i}`}>{HOW[d.kind].uk}</p>
    {d.kind === "word" && <FinnishLetters target={`brief-d${i}`} />}
  </>);

  return (
    <section className="panel" aria-labelledby="brief-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Навчання · {check ? "нові записи через тиждень" : set.title_uk}</span></p>
      <h1 id="brief-title" ref={heading} tabIndex={-1}>{title}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; дані відповіді збережено.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {phase === "listen" && brief && (
        <form onSubmit={submit} noValidate>
          {check && at === 0 && <p>Два нові записи. Тексти й відповіді — після останнього.</p>}
          <p><Uk text={brief.situation_uk} /></p>
          <TaskAudio keep key={brief.id} context="learn-task" src={briefAudio(brief).src} label={`Запис ${at + 1}`} hint="Без звуку це завдання не зробити — повернися до нього пізніше."
            onStarted={() => setSounded(at)} onSlower={() => setSlowed(at)} />
          {slowed === at && <p className="muted" role="status">До відповіді запис звучить у звичайному темпі. Повільніше можна послухати після неї.</p>}
          <p className="muted">Спершу прочитай питання, тоді слухай. Можна кілька разів і з паузами. Якщо чогось не вдалося почути, лиши поле порожнім.</p>
          {options(brief, null)}
          {brief.details.map((d, i) => <div key={d.prompt_fi}>{field(d, i)}</div>)}
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={!heardIt} aria-describedby={heardIt ? undefined : "brief-listen-first"}>{check ? "Готово, далі" : "Перевірити"}</button></div>
          {!heardIt && <p className="muted" id="brief-listen-first">Кнопка відкриється, коли запис зазвучить.</p>}
        </form>
      )}

      {phase === "again" && brief && answer && missed && (
        <form onSubmit={submit} noValidate>
          <p>{allMissed(brief, missed) ? "Ось де в записі це сказано." : "Решта правильно. Ось де в записі сказано те, чого бракує."} Послухай і дай відповідь ще раз. Рахується лише перша спроба.</p>
          {missed.gist && (
            <div className="brief-again">
              {options(brief, answer.first.gist)}
            </div>
          )}
          {missed.details.map(i => <div className="brief-again" key={brief.details[i]!.prompt_fi}>{field(brief.details[i]!, i, answer.first.details[i]!)}</div>)}
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions">
            <button type="submit" className="btn">Перевірити ще раз</button>
            <button type="button" className="btn secondary" onClick={() => act({ type: "SKIP_AGAIN" })}>Показати відповіді</button>
          </div>
        </form>
      )}

      {phase === "key" && brief && (<>
        {repaired && <p className="feedback" role="status">З другого разу почуто все. У підсумку рахується лише перша спроба.</p>}
        <TaskKind id={brief.id} answered />
        <Answered brief={brief} answer={answer} />
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>{session.answers.length < briefs.length ? "Далі: новий запис" : "Далі: твоя відповідь"}</button></div>
      </>)}

      {phase === "keys" && (<>
        <p className="feedback" role="status">{resultUk(briefResult(session))}</p>
        <ul className="skill-lines">{briefs.map((b, i) => <li key={b.id}><h2>Запис {i + 1}: {GENRE_UK[b.genre]}</h2><TaskKind id={b.id} answered /><p><Uk text={b.situation_uk} /></p><Answered brief={b} answer={session.answers[i]} inList /></li>)}</ul>
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: твоя відповідь</button></div>
      </>)}

      {phase === "reply" && (<>
        <p className="prompt" lang="fi">{reply.reply_fi}</p>
        <p><Uk text={reply.reply_uk} /></p>
        <details className="why"><summary>Повідомлення ще раз</summary><p lang="fi">{call.text_fi}</p></details>
        <OwnTakeRecorder consent={consent} onConsent={setConsent} url={take} onUrl={setTake} maxMs={OWN_TAKE_MAX_MS} audioLabel="Твій запис відповіді" deniedHint="Скажи відповідь уголос без запису."
          hint="Послухай себе: чи зрозуміло, хто телефонує, чому і що далі?" />
        <label className="radio"><input type="checkbox" checked={aloud} onChange={e => setAloud(e.target.checked)} /> <span>Відповідь сказано вголос</span></label>
        <form onSubmit={e => void finish(e)} noValidate>
          <label className="field" htmlFor="brief-reply">Що ти скажеш фінською (якщо пишеш). Відповідь не оцінюється</label>
          <textarea id="brief-reply" className="answer" lang="fi" rows={4} maxLength={1600} value={input.reply} onChange={e => setInput(x => ({ ...x, reply: e.target.value }))} />
          <FinnishLetters target="brief-reply" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
        </form>
      </>)}

      {phase === "done" && <OwnTextLook id="brief-look" texts={[session.reply?.answer ?? ""]} spoken />}
      {phase === "done" && take && !session.reply?.answer && <OwnSpeechText id="brief-reply" url={take} level="h2" />}
      {phase === "done" && (
        <div className="feedback" role="status" data-testid="brief-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>{resultUk(briefResult(session))}</p>
          {session.reply?.answer && <><p>Твоя відповідь:</p><p lang="fi" className="own-answer-text">{session.reply.answer}</p></>}
          {learner && !check && savedDue && <p>Перевірка — {whenUk(savedDue, localDate())}: {countUk(set.delayed_check.briefs.length, RECORDINGS)}, яких ще не було.</p>}
          {learner && check && <p>Цей набір завершено.</p>}
          <div className="actions">
            {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний набір</button>}
            <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
          </div>
        </div>
      )}
      {phase === "listen" && at === 0 && <Voice />}
    </section>
  );
}
/** Nothing at all was right in this recording. */
const allMissed = (b: Brief, m: { gist: boolean; details: number[] }) => m.gist && m.details.length === b.details.length;
