import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { advanceParts, buildSlip, completeParts, createParts, localDate, partsAt, partsDraft, partsHalf, partsOutcomes, partsResult, restorePartsDraft,
  type BuildAnswer, type DiscoveryStatus, type LearnerState, type PartsAnswer, type PartsBuild, type PartsEvent, type PartsMode, type PartsResult, type PartsSession, type PartsSet, type PartsWord, type WordPart } from "@hospodar/domain";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { partsDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { whenUk } from "../ui/formatUk.ts";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { KeepWord } from "../ui/WordGlosses.tsx";
import { Highlighted, Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { startStep } from "../ui/stepStart.ts";
import { AfterCheck, AgainNote } from "../ui/checkAgain.tsx";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** Understanding and building are two results, said apart (E03-G02: never one score). */
export const partsUk = (r: PartsResult) => `Зрозуміло одразу: ${r.words.right} з ${r.words.of}. Утворено одразу: ${r.build.right} з ${r.build.of}.`;

/** The parts of a word as ruled rows: Finnish, then what it means. */
const Parts = ({ parts }: { parts: readonly WordPart[] }) => (
  <ul className="word-parts" aria-label="Частини слова" data-testid="word-parts">{parts.map(p => <li key={p.fi}><span lang="fi">{p.fi}</span><span>{p.uk}</span></li>)}</ul>
);
const Rule = ({ set }: { set: PartsSet }) => <p className="discovery-rule"><Uk text={set.rule_uk} /></p>;

/** The word as it is asked about: a word that only opens its sentence is no name, so it loses the capital letter. */
const asked = (w: PartsWord) => w.word_fi[0]!.toLocaleLowerCase("fi") + w.word_fi.slice(1);

/** A word with its key: the sentence, the meaning there, the parts and why; one tap keeps it in «Мій словник». */
function Met({ word, answer }: { word: PartsWord; answer?: PartsAnswer }) {
  return (
    <div className="input-answered">
      <p lang="fi" className="key-sentence"><Highlighted text={word.text_fi} target={word.word_fi} /></p>
      <p><strong lang="fi">{word.base_fi}</strong> — {word.options_uk[word.correct_index]}</p>
      {answer && !answer.correct && <p>Твоя перша відповідь: {word.options_uk[answer.index]}.</p>}
      <Parts parts={word.parts} />
      <p className="muted"><Uk text={word.why_uk} /></p>
      <KeepWord gloss={{ term_fi: word.word_fi, gloss_uk: word.options_uk[word.correct_index]!, base_uk: `${word.base_fi} — ${word.options_uk[word.correct_index]}` }} sentence={word.text_fi} />
    </div>
  );
}
/** A built word in its sentence, with the other right forms and the learner's own first try. */
function Built({ item, answer }: { item: PartsBuild; answer?: BuildAnswer }) {
  const [before = "", after = ""] = item.prompt_fi.split("___");
  return (
    <div className="input-answered">
      <p lang="fi" className="key-sentence">{before}<mark className="discovery-target">{item.answer_fi}</mark>{after}</p>
      <p>{item.translation_uk}</p>
      {answer && !answer.correct && <p>Твоя перша відповідь: <span lang="fi">{answer.answer}</span></p>}
      {item.accepted_alternatives_fi.length > 0 && <p>Правильно й так: <span lang="fi">{item.accepted_alternatives_fi.join(", ")}</span></p>}
      <p className="muted"><Uk text={item.why_uk} /></p>
    </div>
  );
}
/** What the letters themselves show about a missed word; the answer is never in it. */
function Slip({ item, answer, cue }: { item: PartsBuild; answer: string; cue: string }) {
  const slip = buildSlip(item, answer);
  return <p data-testid="build-slip" data-slip={slip ?? "none"}>{slip === "apart" ? "Літери ті самі, але це одне слово: пишеться разом."
    : slip === "hyphen" ? "Літери ті самі. Перевір дефіс на стику: він потрібен, коли там дві однакові голосні."
    : slip === "dots" ? "Майже: перевір крапки над ä та ö."
    : slip === "order" ? "Частини ті самі, але порядок інший: останньою стоїть та, що каже, що це."
    : <>{slip === "two" ? "Тут потрібне одне слово. " : "Ще не те слово. "}<Uk text={cue} /></>}</p>;
}

/** A set between its runs: the rule and the words met; the words of the check only once it was answered. */
export function PartsReread({ set, status, state, onExit, exitLabel = "До списку" }: { set: PartsSet; status: DiscoveryStatus; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const o = partsOutcomes(set.id, state.attempts);
  const halves = [{ half: partsHalf(set, "discover"), out: o.run, title: "Перший раз" }, ...(status.state === "done" ? [{ half: partsHalf(set, "check"), out: o.check, title: "Через тиждень" }] : [])];
  return (
    <section className="panel" aria-labelledby="parts-read-title">
      <p className="eyebrow">Навчання · з чого складене слово</p>
      <h1 id="parts-read-title" ref={heading} tabIndex={-1}><Uk text={set.title_uk} /></h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Перевірка на нових словах — {whenUk(status.opens, localDate())}. Їх тут не показано.</p>}
      <Rule set={set} />
      {halves.map(h => (
        <div key={h.title}>
          <h2>{h.title}</h2>
          {h.out && <p>{partsUk(h.out)}</p>}
          <ul className="skill-lines">{h.half.words.map(w => <li key={w.text_fi}><Met word={w} /></li>)}{h.half.build.map(b => <li key={b.prompt_fi}><Built item={b} /></li>)}</ul>
        </div>
      ))}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** One run of a set. In `preview` (reviewer) nothing is persisted; a learner run is saved at its end. */
export function WordPartsRun({ set, mode, preview, onExit, exitLabel = "До списку", saving }: { set: PartsSet; mode: PartsMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[set.id]?.reviews ?? 0;
  const [kept] = useState(() => (learner ? restorePartsDraft(partsDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<PartsSession>(() => kept?.session ?? createParts(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<PartsEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { phase } = session, half = partsHalf(set, session.mode), check = session.mode === "check", at = partsAt(session);
  const onWord = phase === "word" || phase === "retry" || phase === "word_key", onBuild = phase === "build" || phase === "repair" || phase === "build_key";
  const word = onWord ? half.words[at] : undefined, met = onWord ? session.words[at] : undefined;
  const build = onBuild ? half.build[at] : undefined, built = onBuild ? session.build[at] : undefined;
  useLayoutEffect(() => { startStep(heading.current); }, [phase, at]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = partsDraft(set, session.mode, reviews, events, input);
      if (d) partsDrafts.write(set.id, d); else partsDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  const act = (ev: PartsEvent) => {
    setError(null);
    try { setSession(advanceParts(session, set, ev)); setEvents(e => [...e, ev]); setInput(""); }
    catch { setError("Спершу напиши слово."); }
  };
  async function finish() {
    const ev: PartsEvent = { type: "SUBMIT_OWN", answer: input };
    let done: PartsSession;
    try { done = advanceParts(session, set, ev); }
    catch { setError("Спершу напиши свій текст."); return; }
    if (!learner) { setSession(done); setInput(""); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeParts(snapshot.state, done, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(e => [...e, ev]); setInput(""); setSaveState("saved");
      try { partsDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твій текст залишився в полі. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (phase === "build") act({ type: "SUBMIT_BUILD", answer: input });
    else if (phase === "repair") act(input.trim() ? { type: "SUBMIT_REPAIR", answer: input } : { type: "SKIP_REPAIR" });
    else if (phase === "own") void finish();
  };
  const result = partsResult(session), repaired = built?.repair && "correct" in built.repair ? built.repair.correct : null;
  const title = { word: `Слово ${at + 1} з ${half.words.length}`, retry: "Глянь на частини", word_key: met?.correct ? "Так, саме це" : met?.again?.correct ? "Тепер так" : "Тут інше значення",
    build: `Утвори слово ${at + 1} з ${half.build.length}`, repair: "Ще одна спроба", build_key: built?.correct ? "Так, це воно" : repaired ? "Тепер так" : "Ось це слово", keys: "Що вийшло", own: "Твій текст", done: "Готово" }[phase];

  return (
    <section className="panel" aria-labelledby="parts-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Навчання · {check ? "перевірка через тиждень" : <Uk text={set.title_uk} />}</span></p>
      <h1 id="parts-title" ref={heading} tabIndex={-1}>{title}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; дані відповіді не змінено.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {(phase === "word" || phase === "retry") && word && (
        <>
          {phase === "word" && at === 0 && <p>{check ? "Нові слова. Спершу всі твої відповіді, ключі й правило — після них." : "Слово може бути незнайоме. Спробуй зрозуміти його з речення і з того, з чого воно складене."}</p>}
          <p className="prompt" lang="fi"><Highlighted text={word.text_fi} target={word.word_fi} /></p>
          {phase === "retry" && met && (
            <div className="feedback warn" role="status">
              <p>Не «{word.options_uk[met.index]}». Ось із чого складене це слово:</p>
              <Parts parts={word.parts} />
              <p><Uk text={set.cue_uk} /></p>
            </div>
          )}
          <fieldset className="choices-set">
            <legend>{phase === "retry" ? "Обери ще раз. " : ""}Що тут означає <span lang="fi">«{asked(word)}»</span>?</legend>
            {word.options_uk.map((o, i) => phase === "retry" && i === met?.index ? null : (
              <button key={o} type="button" className="choice" onClick={() => act({ type: phase === "retry" ? "CHOOSE_AGAIN" : "CHOOSE", index: i })}>{o}</button>
            ))}
          </fieldset>
          {phase === "word" && <p className="muted">Відповідь не можна буде змінити.</p>}
        </>
      )}

      {phase === "word_key" && word && (
        <>
          <div className="feedback" role="status"><Met word={word} answer={met} /></div>
          {at === 1 && <><h2>Правило</h2><Rule set={set} /></>}
          <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>{session.words.length < half.words.length ? "Далі: нове слово" : "Далі: утворити слова"}</button></div>
        </>
      )}

      {(phase === "build" || phase === "repair") && build && (
        <form onSubmit={submit} noValidate>
          {phase === "build" && at === 0 && <p>Тепер навпаки: зі знайомих частин утвори слово.</p>}
          <p>Потрібне слово: <strong>{build.say_uk}</strong></p>
          <Parts parts={build.from} />
          <p className="prompt" lang="fi">{build.prompt_fi}</p>
          {phase === "repair" && built && <div className="feedback warn" role="status"><p>Твоя відповідь: <span lang="fi">{built.answer}</span></p><Slip item={build} answer={built.answer} cue={set.build_cue_uk} /></div>}
          {!check && <details className="why"><summary>Правило</summary><Rule set={set} /></details>}
          <label className="field" htmlFor="parts-build">{phase === "repair" ? "Спробуй ще раз (необов'язково)" : "Напиши це фінською одним словом"}</label>
          <input id="parts-build" key={`${phase}:${at}`} className="answer" lang="fi" maxLength={60} autoComplete="off" autoCapitalize="none" spellCheck={false} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="parts-build" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn">{phase === "build" ? check ? "Далі" : "Перевірити" : input.trim() ? "Перевірити ще раз" : "Показати слово"}</button></div>
        </form>
      )}

      {phase === "build_key" && build && (
        <>
          <div className="feedback" role="status"><Built item={build} answer={built} />{repaired && <p>Самовиправлення вдалося. У підсумку рахується лише перша спроба.</p>}</div>
          <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>{session.build.length < half.build.length ? "Далі: нове слово" : "Далі: твій текст"}</button></div>
        </>
      )}

      {phase === "keys" && (
        <>
          <div className="feedback" role="status"><p>{partsUk(result)}</p></div>
          <ul className="skill-lines">{half.words.map((w, i) => <li key={w.text_fi}><Met word={w} answer={session.words[i]} /></li>)}{half.build.map((b, i) => <li key={b.prompt_fi}><Built item={b} answer={session.build[i]} /></li>)}</ul>
          <h2>Правило</h2><Rule set={set} />
          <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: твій текст</button></div>
        </>
      )}

      {phase === "own" && (
        <form onSubmit={submit} noValidate>
          <p className="prompt"><Uk text={half.own_prompt_uk} /></p>
          <label className="field" htmlFor="parts-own">Твій текст фінською (без зразка, не оцінюється автоматично)</label>
          <textarea id="parts-own" className="answer" lang="fi" rows={4} maxLength={1600} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="parts-own" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
        </form>
      )}

      {phase === "done" && <OwnTextLook id="parts-own-look" texts={[session.own?.answer ?? ""]} />}
      {phase === "done" && (
        <div className="feedback" role="status" data-testid="parts-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>{partsUk(result)}</p>
          <p>Твій текст:</p><p lang="fi" className="own-answer-text">{session.own?.answer}</p>
          {learner && !check && savedDue && <p>Перевірка — {whenUk(savedDue, localDate())}: нові слова, без частин і правила до останньої відповіді.</p>}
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
