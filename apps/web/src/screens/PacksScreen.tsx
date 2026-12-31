import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { advancePack, completePack, createPack, discoveryModeNow, checkSeen, discoveryStatus, emptyPackInput, localDate, longAnswerText, longChoices, longCorrect, longEvidence, longKey, longPrompt, longText, longTrap, packBlank, packDraft, packEmpty, packFindings, packLeft,
  packOf, packOutcomes, packQuestions, packResult, packTextOf, packToCompare, packWords, restorePackDraft, LONG_ANSWER_MAX, PACK_MINUTES, PACK_QUESTIONS,
  type LearnerState, type PackAnswer, type PackEvent, type PackInput, type PackLook, type PackMode, type PackQuestion, type PackResult, type PackSession, type PackSet, type PackText, type TextPack } from "@hospodar/domain";
import { packAbout, packSets } from "../content/severalTexts.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { packDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { LongTextView, TRAP } from "../ui/LongTextView.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { PaneJump } from "../ui/PaneJump.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { GlossBox, useWordGlosses } from "../ui/WordGlosses.tsx";
import { countUk, durationUk, whenUk } from "../ui/formatUk.ts";
import { useSubScreen } from "../ui/useSubScreen.ts";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { startStep } from "../ui/stepStart.ts";
import { levelOf } from "../content/taskLabels.ts";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const nums = (at: readonly number[]) => at.map(i => i + 1).join(", ").replace(/, (?=\d+$)/, " і ");
const WORDS: [string, string, string] = ["слово", "слова", "слів"];
const LOOKS: { value: PackLook; uk: string }[] = [{ value: "yes", uk: "Так" }, { value: "partly", uk: "Частково" }, { value: "no", uk: "Ні" }];
const sum = (x: readonly number[]) => x.reduce((n, s) => n + s, 0);
/** Whole minutes, seconds only in the last one: a number that moves every second would pull the eyes from the text. */
const leftUk = (seconds: number) => seconds > 60 ? `${Math.ceil(seconds / 60)} хв` : `${seconds} с`;

/** Answers with a key, answers in own words and empty places: three results, never one score (E03-G02). */
function Result({ r }: { r: PackResult }) {
  const { keyed: k, open: o } = r;
  return (<>
    <p>Питання з варіантами: {r.minutes ? "за відведений час" : "з першого разу"} правильно {k.first} з {k.of}, після перевірки — {k.second} з {k.of}.</p>
    <p>Відповіді своїми словами, за твоїм порівнянням: збігається {o.yes} з {o.of}{o.partly > 0 ? `, частково — ${o.partly}` : ""}.</p>
    <p>{r.empty > 0 ? `Порожніх місць лишилося ${r.minutes ? "за відведений час" : "з першого разу"}: ${r.empty}.` : "Порожніх місць не було."} Читання й відповіді: {durationUk(sum(r.seconds))}{r.minutes ? ` з ${r.minutes} хв` : ", без відліку"}.</p>
  </>);
}

/** «Кілька текстів разом»: the sets, or one of them open. */
export function PacksScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: PackSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: PackSet; mode: PackMode | null } | null>(() => {
    const set = packSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `packs:${open.set.id}` : "list");
  const drafts = packDrafts.read();
  const unfinished = new Set(packSets.filter(s => restorePackDraft(drafts[s.id], s, snapshot.state, today)).map(s => s.id));
  const rank = (s: PackSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...packSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <PackRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <PackReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: PackSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today); if (again) return again;
    if (st.state === "due") return "сьогодні: три нові тексти";
    if (st.state === "waiting") return `нові тексти — ${whenUk(st.opens, today)} · перечитати`;
    const o = packOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · у нових текстах правильно ${o.keyed.first} з ${o.keyed.of}` : "пройдено"} · перечитати`;
  };
  return (
    <section className="panel" data-accent="reading" aria-labelledby="packs-list-title">
      <Eyebrow accent="reading">Підготовка до YKI · читання</Eyebrow>
      <h1 id="packs-list-title">Кілька текстів разом</h1>
      <p>Три короткі тексти різних жанрів і дванадцять питань. Починай із будь-якого тексту й повертайся, до якого треба. Час обираєш наперед, можна й без відліку.</p>
      <p>Потім перевіряєш свої відповіді ще раз, уже не поспішаючи. Так видно, де бракувало часу, а де розуміння.</p>
      <TrustNote many of={packSets} />
      <ul className="choices" aria-label="Набори">
        {sets.map(s => { const about = packAbout(packOf(s, statusOf(s).state === "due" ? "check" : "discover")); return (
          <li key={s.id}><button type="button" className="choice" data-opens={`packs:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span>{s.title_uk}</span>
            <span className="choice-uk">{about.genres_uk}</span>
            <small>{s.level} · {countUk(about.words, WORDS)} · {note(s)}</small>
          </button></li>
        ); })}
      </ul>
      <p className="muted">Тексти навчальні: люди, фірми й події вигадані. Скільки текстів, питань і хвилин буде на іспиті, на його сторінці не сказано: тут їх кількість вибрали ми.</p>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** The three texts, one open at a time. Pinned at the top, so another text is always one press away. */
function TextTabs({ pack, at, onOpen, answers, label = "Тексти", children }: { pack: TextPack; at: number | null; onOpen: (i: number) => void; answers?: readonly PackAnswer[]; label?: string; children?: ReactNode }) {
  return (
    <div className="pack-bar">
      <nav className="tabs" aria-label={label}>
        {pack.texts.map((t, i) => {
          const done = answers?.slice(i * PACK_QUESTIONS, (i + 1) * PACK_QUESTIONS).filter(a => !packBlank(a)).length;
          return (
            <button key={t.id} type="button" className="tab" aria-current={i === at ? "true" : undefined} data-tab={i + 1} onClick={() => onOpen(i)}>
              Текст {i + 1}<span className="visually-hidden">: <span lang="fi">{t.title_fi}</span>.{done !== undefined && " Відповідей:"}</span>{done !== undefined && <span className="tab-count"> {done} з {PACK_QUESTIONS}</span>}
            </button>);
        })}
      </nav>
      {children}
    </div>
  );
}

/** One question as it is answered. */
function Question({ q, n, value, onChange, missing, children }: { q: PackQuestion; n: number; value: PackAnswer; onChange: (a: PackAnswer) => void; missing: boolean; children?: ReactNode }) {
  const choices = longChoices(q), id = `kt-${n}`, warn = missing && <p className="twice-missing">Потрібна відповідь.</p>;
  if (!choices) return (<>
    <label className="field" htmlFor={id}><span className="twice-n">{n}.</span> <span lang="fi">{longPrompt(q)}</span></label>
    <input id={id} className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={LONG_ANSWER_MAX} value={String(value ?? "")} onChange={e => onChange(e.target.value)} />
    <FinnishLetters target={id} />
    {children}{warn}
  </>);
  return (
    <fieldset className={q.type === "true_false" ? "choices-set call-did" : "choices-set"}>
      <legend><span className="twice-n">{n}.</span> <span lang="fi">{longPrompt(q)}</span></legend>
      {choices.map((c, k) => <label key={c.text_fi} className="radio"><input id={k === 0 ? id : undefined} type="radio" name={id} checked={value === c.value} onChange={() => onChange(c.value)} /> <span lang="fi">{c.text_fi}</span></label>)}
      {children}{warn}
    </fieldset>
  );
}

/** One question with its key: the own answers, why it is so, what a wrong choice rests on and where the text says it. */
function Key({ q, n, first, second }: { q: PackQuestion; n: number; first?: PackAnswer | undefined; second?: PackAnswer | undefined }) {
  const own = second !== undefined, shown = (a: PackAnswer | undefined) => packBlank(a) ? "порожньо" : <span lang="fi">{longAnswerText(q, a!)}</span>;
  const changed = own && first !== second && !(packBlank(first) && packBlank(second)), right = own && !packBlank(second) && longCorrect(q, second!) === true;
  const trap = own && !packBlank(second) ? longTrap(q, second!) : null;
  const why = q.type === "choice" ? q.options.find(o => !o.trap)!.why_uk : q.type === "true_false" ? q.why_uk : "";
  const wrong = trap && q.type === "choice" ? q.options[second as number]!.why_uk : "";
  const rest = q.type === "choice" ? q.options.filter((o, i) => o.trap && !(trap && i === second)) : [];
  return (<>
    <p className="brief-q"><span className="twice-n">{n}.</span> <span lang="fi">{longPrompt(q)}</span></p>
    {q.type === "open" ? <>
      {own && <p>Твоя відповідь: {shown(second)}{changed && <span className="muted">, спершу: {shown(first)}</span>}</p>}
      <p>Можна так: <strong lang="fi">{q.model_answer_fi}</strong> <span className="muted">Головне: <UkWithFi text={q.need_uk ?? ""} />.</span></p>
    </> : <>
      <p><strong lang="fi">{longAnswerText(q, longKey(q))}</strong>{own && <span className="muted"> · {right ? "твоя відповідь правильна" : <>твоя відповідь: {shown(second)}</>}{changed && <>, спершу: {shown(first)}</>}</span>}</p>
      <p><UkWithFi text={why} /></p>
      {trap && <p>Що не так: {TRAP[trap].name}.{wrong && <> <UkWithFi text={wrong} /></>}</p>}
    </>}
    <p className="muted">У тексті: <span lang="fi">«{q.evidence_fi}»</span></p>
    {rest.length > 0 && <details><summary>{rest.length > 1 ? "Чому не інші варіанти" : "Чому не інший варіант"}</summary>
      <ul className="plain-list">{rest.map(o => <li key={o.text_fi}><span lang="fi">{o.text_fi}</span> — {TRAP[o.trap!].name}. <UkWithFi text={o.why_uk} /></li>)}</ul></details>}
  </>);
}

/** The text after the answers: the places that decide the questions are marked, the explained words open. */
function TextAfter({ text, from }: { text: PackText; /** How many questions stand before this text's own. */ from: number }) {
  const glosses = useWordGlosses(longText(text), text.glosses), marks = new Map<number, number[]>();
  text.questions.forEach((q, i) => { const u = longEvidence(text, q)!.unit; marks.set(u, [...(marks.get(u) ?? []), from + i + 1]); });
  return <><LongTextView text={text} marks={marks} glosses={glosses} /><GlossBox g={glosses} draft={false} /></>;
}

/** A set between its runs and after them: the texts met, with their keys; those of the check only once they were answered. */
function PackReread({ set, state, onExit, exitLabel = "До списку" }: { set: PackSet; state: LearnerState; onExit: () => void; exitLabel?: string | undefined }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState<{ mode: PackMode; at: number }>({ mode: "discover", at: 0 });
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = packOutcomes(set.id, state.attempts);
  const parts = [{ mode: "discover" as const, out: o.run, title: "Перші три тексти" }, ...(checkSeen(status) ? [{ mode: "check" as const, out: o.check, title: "Нові тексти через тиждень" }] : [])];
  const text = packOf(set, open.mode).texts[open.at]!, from = open.at * PACK_QUESTIONS;
  return (
    <section className="panel packs" data-accent="reading" aria-labelledby="packs-read-title">
      <p className="eyebrow">Підготовка до YKI · кілька текстів</p>
      <h1 id="packs-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Три нові тексти — {whenUk(status.opens, localDate())}. Їх тут не показано.</p>}
      {parts.map(p => (
        <div key={p.mode} className="pack-part">
          <h2>{p.title}</h2>
          {p.out && <Result r={p.out} />}
          <TextTabs pack={packOf(set, p.mode)} label={p.title} at={open.mode === p.mode ? open.at : null} onOpen={at => setOpen({ mode: p.mode, at })} />
        </div>
      ))}
      <div key={text.id}>
        <TextAfter text={text} from={from} />
        <h3>Питання</h3>
        <ol className="call-script">{text.questions.map((q, i) => <li key={q.id}><Key q={q} n={from + i + 1} /></li>)}</ol>
      </div>
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

const KIND_UK: Record<PackQuestion["type"], string> = { true_false: "«правда чи ні»", choice: "з варіантами", open: "своїми словами" };
/** «4 питання «правда чи ні»», «4 питання: 3 з варіантами, 1 своїми словами». */
const kindsUk = (t: PackText) => {
  const kinds = (["true_false", "choice", "open"] as const).map(k => ({ k, n: t.questions.filter(q => q.type === k).length })).filter(x => x.n > 0);
  return `${t.questions.length} питання${kinds.length === 1 ? ` ${KIND_UK[kinds[0]!.k]}` : `: ${kinds.map(x => `${x.n} ${KIND_UK[x.k]}`).join(", ")}`}`;
};

/**
 * One run of a set: plan → the texts in any order, with a clock or without → the same without a clock → keys. In `preview`
 * (reviewer) nothing is persisted; a learner run is saved at its end.
 */
export function PackRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: PackSet; mode: PackMode; preview: boolean; onExit: () => void; exitLabel?: string | undefined; saving?: R08Saving }) {
  const learner = !preview && !!saving, pack = packOf(set, mode), questions = packQuestions(pack), check = mode === "check";
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restorePackDraft(packDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [before] = useState(() => (learner && check ? packOutcomes(set.id, saving!.snapshot.state.attempts).run : null));
  const [session, setSession] = useState<PackSession>(() => kept?.session ?? createPack(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<PackEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<PackInput>(() => kept?.draft.input ?? emptyPackInput(pack));
  const [missing, setMissing] = useState<number[]>([]);
  /** The learner has asked to finish with empty places: they are named once, the second press goes on. */
  const [named, setNamed] = useState<number[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null), textTitle = useRef<HTMLHeadingElement>(null), questionsTitle = useRef<HTMLHeadingElement>(null), body = useRef<HTMLDivElement>(null);
  const places = useRef<(number | null)[]>([null, null, null]), focusAt = useRef<string | null>(null);
  const { phase } = session, { at } = input, answering = phase === "round" || phase === "look";
  const text = pack.texts[at]!, from = at * PACK_QUESTIONS, left = phase === "round" ? packLeft(session.minutes, input) : null;

  useLayoutEffect(() => { places.current = [null, null, null]; startStep(heading.current); }, [phase]);
  // The time belongs to the text on screen, and only while the page is looked at.
  useEffect(() => {
    if (phase !== "round") return;
    const tick = window.setInterval(() => {
      if (document.visibilityState === "visible") setInput(x => ({ ...x, seconds: x.seconds.map((n, k) => k === x.at ? Math.min(n + 1, 9999) : n) }));
    }, 1000);
    return () => window.clearInterval(tick);
  }, [phase]);
  useEffect(() => { if (left === 0) freeze("up"); }, [left]);
  const fifths = Math.floor(sum(input.seconds) / 5);                       // the time is kept every five seconds, an answer at once
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = packDraft(set, mode, reviews, events, input);
      if (d) packDrafts.write(set.id, d); else packDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input.answers, input.unsure, input.looks, input.at, input.clock, fifths]);
  // Another text opens where it was left; asked for one question, its field takes the focus.
  useLayoutEffect(() => {
    const target = focusAt.current; focusAt.current = null;
    if (target === "text") { textTitle.current?.focus({ preventScroll: true }); toTop(); return; }
    const el = target ? document.getElementById(target) : null;
    if (el) { el.focus(); return; }
    if (places.current[at] != null) window.scrollTo(0, places.current[at]!); else toTop();
  }, [at]);
  /** The beginning of the opened text, unless the page already stands above it. */
  function toTop() { const el = body.current; if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" }); }
  function openText(i: number, target: "text" | null = null) {
    if (i === at) return;
    places.current[at] = window.scrollY; focusAt.current = target;
    setInput(x => ({ ...x, at: i }));
  }
  function goTo(id: string, question: number) {
    const t = packTextOf(question);
    if (t === at) { document.getElementById(id)?.focus(); return; }
    places.current[at] = window.scrollY; focusAt.current = id;
    setInput(x => ({ ...x, at: t }));
  }

  const act = (ev: PackEvent, next: PackInput) => { setError(null); setMissing([]); setNamed(null); setSession(advancePack(session, set, ev)); setEvents(e => [...e, ev]); setInput(next); };
  const answer = (i: number, a: PackAnswer) => { setMissing(m => m.filter(x => x !== i)); setInput(x => ({ ...x, answers: x.answers.map((v, k) => k === i ? a : v) })); };
  const start = (minutes: number | null) => act({ type: "START", minutes }, { ...input, clock: minutes !== null, at: 0 });
  function freeze(clock: "off" | "on" | "up") {
    if (phase !== "round") return;
    const empty = packEmpty(questions, input.answers);
    act({ type: "ROUND", answers: input.answers, unsure: input.unsure, seconds: input.seconds, clock }, { ...input, clock: false, at: packTextOf([...empty, ...input.unsure].sort((a, b) => a - b)[0] ?? 0) });
  }
  /** The next text that still has an empty place, after the one on screen. */
  const nextText = [1, 2].map(k => (at + k) % 3).find(t => packEmpty(questions, input.answers).some(i => packTextOf(i) === t)) ?? null;
  const watch = session.first ? [...new Set([...packEmpty(questions, session.first), ...session.unsure])].sort((a, b) => a - b) : [];
  function submit(e: FormEvent) {
    e.preventDefault();
    if (phase === "round") {
      const empty = packEmpty(questions, input.answers);
      if (empty.length > 0 && !named) { setNamed(empty); return; }
      freeze(input.clock ? "on" : "off"); return;
    }
    const empty = packEmpty(questions, input.answers, true);
    if (empty.length > 0) {
      setMissing(empty); setError(`Без відповіді питання ${nums(empty)}. Вибери щось у кожному, навіть якщо сумніваєшся.`);
      goTo(`kt-${empty[0]! + 1}`, empty[0]!);
      return;
    }
    act({ type: "LOOK", answers: input.answers }, { ...input, at: 0 });
  }
  async function finish(e: FormEvent) {
    e.preventDefault();
    const own = packToCompare(session, pack), open = own.filter(i => input.looks[i] === null);
    if (open.length > 0) { setMissing(open); setError(`Порівняй свою відповідь на питання ${nums(open)}.`); goTo(`kt-look-${open[0]! + 1}`, open[0]!); return; }
    const ev: PackEvent = { type: "COMPARE", looks: input.looks }, done = advancePack(session, set, ev);
    if (!learner) { setSession(done); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completePack(snapshot.state, done, set, new Date());
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(x => [...x, ev]); setSaveState("saved");
      try { packDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твої відповіді залишилися на екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }

  const title = { plan: "Три тексти, дванадцять питань", round: "Читай і відповідай", look: session.minutes ? "Перевір ще раз, без відліку" : "Перевір ще раз", keys: "Відповіді", done: "Що вийшло" }[phase];
  const result = packResult(session, set), errorNote = error && <p className="feedback error" role="alert">{error}</p>;
  return (
    <section className="panel packs" data-accent="reading" data-layout={answering ? "split" : undefined} aria-labelledby="packs-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">Підготовка до YKI · {check ? "перевірка через тиждень" : set.title_uk}</p>
      <h1 id="packs-title" ref={heading} tabIndex={-1}>{title}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого місця. Поки сторінку було закрито, час не йшов.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {phase === "plan" && (<>
        <p>Глянь, що є, і виріши, з чого почати. Порядок вільний: можна почати з третього тексту, лишити важке питання й повернутися до нього.</p>
        <ol className="pack-plan">
          {pack.texts.map(t => <li key={t.id}><strong lang="fi">{t.title_fi}</strong><span className="muted">{t.genre_uk} · {levelOf(t.id)} · {countUk(t.word_count, WORDS)} · {kindsUk(t)}</span></li>)}
        </ol>
        <h2 id="packs-time">Скільки часу взяти?</h2>
        <ul className="choices" aria-labelledby="packs-time">
          {PACK_MINUTES.map(m => <li key={m}><button type="button" className="choice" data-minutes={m} onClick={() => start(m)}><span>{m} хвилин</span><small>{m === 15 ? "≈5 хв на текст: доведеться вирішувати, що лишити на потім" : "≈7 хв на текст: спокійніше"}</small></button></li>)}
          <li><button type="button" className="choice" data-minutes="0" onClick={() => start(null)}><span>Без відліку</span><small>на перший раз або коли годинник заважає; скільки пішло часу, побачиш наприкінці</small></button></li>
        </ul>
        <p className="muted">Це навчальний час, а не час іспиту. Відлік можна прибрати будь-коли.</p>
      </>)}

      {answering && (<>
        {phase === "round"
          ? <p>Відповідай у будь-якому порядку. Не знаходиш відповіді за хвилину — познач «не певно» й іди далі.</p>
          : <>
            {session.timeUp && <p className="feedback" role="status">Час вийшов. Відповіді збережено такими, як були.</p>}
            <p>{watch.length > 0 ? <strong>Насамперед подивись: {nums(watch)}.</strong> : "Усе заповнено. Перевір відповіді ще раз."} {session.minutes ? "Тепер час не йде. " : ""}Знайди для кожної відповіді місце в тексті. На іспиті за неправильну відповідь балів не знімають, тож не лишай порожніх місць.</p>
          </>}
        {left !== null && <div className="actions pack-clock-off"><button type="button" className="btn secondary" onClick={() => { setInput(x => ({ ...x, clock: false })); heading.current?.focus(); }}>Прибрати відлік</button></div>}
        <TextTabs pack={pack} at={at} onOpen={i => openText(i)} answers={input.answers}>
          {left !== null && <p className="pack-clock" role="timer"><span>Ще </span><span data-testid="pack-left" className={left <= 60 ? "pack-last" : undefined}>{leftUk(left)}</span></p>}
        </TextTabs>
        {phase === "round" && <p className="visually-hidden" role="status">{left !== null && left <= 60 ? "Лишилася одна хвилина." : left !== null && left <= 300 ? "Лишилося п'ять хвилин." : ""}</p>}
        <div className="split" ref={body} key={text.id}>
          <div className="split-source"><LongTextView text={text} titleRef={textTitle} /></div>
          <div className="split-task" data-pane="questions">
            <form onSubmit={submit} noValidate>
              <h2 ref={questionsTitle} tabIndex={-1}>Питання {from + 1}–{from + PACK_QUESTIONS}</h2>
              <ol className="call-script twice-items">
                {text.questions.map((q, k) => {
                  const i = from + k;
                  return <li key={q.id}><Question q={q} n={i + 1} value={input.answers[i] ?? null} onChange={a => answer(i, a)} missing={missing.includes(i)}>
                    {phase === "round"
                      ? <label className="radio"><input type="checkbox" checked={input.unsure.includes(i)} onChange={e => { const on = e.target.checked; setInput(x => ({ ...x, unsure: on ? [...x.unsure, i] : x.unsure.filter(n => n !== i) })); }} /> <span>не певно</span></label>
                      : watch.includes(i) ? <p className="muted">{session.unsure.includes(i) ? "Було не певно" : "Було порожньо"}</p> : null}
                  </Question></li>;
                })}
              </ol>
              {named && phase === "round" && <div className="feedback warn" role="alert" data-testid="packs-empty">
                <p>{packEmpty(questions, input.answers).length > 0 ? <>Порожні місця: {nums(packEmpty(questions, input.answers))}. {left !== null ? "Час ще є." : "Поспішати нікуди."} На іспиті навіть здогад кращий, ніж порожнє місце.</> : "Порожніх місць уже немає."}</p>
                {packEmpty(questions, input.answers).length > 0 && <button type="button" className="btn secondary" onClick={() => { const i = packEmpty(questions, input.answers)[0]!; goTo(`kt-${i + 1}`, i); }}>До питання {packEmpty(questions, input.answers)[0]! + 1}</button>}
              </div>}
              {errorNote}
              <div className="actions">
                {nextText !== null && !named && <button type="button" className="btn" onClick={() => openText(nextText, "text")}>Далі: текст {nextText + 1}</button>}
                <button type="submit" className={nextText !== null && !named ? "btn secondary" : "btn"}>{phase === "look" ? "Показати відповіді" : named && packEmpty(questions, input.answers).length > 0 ? "Завершити з порожніми місцями" : "Завершити"}</button>
              </div>
            </form>
          </div>
          <PaneJump text={textTitle} questions={questionsTitle} answered={input.answers.slice(from, from + PACK_QUESTIONS).filter(a => !packBlank(a)).length} of={PACK_QUESTIONS} />
        </div>
      </>)}

      {phase === "keys" && (
        <form onSubmit={e => void finish(e)} noValidate>
          <p className="feedback" role="status">Питання з варіантами: {result.minutes ? "за відведений час" : "з першого разу"} правильно {result.keyed.first} з {result.keyed.of}, після перевірки — {result.keyed.second}.</p>
          <TextTabs pack={pack} at={at} onOpen={i => openText(i)} />
          <div ref={body} key={text.id}>
            <h2 ref={textTitle} tabIndex={-1}>Питання {from + 1}–{from + PACK_QUESTIONS}: <span lang="fi">{text.title_fi}</span></h2>
            <ol className="call-script">
              {text.questions.map((q, k) => { const i = from + k; return (
                <li key={q.id}>
                  <Key q={q} n={i + 1} first={session.first![i]} second={session.second![i]} />
                  {q.type === "open" && !packBlank(session.second![i]) && (
                    <fieldset className="choices-set call-did">
                      <legend>Чи є у твоїй відповіді головне? Форма слова тут не важлива.</legend>
                      {LOOKS.map((l, m) => <label key={l.value} className="radio"><input id={m === 0 ? `kt-look-${i + 1}` : undefined} type="radio" name={`kt-look-${i + 1}`} checked={input.looks[i] === l.value}
                        onChange={() => { setMissing(x => x.filter(n => n !== i)); setInput(v => ({ ...v, looks: v.looks.map((y, n) => n === i ? l.value : y) })); }} /> <span>{l.uk}</span></label>)}
                      {missing.includes(i) && <p className="twice-missing">Порівняй цю відповідь.</p>}
                    </fieldset>
                  )}
                </li>); })}
            </ol>
            <TextAfter text={text} from={from} />
          </div>
          {errorNote}
          <div className="actions">
            {at < 2 && <button type="button" className="btn" onClick={() => openText(at + 1, "text")}>Далі: текст {at + 2}</button>}
            <button type="submit" className={at < 2 ? "btn secondary" : "btn"} disabled={saveState === "saving"}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button>
          </div>
        </form>
      )}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="packs-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <Result r={result} />
          {before && <p>Минулого разу, на інших текстах: правильно {before.keyed.first} з {before.keyed.of}, порожніх місць {before.empty}.</p>}
          {learner && !check && savedDue && <p>Три нові тексти — {whenUk(savedDue, localDate())}.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
        </div>
        <Advice session={session} set={set} result={result} />
        <h2>Час і мета кожного тексту</h2>
        <ul className="skill-lines">{pack.texts.map((t, i) => <li key={t.id}>{durationUk(session.seconds[i]!)} — <span lang="fi">{t.title_fi}</span><TaskKind id={t.id} answered /></li>)}</ul>
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний набір</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
      {phase !== "done" && <div className="actions"><button type="button" className="btn secondary" onClick={onExit}>{exitLabel}</button></div>}
    </section>
  );
}

/** What this run shows and what to do next time: one line for each finding, and only what happened in it. */
function Advice({ session, set, result }: { session: PackSession; set: PackSet; result: PackResult }) {
  const f = packFindings(session, set), clock = result.minutes > 0, traps = [...new Set(f.stuck.map(s => s.trap))];
  if (result.keyed.first === result.keyed.of && f.spoiled.length === 0) return <p data-testid="packs-advice">На всі питання з варіантами відповідь правильна вже з першого разу.{result.empty === 0 && result.minutes !== 15 ? " Наступний набір спробуй за 15 хвилин." : ""}</p>;
  return (
    <div data-testid="packs-advice">
      <h2>На що звернути увагу</h2>
      <ul className="skill-lines">
        {f.late.length > 0 && <li>{nums(f.late)}: {clock ? "за відведений час відповіді не було, а без відліку вона правильна. Тут бракувало часу, а не розуміння." : "спершу відповіді не було, а потім вона правильна. Не пропускай: відповідь тобі під силу."}</li>}
        {f.slow !== null && <li>Щонайменше половина часу пішла на текст {f.slow + 1}, а в інших текстах лишилися порожні місця. Спершу дай відповіді, які знаходиш швидко, а важке питання лиши на кінець.</li>}
        {f.fixed.length > 0 && <li>{nums(f.fixed)}: перевірка допомогла. На іспиті лиши кілька хвилин, щоб перечитати саме ті питання, де є сумнів.</li>}
        {f.spoiled.length > 0 && <li>{nums(f.spoiled)}: перша відповідь була правильна. Міняй її, лише коли знаходиш у тексті речення, яке каже інше.</li>}
        {f.stuck.length > 0 && <li>{nums(f.stuck.map(s => s.at))}: неправильно й без поспіху, тож справа не в часі.
          <ul className="plain-list">{traps.map(t => <li key={t}>{nums(f.stuck.filter(s => s.trap === t).map(s => s.at))} — {TRAP[t].name}. <UkWithFi text={TRAP[t].advice} /></li>)}</ul></li>}
        {f.sureWrong.length > 0 && <li>{nums(f.sureWrong)}: перша відповідь здавалася певною, але була неправильна, і перевірка це показала. Звіряй із текстом і те, у чому не сумніваєшся.</li>}
      </ul>
    </div>
  );
}
