import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceLink, completeLink, createLink, linkAt, linkDraft, linkLeft, linkOutcomes, linkPairs, linkResult, linkShown, localDate, lookAtLink, normalizeFinnish, restoreLinkDraft,
  type DiscoveryStatus, type LearnerState, type LinkAnswer, type LinkEvent, type LinkLook, type LinkMode, type LinkPair, type LinkResult, type LinkSession, type LinkSet } from "@hospodar/domain";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { linkDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { Highlighted, Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { startStep } from "../ui/stepStart.ts";
import { AfterCheck, AgainNote } from "../ui/checkAgain.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** What the sentence would be compared by: capitals, stops and commas aside. */
const same = (a: string, b: string) => normalizeFinnish(a.replace(/[.,?!…]/g, " ").replace(/\s+/g, " ")) === normalizeFinnish(b.replace(/[.,?!…]/g, " ").replace(/\s+/g, " "));
const bothOf = (p: LinkPair) => `${p.a_fi.replace("…", "")} ${p.b_fi}`;

/** The model text with the words that link its sentences marked. */
function Marked({ text, marks }: { text: string; marks: readonly string[] }) {
  const at = new RegExp(`(?<![\\p{L}])(${[...marks].sort((a, b) => b.length - a.length).join("|")})(?![\\p{L}])`, "gu");
  return <>{text.split(at).map((part, i) => i % 2 === 1 ? <mark key={i} className="discovery-target">{part}</mark> : <span key={i}>{part}</span>)}</>;
}
function Examples({ set }: { set: LinkSet }) {
  return (
    <ol className="discovery-examples" aria-label="Приклади">
      {set.examples.map(e => <li key={e.text_fi}><p lang="fi"><Highlighted text={e.text_fi} target={e.link_fi} /></p><p className="muted">{e.gloss_uk}</p></li>)}
    </ol>
  );
}
const Thoughts = ({ pair }: { pair: LinkPair }) => (
  <ul className="link-thoughts" lang="fi" data-testid="link-thoughts"><li>{pair.a_fi}</li><li>{pair.b_fi}</li></ul>
);
const Commas = ({ look }: { look: LinkLook }) => (look.missingComma ? <p data-testid="link-comma">Зв'язок на місці. Перед <span lang="fi">«{look.missingComma[0]}»</span> на письмі ставлять кому.</p> : null);

/** What can be told about a sentence before its key: what its link says, that there is none, or that the app cannot tell. */
function Cue({ pair, answer }: { pair: LinkPair; answer: string }) {
  const look = lookAtLink(pair, answer);
  return (
    <p data-testid="link-cue" data-verdict={look.verdict}>
      {look.verdict === "trap" ? <Uk text={look.trap!.why_uk} />
        : look.verdict === "other_link" ? <>Ти вибрав(ла) <span lang="fi">{look.link!.fi}</span>, це «{look.link!.uk}». Перечитай українське речення: чи такий там зв'язок?</>
        : look.verdict === "no_link" ? "Думки стоять поруч, а зв'язку між ними ще не видно. Подумай, як друга пов'язана з першою."
        : look.verdict === "words" ? look.dots ? <>Перевір крапки над літерами (<span lang="fi">a</span> чи <span lang="fi">ä</span>, <span lang="fi">o</span> чи <span lang="fi">ö</span>): <span lang="fi">{look.words!.join(", ")}</span>.</>
          : <>Цього немає в завданні: <span lang="fi">{look.words!.join(", ")}</span>. Перевір написання. Якщо так і задумано, порівняй своє речення з ключем.</>
        : "Застосунок знає не всі правильні речення, і саме такого в нього немає. Перечитай своє: порядок слів, закінчення. Тоді порівняй його з ключем."}
    </p>
  );
}
/** One pair with its key and the other good ways; the learner's own first sentence is named when it was another one. */
function Keyed({ pair, answer, bare }: { pair: LinkPair; answer?: LinkAnswer; bare?: boolean }) {
  const open = answer && (answer.verdict === "open" || answer.verdict === "words"), other = answer && !same(answer.answer, pair.answer_fi);
  return (
    <div className="input-answered">
      <p lang="fi" className="key-sentence"><Highlighted text={pair.answer_fi} target={linkShown(pair, pair.answer_fi)} /></p>
      <p>{pair.say_uk}</p>
      {other && <p>{answer.verdict === "match" ? "Твоє речення теж правильне" : "Твоя перша відповідь"}: <span lang="fi">{answer.answer}</span></p>}
      {open && <p>Такого речення в застосунку немає, тож він не каже, чи воно правильне. Порівняй сам(а): чи сказано те саме, чи збігаються форми.</p>}
      {answer?.verdict === "match" && <Commas look={lookAtLink(pair, answer.answer)} />}
      {!bare && pair.also_fi.length > 0 && <div className="link-also"><p>{pair.also_fi.length > 1 ? "Можна й так:" : "Або так:"}</p>
        <ul lang="fi">{pair.also_fi.map(a => <li key={a}><Highlighted text={a} target={linkShown(pair, a)} /></li>)}</ul></div>}
      <p className="muted"><Uk text={pair.why_uk} /></p>
    </div>
  );
}
const resultUk = (r: LinkResult) => `Збіглося з ключем з першої спроби: ${r.right} з ${r.of}.${r.open > 0 ? ` З решти ${countUk(r.open, ["речення", "речення", "речень"])} застосунок не оцінює: порівняй із ключем.` : ""}`;

/** A set between its runs: the rule, the sentences already met and the text; the pairs of the check only once they were answered. */
export function LinkReread({ set, status, state, onExit, exitLabel = "До списку" }: { set: LinkSet; status: DiscoveryStatus; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const o = linkOutcomes(set.id, state.attempts);
  const parts = [{ pairs: set.pairs, out: o.run, title: "Перший раз" }, ...(status.state === "done" ? [{ pairs: set.delayed_check.pairs, out: o.check, title: "Через тиждень" }] : [])];
  return (
    <section className="panel" aria-labelledby="link-read-title">
      <p className="eyebrow">Навчання · зв'язати думки</p>
      <h1 id="link-read-title" ref={heading} tabIndex={-1}>{set.title_uk}</h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Перевірка на нових реченнях — {whenUk(status.opens, localDate())}. Їх тут не показано.</p>}
      <p className="discovery-rule"><Uk text={set.rule_uk} /></p>
      <Examples set={set} />
      {parts.map(p => (
        <div key={p.title}>
          <h2>{p.title}</h2>
          {p.out && <p>{resultUk(p.out)}</p>}
          <ul className="skill-lines">{p.pairs.map(x => <li key={x.answer_fi}><Keyed pair={x} /></li>)}</ul>
        </div>
      ))}
      <h2>Зразок тексту</h2>
      <p lang="fi" className="reading-text"><Marked text={set.text.model_fi} marks={set.text.marks_fi} /></p>
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** What the field starts with: the own sentence in a repair, the choppy text of a first run, else nothing. */
const startOf = (s: LinkSession, set: LinkSet) => s.phase === "repair" ? s.answers[s.answers.length - 1]!.answer : s.phase === "text" && s.mode === "discover" ? set.text.rough_fi : "";

/** One run of a set. In `preview` (reviewer) nothing is persisted; a learner run is saved at its end. */
export function LinkRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: LinkSet; mode: LinkMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restoreLinkDraft(linkDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<LinkSession>(() => kept?.session ?? createLink(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<LinkEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const pairs = linkPairs(set, session.mode), check = session.mode === "check", { phase } = session;
  const asked = phase === "pair" || phase === "repair" || phase === "again", keyed = phase === "key" || phase === "again_key";
  const at = asked || keyed ? linkAt(session) : -1, pair = pairs[at], answer = session.answers[at];
  const left = linkLeft(session), result = linkResult(session);
  const unchanged = phase === "repair" && !!answer && same(input, answer.answer);
  useLayoutEffect(() => { startStep(heading.current); }, [phase, at]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = linkDraft(set, session.mode, reviews, events, input);
      if (d) linkDrafts.write(set.id, d); else linkDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  const act = (ev: LinkEvent) => {
    setError(null);
    try { const next = advanceLink(session, set, ev); setSession(next); setEvents(e => [...e, ev]); setInput(startOf(next, set)); }
    catch { setError(phase === "text" ? input.trim() ? "Спершу зміни текст: зв'яжи хоча б дві думки." : "Спершу напиши свій текст." : "Спершу напиши речення."); }
  };
  async function finish(ev: LinkEvent) {
    let done: LinkSession;
    try { done = advanceLink(session, set, ev); }
    catch { setError("Спершу напиши свій текст."); return; }
    if (!learner) { setSession(done); setInput(""); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeLink(snapshot.state, done, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(e => [...e, ev]); setInput(""); setSaveState("saved");
      try { linkDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твій текст лишається на цьому екрані. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (phase === "pair") act({ type: "SUBMIT_PAIR", answer: input });
    else if (phase === "repair") act(unchanged ? { type: "SKIP_REPAIR" } : { type: "SUBMIT_REPAIR", answer: input });
    else if (phase === "again") act({ type: "SUBMIT_AGAIN", answer: input });
    else if (phase === "text") { if (check) void finish({ type: "SUBMIT_TEXT", answer: input }); else act({ type: "SUBMIT_TEXT", answer: input }); }
  };
  const takeBoth = () => { setInput(bothOf(pair!)); field.current?.focus(); };
  const lastTry = phase === "again_key" ? session.again[session.again.length - 1]!.verdict : null;
  const repaired = !!answer?.repair && "verdict" in answer.repair ? answer.repair.verdict : null, open = answer?.verdict === "open" || answer?.verdict === "words";
  const title = { pair: `Пара ${at + 1} з ${pairs.length}`, repair: "Ще раз поглянь", key: answer?.verdict === "match" ? "Так" : repaired === "match" ? "Тепер так" : open ? "Порівняй" : "Одне з правильних речень",
    again: "Ще раз ця пара", again_key: lastTry === "match" ? "Тепер так" : "Одне з правильних речень", keys: "Що вийшло", text: check ? "Твій текст" : "Тепер цілий текст", compare: "Порівняй два тексти", done: "Готово" }[phase];
  const goOn = phase === "key" && session.answers.length < pairs.length ? `Далі: пара ${session.answers.length + 1} з ${pairs.length}` : left.length > 0 ? "Далі: ще раз те, що не вийшло" : "Далі: цілий текст";

  return (
    <section className="panel" aria-labelledby="link-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow">Навчання · {check ? "перевірка через тиждень" : set.title_uk}</p>
      <h1 id="link-title" ref={heading} tabIndex={-1}>{title}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; дані відповіді не змінюються.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {asked && pair && (
        <form onSubmit={submit} noValidate>
          {phase === "pair" && at === 0 && (check
            ? <p>Три нові пари. Ключі й правило побачиш після останньої.</p>
            : <><p>Дві короткі думки можна сказати одним реченням. Подивися, як вони пов'язані в прикладах.</p><Examples set={set} /><h2>Твоя черга</h2></>)}
          <p className="prompt">{pair.say_uk}</p>
          <Thoughts pair={pair} />
          {phase === "repair" && answer && <div className="feedback warn" role="status"><p>Твоя відповідь: <span lang="fi">{answer.answer}</span></p><Cue pair={pair} answer={answer.answer} />
            {at > 0 && <details className="why"><summary>Правило</summary><p className="discovery-rule"><Uk text={set.rule_uk} /></p></details>}</div>}
          <label className="field" htmlFor="link-answer">{phase === "repair" ? "Виправ своє речення" : "Скажи це фінською, зв'язавши обидві думки"}</label>
          <textarea ref={field} id="link-answer" key={`${phase}:${at}`} className="answer" lang="fi" rows={3} maxLength={240} autoComplete="off" spellCheck={false} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="link-answer" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn">{phase === "pair" && check ? "Далі" : phase !== "repair" ? "Перевірити" : unchanged ? "Порівняти з ключем" : "Перевірити ще раз"}</button>
            {phase !== "repair" && !input.trim() && <button type="button" className="btn secondary" onClick={takeBoth}>Узяти обидві думки в поле</button>}</div>
        </form>
      )}

      {keyed && pair && (
        <>
          <div className="feedback" role="status"><Keyed pair={pair} answer={answer} />
            {phase === "key" && repaired === "match" && <p>Самовиправлення вдалося. У підсумку рахується лише перша спроба.</p>}</div>
          {phase === "key" && at === 0 && <><h2>Правило</h2><p className="discovery-rule"><Uk text={set.rule_uk} /></p></>}
          <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>{goOn}</button></div>
        </>
      )}

      {phase === "keys" && (
        <>
          <div className="feedback" role="status"><p>{resultUk(result)}</p></div>
          <ul className="skill-lines">{pairs.map((p, i) => <li key={p.answer_fi}><Keyed pair={p} answer={session.answers[i]} />{session.answers[i]!.verdict === "trap" && <Cue pair={p} answer={session.answers[i]!.answer} />}</li>)}</ul>
          <h2>Правило</h2><p className="discovery-rule"><Uk text={set.rule_uk} /></p>
          <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: твій текст</button></div>
        </>
      )}

      {phase === "text" && (
        <form onSubmit={submit} noValidate>
          <p className="prompt"><Uk text={check ? set.delayed_check.own_prompt_uk : set.text.prompt_uk} /></p>
          <details className="why"><summary>Правило</summary><p className="discovery-rule"><Uk text={set.rule_uk} /></p></details>
          <label className="field" htmlFor="link-text">{check ? "Твій текст фінською (без зразка, не оцінюється автоматично)" : "Редагуй просто тут. Зразок побачиш після своєї версії"}</label>
          <textarea id="link-text" className="answer" lang="fi" rows={check ? 5 : 9} maxLength={1600} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="link-text" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{!check ? "Порівняти зі зразком" : saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
        </form>
      )}

      {phase === "compare" && (
        <>
          <h2>Твій текст</h2>
          <p lang="fi" className="own-answer-text" data-testid="link-own">{session.text?.answer}</p>
          <h2>Один зі зразків</h2>
          <p lang="fi" className="reading-text" data-testid="link-model"><Marked text={set.text.model_fi} marks={set.text.marks_fi} /></p>
          <h2>На що глянути</h2>
          <ul>{set.text.checks_uk.map(c => <li key={c}><Uk text={c} /></li>)}</ul>
          <p className="muted">Твій текст може зв'язувати думки інакше. Застосунок його не оцінює.</p>
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="button" className="btn" disabled={saveState === "saving"} onClick={() => void finish({ type: "FINISH" })}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
        </>
      )}

      {phase === "done" && <OwnTextLook id="link-own-look" texts={[session.text?.answer ?? ""]} />}
      {phase === "done" && (
        <div className="feedback" role="status" data-testid="link-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>{resultUk(result)}</p>
          {check && <><p>Твій текст:</p><p lang="fi" className="own-answer-text">{session.text?.answer}</p></>}
          {learner && !check && savedDue && <p>Перевірка — {whenUk(savedDue, localDate())}: три нові пари, без правила до останньої відповіді.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." />}
          <div className="actions">
            {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний набір</button>}
            <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
          </div>
        </div>
      )}
    </section>
  );
}
