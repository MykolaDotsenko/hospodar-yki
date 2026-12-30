import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { advanceLetter, checkReturn, completeLetter, createLetter, discoveryModeNow, checkSeen, discoveryStatus, letterAt, letterDraft, letterLeft, letterOf, letterOutcomes, letterResult, letterReturn, localDate, lookAtPhrase, LETTER_PHRASES, normalizeFinnish,
  phraseAt, phraseSide, phrasesIn, recallOrder, restoreLetterDraft, sortOrder,
  type LearnerState, type LetterEvent, type LetterInput, type LetterMode, type LetterPhraseSet, type LetterResult, type LetterSession, type LetterSide } from "@hospodar/domain";
import { letterSets } from "../content/letterPhrases.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { letterDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { Highlighted, Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { cap, OwnText, wordsIn } from "./taskRun.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TaskKind } from "../ui/TaskKind.tsx";
import { AfterCheck, AgainNote, againUk } from "../ui/checkAgain.tsx";
import { rowLabel } from "../content/taskLabels.ts";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const ALL = Array.from({ length: LETTER_PHRASES }, (_, n) => n), SIDES: readonly LetterSide[] = [0, 1];
const BLANK: LetterInput = { own: ["", ""], sides: ALL.map(() => null), text: "" };
/** What a phrase is compared by: capitals and stops aside. */
const same = (a: string, b: string) => [a, b].map(x => normalizeFinnish(x.replace(/[\p{P}\p{S}]/gu, " ").replace(/\s+/g, " "))).every((x, _, l) => x === l[0]);
/** Whose phrase it is and the phrase from memory are two results, said apart. */
const resultUk = (r: LetterResult) => `${r.sorted ? `Кому яка фраза: правильно ${r.sorted.right} з ${r.sorted.of}. ` : ""}З пам'яті, з першої спроби: ${r.recalled.right} з ${r.recalled.of}.`;

/** A letter with the phrases of the set marked where they stand. */
function Marked({ set, text }: { set: LetterPhraseSet; text: string }) {
  const keys = phrasesIn(set, text).map(n => phraseAt(set, n).key_fi.match(/[\p{L}\p{N}]+/gu)!.join("[\\s\\p{P}]+")).sort((a, b) => b.length - a.length);
  if (keys.length === 0) return <OwnText fi={text} />;
  return <p lang="fi" className="own-answer-text">{text.split(new RegExp(`(?<![\\p{L}])(${keys.join("|")})(?![\\p{L}])`, "giu")).map((part, i) => i % 2 === 1 ? <mark key={i} className="discovery-target">{part}</mark> : <span key={i}>{part}</span>)}</p>;
}
/** One phrase with its reader and its meaning; the words that carry the tone are marked. */
function Phrase({ set, n, children }: { set: LetterPhraseSet; n: number; children?: ReactNode }) {
  const p = phraseAt(set, n);
  return (<div className="letter-one">
    <p>{cap(set.sides_uk[phraseSide(n)])}: <span lang="fi" className="letter-fi"><Highlighted text={p.fi} target={p.key_fi} /></span></p>
    <p className="muted">{p.uk}</p>
    {children}
  </div>);
}
/** The three thoughts, each for both readers. `under`: what to say under a phrase. */
function Pairs({ set, under }: { set: LetterPhraseSet; under?: (n: number) => ReactNode }) {
  const half = LETTER_PHRASES / 2;
  return <ul className="skill-lines letter-pairs">{set.points.map((p, i) => <li key={p.uk}><h3>{p.uk}</h3>{[i, i + half].map(n => <Phrase key={n} set={set} n={n}>{under?.(n)}</Phrase>)}</li>)}</ul>;
}
/** What can be told about a phrase before its key; the first word is a hint only where nothing of the phrase stands yet. */
function Cue({ set, n, answer }: { set: LetterPhraseSet; n: number; answer: string }) {
  const look = lookAtPhrase(set, n, answer), side = phraseSide(n), first = phraseAt(set, n).fi.split(/\s/)[0]!.replace(/[,.!?]$/, "");
  const start = <>Початок: <span lang="fi">{first}</span>…</>;
  return (
    <p data-testid="letter-cue" data-verdict={look.verdict}>
      {look.verdict === "dots" ? <>Перевір крапки над літерами (<span lang="fi">a</span> чи <span lang="fi">ä</span>, <span lang="fi">o</span> чи <span lang="fi">ö</span>): <span lang="fi">{look.words!.join(", ")}</span>.</>
        : look.verdict === "tone" ? <>Так пишуть {set.sides_uk[side === 0 ? 1 : 0]}. А тут ти пишеш {set.sides_uk[side]}. {start}</>
        : look.verdict === "other" ? <>Це інша фраза з цього набору. Перечитай, що треба сказати. {start}</>
        : look.verdict === "near" ? <>Майже так. {look.words && <>Перевір: <span lang="fi">{look.words.join(", ")}</span>. </>}{look.missing! > 0 && `Бракує ${countUk(look.missing!, ["слова", "слів", "слів"])}.`}</>
        : <>Може, так теж можна сказати, але тут пригадуємо фразу з набору. {start}</>}
    </p>
  );
}

/** «Фрази для листа»: the sets, or one of them open. */
export function LetterPhraseScreen({ onHome, initialId, back, ...saving }: Omit<R08Saving, "onNext"> & { onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void } }) {
  const { snapshot } = saving, today = localDate();
  const statusOf = (s: LetterPhraseSet) => discoveryStatus(s, snapshot.state, today);
  const [open, setOpen] = useState<{ set: LetterPhraseSet; mode: LetterMode | null } | null>(() => {
    const set = letterSets.find(s => s.id === initialId);
    return set ? { set, mode: discoveryModeNow(statusOf(set)) } : null;
  });
  useSubScreen(open ? `letter:${open.set.id}` : "list");
  const drafts = letterDrafts.read();
  const unfinished = new Set(letterSets.filter(s => restoreLetterDraft(drafts[s.id], letterReturn(s, snapshot.state), snapshot.state, today)).map(s => s.id));
  const rank = (s: LetterPhraseSet) => { const st = statusOf(s).state; return unfinished.has(s.id) ? 0 : st === "due" ? 1 : st === "new" ? 2 : st === "waiting" ? 3 : 4; };
  const sets = [...letterSets].sort((a, b) => rank(a) - rank(b));
  if (open) {
    const exit = back?.go ?? (() => setOpen(null)), next = sets.find(s => s.id !== open.set.id && rank(s) < 3) ?? null;
    return open.mode
      ? <LetterPhraseRun key={`${open.set.id}:${open.mode}`} set={open.set} mode={open.mode} preview={false} onExit={exit} exitLabel={back?.label}
          saving={{ ...saving, onNext: next && !back ? () => setOpen({ set: next, mode: discoveryModeNow(statusOf(next)) }) : null }} />
      : <LetterReread set={open.set} state={snapshot.state} onExit={exit} exitLabel={back?.label} />;
  }
  const note = (s: LetterPhraseSet) => {
    const st = statusOf(s);
    if (unfinished.has(s.id)) return "незавершене — продовжиться з того самого місця";
    if (st.state === "new") return "ще не пройдено";
    const again = againUk(st, today, checkReturn(s.id, LETTER_PHRASES, snapshot.state)?.places.length); if (again) return again;
    if (st.state === "due") return "сьогодні: фрази з пам'яті й новий лист";
    if (st.state === "waiting") return `з пам'яті — ${whenUk(st.opens, today)} · переглянути ще раз`;
    const o = letterOutcomes(s.id, snapshot.state.attempts).check;
    return `${o ? `пройдено · через тиждень з пам'яті ${o.recalled.right} з ${o.recalled.of}` : "пройдено"} · переглянути ще раз`;
  };
  return (
    <section className="panel" data-accent="writing" aria-labelledby="letter-list-title">
      <Eyebrow accent="writing">Навчання · письмо</Eyebrow>
      <h1 id="letter-list-title">Фрази для листа</h1>
      <p>Та сама думка звучить по-різному: одна річ — писати друзям, інша — в установу чи газету. Тут ти друкуєш такі фрази з пам'яті, а потім пишеш свій лист без підказок.</p>
      <p>Навіщо: в YKI пишуть різним людям, і тон має пасувати. Коли звичні фрази згадуються самі, більше часу лишається на зміст.</p>
      <TrustNote many of={letterSets}>Лист ніхто не оцінює.</TrustNote>
      <ul className="choices" aria-label="Набори фраз">
        {sets.map(s => (
          <li key={s.id}><button type="button" className="choice" data-opens={`letter:${s.id}`} onClick={() => setOpen({ set: s, mode: discoveryModeNow(statusOf(s)) })}>
            <span>{s.title_uk}</span>
            <small>{rowLabel(s.id)} · {note(s)}</small>
          </button></li>
        ))}
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}

/** A set between its two runs and after them: the phrases, the rule, the letters met so far. */
function LetterReread({ set, state, onExit, exitLabel = "До списку" }: { set: LetterPhraseSet; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const status = discoveryStatus(set, state), o = letterOutcomes(set.id, state.attempts);
  return (
    <section className="panel" aria-labelledby="letter-read-title">
      <p className="eyebrow">Навчання · фрази для листа</p>
      <h1 id="letter-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Ці фрази з пам'яті й новий лист — {whenUk(status.opens, localDate())}.</p>}
      {o.run && <p>Перший раз. {resultUk(o.run)}</p>}
      {o.check && <p>Через тиждень. {resultUk(o.check)}</p>}
      <Pairs set={set} />
      <p className="discovery-rule"><Uk text={set.rule_uk} /></p>
      <h2>{checkSeen(status) ? "Можливі листи" : "Можливий лист"}</h2>
      {(checkSeen(status) ? [set.letter, set.delayed_check.letter] : [set.letter]).map(t => <Marked key={t.task_fi} set={set} text={t.model_fi} />)}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** What the next step starts with: the own phrase to repair, where only a little of it is off. */
const startOf = (s: LetterSession): LetterInput => {
  const last = s.answers[s.answers.length - 1];
  return { ...BLANK, text: s.phase === "repair" && (last!.verdict === "near" || last!.verdict === "dots") ? last!.answer : "" };
};

/** One run. In `preview` (reviewer) nothing is persisted; a learner's run is saved at its end. */
export function LetterPhraseRun({ set: whole, mode, preview, onExit, exitLabel = "До списку", saving }: { set: LetterPhraseSet; mode: LetterMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[whole.id]?.reviews ?? 0;
  // Fixed for the whole run: saving changes the record this is read from.
  const [set] = useState(() => (learner ? letterReturn(whole, saving!.snapshot.state) : whole));
  const [kept] = useState(() => (learner ? restoreLetterDraft(letterDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<LetterSession>(() => kept?.session ?? createLetter(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<LetterEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState<LetterInput>(() => ({ ...BLANK, ...kept?.draft.input }));
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { phase } = session, check = session.mode === "check", order = recallOrder(set, session.mode), sorting = sortOrder(set);
  const asked = phase === "recall" || phase === "repair" || phase === "again", keyed = phase === "key" || phase === "again_key";
  const at = asked || keyed ? letterAt(session) : -1, n = order[at]!, task = letterOf(set, session.mode);
  const answer = session.answers[at], repaired = answer?.repair && "verdict" in answer.repair ? answer.repair.verdict : null;
  const result = letterResult(session, set);
  // A right phrase leads straight on; what it was is said above the next one. Before the letter only that it came: no phrase is in view there.
  const done = [...session.answers.map((a, i) => ({ n: order[i]!, answer: a.answer, verdict: a.verdict })), ...session.again.map(a => ({ ...a, n: order[a.at]! }))].pop();
  const came = !check && done?.verdict === "match" && events[events.length - 1]?.type !== "CONTINUE" ? done : null;
  useLayoutEffect(() => { startStep(heading.current); }, [phase, at]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = letterDraft(set, session.mode, reviews, events, input);
      if (d) letterDrafts.write(set.id, d); else letterDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  function act(ev: LetterEvent) {
    const next = advanceLetter(session, set, ev);
    setError(null); setSession(next); setEvents(e => [...e, ev]); setInput(startOf(next));
  }
  /** The last step: a learner's run is saved first and shown as saved only after an exact readback. */
  async function finish() {
    const ev: LetterEvent = { type: "CONTINUE" }, over = advanceLetter(session, set, ev);
    if (!learner) { setSession(over); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeLetter(snapshot.state, over, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(over); setEvents(e => [...e, ev]); setSaveState("saved");
      try { letterDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твій лист лишається на цьому екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const empty = (s: string) => !/[\p{L}\p{N}]/u.test(s);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { text } = input;
    if (phase === "own") return input.own.some(empty) ? setError("Напиши хоча б по кілька слів в обох полях.") : act({ type: "OWN", texts: input.own });
    if (phase === "sort") return input.sides.some(x => x === null) ? setError(`Ще без відповіді: ${countUk(input.sides.filter(x => x === null).length, ["фраза", "фрази", "фраз"])}.`) : act({ type: "SORT", sides: input.sides as LetterSide[] });
    if (empty(text)) return setError(phase === "letter" ? "Спершу напиши свій лист." : "Спершу напиши фразу. Не певен (не певна) — напиши, що пам'ятаєш.");
    if (phase === "repair" && same(text, answer!.answer)) return setError("Фраза ще та сама. Зміни її або натисни «Показати фразу».");
    act(phase === "letter" ? { type: "LETTER", text } : { type: phase === "recall" ? "RECALL" : phase === "repair" ? "REPAIR" : "AGAIN", answer: text });
  };
  /** A phrase is one line: Enter sends it, as in a chat. */
  const onEnter = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } };

  const title = { own: set.title_uk, sort: "Кому пасує кожна фраза?", sorted: "Одна думка — два тони", recall: `Фраза ${at + 1} з ${order.length}`, repair: "Ще одна спроба", key: repaired === "match" ? "Тепер так" : "Ось ця фраза",
    again: "Ще раз ця фраза", again_key: "Ось ця фраза", keys: "Що пам'ятаєш", letter: "Тепер цілий лист", compare: "Твій лист і можливий лист", done: "Готово" }[phase];
  const problem = error && <p className="feedback error" role="alert">{error}</p>;
  const left = letterLeft(session).length;
  const goOn = session.answers.length < LETTER_PHRASES ? "Далі: наступна фраза" : left > 0 ? "Далі: ще раз те, що не згадалося" : "Далі: лист";
  const inLetter = session.letter === null ? [] : phrasesIn(set, session.letter), offTone = inLetter.filter(x => phraseSide(x) !== task.to);

  return (
    <section className="panel" aria-labelledby="letter-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">Навчання · {check ? "фрази через тиждень" : "фрази для листа"}</p>
      <h1 id="letter-title" ref={heading} tabIndex={-1}>{title}</h1>
      <TaskKind id={set.id} answered={phase === "done"} />
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого місця.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {phase === "own" && (
        <form onSubmit={submit} noValidate>
          <p className="prompt">{set.start.uk}</p>
          <p>Напиши так, як умієш зараз. Фрази побачиш після цього.</p>
          {SIDES.map(i => (
            <div key={i}>
              <label className="field" htmlFor={`letter-own-${i}`}>{set.start.to_uk[i]}</label>
              <textarea id={`letter-own-${i}`} className="answer" lang="fi" rows={2} maxLength={1000} value={input.own[i]} onChange={e => { const v = e.target.value; setInput(x => ({ ...x, own: i === 0 ? [v, x.own[1]] : [x.own[0], v] })); }} />
              <FinnishLetters target={`letter-own-${i}`} />
            </div>
          ))}
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі</button></div>
        </form>
      )}

      {phase === "sort" && (
        <form onSubmit={submit} noValidate className="letter-sort">
          <p>Тут три думки, кожну сказано двічі. Кому чи куди так пишуть?</p>
          {sorting.map((x, i) => (
            <fieldset key={x} className="choices-set call-did"><legend lang="fi">{phraseAt(set, x).fi}</legend>
              {SIDES.map(side => <label key={side} className="radio"><input type="radio" name={`letter-side-${i}`} checked={input.sides[i] === side} onChange={() => setInput(v => ({ ...v, sides: v.sides.map((o, k) => k === i ? side : o) }))} /> <span>{cap(set.sides_uk[side])}</span></label>)}
            </fieldset>
          ))}
          {problem}
          <div className="actions"><button type="submit" className="btn">Перевірити</button></div>
        </form>
      )}

      {phase === "sorted" && (<>
        <div className="feedback" role="status"><p>Правильно {result.sorted!.right} з {result.sorted!.of}.</p></div>
        <Pairs set={set} under={x => session.sorted![sorting.indexOf(x)] === phraseSide(x) ? null : <p>Твій вибір був: {set.sides_uk[phraseSide(x) === 0 ? 1 : 0]}.</p>} />
        <h2>Що змінює тон</h2>
        <p className="discovery-rule"><Uk text={set.rule_uk} /></p>
        <h2>Як було в тебе</h2>
        <ul className="skill-lines">{SIDES.map(i => <li key={i}>{set.start.to_uk[i]}<OwnText fi={session.own![i]} /></li>)}</ul>
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: з пам'яті</button></div>
      </>)}

      {asked && (
        <form onSubmit={submit} noValidate>
          {came && <p className="feedback" role="status" data-testid="letter-came">Так: <span lang="fi">{phraseAt(set, came.n).fi}</span>{!same(came.answer, phraseAt(set, came.n).fi) && <> Твоя фраза теж правильна: <span lang="fi">{came.answer}</span></>}</p>}
          {phase === "recall" && at === 0 && <p>{check ? "Минув тиждень. Надрукуй ті самі фрази з пам'яті; усі відповіді побачиш після останньої." : "Прочитай, що треба сказати, і надрукуй фразу з пам'яті."} З 2027 року YKI складають на комп'ютері, тож найкраще робити це на клавіатурі. Enter надсилає відповідь.</p>}
          <p className="prompt"><span className="letter-to">Пишеш {set.sides_uk[phraseSide(n)]}</span>{phraseAt(set, n).uk}</p>
          {phase === "repair" && <div className="feedback warn" role="status"><p>Твоя відповідь: <span lang="fi">{answer!.answer}</span></p><Cue set={set} n={n} answer={answer!.answer} /></div>}
          <label className="field" htmlFor="letter-answer">Фінською</label>
          <textarea id="letter-answer" key={`${phase}:${at}`} className="answer" lang="fi" rows={2} maxLength={240} autoComplete="off" autoCorrect="off" spellCheck={false} value={input.text} onKeyDown={onEnter} onChange={e => { const text = e.target.value; setInput(x => ({ ...x, text })); }} />
          <FinnishLetters target="letter-answer" />
          {problem}
          <div className="actions">
            <button type="submit" className="btn">{phase === "repair" ? "Перевірити ще раз" : check ? "Далі" : "Перевірити"}</button>
            {phase === "repair" && <button type="button" className="btn secondary" onClick={() => act({ type: "SKIP" })}>Показати фразу</button>}
          </div>
        </form>
      )}

      {keyed && (<>
        <div className="feedback" role="status">
          <Phrase set={set} n={n} />
          <p>Твоя перша відповідь: <span lang="fi">{answer!.answer}</span></p>
          {phase === "key" && repaired === "match" && <p>Виправлено правильно. У підсумку рахується лише перша спроба.</p>}
          {answer!.verdict === "open" && repaired !== "match" && <p>Застосунок не каже, що твоя відповідь неправильна: такої фрази в нього просто немає.</p>}
        </div>
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>{goOn}</button></div>
      </>)}

      {phase === "keys" && (<>
        <div className="feedback" role="status"><p>{resultUk(result)}</p></div>
        <Pairs set={set} under={x => { const a = session.answers[order.indexOf(x)]; return !a ? null : a.verdict === "match" && same(a.answer, phraseAt(set, x).fi) ? <p>Згадано.</p>
          : <p>{a.verdict === "match" ? "Твоя фраза теж правильна" : "Твоя відповідь"}: <span lang="fi">{a.answer}</span></p>; }} />
        <details className="why"><summary>Що змінює тон</summary><p className="discovery-rule"><Uk text={set.rule_uk} /></p></details>
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: лист</button></div>
      </>)}

      {phase === "letter" && (
        <form onSubmit={submit} noValidate>
          {came && <p className="feedback" role="status">Остання фраза правильна.</p>}
          <p>Нова ситуація. Фраз на екрані вже немає: згадай ті, що пасують. Зміст і тон важливіші, ніж довжина.</p>
          <div className="task-text" lang="fi" data-testid="letter-task"><p>{task.task_fi}</p></div>
          <details className="why"><summary>Завдання українською</summary><p>{task.task_uk}</p></details>
          <label className="field" htmlFor="letter-text">Твій лист фінською</label>
          <textarea id="letter-text" className="answer" lang="fi" rows={10} maxLength={4000} value={input.text} onChange={e => { const text = e.target.value; setInput(x => ({ ...x, text })); }} />
          <FinnishLetters target="letter-text" />
          <p className="muted">Слів: {wordsIn(input.text)}.</p>
          {problem}
          <div className="actions"><button type="submit" className="btn">Далі: порівняти</button></div>
        </form>
      )}

      {phase === "compare" && (<>
        <h2>Твій лист</h2>
        <Marked set={set} text={session.letter!} />
        <p data-testid="letter-used">{inLetter.length > 0 ? `Фраз із набору у твоєму листі: ${inLetter.length}. Їх позначено.` : "Фраз із набору у твоєму листі не знайдено. Це не помилка: ту саму думку можна сказати інакше."}</p>
        {offTone.length > 0 && <p>Придивись: {offTone.map((x, i) => <span key={x}>{i > 0 && ", "}<span lang="fi">{phraseAt(set, x).key_fi}</span></span>)} — у наборі так пишуть {set.sides_uk[task.to === 0 ? 1 : 0]}. Чи пасує це в цьому листі?</p>}
        <h2>Можливий лист</h2>
        <Marked set={set} text={task.model_fi} />
        <h2>На що глянути у своєму листі</h2>
        <ul>{task.checks_uk.map(c => <li key={c}><Uk text={c} /></li>)}</ul>
        <p className="muted">Твій лист може бути зовсім іншим. Застосунок його не оцінює.</p>
        {problem}
        <div className="actions"><button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish()}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
      </>)}

      {phase === "done" && (<>
        <div className="feedback" role="status" data-testid="letter-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>{resultUk(result)}</p>
          {learner && !check && savedDue && <p>{cap(whenUk(savedDue, localDate()))} — ті самі фрази з пам'яті й інший лист, {set.sides_uk[set.delayed_check.letter.to]}.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." only />}
        </div>
        <OwnTextLook id="letter-look" texts={[session.letter!]} />
        <div className="actions">
          {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний набір</button>}
          <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
        </div>
      </>)}
    </section>
  );
}
