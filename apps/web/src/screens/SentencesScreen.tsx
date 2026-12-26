import { useContext, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { advanceBase, advanceSentences, BASE_PARTS, BASE_SIZE, baseDraft, baseItem, baseMissed, baseResult, baseStatus, baseWords, cameRight, completeBase, completeSentences, counted, createBase, createSentences, gapSentence, localDate, lookAtSentence, missedRules,
  nextSentenceSet, restoreBase, restoreSentences, ruleMet, sentenceAt, sentenceDraft, sentenceOrder, sentencePlace, sentenceResult, sentencesLeft, sentenceStatus, wordsOf, wordVerdict, writeTarget, SENTENCE_FRESH, SENTENCE_TRAIN,
  type BaseEvent, type BaseItem, type BasePart, type BaseSession, type BaseStage, type LearnerState, type RuleLevel, type SentenceEvent, type SentenceLook, type SentenceRun, type SentenceSession, type SentenceSet, type WholeSentence, type WordMark } from "@hospodar/domain";
import { pathBank, ruleLevels, rules } from "../content/grammarPath.ts";
import { baseHeardSrc, basePool, baseStages, baseVoice, baseWord, canBeHeard, ruleTitle, sentenceSets, setVoice } from "../content/wholeSentences.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { baseDrafts, sentenceDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { WordSaverContext } from "../ui/wordSaver.ts";
import { Uk } from "./DiscoveryScreen.tsx";
import { RuleText } from "./GrammarPathScreen.tsx";
import { BASE_PAGE } from "./wordPages.ts";

type Snap = { state: LearnerState; revision: number };
interface Saving { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void }
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const SENTENCES = ["речення", "речення", "речень"] as const;
/** Writes the progress and reads it back; only then may the screen say that it is saved. */
async function keepState({ repository, snapshot }: Saving, state: LearnerState): Promise<Snap> {
  const committed = await repository.commit(state, snapshot.revision), verified = await repository.read();
  if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(state)) throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
  return verified;
}

/* ---- pieces of a sentence ---- */

const MARK_UK: Record<Exclude<WordMark, "ok">, string> = {
  dots: "літери ті, але крапки над ä чи ö інші", length: "довгий чи короткий звук: порахуй літери", form: "слово те, форма інша",
  split: "це одне слово, пиши разом", joined: "це два слова, пиши окремо", other: "такого слова в реченні немає",
};
/** The learner's own sentence with the words to look at, and what kind of slip each is. The key is never named here. */
function LookAgain({ answer, look }: { answer: string; look: SentenceLook }) {
  const rows: { w: string; mark: Exclude<WordMark, "ok"> }[] = [];
  look.words.forEach((x, i) => {
    if (x.mark === "ok") return;
    const before = rows[rows.length - 1];
    if (x.mark === "split" && look.words[i - 1]?.mark === "split" && before?.mark === "split" && !before.w.includes(" ")) before.w += ` ${x.w}`; else rows.push({ w: x.w, mark: x.mark });
  });
  return (
    <div className="feedback warn" role="status" data-testid="sentence-look">
      <p>Твоє речення: <span lang="fi">{answer}</span></p>
      {look.order && <p>Усі слова правильні, але порядок тут має бути інший.</p>}
      {rows.length > 0 && <ul className="plain-list">{rows.map((r, i) => <li key={i}><strong lang="fi">{r.w}</strong> — {MARK_UK[r.mark]}</li>)}</ul>}
      {look.missing > 0 && <p>{rows.length > 0 ? "І ще бракує" : "Бракує"}: {countUk(look.missing, ["слово", "слова", "слів"])}.</p>}
    </div>
  );
}
function KeySentence({ look }: { look: SentenceLook }) {
  const left = [...look.words.filter(w => w.mark === "ok").map(w => w.w)];
  const whole = look.right || look.words.length === 0;                                  // nothing to compare with: the sentence alone
  return <p lang="fi" className="key-sentence">{look.key.split(/(\s+)/).map((part, i) => {
    const w = wordsOf(part)[0], k = w ? left.indexOf(w) : -1;
    if (!w || whole) return part;
    if (k >= 0) { left.splice(k, 1); return part; }
    return ["minä", "sinä", "me", "te"].includes(w) ? part : <mark key={i} className="discovery-target">{part}</mark>;
  })}</p>;
}
const Words = ({ s, open }: { s: WholeSentence; open: boolean }) => (
  <details className="why" open={open}><summary>Слова цього речення</summary>
    <ul className="plain-list">{s.words.map(([fi, uk]) => <li key={fi}><span lang="fi">{fi}</span> — {uk}</li>)}</ul></details>
);
/** One sentence with its key, the learner's own first answer when it was another one, the reason and the recording. */
function Keyed({ s, answer, voice, children }: { s: WholeSentence; answer: { answer: string; right: boolean; own: boolean } | null; voice: string | null; children?: ReactNode }) {
  const look = lookAtSentence(s, answer?.answer ?? "");
  return (
    <div className="input-answered">
      <KeySentence look={look} />
      <p>{s.uk}</p>
      {answer && !answer.right && <p>{answer.answer ? <>Твоя перша відповідь: <span lang="fi">{answer.answer}</span></> : "Відповіді не було."}</p>}
      {look.right && look.order && <p>Усі форми правильні. Ти пишеш <span lang="fi">{answer!.answer}</span>, а звичніший порядок — як вище.</p>}
      <p className="muted"><Uk text={s.why_uk} /></p>
      {voice && <TaskAudio context="learn-after" src={voice} label="Речення вголос" />}
      {children}
    </div>
  );
}
const Count = ({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) => (
  <label className="radio"><input type="checkbox" checked={on} onChange={e => onChange(e.target.checked)} /> <span>Зарахувати: це описка або моє речення теж правильне</span></label>
);
const RuleAgain = ({ ids }: { ids: readonly string[] }) => <>{ids.map(id => { const r = pathBank.get(id); return r && <details key={id} className="why"><summary>Правило: <Uk text={r.title_uk} /></summary><RuleText rule={r} /></details>; })}</>;

/** The field for a whole sentence: Enter answers, as in a line; the letters ä and ö are under it. */
function SentenceField({ id, value, onChange, label }: { id: string; value: string; onChange: (v: string) => void; label: string }) {
  const enter = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } };
  return <>
    <label className="field" htmlFor={id}>{label}</label>
    <textarea id={id} className="answer" lang="fi" rows={2} maxLength={240} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={value} onKeyDown={enter} onChange={e => onChange(e.target.value.replace(/\n/g, " "))} />
    <FinnishLetters target={id} />
  </>;
}

/* ---- one session of a set ---- */

export function SentenceSetRun({ set, run, mode = "save", saving, onExit, onRule, onNext }: {
  set: SentenceSet; run: SentenceRun; mode?: "save" | "again" | "preview"; saving?: Saving; onExit: () => void; onRule?: (id: string) => void; onNext?: { label: string; go: () => void } | null;
}) {
  const keep = mode === "save" && !!saving, [reviews] = useState(() => saving?.snapshot.state.cards[set.id]?.reviews ?? 0);
  const [kept] = useState(() => keep ? restoreSentences(sentenceDrafts.read()[set.id], set, run, reviews) : null);
  const [s, setS] = useState<SentenceSession>(() => kept?.session ?? createSentences(set.id, run, sentenceOrder(run, reviews, set.id)));
  const [events, setEvents] = useState<SentenceEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [error, setError] = useState<string | null>(null), [draftError, setDraftError] = useState(false), [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null);
  const { phase } = s, place = phase === "keys" || phase === "done" ? -1 : sentencePlace(s), item = place >= 0 ? sentenceAt(set, s, place) : null, answer = s.answers[place];
  useLayoutEffect(() => { startStep(heading.current); }, [`${phase}:${place}:${s.again.length}`]);
  useEffect(() => {
    if (!keep || saveState === "saved") return;
    try {
      const d = sentenceDraft(s, reviews, events, input);
      if (d) sentenceDrafts.write(set.id, d); else if (s.phase !== "done") sentenceDrafts.clear(set.id);
      setDraftError(false);
    } catch { setDraftError(true); }
  }, [events, input]);

  async function act(e: SentenceEvent) {
    if (busy.current) return;
    setError(null);
    let next: SentenceSession;
    try { next = advanceSentences(s, set, e); } catch { setError("Спершу напиши речення. Якщо не виходить, натисни «Не знаю»."); return; }
    if (next.phase === "done" && keep) {
      busy.current = true; setSaveState("saving");
      try {
        const verified = await keepState(saving!, completeSentences(saving!.snapshot.state, next));
        setSaveState("saved"); saving!.onSaved(verified);
        try { sentenceDrafts.clear(set.id); } catch { /* saved; an older draft is refused on restore */ }
      } catch (err) { setSaveState("idle"); setError(`Не збережено (${code(err)}). Твої відповіді залишилися тут. ${writeFailureAdvice(err)}`); return; } finally { busy.current = false; }
    }
    setS(next); setEvents(x => [...x, e]);
    if (e.type !== "COUNT") setInput(next.phase === "repair" ? next.answers[next.answers.length - 1]!.answer : "");       // the own sentence stays in the field to be mended
  }
  const submit = (e: FormEvent) => { e.preventDefault(); void act({ type: phase === "ask" ? "ANSWER" : phase === "repair" ? "REPAIR" : "AGAIN", answer: input }); };
  const lastAgain = s.again[s.again.length - 1], fixedNow = phase === "key" && typeof answer?.repair === "object" && !!answer?.repair?.right;
  const title = { ask: `Речення ${place + 1} з ${s.order.length}`, repair: "Ще одна спроба", key: answer?.right ? "Так" : fixedNow ? "Тепер так" : "Ось це речення", again: "Ще раз це речення", again_key: lastAgain?.right ? "Тепер так" : "Ось це речення", keys: "Що вийшло", done: "Готово" }[phase];
  const saveNote = saveState === "saving" ? "Зберігаю…" : null, left = sentencesLeft(s).length;
  const problem = error && <p className="feedback error" role="alert">{error}</p>;
  const voiceOf = (at: number) => setVoice(set, s.run, s.order[at]!);
  return (
    <section className="panel" data-accent="grammar" aria-labelledby="sentences-title">
      {mode === "preview" && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Цілі речення · {set.title_uk}</span></p>
      <h1 id="sentences-title" ref={heading} tabIndex={-1}>{title}</h1>
      {kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершену вправу відновлено: продовжуй з того самого місця.</p>}
      {draftError && <p className="feedback warn" role="alert">Браузер не зберіг незавершену вправу: після перезавантаження вона почнеться заново.</p>}

      {item && (phase === "ask" || phase === "repair" || phase === "again") && (
        <form onSubmit={submit} noValidate>
          {phase === "ask" && place === 0 && <p>{run === "check" ? `${countUk(SENTENCE_FRESH, SENTENCES)}, яких ще не було. Усі відповіді покажемо після останнього.` : "Скажи речення вголос, а тоді напиши його повністю."}</p>}
          {phase === "repair" && answer && <LookAgain answer={answer.answer} look={lookAtSentence(item, answer.answer)} />}
          <p className="prompt">{item.uk}</p>
          <Words key={`${place}:${phase}`} s={item} open={run === "check" || (reviews === 0 && phase !== "again")} />
          <SentenceField id="whole-sentence" value={input} onChange={setInput} label="Усе речення фінською" />
          {problem}
          <div className="actions">
            <button type="submit" className="btn">{phase === "repair" ? "Перевірити ще раз" : run === "check" ? "Далі" : "Перевірити"}</button>
            <button type="button" className="btn secondary" onClick={() => void act({ type: phase === "repair" ? "SKIP_REPAIR" : "GIVE_UP" })}>{phase === "repair" ? "Показати речення" : "Не знаю"}</button>
          </div>
        </form>
      )}

      {item && phase === "key" && answer && <>
        <div className="feedback" role="status"><Keyed s={item} answer={answer} voice={voiceOf(place)} /></div>
        {!answer.right && answer.answer && !fixedNow && <Count on={answer.own} onChange={on => void act({ type: "COUNT", at: place, on })} />}
        {!answer.right && <RuleAgain ids={item.rules} />}
        {problem}
        <div className="actions"><button type="button" className="btn" disabled={!!saveNote} onClick={() => void act({ type: "CONTINUE" })}>{saveNote ?? (s.answers.length < s.order.length ? "Наступне речення" : left > 0 ? "Ще раз те, що не вийшло" : "Завершити")}</button></div>
      </>}
      {item && phase === "again_key" && lastAgain && <>
        <div className="feedback" role="status"><Keyed s={item} answer={null} voice={voiceOf(place)} />{!lastAgain.right && lastAgain.answer && <p>Цього разу: <span lang="fi">{lastAgain.answer}</span></p>}</div>
        {problem}
        <div className="actions"><button type="button" className="btn" disabled={!!saveNote} onClick={() => void act({ type: "CONTINUE" })}>{saveNote ?? (left > 0 ? "Далі" : "Завершити")}</button></div>
      </>}

      {phase === "keys" && <>
        <p className="feedback" role="status">Вийшло з першого разу: <strong>{s.answers.filter(counted).length} з {s.answers.length}</strong>.</p>
        <ol className="skill-lines">{s.answers.map((a, at) => <li key={at}><Keyed s={sentenceAt(set, s, at)} answer={a} voice={voiceOf(at)}>
          {!a.right && a.answer && <Count on={a.own} onChange={on => void act({ type: "COUNT", at, on })} />}</Keyed></li>)}</ol>
        {problem}
        <div className="actions"><button type="button" className="btn" disabled={!!saveNote} onClick={() => void act({ type: "CONTINUE" })}>{saveNote ?? "Зберегти"}</button></div>
      </>}

      {phase === "done" && <SessionDone {...{ set, s, mode, saving, onExit, onRule, onNext }} />}
    </section>
  );
}
function SessionDone({ set, s, mode, saving, onExit, onRule, onNext }: { set: SentenceSet; s: SentenceSession; mode: "save" | "again" | "preview"; saving?: Saving; onExit: () => void; onRule?: (id: string) => void; onNext?: { label: string; go: () => void } | null }) {
  const r = sentenceResult(s), st = mode === "save" && saving ? sentenceStatus(set, saving.snapshot.state) : null, missed = missedRules(set, s), today = localDate();
  const later = s.answers.flatMap((a, at) => counted(a) ? [] : [at]);
  let next: ReactNode = null;
  if (st?.state === "done") next = <p>Нові речення вийшли через два тижні. Набір пройдено.</p>;
  else if (st && st.state !== "new" && s.run === "check") next = <p>На нових реченнях ще не все вийшло, тож набір повертається: {whenUk(st.opens, today)} — знову дванадцять знайомих речень.</p>;
  else if (st && st.state !== "new" && st.run === "check") next = <p>Двічі поспіль майже без помилок. Наступне — вісім нових речень на ті самі правила, {whenUk(st.opens, today)}.</p>;
  else if (st && st.state !== "new") next = <p>{r.holds ? "Майже без помилок. Ще одне таке заняття поспіль — і прийдуть нові речення." : "Помилки тут — звична річ: набір повертається, поки двічі поспіль не вийде майже без них."} Ті самі речення, але в іншому порядку, — {whenUk(st.opens, today)}.</p>;
  return <>
    <div className="feedback" role="status" data-testid="sentences-done">
      <p>{mode === "save" ? "Збережено на цьому пристрої. " : mode === "preview" ? "Перегляд завершено. Нічого не збережено. " : "Це додаткове тренування, розклад не змінився. "}З першого разу: <strong>{r.right + r.own} з {r.of}</strong>.{r.own > 0 && ` З них зараховано тобою: ${r.own}.`}</p>
      {next}
    </div>
    {later.length > 0 && s.run === "train" && <details className="why"><summary>Що не вийшло з першого разу: {later.length}</summary>
      <ul className="plain-list">{later.map(at => { const x = sentenceAt(set, s, at); return <li key={at}><span lang="fi">{x.fi}</span><br /><span className="muted">{x.uk}{!cameRight(s, at) && " Ще не вийшло."}</span></li>; })}</ul></details>}
    {missed.length > 0 && onRule && <>
      <h2>Правила, які варто перечитати</h2>
      <ul className="choices">{missed.map(id => <li key={id}><button type="button" className="choice" onClick={() => onRule(id)}><span><Uk text={ruleTitle(id)} /></span></button></li>)}</ul></>}
    <div className="actions">
      {onNext && <button type="button" className="btn" onClick={onNext.go}>{onNext.label}</button>}
      <button type="button" className={onNext ? "btn secondary" : "btn"} onClick={onExit}>До списку</button>
    </div>
  </>;
}

/* ---- «Чи тримається основа» ---- */

const PART_UK: Record<BasePart, string> = { sentence: "Цілі речення", word: "Слова", hear: "Слова на слух" };
const PART_ASK: Record<BasePart, string> = { sentence: "Напиши все речення фінською.", word: "Впиши пропущене слово в потрібній формі.", hear: "Послухай речення і впиши слово, якого бракує." };
export function BaseRun({ stage, saving, preview = false, onExit, onRule, onYki }: { stage: BaseStage; saving?: Saving; preview?: boolean; onExit: () => void; onRule?: (id: string) => void; onYki?: () => void }) {
  const [turn] = useState(() => saving?.snapshot.state.cards[stage.id]?.reviews ?? 0), keep = !!saving && !preview;
  const [kept] = useState(() => keep ? restoreBase(baseDrafts.read()[stage.id], stage, turn, baseWord) : null);
  const [s, setS] = useState<BaseSession>(() => kept?.session ?? createBase(stage.id, turn, baseWords(basePool(stage.id), canBeHeard, stage.id, turn)));
  const [events, setEvents] = useState<BaseEvent[]>(() => kept?.draft.events ?? []), [input, setInput] = useState(kept?.draft.value ?? "");
  const [error, setError] = useState<string | null>(null), [draftError, setDraftError] = useState(false), [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null), at = s.answers.length;
  const [sounded, setSounded] = useState(-1), [slowed, setSlowed] = useState(-1);
  const itemAt = (i: number): BaseItem => baseItem(stage, s, i, baseWord), item = s.phase === "ask" ? itemAt(at) : null;
  useLayoutEffect(() => { startStep(heading.current); }, [`${s.phase}:${at}`]);
  useEffect(() => {
    if (!keep || saveState === "saved") return;
    try { const d = baseDraft(s, turn, events, input); if (d) baseDrafts.write(stage.id, d); else if (s.phase !== "done") baseDrafts.clear(stage.id); setDraftError(false); } catch { setDraftError(true); }
  }, [events, input]);
  async function act(e: BaseEvent) {
    if (busy.current) return;
    setError(null);
    let next: BaseSession;
    try { next = advanceBase(s, itemAt, e); } catch { setError("Спершу дай відповідь. Якщо не знаєш, натисни «Пропустити»."); return; }
    if (next.phase === "done" && keep) {
      busy.current = true; setSaveState("saving");
      try {
        const verified = await keepState(saving!, completeBase(saving!.snapshot.state, next));
        setSaveState("saved"); saving!.onSaved(verified);
        try { baseDrafts.clear(stage.id); } catch { /* saved; an older draft is refused on restore */ }
      } catch (err) { setSaveState("idle"); setError(`Не збережено (${code(err)}). Твої відповіді залишилися тут. ${writeFailureAdvice(err)}`); return; } finally { busy.current = false; }
    }
    setS(next); setEvents(x => [...x, e]); if (e.type !== "COUNT") setInput("");
  }
  const submit = (e: FormEvent) => { e.preventDefault(); void act({ type: "ANSWER", answer: input }); };
  const firstOfPart = item && (at === 0 || itemAt(at - 1).part !== item.part), result = baseResult(s), saveNote = saveState === "saving" ? "Зберігаю…" : null;
  const gap = item && item.part !== "sentence" ? gapSentence(item.word)! : null;
  return (
    <section className="panel" data-accent="grammar" aria-labelledby="base-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Чи тримається основа · {stage.title_uk}</span></p>
      <h1 id="base-title" ref={heading} tabIndex={-1}>{s.phase === "ask" ? `Завдання ${at + 1} з ${BASE_SIZE}` : s.phase === "keys" ? "Відповіді" : "Що тримається"}</h1>
      {kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершену вправу відновлено: продовжуй з того самого місця.</p>}
      {draftError && <p className="feedback warn" role="alert">Браузер не зберіг незавершену вправу: після перезавантаження вона почнеться заново.</p>}
      {item && (
        <form onSubmit={submit} noValidate>
          {at === 0 && <p>Усі відповіді покажемо після останнього завдання. Це не оцінка рівня: лише видно, що вже виходить без підказки.</p>}
          <p>{firstOfPart && <strong>{PART_UK[item.part]}. </strong>}{PART_ASK[item.part]}</p>
          {item.part === "sentence" ? <>
            <p className="prompt">{item.sentence.uk}</p>
            <Words key={at} s={item.sentence} open />
            <SentenceField id="base-sentence" value={input} onChange={setInput} label="Усе речення фінською" />
          </> : <>
            {item.part === "hear" && <TaskAudio key={`heard-${at}`} context="learn-task" src={baseHeardSrc(item.word)!} label="Речення" onStarted={() => setSounded(at)} onSlower={() => setSlowed(at)} />}
            {item.part === "hear" && slowed === at && <p className="muted" role="status">До відповіді запис звучить у звичайному темпі. Повільніше можна послухати після неї.</p>}
            <p className="prompt" lang="fi">{gap!.before}___{gap!.after}</p>
            {item.part === "word" && <p>{item.word.sentence_uk}</p>}
            <label className="field" htmlFor="base-word">{item.part === "word" ? <>Слово: {item.word.uk}. Перша літера: <span lang="fi">{writeTarget(item.word)[0]!.toLocaleLowerCase("fi-FI")}</span></> : "Слово, якого бракує"}</label>
            <input id="base-word" key={`word-${at}`} className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={80} value={input} onChange={e => setInput(e.target.value)} />
            <FinnishLetters target="base-word" />
          </>}
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={item.part === "hear" && sounded !== at}>Далі</button><button type="button" className="btn secondary" onClick={() => void act({ type: "SKIP" })}>Пропустити</button></div>
        </form>
      )}
      {s.phase === "keys" && <>
        {BASE_PARTS.map(p => <div key={p}>
          <h2>{PART_UK[p]}: {result[p].right} з {result[p].of}</h2>
          <ol className="skill-lines">{s.answers.map((a, i) => { const x = itemAt(i); return x.part === p && <li key={i}>
            {x.part === "sentence" ? <Keyed s={x.sentence} answer={a} voice={baseVoice(stage, s.form, i)}>{!a.right && a.answer && <Count on={a.own} onChange={on => void act({ type: "COUNT", at: i, on })} />}</Keyed>
              : <WordKeyed w={x.word} answer={a} heard={x.part === "hear"} />}</li>; })}</ol></div>)}
        {error && <p className="feedback error" role="alert">{error}</p>}
        <div className="actions"><button type="button" className="btn" disabled={!!saveNote} onClick={() => void act({ type: "CONTINUE" })}>{saveNote ?? "Що це означає"}</button></div>
      </>}
      {s.phase === "done" && <BaseDone {...{ stage, s, preview, onExit, onRule, onYki }} />}
    </section>
  );
}
function WordKeyed({ w, answer, heard }: { w: { fi: string; uk: string; sentence_fi: string; mark: string; key: string; sentence_uk?: string }; answer: { answer: string; right: boolean }; heard: boolean }) {
  const gap = gapSentence(w)!, v = answer.right || !answer.answer ? null : wordVerdict(w, answer.answer);
  const src = heard ? baseHeardSrc(w) : null;
  return (
    <div className="input-answered">
      <p lang="fi" className="key-sentence">{gap.before}<mark className="discovery-target">{writeTarget(w)}</mark>{gap.after}</p>
      <p>{w.sentence_uk}</p>
      {!answer.right && <p>{answer.answer ? <>Твоя відповідь: <span lang="fi">{answer.answer}</span>.{v === "base" ? " Слово те, але тут потрібна інша форма." : v === "dots" ? " Літери ті, але крапки над ä чи ö інші." : ""}</> : "Відповіді не було."} Слово <span lang="fi">{w.fi}</span> — {w.uk}.</p>}
      {src && <TaskAudio context="learn-after" src={src} label="Речення ще раз" />}
    </div>
  );
}
function BaseDone({ stage, s, preview, onExit, onRule, onYki }: { stage: BaseStage; s: BaseSession; preview: boolean; onExit: () => void; onRule?: (id: string) => void; onYki?: () => void }) {
  const r = baseResult(s), missed = baseMissed(stage, s), all = BASE_PARTS.every(p => r[p].holds), saver = useContext(WordSaverContext);
  const [added, setAdded] = useState<"no" | "busy" | "yes" | "failed">("no");
  const mine = new Set(saver?.words.map(w => w.fi)), words = missed.words.flatMap(k => { const w = baseWord(k); return w ? [w] : []; }), fresh = words.filter(w => !mine.has(w.fi));
  async function add() {
    if (!saver || added === "busy") return;
    setAdded("busy");
    try { for (const w of fresh) await saver.add({ fi: w.fi, uk: w.uk, sentence_fi: w.sentence_fi, mark: w.mark }); setAdded("yes"); } catch { setAdded("failed"); }
  }
  return <>
    <div className="feedback" role="status" data-testid="base-done">
      <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої. Через місяць можна перевірити ще раз, на інших завданнях."}</p>
      <ul className="plain-list">{BASE_PARTS.map(p => <li key={p}><strong>{PART_UK[p]}</strong>: {r[p].right} з {r[p].of} — {r[p].holds ? "тримається" : "ще хитається"}</li>)}</ul>
      <p>{all ? "Нові завдання цього щабля виходять без підказки. З такою основою можна йти далі." : "Повторюй те, що хитається. Підготовку до YKI можна починати й паралельно: тут нічого не замкнено."} Це невелика вибірка, а не оцінка рівня.</p>
    </div>
    {missed.rules.length > 0 && onRule && <><h2>Правила, до яких варто повернутися</h2>
      <ul className="choices">{missed.rules.slice(0, 6).map(id => <li key={id}><button type="button" className="choice" onClick={() => onRule(id)}><span><Uk text={ruleTitle(id)} /></span></button></li>)}</ul></>}
    {words.length > 0 && <><h2>Слова, які не вийшли</h2>
      <ul className="plain-list">{words.map(w => <li key={w.key}><span lang="fi">{w.fi}</span> — {w.uk}</li>)}</ul>
      {saver && fresh.length > 0 && added !== "yes" && <div className="actions"><button type="button" className="btn secondary" disabled={added === "busy"} onClick={() => void add()}>{added === "busy" ? "Додаю…" : `Додати до мого словника: ${fresh.length}`}</button></div>}
      {added === "yes" && <p className="feedback" role="status">Слова вже в «Моєму словнику». Там вони повертатимуться за розкладом.</p>}
      {added === "failed" && <p className="feedback error" role="alert">Не всі слова додано. Спробуй ще раз.</p>}</>}
    <div className="actions">
      {onYki && <button type="button" className={all ? "btn" : "btn secondary"} onClick={onYki}>До підготовки до YKI</button>}
      <button type="button" className={all && onYki ? "btn secondary" : "btn"} onClick={onExit}>До списку</button>
    </div>
  </>;
}

/* ---- the list ---- */

type Open = { what: "set"; set: SentenceSet; run: SentenceRun; mode: "save" | "again" } | { what: "base"; stage: BaseStage } | { what: "bases" };
/**
 * «Цілі речення»: between one form in a gap and the learner's own text. One main step on top (an unfinished session, a set
 * whose day has come, the next set whose rules were met), then the sets by level, then «Чи тримається основа» before the
 * preparation for the exam. Nothing is locked (packages/domain/src/wholeSentences.ts, baseCheck.ts).
 */
export function SentencesScreen({ repository, snapshot, onSaved, onHome, initialId, onRule, onYki }: Saving & { onHome: () => void; initialId?: string | null; onRule: (id?: string) => void; onYki?: () => void }) {
  const { state } = snapshot, today = localDate(), saving = { repository, snapshot, onSaved }, drafts = sentenceDrafts.read(), bases = baseDrafts.read();
  const start = (id: string): Open | null => {
    const stage = baseStages.find(b => b.id === id), set = sentenceSets.find(x => x.id === id);
    if (id === BASE_PAGE) return { what: "bases" };
    if (stage) return { what: "base", stage };
    if (!set) return null;
    const st = sentenceStatus(set, state, today);
    return { what: "set", set, run: st.state === "due" ? st.run : "train", mode: st.state === "new" || st.state === "due" ? "save" : "again" };
  };
  const [open, setOpen] = useState<Open | null>(() => initialId ? start(initialId) : null), [turn, setTurn] = useState(0);
  const go = (o: Open | null) => { setOpen(o); setTurn(n => n + 1); };
  useSubScreen(open ? `sentences:${open.what === "set" ? open.set.id : open.what === "base" ? open.stage.id : BASE_PAGE}` : "list", turn);
  const metIds = new Set(rules.filter(r => ruleMet(r, state)).map(r => r.id)), met = (id: string) => metIds.has(id);
  const next = nextSentenceSet(sentenceSets, state, met, today);
  if (open?.what === "base") return <BaseRun key={`${open.stage.id}:${turn}`} stage={open.stage} saving={saving} onExit={() => go({ what: "bases" })} onRule={onRule} onYki={onYki} />;
  if (open?.what === "set") {
    const other = next && next.id !== open.set.id ? next : null;
    return <SentenceSetRun key={`${open.set.id}:${turn}`} set={open.set} run={open.run} mode={open.mode} saving={saving} onExit={() => go(null)} onRule={onRule} onNext={other ? { label: "Наступний набір", go: () => go(start(other.id)) } : null} />;
  }
  const status = (x: SentenceSet) => sentenceStatus(x, state, today), begun = (x: SentenceSet) => { const st = status(x); return st.state !== "done" && st.state !== "waiting" && !!restoreSentences(drafts[x.id], x, st.run, state.cards[x.id]?.reviews ?? 0); };
  const paused = sentenceSets.find(begun), anyBegun = sentenceSets.some(x => status(x).state !== "new"), lead = paused ?? next ?? (anyBegun ? null : sentenceSets[0] ?? null), leadStatus = lead && status(lead);
  const lacking = lead && leadStatus?.state === "new" ? lead.rules.filter(r => !met(r)) : [];
  const note = (x: SentenceSet): string => {
    const st = status(x), n = x.rules.filter(met).length;
    if (begun(x)) return "не завершено, продовжиться з того самого місця";
    if (st.state === "new") return n === x.rules.length ? "новий набір, правила вже знайомі" : `новий набір, правил знайомо: ${n} з ${x.rules.length}`;
    if (st.state === "done") return "пройдено: нові речення вийшли";
    const what = st.run === "check" ? "вісім нових речень" : st.clean > 0 ? "ті самі речення, востаннє майже без помилок" : "ті самі речення ще раз";
    return st.state === "due" ? `сьогодні: ${what}` : `${whenUk(st.opens, today)}: ${what}`;
  };
  const openLevel = lead?.level ?? sentenceSets.find(x => status(x).state !== "done")?.level, levels = ruleLevels.filter(l => sentenceSets.some(x => x.level === l));
  const baseNote = (b: BaseStage): string => {
    const st = baseStatus(b, state, today);
    if (restoreBase(bases[b.id], b, state.cards[b.id]?.reviews ?? 0, baseWord)) return "не завершено, продовжиться з того самого місця";
    return st.state === "new" ? "ще не перевірено" : `${st.held ? "минулого разу все трималося" : "минулого разу щось хиталося"} · ${st.state === "open" ? "можна перевірити знову" : `варто повторити ${whenUk(st.opens, today)}`}`;
  };
  const row = (id: string, title: string, small: string) => <li key={id}><button type="button" className="choice" data-opens={`sentences:${id}`} onClick={() => go(start(id))}><span>{title}</span><small>{small}</small></button></li>;
  if (open?.what === "bases") return (
    <section className="panel" data-accent="grammar" aria-labelledby="bases-title">
      <Eyebrow accent="grammar">Вивчення фінської · перед підготовкою до YKI</Eyebrow>
      <h1 id="bases-title">Чи тримається основа</h1>
      <p>Вісім нових речень, п'ять слів і п'ять слів на слух, усе без підказки. Відповіді — після останнього завдання. Побачиш, що вже виходить, а до яких правил і слів повернутися.</p>
      <TrustNote many of={baseStages}>Це не оцінка рівня. Нічого не замикається: підготовку до YKI можна починати коли завгодно.</TrustNote>
      <ul className="choices">{baseStages.map(b => row(b.id, b.title_uk, baseNote(b)))}</ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={() => go(null)}>До цілих речень</button></div>
    </section>
  );
  return (
    <section className="panel" data-accent="grammar" aria-labelledby="sentence-list-title">
      <Eyebrow accent="grammar">Вивчення фінської · правила в дії</Eyebrow>
      <h1 id="sentence-list-title">Цілі речення</h1>
      <p>Бачиш українське речення — кажеш і пишеш фінське, повністю й з пам'яті. Набір повертається кілька днів, поки двічі поспіль не вийде майже без помилок. Через два тижні — нові речення на ті самі правила.</p>
      {lead ? (
        <div className="path-lead" data-testid="sentences-lead">
          <p>{paused ? "Не завершено" : leadStatus?.state === "due" ? "На сьогодні" : anyBegun ? "Наступний набір" : "Почни звідси"}: <strong>{lead.title_uk}</strong><br /><span className="muted">{lead.can_uk}</span></p>
          {lacking.length > 0 && <p>У цьому наборі ще не пройдено в «Граматиці крок за кроком»: <Uk text={ruleTitle(lacking[0]!)} />{lacking.length > 1 && ` і ще ${lacking.length - 1}`}. <button type="button" className="link-btn" onClick={() => onRule(lacking[0])}>Спершу до правила</button></p>}
          <div className="actions"><button type="button" className="btn" onClick={() => go(start(lead.id))}>{paused ? "Продовжити" : leadStatus?.state === "due" && leadStatus.run === "check" ? "До нових речень" : leadStatus?.state === "due" ? "Ще раз ці речення" : `Почати: ${countUk(SENTENCE_TRAIN, SENTENCES)}`}</button></div>
        </div>
      ) : <div className="path-lead" data-testid="sentences-lead"><p>На сьогодні все. Новий набір з'явиться тут, коли пройдеш його правила в «Граматиці крок за кроком», або обери будь-який зі списку.</p>
        <div className="actions"><button type="button" className="btn secondary" onClick={() => onRule()}>До граматики</button></div></div>}
      <TrustNote many of={sentenceSets}>Застосунок порівнює твоє речення зі своїм. Якщо твоє теж правильне, зарахуй його сам(а).</TrustNote>
      {levels.map((l: RuleLevel) => { const of = sentenceSets.filter(x => x.level === l); return (
        <details key={l} className="part-rest" open={l === openLevel} data-testid={`sentences-${l}`}>
          <summary><span>{l} · пройдено {of.filter(x => status(x).state === "done").length} з {of.length}<small>{of.map(x => x.title_uk).join(" · ")}</small></span></summary>
          <ul className="choices" aria-label={`Набори ${l}`}>{of.map(x => row(x.id, x.title_uk, note(x)))}</ul>
        </details>); })}
      {baseStages.length > 0 && <ul className="choices">{row(BASE_PAGE, "Чи тримається основа", "перед підготовкою до YKI: нові речення, слова й слова на слух без підказки")}</ul>}
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}
