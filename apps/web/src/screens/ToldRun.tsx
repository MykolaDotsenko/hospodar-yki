import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceTold, completeTold, createTold, discoveryModeNow, checkSeen, discoveryStatus, localDate, outOfPlace, PLAN_FIELDS, restoreToldDraft, sentenceOf, TENSE_OF_SENSE, tenseKey, tenseSlip, tensesOf, toldDraft, toldOutcomes, toldResult,
  type LearnerState, type TenseGap, type TimeSense, type ToldEvent, type ToldInput, type ToldMode, type ToldResult, type ToldSession, type ToldSet, type ToldStory } from "@hospodar/domain";
import { places } from "../content/places.ts";
import { storyAudio, toldSets, TOLD_FRAMES } from "../content/toldStories.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { toldDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OwnTakeRecorder, useTakeUrl } from "../ui/OwnTake.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { PassageButton } from "../ui/PassageButton.tsx";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { whenUk } from "../ui/formatUk.ts";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { OwnSpeechText } from "../ui/OwnSpeechText.tsx";
import { voicesOfFolder } from "../content/readers.ts";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** A story takes a minute or two; a take is cut off after three minutes and heard only in this tab. */
const OWN_TAKE_MAX_MS = 180_000;
const PLAN_UK = ["Коли й де це було", "Що сталося ще до того", "Що було далі", "Чим закінчилося"] as const;
const EMPTY: ToldInput = { order: [], tenses: ["", "", "", ""], plan: ["", "", "", ""], told: "" };
/** The order of the events and the forms are two results, said apart. */
const resultUk = (r: ToldResult) => `${r.order === null ? "" : `Порядок подій: ${r.order ? "правильний з першого разу" : "не з першого разу"}. `}Форми часу: ${r.tenses.right} з ${r.tenses.of}.`;
const placeUk = (s: ToldSet) => places.find(p => p.id === s.place)?.title_uk ?? "";

/** What the sentence says about time: the question behind the form. Never the form itself. */
const SENSE_UK: Record<TimeSense, string> = {
  still: "Це почалося раніше й триває вже певний час.", so_far: "Речення рахує від початку й донині.", not_yet: "Цього досі немає, і на нього ще чекають.",
  then: "Розповідаємо, що було тоді: той час минув.", closed: "Це скінчилося, далі було інше.", before: "Це сталося раніше за іншу минулу подію.",
};
/** What the learner's own form says: a wrong tense is a real form with another meaning (contrast-uk-fi). */
function Slip({ gap, written }: { gap: TenseGap; written: string }) {
  const slip = tenseSlip(gap, written), key = TENSE_OF_SENSE[gap.sense];
  return <p data-testid="tense-slip" data-slip={slip ?? "none"}>{slip === "empty" ? "Поле лишилося порожнім."
    : slip === "imperfekti" ? <><span lang="fi">Imperfekti</span> {key === "perfekti" ? "каже, що все вже в минулому." : "ставить події одну за одною."}</>
    : slip === "perfekti" ? <><span lang="fi">Perfekti</span> рахує донині.</>
    : slip === "pluskvamperfekti" ? <><span lang="fi">Pluskvamperfekti</span> каже, що це було ще раніше за іншу минулу подію.</>
    : slip === "dots" ? "Майже: перевір крапки над ä та ö."
    : slip === "aux" ? <>Головне дієслово правильне. Перевір форму <span lang="fi">olla</span> перед ним.</>
    : slip === "main" ? <>Початок правильний. Перевір форму на <span lang="fi" className="fi-affix">-nut</span> / <span lang="fi" className="fi-affix">-nyt</span>.</>
    : "Тут інша форма."} {slip !== "dots" && slip !== "aux" && slip !== "main" && SENSE_UK[gap.sense]}</p>;
}
/** The three past tenses side by side, on a verb none of the sentences asks for (toldStories.test.ts). */
const Tenses = () => (
  <dl className="skill-lines told-tenses">
    <dt lang="fi">söin</dt><dd><span lang="fi">Imperfekti</span>: розповідь про те, що тоді було або сталося.</dd>
    <dt lang="fi">olen syönyt</dt><dd><span lang="fi">Perfekti</span>: почалося раніше й триває досі або рахуємо донині.</dd>
    <dt lang="fi">olin syönyt</dt><dd><span lang="fi">Pluskvamperfekti</span>: ще раніше, до іншої минулої події.</dd>
  </dl>
);
/** The story with the words that show time. */
function Marked({ story }: { story: ToldStory }) {
  const spans: [number, number][] = [];
  for (const l of story.links_fi) for (let at = story.text_fi.indexOf(l); at >= 0; at = story.text_fi.indexOf(l, at + l.length)) if (!spans.some(([a, b]) => at < b && at + l.length > a)) spans.push([at, at + l.length]);
  spans.sort((a, b) => a[0] - b[0]);
  return <p lang="fi" className="own-answer-text">{spans.map(([a, b], i) => <span key={a}>{story.text_fi.slice(i ? spans[i - 1]![1] : 0, a)}<mark className="discovery-target">{story.text_fi.slice(a, b)}</mark></span>)}{story.text_fi.slice(spans[spans.length - 1]![1])}</p>;
}
/** The words of the story that tell of an event, once more. */
function Place({ story, event }: { story: ToldStory; event: number }) {
  const { src, sentences } = storyAudio(story), e = story.events[event]!, span = sentences[sentenceOf(story, e.evidence_fi)];
  return span ? <PassageButton src={src} span={span} about={e.fi} /> : null;
}
/** The story after its order is known: what happened when, the text, the translation, the whole recording at any speed. */
function Story({ story, sub: Sub = "h2" }: { story: ToldStory; sub?: "h2" | "h3" }) {
  return (<>
    <ol className="told-timeline" aria-label="Як це було">
      {story.events.map(e => <li key={e.fi}><strong lang="fi">{e.fi}</strong><br /><span lang="fi" className="muted">{e.evidence_fi}</span></li>)}
    </ol>
    <Sub>Як про це розказано</Sub>
    <Marked story={story} />
    <p className="muted">Виділено слова, які показують час.</p>
    <p className="muted"><Uk text={story.translation_uk} /></p>
    <TaskAudio context="learn-after" src={storyAudio(story).src} label="Історія ще раз" />
  </>);
}
/** The sentences with their forms and the reason; a first answer is named when it was another one. */
function Forms({ gaps, first, right }: { gaps: readonly TenseGap[]; first?: readonly string[]; right?: readonly boolean[] }) {
  return (
    <ul className="skill-lines">
      {gaps.map((g, i) => (
        <li key={g.id}>
          <p><Uk text={g.context_uk} /></p>
          <p lang="fi" className="key-sentence">{g.before_fi}<mark className="discovery-target">{g.before_fi ? tenseKey(g) : tenseKey(g).replace(/^./, c => c.toUpperCase())}</mark>{g.after_fi}</p>
          {right && !right[i] && <p>Твоя перша відповідь: {first?.[i] ? <span lang="fi">{first[i]}</span> : "порожньо"}</p>}
          <p className="muted"><Uk text={g.why_uk} />{g.accepted_fi.length > 0 && <> Можна й так: <span lang="fi">{g.accepted_fi.join(", ")}</span>.</>}</p>
        </li>
      ))}
    </ul>
  );
}
const Told = ({ title, text }: { title: string; text: string }) => <><p>{title}</p><p lang="fi" className="own-answer-text">{text}</p></>;
const Voice = () => <p className="muted">{voicesOfFolder("told-stories", "Усі історії читає один синтетичний голос; на слух їх ніхто не перевіряв.")}</p>;

/** «Розкажи, як було»: the sets, or one of them open. */
export function ToldScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: ToldSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: ToldSet; mode: ToldMode | null } | null>(() => {
    const set = toldSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `told:${open.set.id}` : "list");
  const drafts = toldDrafts.read();
  const unfinished = new Set(toldSets.filter(s => restoreToldDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: ToldSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...toldSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <ToldRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <ToldReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: ToldSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого кроку";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: твоя нова історія";
    if (st.state === "waiting") return `нова історія — ${whenUk(st.opens, today)} · переглянути ще раз`;
    const o = toldOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · через тиждень форми часу ${o.tenses.right} з ${o.tenses.of}` : "пройдено"} · переглянути ще раз`;
  };
  return (
    <section className="panel" data-accent="speaking" aria-labelledby="told-list-title">
      <Eyebrow accent="speaking">Навчання · розмова</Eyebrow>
      <h1 id="told-list-title">Розкажи, як було</h1>
      <p>Спершу чуєш чужу історію й розбираєшся, що сталося раніше, а що потім. Далі вибираєш час дієслова за змістом і розповідаєш свою історію, двічі.</p>
      <TrustNote many of={toldSets}>Твою розповідь ніхто не оцінює.</TrustNote>
      <ul className="choices" aria-label="Історії за темами">
        {sets.map(s => (
          <li key={s.id}><button type="button" className="choice" data-opens={`told:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span>{s.title_uk}</span>
            <span className="choice-uk">{placeUk(s)}</span>
            <small>{s.level} · {note(s)}</small>
          </button></li>
        ))}
      </ul>
      <Voice />
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its runs and after them: the story and the sentences met; those of the check only once they were answered. */
function ToldReread({ set, state, onExit, exitLabel = "До списку" }: { set: ToldSet; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = toldOutcomes(set.id, state.attempts);
  return (
    <section className="panel" aria-labelledby="told-read-title">
      <p className="eyebrow">Навчання · розкажи, як було</p>
      <h1 id="told-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Твоя нова історія — {whenUk(status.opens, localDate())}. Тему побачиш того дня.</p>}
      {o.run && <p>{resultUk(o.run)}</p>}
      <Story story={set.story} />
      <h2>Який час і чому</h2>
      <Forms gaps={set.tenses} />
      {o.run?.told && <><h2>Твоя історія</h2><p lang="fi" className="own-answer-text">{o.run.told}</p></>}
      {checkSeen(status) && <>
        <h2>Через тиждень</h2>
        {o.check && <p>{resultUk(o.check)}</p>}
        <Forms gaps={set.delayed_check.tenses} />
        {o.check?.told && <Told title="Твоя нова історія:" text={o.check.told} />}
      </>}
      <Voice />
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** The five events: a press puts an event next in the order, a press on a placed one takes it out. */
function Order({ story, order, before, onChange }: { story: ToldStory; order: number[]; before: readonly number[] | null; onChange: (order: number[]) => void }) {
  return (
    <ul className="choices told-order" aria-label="Події">
      {story.shown.map(i => {
        const at = order.indexOf(i);
        return (
          <li key={i}><button type="button" className="choice" aria-pressed={at >= 0} data-event={i} onClick={() => onChange(at >= 0 ? order.filter(x => x !== i) : [...order, i])}>
            <span className="choice-plain"><span className="told-number">{at >= 0 ? at + 1 : ""}</span><span lang="fi">{story.events[i]!.fi}</span></span>
            {before && <small>спершу в тебе: {before.indexOf(i) + 1}</small>}
          </button></li>
        );
      })}
    </ul>
  );
}

/**
 * One run of a set. First run: the order of a heard story, the tense its meaning asks for, the learner's own story and the
 * same story for another listener. Seven days later: a new own story first, then three new sentences. In `preview`
 * (reviewer) nothing is persisted; a learner run is saved at its end.
 */
export function ToldRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: ToldSet; mode: ToldMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreToldDraft(toldDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<ToldSession>(() => kept?.session ?? createTold(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<ToldEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<ToldInput>(() => kept ? { ...kept.draft.input, tenses: EMPTY.tenses.map((_, i) => kept.draft.input.tenses[i] ?? ""), plan: EMPTY.plan.map((_, i) => kept.draft.input.plan[i] ?? "") } : EMPTY);
  const sounded = input.heard === true;
  const [slowed, setSlowed] = useState(false);
  const [consent, setConsent] = useState(false);
  const [take, setTake] = useTakeUrl();
  const [fresh, setFresh] = useState(false);                              // a take made for this telling, not the one before
  const [aloud, setAloud] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const [earlier] = useState(() => (learner && mode === "check" ? toldOutcomes(set.id, saving!.snapshot.state.attempts).run?.told ?? null : null));
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { phase, story, gaps, check, order, tenses } = { phase: session.phase, story: set.story, gaps: tensesOf(set, session.mode), check: session.mode === "check", order: session.order, tenses: session.tenses };
  useLayoutEffect(() => { startStep(heading.current); }, [phase]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = toldDraft(set, session.mode, reviews, events, input);
      if (d) toldDrafts.write(set.id, d); else toldDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  const act = (ev: ToldEvent) => { setError(null); setSession(advanceTold(session, set, ev)); setEvents(e => [...e, ev]); setInput(EMPTY); setAloud(false); setFresh(false); };
  const put = (key: "tenses" | "plan", i: number, value: string) => setInput(x => ({ ...x, [key]: x[key].map((v, k) => k === i ? value : v) }));
  /** The last step of a run: a learner's run is saved first and shown as saved only after an exact readback. */
  async function finish(ev: ToldEvent) {
    const done = advanceTold(session, set, ev);
    if (!learner) { setSession(done); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeTold(snapshot.state, done, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(x => [...x, ev]); setInput(EMPTY); setSaveState("saved");
      try { toldDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Написане залишилося на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  function submitOrder() {
    if (input.order.length < story.events.length) { setError("Познач усі п'ять подій."); return; }
    if (phase === "orderAgain" && input.order.join() === order!.first.join()) { setError("Це той самий порядок. Зміни його або подивися відповідь."); return; }
    act({ type: phase === "order" ? "ORDER" : "ORDER_AGAIN", order: input.order });
  }
  function submitTenses(e: FormEvent) {
    e.preventDefault();
    if (phase === "tenses") { const ev: ToldEvent = { type: "TENSES", answers: gaps.map((_, i) => input.tenses[i] ?? "") }; if (check) void finish(ev); else act(ev); }
    else act({ type: "TENSES_AGAIN", answers: gaps.map((_, i) => tenses!.right[i] ? null : input.tenses[i] ?? "") });
  }
  function submitTold(e: FormEvent) {
    e.preventDefault();
    const ev: ToldEvent = { type: "TELL", answer: input.told, aloud: aloud || fresh };
    if (!ev.answer.trim() && !ev.aloud) { setError("Спершу розкажи вголос або напиши."); return; }
    if (phase === "again") void finish(ev); else act(ev);
  }
  const missed = phase === "orderAgain" ? outOfPlace(order!.first, story) : [], again = phase === "tensesAgain";
  const left = tenses ? gaps.flatMap((_, i) => tenses.right[i] ? [] : [i]) : [], repaired = !!tenses?.againRight && !tenses.againRight.includes(false);
  const title = { order: "Що було раніше?", orderAgain: "Послухай ці місця ще раз", story: order?.right ? "Порядок правильний" : order?.againRight ? "Тепер порядок правильний" : "Як це було", tenses: "Який час тут потрібен?", tensesAgain: "Подивися на зміст ще раз",
    forms: left.length === 0 ? "Усі форми правильні" : repaired ? "Тепер усі форми правильні" : "Форми й чому", plan: "Твоя історія", tell: check ? "Твоя нова історія" : "Тепер розказуй", again: "Ще раз, для іншого слухача", done: "Готово" }[phase];
  const own = check ? set.delayed_check : set, plan = session.plan.filter(Boolean);

  const sentence = (g: TenseGap, i: number, was: string | null) => (
    <div className="brief-again" key={g.id}>
      <p id={`told-c${i}`}><Uk text={g.context_uk} /></p>
      <label className="key-sentence told-gap" htmlFor={`told-t${i}`} lang="fi">{g.before_fi}<span aria-hidden="true">____</span><span className="visually-hidden">…</span>{g.after_fi} <span className="muted">({g.verb_fi})</span></label>
      {was !== null && <>{was && <p>Твоя відповідь: <span lang="fi">{was}</span></p>}<Slip gap={g} written={was} /></>}
      <input id={`told-t${i}`} className="answer brief-field" lang="fi" aria-describedby={`told-c${i}`} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={120} value={input.tenses[i] ?? ""} onChange={e => put("tenses", i, e.target.value)} />
      <FinnishLetters target={`told-t${i}`} />
    </div>
  );
  const problem = error && <p className="feedback error" role="alert">{error}</p>;

  return (
    <section className="panel" aria-labelledby="told-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Навчання · {check ? "через тиждень" : set.title_uk}</span></p>
      <h1 id="told-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={set.id} answered={phase === "done"} />
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; дані відповіді збережено.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {phase === "order" && (<>
        <p><Uk text={story.situation_uk} /></p>
        <TaskAudio keep context="learn-task" src={storyAudio(story).src} label="Історія" hint="Без звуку це завдання не зробити — повернися до нього пізніше." onStarted={() => setInput(x => ({ ...x, heard: true }))} onSlower={() => setSlowed(true)} />
        {slowed && <p className="muted" role="status">До відповіді історія звучить у звичайному темпі. Повільніше можна послухати після неї.</p>}
        <p>Історію розказано не за порядком. Натискай події так, як вони сталися: спершу найранішу. Ще одне натискання прибирає номер.</p>
        <Order story={story} order={input.order} before={null} onChange={o => setInput(x => ({ ...x, order: o }))} />
        {problem}
        <div className="actions"><button type="button" className="btn" disabled={!sounded} aria-describedby={sounded ? undefined : "told-listen-first"} onClick={submitOrder}>Перевірити</button></div>
        {!sounded && <p className="muted" id="told-listen-first">Кнопка відкриється, коли історія зазвучить.</p>}
        <Voice />
      </>)}

      {phase === "orderAgain" && (<>
        <p>{missed.length === 1 ? "Одна подія стоїть не на своєму місці." : "Кілька подій стоять не на своїх місцях."} Послухай, де про це сказано. Слова <span lang="fi">ensin</span>, <span lang="fi">edellisenä</span>, <span lang="fi">aikaisemmin</span> і форма <span lang="fi">oli</span> + <span lang="fi" className="fi-affix">-nut</span> показують, що було раніше.</p>
        <ul className="skill-lines">{missed.map(i => <li key={i}><p lang="fi">{story.events[i]!.fi}</p><Place story={story} event={i} /></li>)}</ul>
        <p>Розстав події ще раз. Рахується лише перша спроба.</p>
        <Order story={story} order={input.order} before={order!.first} onChange={o => setInput(x => ({ ...x, order: o }))} />
        {problem}
        <div className="actions">
          <button type="button" className="btn" onClick={submitOrder}>Перевірити ще раз</button>
          <button type="button" className="btn secondary" onClick={() => act({ type: "SKIP_AGAIN" })}>Показати порядок</button>
        </div>
      </>)}

      {phase === "story" && (<>
        <Story story={story} />
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: який час?</button></div>
      </>)}

      {(phase === "tenses" || again) && (
        <form onSubmit={submitTenses} noValidate>
          <p>{again ? `${left.length < gaps.length ? "Решта правильно. " : ""}Напиши форму ще раз. Рахується лише перша спроба.` : "Напиши дієслово так, щоб фінське речення казало те саме, що українське. Якщо не знаєш, лиши порожнім."}</p>
          {again && <Tenses />}
          {gaps.map((g, i) => again ? tenses!.right[i] ? null : sentence(g, i, tenses!.first[i]!) : sentence(g, i, null))}
          {problem}
          <div className="actions">
            <button type="submit" className="btn" disabled={saveState === "saving"}>{saveState === "saving" ? "Зберігаю…" : again ? "Перевірити ще раз" : check ? "Завершити" : "Перевірити"}</button>
            {again && <button type="button" className="btn secondary" onClick={() => act({ type: "SKIP_AGAIN" })}>Показати відповіді</button>}
          </div>
        </form>
      )}

      {phase === "forms" && tenses && (<>
        {repaired && <p className="feedback" role="status">З другого разу все правильно. У підсумку рахується лише перша спроба.</p>}
        <Forms gaps={gaps} first={tenses.first} right={tenses.right} />
        {!tenses.again && left.length === 0 && <details className="why"><summary>Три минулі часи поруч</summary><Tenses /></details>}
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: твоя історія</button></div>
      </>)}

      {(phase === "plan" || phase === "tell") && (<>
        <p className="prompt" lang="fi">{own.own_fi}</p>
        <p><Uk text={own.own_uk} /></p>
      </>)}
      {phase === "plan" && (
        <form onSubmit={e => { e.preventDefault(); act({ type: "PLAN", plan: input.plan }); }} noValidate>
          <p>За бажанням: два-три слова до кожного кроку, будь-якою мовою. Історію можна й вигадати.</p>
          {PLAN_UK.slice(0, PLAN_FIELDS).map((p, i) => (
            <div key={p}><label className="field" htmlFor={`told-p${i}`}>{p}</label><input id={`told-p${i}`} className="answer" autoComplete="off" maxLength={200} value={input.plan[i] ?? ""} onChange={e => put("plan", i, e.target.value)} /></div>
          ))}
          <div className="actions"><button type="submit" className="btn">Далі: розказувати</button></div>
        </form>
      )}

      {(phase === "tell" || phase === "again") && (<>
        {phase === "tell" && plan.length > 0 && <><p className="muted">Твій план:</p><ol className="told-plan">{session.plan.map((p, i) => p ? <li key={i} value={i + 1}>{p}</li> : null)}</ol></>}
        {phase === "tell" && !check && <details className="why"><summary>Фрази для розповіді</summary><ul className="skill-lines">{TOLD_FRAMES.map(f => <li key={f.fi}><p lang="fi">{f.fi}</p><p className="muted">{f.uk}</p></li>)}</ul></details>}
        {phase === "again" && (<>
          <p>Спершу послухай себе або перечитай: чи ясно, коли й де це було? Що сталося раніше, а що потім? Чим усе скінчилося?</p>
          {session.told?.answer && <Told title="Перша розповідь:" text={session.told.answer} />}
          <OwnTextLook id="told-first-look" texts={[session.told?.answer ?? ""]} spoken />
          <h2>Другий раз</h2>
          <p><Uk text={set.again_uk} /></p>
        </>)}
        <OwnTakeRecorder consent={consent} onConsent={setConsent} url={take} onUrl={u => { setTake(u); setFresh(!!u); }} maxMs={OWN_TAKE_MAX_MS} audioLabel={phase === "again" && !fresh ? "Запис першої розповіді" : "Запис твоєї розповіді"} deniedHint="Розкажи вголос без запису."
          hint={phase === "again" && !fresh ? "Це перша розповідь. Новий запис її замінить." : "Послухай себе: чи ясно, що було спершу, а що потім?"} />
        <label className="radio"><input type="checkbox" checked={aloud} onChange={e => setAloud(e.target.checked)} /> <span>Розказано вголос</span></label>
        <form onSubmit={submitTold} noValidate>
          <label className="field" htmlFor="told-text">Або напиши фінською. Розповідь не оцінюється</label>
          <textarea id="told-text" className="answer" lang="fi" rows={6} maxLength={1600} value={input.told} onChange={e => setInput(x => ({ ...x, told: e.target.value }))} />
          <FinnishLetters target="told-text" />
          {phase === "tell" && <p className="muted">Орієнтир — одна-дві хвилини вголос або 6–10 речень. Це порада для навчання, а не правило іспиту.</p>}
          {problem}
          <div className="actions">
            <button type="submit" className="btn" disabled={saveState === "saving"}>{saveState === "saving" ? "Зберігаю…" : phase === "again" ? "Завершити" : check ? "Далі: три речення" : "Далі"}</button>
            {phase === "again" && <button type="button" className="btn secondary" disabled={saveState === "saving"} onClick={() => void finish({ type: "SKIP_AGAIN" })}>Завершити без другого разу</button>}
          </div>
        </form>
      </>)}

      {phase === "done" && (
        <div className="feedback" role="status" data-testid="told-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>{resultUk(toldResult(session))}</p>
          {learner && !check && savedDue && <p>{whenUk(savedDue, localDate()).replace(/^./u, c => c.toLocaleUpperCase("uk"))} — нова історія на іншу тему й три нові речення.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
        </div>
      )}
      {phase === "done" && check && tenses && <><h2>Три речення</h2><Forms gaps={gaps} first={tenses.first} right={tenses.right} /></>}
      {phase === "done" && (session.toldAgain?.answer || (check && session.told?.answer)) && <>
        <h2>Твоя історія</h2>
        {check && earlier && <Told title="Тиждень тому, інша тема:" text={earlier} />}
        <Told title={check ? "Сьогодні:" : "Другий раз:"} text={session.toldAgain?.answer || session.told!.answer} />
        <OwnTextLook id="told-look" texts={[session.toldAgain?.answer || session.told!.answer]} spoken />
      </>}
      {phase === "done" && take && !session.toldAgain?.answer && <OwnSpeechText id="told-speech" url={take} level="h2" />}
      {phase === "done" && (
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступна історія</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      )}
    </section>
  );
}
