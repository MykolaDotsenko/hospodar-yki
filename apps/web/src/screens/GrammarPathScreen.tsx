import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { advancePath, checkIsNew, checkRefs, completePath, createPath, keysAtEnd, lessonRefs, localDate, mixDue, nearRefs, nextRule, normalizeFinnish, pathAt, pathDraft, pathLeft, pathMissed, pathResult, probeId, probeRefs, refItem,
  restorePathDraft, ruleMet, ruleOutcomes, ruleProbe, ruleSlip, ruleStatus, warmUpRefs, RULE_CHECK_STEADY, WARM_UP, WARM_UP_ID, type CheckRun, type GrammarRule, type LearnerState, type NearSet, type PathAnswer, type PathEvent, type PathKind, type PathSession, type RuleItem, type RuleLevel, type RuleRef } from "@hospodar/domain";
import { nearBank, nearSets, pathBank, ruleLevels, rules } from "../content/grammarPath.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { pathDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { ScrollRegion } from "../ui/ScrollRegion.tsx";
import { startStep } from "../ui/stepStart.ts";
import { TrustNote } from "../ui/TrustNote.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { Highlighted, Uk } from "./DiscoveryScreen.tsx";

type Snap = { state: LearnerState; revision: number };
export interface PathSaving { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void }
type Target = { view: string; id: string; title: string };
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
const RULES = ["правило", "правила", "правил"] as const, SENTENCES = ["речення", "речення", "речень"] as const;
const ownTask = (r: GrammarRule, kind: PathKind) => kind === "check" ? { ask: r.own_later_uk, model: r.model_later_fi } : { ask: r.own_uk, model: r.model_fi };

/* ---- the rule as it is read ---- */

function Examples({ rule }: { rule: GrammarRule }) {
  return (
    <ol className="discovery-examples" aria-label="Приклади">
      {rule.examples.map(e => <li key={e.fi}><p lang="fi"><Highlighted text={e.fi} target={e.mark_fi} /></p><p className="muted">{e.uk}</p></li>)}
    </ol>
  );
}
function RuleTable({ rule }: { rule: GrammarRule }) {
  return (
    <ScrollRegion className="table-scroll" label="Таблиця правила">
      <table className="yki-map-table rule-table">
        <thead><tr>{rule.table.head_uk.map((h, i) => <th key={i} scope="col"><Uk text={h} /></th>)}</tr></thead>
        <tbody>{rule.table.rows.map((r, i) => <tr key={i}>{r.map((c, k) => k === 0 ? <th key={k} scope="row"><Uk text={c} /></th> : <td key={k}><Uk text={c} /></td>)}</tr>)}</tbody>
      </table>
    </ScrollRegion>
  );
}
/** The rule in short paragraphs, its table, how Ukrainian does it and where it goes wrong. */
export function RuleText({ rule, examples = false }: { rule: GrammarRule; examples?: boolean }) {
  return (
    <div data-testid="rule-text">
      {rule.rule_uk.map((p, i) => <p key={i}><Uk text={p} /></p>)}
      <RuleTable rule={rule} />
      {examples && <Examples rule={rule} />}
      <p><strong>Порівняй з українською.</strong> <Uk text={rule.contrast_uk} /></p>
      <p><strong>Де легко помилитися.</strong> <Uk text={rule.trap_uk} /></p>
    </div>
  );
}
/** The rule a sentence belongs to, to read beside it: a rule of the path, or the short one of a near set. */
function RuleOf({ id }: { id: string }) {
  const rule = pathBank.get(id), near = nearSets.find(s => s.id === id);
  return rule ? <RuleText rule={rule} /> : near ? <p><Uk text={near.rule_uk} /></p> : null;
}
/** One sentence with its key; the learner's own first answer when it was another one. */
function Keyed({ item, answer, of }: { item: RuleItem; answer?: PathAnswer; of?: string }) {
  const [before = "", after = ""] = item.prompt_fi.split("___"), slip = answer && !answer.correct ? ruleSlip(item, answer.answer) : null;
  return (
    <div className="input-answered">
      <p lang="fi" className="key-sentence">{before}<mark className="discovery-target">{item.answer_fi}</mark>{after}</p>
      <p>{item.uk}</p>
      {answer && !answer.correct && <p>Твоя перша відповідь: <span lang="fi">{answer.answer}</span>.{slip?.kind === "listed" && <> <Uk text={slip.note!} /></>}</p>}
      {answer?.correct && normalizeFinnish(answer.answer) !== normalizeFinnish(item.answer_fi) && <p>Твій варіант <span lang="fi">{answer.answer.trim()}</span> теж правильний.</p>}
      <p className="muted"><Uk text={item.why_uk} /></p>
      {of && <p className="muted">Правило: <Uk text={of} /></p>}
    </div>
  );
}
const slipUk = (item: RuleItem, answer: string): string => {
  const s = ruleSlip(item, answer);
  return s?.kind === "listed" ? s.note! : s?.kind === "dots" ? "Літери правильні, але крапки над ä чи ö змінюють слово."
    : s?.kind === "lemma" ? "Це словникова форма. У цьому реченні слово змінюється." : "Ще не те. Подивися, хто діє, коли і яке слово вимагає цієї форми.";
};

/** A rule between its runs, or read again when it is done. The sentences of a check that is still to come are never here. */
function RuleReread({ rule, state, onExit, exitLabel, related, onTask, onAgain }: { rule: GrammarRule; state: LearnerState; onExit: () => void; exitLabel: string; related: Target[]; onTask?: (t: Target) => void; onAgain: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const st = ruleStatus(rule, state), o = ruleOutcomes(rule.id, state.attempts);
  const lines = [["Перший раз", o.run], [st.state === "done" ? "Через тиждень" : "Перевірка", o.d7], ["Через місяць", o.d30], ["Востаннє", o.again]] as const, fresh = st.state === "waiting" && checkIsNew(rule, st.run, state.cards[rule.id]?.reviews);
  return (
    <section className="panel" aria-labelledby="rule-read-title">
      <Eyebrow accent="grammar">Граматика крок за кроком · {rule.level}</Eyebrow>
      <h1 id="rule-read-title" ref={heading} tabIndex={-1}><Uk text={rule.title_uk} /></h1>
      {st.state === "waiting" && <p className="feedback" role="status">П'ять {fresh ? "нових речень" : "речень"} на це правило — {whenUk(st.opens, localDate())}. Їх тут не показано.</p>}
      <RuleText rule={rule} examples />
      {lines.some(([, v]) => v) && <ul className="skill-lines">{lines.map(([name, v]) => v && <li key={name}>{name}: {v.right} з {v.of} з першої спроби</li>)}</ul>}
      <Related items={related} onTask={onTask} />
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button>
        <button type="button" className="btn secondary" onClick={onAgain}>Пройти вправи ще раз</button></div>
    </section>
  );
}
function Related({ items, onTask }: { items: Target[]; onTask?: (t: Target) => void }) {
  return items.length > 0 && onTask ? <>
    <h2>Ще на це правило</h2>
    <ul className="choices">{items.map(t => <li key={t.id}><button type="button" className="choice" onClick={() => onTask(t)}><span><Uk text={t.title} /></span></button></li>)}</ul></> : null;
}

/* ---- one run ---- */

type Run = { id: string; kind: PathKind; refs: RuleRef[]; title: string };
/** A done rule walked once more: practice that is not saved, so it moves no schedule. */
type Mode = "save" | "again" | "preview";

export function PathRun({ run, mode = "save", saving, onExit, exitLabel = "До списку", onNext, onRule, related = [], onTask }: {
  run: Run; mode?: Mode; saving?: PathSaving; onExit: () => void; exitLabel?: string; onNext?: { label: string; go: () => void } | null; onRule?: (id: string) => void; related?: Target[]; onTask?: (t: Target) => void;
}) {
  const bank = run.kind === "near" ? nearBank : pathBank, keep = mode === "save" && !!saving, reviews = saving?.snapshot.state.cards[run.id]?.reviews ?? 0;
  const [before] = useState(() => saving?.snapshot.state ?? null);
  const [kept] = useState(() => (keep ? restorePathDraft(pathDrafts.read()[run.id], run.id, run.kind, reviews, bank) : null));
  const [session, setSession] = useState<PathSession>(() => kept?.session ?? createPath(run.id, run.kind, run.refs, bank));
  const [events, setEvents] = useState<PathEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const busy = useRef(false), heading = useRef<HTMLHeadingElement>(null);
  const { phase, kind, refs, answers } = session, rule = pathBank.get(run.id);
  const at = ["item", "repair", "key", "again", "again_key"].includes(phase) ? pathAt(session) : -1;
  const ref = refs[at], item = ref ? refItem(ref, bank) : null, answer = answers[at], step = `${phase}:${at}:${session.again.length}`;
  const asked = phase === "item" || phase === "repair" || phase === "again", late = keysAtEnd(kind);
  useLayoutEffect(() => { startStep(heading.current); }, [step]);
  useEffect(() => {
    if (!keep || saveState === "saved") return;
    try {
      const d = pathDraft(session, reviews, events, input);
      if (d) pathDrafts.write(run.id, d); else if (session.phase !== "done") pathDrafts.clear(run.id);
      setDraftError(false);
    } catch { setDraftError(true); }
  }, [events, input]);

  async function act(ev: PathEvent) {
    if (busy.current) return;
    setError(null);
    let next: PathSession;
    try { next = advancePath(session, bank, ev); }
    catch { setError(ev.type === "GUESS" ? "Спершу обери один варіант." : ev.type === "OWN" ? "Спершу напиши своє речення." : item?.kind === "choose" ? "Спершу обери один варіант." : "Спершу впиши форму."); return; }
    if (next.phase === "done" && keep) {
      busy.current = true; setSaveState("saving");
      const { repository, snapshot, onSaved } = saving!;
      try {
        const state = completePath(snapshot.state, next), committed = await repository.commit(state, snapshot.revision), verified = await repository.read();
        if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(state)) throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
        setSaveState("saved"); onSaved(verified);
        try { pathDrafts.clear(run.id); } catch { /* saved; a draft from before this record is refused on restore */ }
      } catch (err) {
        setSaveState("idle"); setError(`Не збережено (${code(err)}). Твої відповіді залишилися тут. ${writeFailureAdvice(err)}`);
        return;
      } finally { busy.current = false; }
    }
    setSession(next); setEvents(e => [...e, ev]); setInput("");
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (phase === "guess") void act({ type: "GUESS", option: input === "" ? -1 : Number(input) });
    else if (phase === "item") void act({ type: "ANSWER", answer: input });
    else if (phase === "repair") void act(input.trim() ? { type: "REPAIR", answer: input } : { type: "SKIP_REPAIR" });
    else if (phase === "again") void act({ type: "AGAIN", answer: input });
    else if (phase === "own") void act({ type: "OWN", answer: input });
  };
  const repaired = !!answer?.repair && answer.repair !== "skipped" && answer.repair.correct;
  const lastAgain = session.again[session.again.length - 1], good = phase === "again_key" ? !!lastAgain?.correct : !!answer?.correct || repaired;
  const result = pathResult(session), left = pathLeft(session).length;
  const title = { guess: "Що тут спільного?", rule: "Правило", item: `Речення ${at + 1} з ${refs.length}`, repair: "Ще одна спроба", key: answer?.correct ? "Так" : repaired ? "Тепер так" : "Правильна відповідь",
    again: "Ще раз це речення", again_key: good ? "Тепер так" : "Правильна відповідь", keys: "Що вийшло", own: "Твоє речення", done: "Готово" }[phase];
  const goOn = phase === "key" && answers.length < refs.length ? "Наступне речення" : left > 0 ? "Ще раз те, що не вийшло" : kind === "learn" ? "До власного речення" : "Завершити";
  const saveNote = saveState === "saving" ? "Зберігаю…" : null, own = rule && ownTask(rule, kind), firstText = kind === "later" ? before?.attempts.find(a => a.taskId === run.id && a.grammarTag.startsWith("gs run"))?.transferText : null;
  const notYet = pathMissed(session).filter(id => id !== run.id);
  const eyebrow = kind === "learn" ? null : kind === "check" ? "перевірка через тиждень" : kind === "later" ? "перевірка через місяць" : kind === "again" ? "ще раз без правила" : null;
  const saveError = error && <p className="feedback error" role="alert">{error}</p>;

  return (
    <section className="panel" data-accent="grammar" aria-labelledby="path-title">
      {mode === "preview" && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Граматика · <Uk text={run.title} />{eyebrow && ` · ${eyebrow}`}</span></p>
      <h1 id="path-title" ref={heading} tabIndex={-1}>{title}</h1>
      {kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершену вправу відновлено: продовжуй з того самого місця.</p>}
      {draftError && <p className="feedback warn" role="alert">Браузер не зберіг незавершену вправу: після перезавантаження вона почнеться заново.</p>}
      {mode === "again" && phase === "guess" && <p className="muted">Це додаткове тренування: розклад перевірок не зміниться.</p>}

      {phase === "guess" && rule && (
        <form onSubmit={submit} noValidate>
          <Examples rule={rule} />
          <fieldset className="choices-set"><legend><Uk text={rule.guess.ask_uk} /></legend>
            {rule.guess.options_uk.map((o, i) => <label key={o} className="radio"><input type="radio" name="path-guess" value={i} checked={input === String(i)} onChange={() => setInput(String(i))} /> <span><Uk text={o} /></span></label>)}</fieldset>
          {saveError}
          <div className="actions"><button type="submit" className="btn">Перевірити здогад</button></div>
        </form>
      )}
      {phase === "rule" && rule && <>
        <div className="feedback" role="status"><p><strong>{session.guess === rule.guess.answer ? "Здогад правильний." : "Насправді інакше."}</strong> <Uk text={rule.guess.why_uk} /></p></div>
        <RuleText rule={rule} />
        <div className="actions"><button type="button" className="btn" onClick={() => void act({ type: "CONTINUE" })}>До вправ</button></div>
      </>}

      {asked && item && (
        <form onSubmit={submit} noValidate>
          {phase === "item" && at === 0 && late && <p>{countUk(refs.length, SENTENCES)} без правила. Відповіді покажемо після останнього.</p>}
          {phase === "item" && at === 0 && kind === "near" && <p>{countUk(refs.length, SENTENCES)} на те саме: спершу обери, потім впиши.</p>}
          {phase === "item" && at === 0 && kind === "mix" && <p>Правила йдуть упереміш: спершу зрозумій, яке з них тут потрібне.</p>}
          <p>{item.uk}</p>
          <p className="prompt" lang="fi">{item.prompt_fi}</p>
          {phase === "repair" && answer && (
            <div className="feedback warn" role="status">
              <p>Твоя відповідь: <span lang="fi">{answer.answer}</span>.</p>
              <p data-testid="path-slip"><Uk text={slipUk(item, answer.answer)} /></p>
              <details className="why"><summary>Правило</summary><RuleOf id={ref!.rule} /></details>
            </div>
          )}
          {item.kind === "choose" ? (
            <fieldset className="choices-set"><legend>{kind === "near" ? "Що тут потрібне?" : "Яка форма тут потрібна?"}</legend>
              {item.options_fi!.filter(o => phase !== "repair" || normalizeFinnish(o) !== normalizeFinnish(answer?.answer)).map(o => <label key={o} className="radio"><input type="radio" name="path-choice" value={o} checked={input === o} onChange={() => setInput(o)} /> <span lang="fi">{o}</span></label>)}
            </fieldset>
          ) : <>
            <label className="field" htmlFor="path-form">Впиши потрібну форму: <span lang="fi">{item.word_fi}</span></label>
            <input id="path-form" key={step} className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={80} value={input} onChange={e => setInput(e.target.value)} />
            <FinnishLetters target="path-form" />
          </>}
          {saveError}
          <div className="actions"><button type="submit" className="btn">{phase === "item" && late ? "Далі" : phase !== "repair" ? "Перевірити" : input.trim() ? "Перевірити ще раз" : "Показати відповідь"}</button></div>
        </form>
      )}

      {(phase === "key" || phase === "again_key") && item && <>
        <div className="feedback" role="status"><Keyed item={item} answer={phase === "key" ? answer : undefined} of={ref!.rule !== run.id ? pathBank.get(ref!.rule)!.title_uk : undefined} /></div>
        {saveError}
        <div className="actions"><button type="button" className="btn" disabled={!!saveNote} onClick={() => void act({ type: "CONTINUE" })}>{saveNote ?? goOn}</button></div>
      </>}

      {phase === "keys" && <>
        <div className="feedback" role="status"><p>Правильно з першої спроби: <strong>{result.right} з {result.of}</strong>.</p></div>
        <ol className="skill-lines">{refs.map((r, i) => <li key={i}><Keyed item={refItem(r, bank)} answer={answers[i]} of={kind === "probe" ? pathBank.get(r.rule)!.title_uk : undefined} /></li>)}</ol>
        {rule && result.right < result.of && <><h2>Правило</h2><RuleText rule={rule} /></>}
        {saveError}
        <div className="actions"><button type="button" className="btn" disabled={!!saveNote} onClick={() => void act({ type: "CONTINUE" })}>{saveNote ?? (kind === "probe" ? "Зберегти й побачити, з чого почати" : kind === "again" ? "Завершити" : "До власного речення")}</button></div>
      </>}

      {phase === "own" && own && (
        <form onSubmit={submit} noValidate>
          <p className="prompt"><Uk text={own.ask} /></p>
          <details className="why"><summary>Правило</summary><RuleText rule={rule!} /></details>
          <label className="field" htmlFor="path-own">Твій текст фінською (не оцінюється автоматично)</label>
          <textarea id="path-own" className="answer" lang="fi" rows={4} maxLength={1600} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="path-own" />
          {saveError}
          <div className="actions"><button type="submit" className="btn" disabled={!!saveNote}>{saveNote ?? "Завершити"}</button></div>
        </form>
      )}

      {phase === "done" && <Done {...{ session, rule: rule ?? null, mode, saving, own, firstText, onExit, exitLabel, onNext, onRule, related, onTask, notYet }} />}
    </section>
  );
}

function Done({ session: s, rule, mode, saving, own, firstText, onExit, exitLabel, onNext, onRule, related, onTask, notYet }: {
  session: PathSession; rule: GrammarRule | null; mode: Mode; saving?: PathSaving; own?: { model: string } | undefined; firstText?: string | null; onExit: () => void; exitLabel: string;
  onNext?: { label: string; go: () => void } | null; onRule?: (id: string) => void; related: Target[]; onTask?: (t: Target) => void; notYet: string[];
}) {
  const r = pathResult(s), st = rule && saving && mode === "save" ? ruleStatus(rule, saving.snapshot.state) : null;
  const probe = s.kind === "probe", start = probe ? notYet[0] : undefined;
  let next: ReactNode = null;
  if (start) next = <p>Почни з правила «<Uk text={pathBank.get(start)!.title_uk} />»: тут форма ще не вийшла. Решту теж можна пройти в будь-якому порядку.</p>;
  else if (probe) next = <p>Усі форми вийшли з першого разу. Одне речення ще не доводить, що правило засвоєно, тож ці правила траплятимуться «Впереміш».</p>;
  else if (st?.state === "waiting") next = <p>{s.kind === "learn" ? "П'ять нових речень на це правило" : r.right >= RULE_CHECK_STEADY ? "Тримається. Ще одна перевірка" : "Поки не тримається, тож правило повернеться"} — {whenUk(st.opens, localDate())}.</p>;
  else if (st?.state === "done") next = <p>Через місяць правило тримається. Далі воно траплятиметься «Впереміш».</p>;
  return <>
    <div className="feedback" role="status" data-testid="path-done">
      <p>{mode === "save" ? "Збережено на цьому пристрої. " : mode === "preview" ? "Перегляд завершено. Нічого не збережено. " : ""}Правильно з першої спроби: <strong>{r.right} з {r.of}</strong>.{r.mixedOf > 0 && ` Попередні правила впереміш: ${r.mixed} з ${r.mixedOf}.`}</p>
      {next}
    </div>
    {s.own && own && <>
      <OwnTextLook id="path-own" texts={[s.own]} />
      <h2>Порівняй</h2>
      <p>Твій текст: <span lang="fi">{s.own}</span></p>
      <p>Можна сказати й так: <span lang="fi">{own.model}</span></p>
      {firstText && <p>Місяць тому ти писав(ла): <span lang="fi">{firstText}</span></p>}
    </>}
    {!start && notYet.length > 0 && onRule && <>
      <h2>Ще раз прочитати правило</h2>
      <ul className="choices">{notYet.map(id => <li key={id}><button type="button" className="choice" onClick={() => onRule(id)}><span><Uk text={pathBank.get(id)!.title_uk} /></span></button></li>)}</ul></>}
    <Related items={related} onTask={onTask} />
    <div className="actions">
      {start && onRule ? <button type="button" className="btn" onClick={() => onRule(start)}>До цього правила</button> : onNext && <button type="button" className="btn" onClick={onNext.go}>{onNext.label}</button>}
      <button type="button" className={(start && onRule) || onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
    </div>
  </>;
}

/* ---- the path ---- */

const LEVEL_NOTE: Record<RuleLevel, string> = {
  "A1.3": "Хто діє, що є, де і чого немає", "A2.1": "Учора, багато, треба й можна", "A2.2": "Цілий вислів в одній формі, досвід, умова",
  B1: "Множина в усіх формах, пасив, описати й пояснити", "B1+": "Коротші речення письмової мови", "B2.1": "Стисло, як у статті чи листі до установи",
};
const nearRun = (s: NearSet): Run => ({ id: s.id, kind: "near", refs: nearRefs(s), title: s.title_uk });
type Open = { what: "run"; run: Run; mode: Mode } | { what: "read"; rule: GrammarRule };

/**
 * «Граматика крок за кроком»: one ordered path of rules from A1.3 to B2.1. One main step on top (an unfinished run, a check
 * that is open, the next rule), «Впереміш» when two rules are known, then the levels. Nothing is locked. A rule: examples →
 * own guess → rule with the Ukrainian contrast → ten sentences and three from earlier rules → own sentences; new sentences
 * after 7 and 30 days (packages/domain/src/grammarPath.ts).
 */
export function GrammarPathScreen({ repository, snapshot, onSaved, onHome, initialId, back, relatedOf, onTask }: {
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void; initialId?: string | null; back?: { label: string; go: () => void };
  relatedOf?: (rule: GrammarRule) => Target[]; onTask?: (t: Target) => void;
}) {
  const { state } = snapshot, today = localDate(), stored = pathDrafts.read(), saving = { repository, snapshot, onSaved };
  const draftOf = (id: string, kind: PathKind) => restorePathDraft(stored[id], id, kind, state.cards[id]?.reviews ?? 0, kind === "near" ? nearBank : pathBank);
  const runOf = (id: string): Run | null => {
    if (id === WARM_UP_ID) { const refs = draftOf(id, "mix")?.draft.refs ?? warmUpRefs(rules, state, today); return refs.length ? { id, kind: "mix", refs, title: "впереміш" } : null; }
    const level = ruleLevels.find(l => probeId(l) === id);
    if (level) return { id, kind: "probe", refs: probeRefs(level, rules), title: `що вже знаєш, ${level}` };
    const near = nearSets.find(s => s.id === id);
    if (near) return nearRun(near);
    const rule = pathBank.get(id), st = rule && ruleStatus(rule, state, today);
    if (!rule || !st || st.state === "waiting" || st.state === "done") return null;
    const kind: PathKind = st.state === "new" ? "learn" : st.run;
    return { id, kind, refs: draftOf(id, kind)?.draft.refs ?? (kind === "learn" ? lessonRefs(rule, rules, state) : checkRefs(rule, kind as CheckRun, state.cards[id]?.reviews)), title: rule.title_uk };
  };
  const start = (id: string): Open | null => { const run = runOf(id), rule = pathBank.get(id); return run ? { what: "run", run, mode: "save" } : rule ? { what: "read", rule } : null; };
  const [open, setOpen] = useState<Open | null>(() => (initialId ? start(initialId) : null));
  const [turn, setTurn] = useState(0);
  const go = (o: Open | null) => { setOpen(o); setTurn(n => n + 1); };
  const key = open ? open.what === "run" ? `path:${open.run.id}` : `path:${open.rule.id}:read` : "list";
  useSubScreen(open?.what === "read" ? `path:${open.rule.id}` : key, turn);
  const related = (r: GrammarRule | undefined) => (r && relatedOf ? relatedOf(r) : []);

  const unfinished = new Set(Object.keys(stored).filter(id => { const run = runOf(id); return run && draftOf(id, run.kind); }));
  const next = nextRule(rules, state, today), nextOpen = next && runOf(next.id) ? next : null, mixToday = mixDue(rules, state, today).length, met = rules.filter(r => ruleMet(r, state)).length;
  if (open?.what === "run") {
    const { run } = open, other = nextOpen && nextOpen.id !== run.id ? nextOpen : null;
    return <PathRun key={`${run.id}:${turn}`} run={run} mode={open.mode} saving={saving} onExit={back?.go ?? (() => go(null))} exitLabel={back?.label} related={run.kind === "mix" || run.kind === "probe" || run.kind === "near" ? [] : related(pathBank.get(run.id))} onTask={back ? undefined : onTask}
      onRule={back ? undefined : id => go(start(id))} onNext={back ? null : other ? { label: "Наступне правило", go: () => go(start(other.id)) } : null} />;
  }
  if (open?.what === "read") {
    const { rule } = open;
    return <RuleReread rule={rule} state={state} onExit={back?.go ?? (() => go(null))} exitLabel={back?.label ?? "До списку"} related={related(rule)} onTask={back ? undefined : onTask}
      onAgain={() => go({ what: "run", mode: "again", run: { id: rule.id, kind: "learn", refs: lessonRefs(rule, [rule], state), title: rule.title_uk } })} />;
  }
  const paused = [...unfinished].sort((a, b) => stored[b]!.savedAt.localeCompare(stored[a]!.savedAt))[0], lead = paused ?? nextOpen?.id ?? null;
  const leadRule = lead ? pathBank.get(lead) : undefined, leadStatus = leadRule && ruleStatus(leadRule, state, today);
  const note = (r: GrammarRule): string => {
    const st = ruleStatus(r, state, today), o = ruleOutcomes(r.id, state.attempts), last = o.again ?? o.d30 ?? o.d7 ?? o.run, tally = last ? ` · востаннє ${last.right} з ${last.of}` : "";
    if (unfinished.has(r.id)) return "не завершено, продовжиться з того самого місця";
    if (st.state === "new") { const p = ruleProbe(r, state); return p === "right" ? "у короткій перевірці вийшло" : p === "wrong" ? "у короткій перевірці ще не вийшло" : "ще не пройдено"; }
    if (st.state === "due") return `перевірка сьогодні: п'ять ${checkIsNew(r, st.run, state.cards[r.id]?.reviews) ? "нових речень" : "речень"}`;
    return st.state === "waiting" ? `перевірка ${whenUk(st.opens, today)}${tally}` : `пройдено${tally}`;
  };
  const openLevel = leadRule?.level ?? next?.level ?? ruleLevels[0];
  const studied = (l: RuleLevel) => rules.filter(r => r.level === l && ruleStatus(r, state, today).state !== "new").length;
  return (
    <section className="panel grammar-path" data-accent="grammar" aria-labelledby="path-list-title">
      <Eyebrow accent="grammar">Вивчення фінської · граматика</Eyebrow>
      <h1 id="path-list-title">Граматика крок за кроком</h1>
      <p>{countUk(rules.length, RULES)} від A1.3 до B2.1, одне за одним. Спершу твій здогад із прикладів, потім правило, вправи й власне речення. Далі нові речення на те саме: через тиждень, через місяць і доти, доки правило не втримається.</p>
      {lead && (
        <div className="path-lead" data-testid="path-lead">
          <p>{paused ? "Не завершено" : leadStatus?.state === "due" ? "Перевірка сьогодні" : met === 0 ? "Почни звідси" : "Наступне правило"}: <strong><Uk text={leadRule?.title_uk ?? (lead === WARM_UP_ID ? "Впереміш" : nearSets.find(s => s.id === lead)?.title_uk ?? "Що вже знаєш")} /></strong>{leadRule && <><br /><span className="muted">Після нього ти зможеш {leadRule.can_uk[0]!.toLocaleLowerCase("uk")}<Uk text={leadRule.can_uk.slice(1)} /></span></>}</p>
          <div className="actions"><button type="button" className="btn" onClick={() => go(start(lead))}>{paused ? "Продовжити" : leadStatus?.state === "due" ? "Почати перевірку" : "Почати"}</button></div>
        </div>
      )}
      {met >= 2 && <ul className="choices"><li><button type="button" className="choice" data-testid="path-mix" data-opens={`path:${WARM_UP_ID}`} onClick={() => go(start(WARM_UP_ID))}>
        <span>Впереміш{mixToday > 0 ? " · є що повторити сьогодні" : ""}</span><small>{countUk(WARM_UP, SENTENCES)} на знайомі правила: схожі стоять поруч, і форму треба обрати</small></button></li></ul>}
      <TrustNote many of={rules}>Власні речення не оцінюються автоматично.</TrustNote>
      {ruleLevels.map(l => { const of = rules.filter(r => r.level === l); return (
        <details key={l} className="part-rest" open={l === openLevel} data-testid={`path-${l}`}>
          <summary><span>{l} · пройдено {studied(l)} з {of.length}<small>{LEVEL_NOTE[l]}</small></span></summary>
          <ul className="choices" aria-label={`Правила ${l}`}>
            <li><button type="button" className="choice" data-opens={`path:${probeId(l)}`} onClick={() => go(start(probeId(l)))}>
              <span>Що вже знаєш?</span><small>По одному реченню на кожне правило рівня. Покаже, з чого почати; це не оцінка</small></button></li>
            {of.map(r => <li key={r.id}><button type="button" className="choice" data-opens={`path:${r.id}`} onClick={() => go(start(r.id))}><span><Uk text={r.title_uk} /></span><small>{note(r)}</small></button></li>)}
          </ul>
        </details>); })}
      <div className="actions"><button type="button" className="btn secondary" onClick={back?.go ?? onHome}>{back?.label ?? "На головну"}</button></div>
    </section>
  );
}
