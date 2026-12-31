import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { advanceGeneral, completeGeneral, createGeneral, discoveryModeNow, checkSeen, discoveryStatus, GENERAL_ADDED, generalAt, generalDraft, generalItems, generalLeft, generalOutcomes, generalResult, generalTask, localDate,
  lookAtGeneral, normalizeFinnish, restoreGeneralDraft,
  type GeneralAnswer, type GeneralEvent, type GeneralInput, type GeneralItem, type GeneralMode, type GeneralResult, type GeneralSession, type GeneralSet, type GeneralTask, type LearnerState } from "@hospodar/domain";
import { generalSets } from "../content/ownToGeneral.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { generalDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { cap, OwnText, wordsIn } from "./taskRun.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const BLANK: GeneralInput = { text: "", picked: [] };
/** What a sentence is compared by: capitals and stops aside. */
const same = (a: string, b: string) => [a, b].map(x => normalizeFinnish(x.replace(/[\p{P}\p{S}]/gu, " ").replace(/\s+/g, " "))).every((x, _, l) => x === l[0]);
const resultUk = (r: GeneralResult) => `${r.noticed ? `Що додалося в тексті: правильно ${r.noticed.right} з ${r.noticed.of}. ` : ""}Речення про всіх, з першої спроби: ${r.said.right} з ${r.said.of}.${
  r.said.open > 0 ? ` З решти ${countUk(r.said.open, ["речення", "речення", "речень"])} застосунок не оцінює: порівняй із ключем.` : ""}`;

/** The words that carry the general meaning, marked in the key. */
function Marked({ item }: { item: GeneralItem }) {
  const at = new RegExp(`(?<![\\p{L}])(${item.verbs_fi.join("|")})(?![\\p{L}])`, "gu");
  return <>{item.answer_fi.split(at).map((part, i) => i % 2 === 1 ? <mark key={i} className="discovery-target">{part}</mark> : <span key={i}>{part}</span>)}</>;
}
const Words = ({ list }: { list: readonly string[] }) => <span lang="fi">{list.join(", ")}</span>;
/** What can be told about a sentence before its key. */
function Cue({ item, answer }: { item: GeneralItem; answer: string }) {
  const look = lookAtGeneral(item, answer);
  return (
    <p data-testid="general-cue" data-verdict={look.verdict}>
      {look.verdict === "mine" ? <>Тут ще йдеться про тебе: <Words list={look.words!} />. Скажи те саме без «я» чи «ми».</>
        : look.verdict === "first" ? "Слова правильні. Але в такому реченні дієслово зазвичай не стоїть першим: постав перед ним предмет, місце або час."
        : look.verdict === "dots" ? <>Перевір крапки над літерами (<span lang="fi">a</span> чи <span lang="fi">ä</span>, <span lang="fi">o</span> чи <span lang="fi">ö</span>): <Words list={look.words!} />.</>
        : look.verdict === "near" ? <>Майже як у ключі. {look.words && <>Перевір: <Words list={look.words} />. </>}{look.missing! > 0 && `Бракує ${countUk(look.missing!, ["слова", "слів", "слів"])}.`}</>
        : look.verdict === "order" ? "Слова правильні, порядок інший, ніж у ключі. Порівняй, що стоїть на початку."
        : "Такого речення в застосунку немає. Перечитай своє: чи воно про всіх і чи сказано те саме? Потім натисни «Показати ключ» і порівняй."}
    </p>
  );
}
/** One sentence with its key; the learner's own first sentence stands beside it when it was another one. */
function Keyed({ item, answer }: { item: GeneralItem; answer?: GeneralAnswer }) {
  const other = answer && !same(answer.answer, item.answer_fi);
  return (
    <div className="input-answered">
      <p className="muted">Про себе: <span lang="fi">{item.from_fi}</span></p>
      <p lang="fi" className="key-sentence"><Marked item={item} /></p>
      <p>{item.say_uk}</p>
      {other && <p>{answer.verdict === "match" ? "Твоє речення теж правильне" : "Твоя перша відповідь"}: <span lang="fi">{answer.answer}</span></p>}
      {answer?.verdict === "order" && <Cue item={item} answer={answer.answer} />}
      {answer?.verdict === "near" && <p>Відрізняється на слово чи два від речень, які знає застосунок: порівняй.</p>}
      {answer?.verdict === "open" && <p>Це не означає, що твоє речення неправильне: такого варіанта в застосунку просто немає.</p>}
      {item.also_fi.length > 0 && <p>{item.also_fi.length > 1 ? "Можна й так" : "Або так"}: <span lang="fi">{item.also_fi.join(" ")}</span></p>}
      <p className="muted"><Uk text={item.why_uk} /></p>
    </div>
  );
}
/** The two texts of one author and the question they answer. */
function TwoTexts({ set }: { set: GeneralSet }) {
  return (<>
    <p className="prompt" lang="fi">{set.pair.question_fi}</p>
    <h2>Лише про себе</h2>
    <p lang="fi" className="reading-text">{set.pair.own_fi}</p>
    <h2>Розгорнуто</h2>
    <p lang="fi" className="reading-text" data-testid="general-wider">{set.pair.wider_fi}</p>
  </>);
}
/** What was added, each with the sentence that shows it; of the rest only what the learner picked, with the reason. */
function Added({ set, picked }: { set: GeneralSet; picked: readonly number[] }) {
  const wrong = picked.filter(n => !set.pair.notice[n]!.right);
  return (<>
    <ul className="skill-lines">{set.pair.notice.map((n, i) => n.right && <li key={n.uk}>{n.uk}{picked.length > 0 && !picked.includes(i) && <span className="muted"> · не позначено</span>}<p lang="fi">{n.fi}</p></li>)}</ul>
    {wrong.length > 0 && <><h2>Позначено помилково</h2><ul className="skill-lines">{wrong.map(n => <li key={n}>{set.pair.notice[n]!.uk}<p className="muted"><Uk text={set.pair.notice[n]!.why_uk!} /></p></li>)}</ul></>}
  </>);
}
function Task({ task }: { task: GeneralTask }) {
  return (<>
    <p className="prompt" lang="fi" data-testid="general-task">{task.task_fi}</p>
    <details className="why"><summary>Питання українською</summary><p>{task.task_uk}</p></details>
  </>);
}
const Checks = ({ task }: { task: GeneralTask }) => <ul>{task.checks_uk.map(c => <li key={c}><Uk text={c} /></li>)}</ul>;

/** «Від свого до загального»: the sets, or one of them open. */
export function GeneralScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: GeneralSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: GeneralSet; mode: GeneralMode | null } | null>(() => {
    const set = generalSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `general:${open.set.id}` : "list");
  const drafts = generalDrafts.read();
  const unfinished = new Set(generalSets.filter(s => restoreGeneralDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: GeneralSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...generalSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <GeneralRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <GeneralReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: GeneralSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: нові речення й нове питання";
    if (st.state === "waiting") return `нові речення — ${whenUk(st.opens, today)} · переглянути ще раз`;
    const o = generalOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · перевірка через тиждень: ${o.said.right} з ${o.said.of}` : "пройдено"} · переглянути ще раз`;
  };
  return (
    <section className="panel" data-accent="writing" aria-labelledby="general-list-title">
      <Eyebrow accent="writing">Навчання · письмо</Eyebrow>
      <h1 id="general-list-title">Від свого до загального</h1>
      <p>Писати про себе легше, ніж про те, як буває загалом. Тут ти розгортаєш свою коротку відповідь: думка не лише про себе, інший бік і один власний приклад.</p>
      <p>Навіщо: за опублікованими критеріями YKI на рівні 4 від тексту чекають більшого, ніж на рівні 3: розгорнутої думки з подробицями, «за» і «проти», різноманітніших виразів.</p>
      <TrustNote many of={generalSets}>Рівня твого тексту застосунок не визначає.</TrustNote>
      <ul className="choices" aria-label="Набори">
        {sets.map(s => (
          <li key={s.id}><button type="button" className="choice" data-opens={`general:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span>{s.title_uk}</span>
            <small>{s.level} · {note(s)}</small>
          </button></li>
        ))}
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its two runs and after them: the texts, the rule, the sentences met so far. */
function GeneralReread({ set, state, onExit, exitLabel = "До списку" }: { set: GeneralSet; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = generalOutcomes(set.id, state.attempts), over = checkSeen(status);
  return (
    <section className="panel" aria-labelledby="general-read-title">
      <p className="eyebrow">Навчання · від свого до загального</p>
      <h1 id="general-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Нові речення й нове питання — {whenUk(status.opens, localDate())}.</p>}
      {o.run && <p>Перший раз. {resultUk(o.run)}</p>}
      {o.check && <p>Через тиждень. {resultUk(o.check)}</p>}
      <p className="discovery-rule"><Uk text={set.rule_uk} /></p>
      <h2>Речення про всіх</h2>
      <ul className="skill-lines">{[...set.items, ...(over ? set.delayed_check.items : [])].map(i => <li key={i.answer_fi}><Keyed item={i} /></li>)}</ul>
      <TwoTexts set={set} />
      <h2>Що додалося</h2>
      <Added set={set} picked={[]} />
      <h2>{over ? "Можливі відповіді на обидва питання" : "Можлива відповідь на питання"}</h2>
      {[set.own, ...(over ? [set.delayed_check.own] : [])].map(t => <div key={t.task_fi}><p lang="fi"><strong>{t.task_fi}</strong></p><p lang="fi" className="reading-text">{t.model_fi}</p></div>)}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** What the next field starts with: the own sentence to repair, the own first text to widen, else nothing. */
const startOf = (s: GeneralSession): GeneralInput => ({ picked: [], text: s.phase === "repair" ? s.answers[s.answers.length - 1]!.answer : s.phase === "text" ? s.own ?? "" : "" });

/** One run. In `preview` (reviewer) nothing is persisted; a learner's run is saved at its end. */
export function GeneralRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: GeneralSet; mode: GeneralMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreGeneralDraft(generalDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<GeneralSession>(() => kept?.session ?? createGeneral(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<GeneralEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<GeneralInput>(() => ({ ...BLANK, ...kept?.draft.input }));
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null), field = useRef<HTMLTextAreaElement>(null);
  const { phase } = session, check = session.mode === "check", items = generalItems(set, session.mode), task = generalTask(set, session.mode);
  const asked = phase === "item" || phase === "repair" || phase === "again", keyed = phase === "key" || phase === "again_key";
  const at = asked || keyed ? generalAt(session) : -1, item = items[at], answer = session.answers[at];
  const repaired = answer?.repair && "verdict" in answer.repair ? answer.repair.verdict : null, left = generalLeft(session).length;
  const result = generalResult(session, set);
  // A right sentence leads straight on; what it was, and why, is said above the next one.
  const done = [...session.answers.map((a, i) => ({ at: i, answer: a.answer, verdict: a.verdict })), ...session.again].pop();
  const came = !check && done?.verdict === "match" && events[events.length - 1]?.type !== "CONTINUE" ? { ...done, item: items[done.at]! } : null;
  useLayoutEffect(() => { startStep(heading.current); }, [phase, at]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = generalDraft(set, session.mode, reviews, events, input);
      if (d) generalDrafts.write(set.id, d); else generalDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  function act(ev: GeneralEvent) {
    const next = advanceGeneral(session, set, ev);
    setError(null); setSession(next); setEvents(e => [...e, ev]); setInput(startOf(next));
  }
  /** The last step: a learner's run is saved first and shown as saved only after an exact readback. */
  async function finish() {
    const ev: GeneralEvent = { type: "CONTINUE" }, over = advanceGeneral(session, set, ev);
    if (!learner) { setSession(over); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeGeneral(snapshot.state, over, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(over); setEvents(e => [...e, ev]); setSaveState("saved");
      try { generalDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твій текст лишається на цьому екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const empty = (s: string) => !/[\p{L}\p{N}]/u.test(s);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { text, picked } = input;
    if (phase === "notice") return picked.length !== GENERAL_ADDED ? setError(`Познач рівно ${GENERAL_ADDED}. Зараз позначено: ${picked.length}.`) : act({ type: "NOTICE", picked });
    if (empty(text)) return setError(phase === "own" || phase === "text" ? "Спершу напиши свою відповідь." : "Спершу напиши речення. Не знаєш напевно — напиши, як думаєш.");
    if (phase === "repair" && same(text, answer!.answer)) return setError("Речення ще те саме. Зміни його або натисни «Показати ключ».");
    if (phase === "text" && session.own !== null && same(text, session.own)) return setError("Текст ще той самий. Додай хоча б одне речення, не лише про себе.");
    act(phase === "own" ? { type: "OWN", text } : phase === "text" ? { type: "TEXT", text } : { type: phase === "item" ? "ITEM" : phase === "repair" ? "REPAIR" : "AGAIN", answer: text });
  };
  /** A sentence is one line: Enter sends it, as in a chat. */
  const onEnter = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } };
  const type = (text: string) => setInput(x => ({ ...x, text }));

  const title = { own: set.title_uk, notice: "Один автор, дві відповіді", noticed: "Що додалося", item: `Речення ${at + 1} з ${items.length}`, repair: "Ще одна спроба",
    key: repaired === "match" ? "Тепер так" : answer && (answer.verdict === "order" || answer.verdict === "open") ? "Порівняй" : "Ось як сказати про всіх", again: "Ще раз це речення", again_key: "Ось як сказати про всіх", keys: "Що вийшло",
    text: check ? "Нове питання" : "Твоя відповідь, тепер ширша", compare: check ? "Твій текст і можливий текст" : "Було, стало й можливий текст", done: "Готово" }[phase];
  const problem = error && <p className="feedback error" role="alert">{error}</p>;
  const goOn = session.answers.length < items.length ? "Далі: наступне речення" : left > 0 ? "Далі: ще раз те, що не вийшло" : "Далі: твоя відповідь";

  return (
    <section className="panel" aria-labelledby="general-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">Навчання · {check ? "через тиждень" : "від свого до загального"}</p>
      <h1 id="general-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={set.id} answered={phase === "done"} />
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого місця.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {phase === "own" && (
        <form onSubmit={submit} noValidate>
          <Task task={task} />
          <p>Дай відповідь у трьох-чотирьох реченнях, так, як умієш зараз. Наприкінці ти повернешся до цього тексту й розгорнеш його.</p>
          <label className="field" htmlFor="general-own">Твоя відповідь фінською</label>
          <textarea id="general-own" className="answer" lang="fi" rows={5} maxLength={2000} value={input.text} onChange={e => type(e.target.value)} />
          <FinnishLetters target="general-own" />
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі</button></div>
        </form>
      )}

      {phase === "notice" && (
        <form onSubmit={submit} noValidate>
          <p>Ось інше питання. Одна людина відповіла на нього двічі.</p>
          <TwoTexts set={set} />
          <fieldset className="choices-set"><legend>Що правда про другий текст? Познач {GENERAL_ADDED}.</legend>
            {set.pair.notice.map((n, i) => <label key={n.uk} className="radio"><input type="checkbox" checked={input.picked.includes(i)}
              onChange={() => setInput(x => ({ ...x, picked: x.picked.includes(i) ? x.picked.filter(k => k !== i) : [...x.picked, i] }))} /> <span>{n.uk}</span></label>)}
          </fieldset>
          {problem}
          <div className="actions"><button type="submit" className="btn">Перевірити</button></div>
        </form>
      )}

      {phase === "noticed" && (<>
        <div className="feedback" role="status"><p>Правильно {result.noticed!.right} з {result.noticed!.of}.</p></div>
        <Added set={set} picked={session.picked!} />
        <h2>Як сказати про всіх</h2>
        <p className="discovery-rule"><Uk text={set.rule_uk} /></p>
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: скажи про всіх</button></div>
      </>)}

      {asked && item && (
        <form onSubmit={submit} noValidate>
          {came && <p className="feedback" role="status" data-testid="general-came">Так: <span lang="fi">{came.item.answer_fi}</span>{!same(came.answer, came.item.answer_fi) && <> Твоє речення теж правильне: <span lang="fi">{came.answer.replace(/[.!\s]+$/, "")}</span>.</>} <Uk text={came.item.why_uk} /></p>}
          {phase === "item" && at === 0 && <p>{check ? "Минув щонайменше тиждень. Три речення; ключі й пояснення побачиш після останнього." : "Речення нижче — про себе. Скажи те саме так, щоб це стосувалося всіх."} Замість кнопки можна натиснути Enter.</p>}
          <p className="general-from">Про себе: <span lang="fi">{item.from_fi}</span></p>
          <p className="prompt">{item.say_uk}</p>
          {phase === "repair" && <div className="feedback warn" role="status"><p>Твоя відповідь: <span lang="fi">{answer!.answer}</span></p><Cue item={item} answer={answer!.answer} />
            <details className="why"><summary>Правило</summary><p className="discovery-rule"><Uk text={set.rule_uk} /></p></details></div>}
          <label className="field" htmlFor="general-answer">Про всіх, фінською</label>
          <textarea ref={field} id="general-answer" key={`${phase}:${at}`} className="answer" lang="fi" rows={2} maxLength={240} autoComplete="off" autoCorrect="off" spellCheck={false} value={input.text} onKeyDown={onEnter} onChange={e => type(e.target.value)} />
          <FinnishLetters target="general-answer" />
          {problem}
          <div className="actions">
            <button type="submit" className="btn">{phase === "repair" ? "Перевірити ще раз" : check ? "Далі" : "Перевірити"}</button>
            {phase === "repair" ? <button type="button" className="btn secondary" onClick={() => act({ type: "SKIP" })}>Показати ключ</button>
              : !input.text.trim() && <button type="button" className="btn secondary" onClick={() => { type(item.from_fi); field.current?.focus(); }}>Вставити це речення в поле</button>}
          </div>
        </form>
      )}

      {keyed && item && (<>
        <div className="feedback" role="status"><Keyed item={item} answer={answer} />
          {phase === "key" && repaired === "match" && <p>Виправлено правильно. У підсумку рахується лише перша спроба.</p>}</div>
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>{goOn}</button></div>
      </>)}

      {phase === "keys" && (<>
        <div className="feedback" role="status"><p>{resultUk(result)}</p></div>
        <ul className="skill-lines">{items.map((i, n) => <li key={i.answer_fi}><Keyed item={i} answer={session.answers[n]} /></li>)}</ul>
        <h2>Правило</h2><p className="discovery-rule"><Uk text={set.rule_uk} /></p>
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: нове питання</button></div>
      </>)}

      {phase === "text" && (
        <form onSubmit={submit} noValidate>
          {came && <p className="feedback" role="status">Останнє речення правильне.</p>}
          <Task task={task} />
          {check ? <p>Відповідай одразу розгорнуто: думка не лише про себе, інший бік, власний приклад.</p>
            : <><p>Твій перший текст уже в полі. Зміни й доповни його. Ці питання допоможуть:</p><Checks task={task} /></>}
          <label className="field" htmlFor="general-text">{check ? "Твоя відповідь фінською" : "Розгорнута відповідь фінською"}</label>
          <textarea id="general-text" className="answer" lang="fi" rows={9} maxLength={2000} value={input.text} onChange={e => type(e.target.value)} />
          <FinnishLetters target="general-text" />
          <p className="muted">Слів: {wordsIn(input.text)}.</p>
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі: порівняти</button></div>
        </form>
      )}

      {phase === "compare" && (<>
        {!check && <><h2>Було</h2><OwnText fi={session.own!} /></>}
        <h2>{check ? "Твій текст" : "Стало"}</h2><OwnText fi={session.text!} />
        <h2>Можливий текст</h2>
        <p lang="fi" className="reading-text" data-testid="general-model">{task.model_fi}</p>
        <h2>На що глянути у своєму тексті</h2>
        <Checks task={task} />
        <p className="muted">Твоя думка може бути зовсім іншою. Застосунок тексту не оцінює.</p>
        {problem}
        <div className="actions"><button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish()}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
      </>)}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="general-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>{resultUk(result)}</p>
          {learner && !check && savedDue && <p>{cap(whenUk(savedDue, localDate()))} — три нові речення (ключі побачиш після останнього) і нове питання.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
        </div>
        <OwnTextLook id="general-look" texts={[session.text!]} />
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний набір</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
    </section>
  );
}
