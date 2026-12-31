import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { PLACE_CARDS, advanceStem, choosesForm, completeStem, createStem, isGovernment, isPlace, localDate, normalizeFinnish, placeCards, restoreStemDraft, samePlace, stemAt, stemDraft, stemLeft, stemOtherForm, stemOutcomes, stemPart, stemResult, stemSlip, stemTwin,
  type DiscoveryStatus, type LearnerState, type PlaceChoice, type StemAnswer, type StemEvent, type StemMode, type StemSession, type StemSet, type StemWord } from "@hospodar/domain";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { stemDrafts } from "../storage/practiceDrafts.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import { PlaceBuilder, PlaceFigure, PlaceWords, relationFi } from "../ui/PlaceBuilder.tsx";
import { Highlighted, Uk } from "./DiscoveryScreen.tsx";
import type { R08Saving } from "./R08MissionScreen.tsx";
import { startStep } from "../ui/stepStart.ts";
import { AfterCheck, AgainNote } from "../ui/checkAgain.tsx";
import { wordSetNow } from "../content/stemForms.ts";

const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** What the pair starts from: the dictionary form (kauppa → kaupassa), in a government set the verb and its question (pitää mistä? → kahvista). */
const fromOf = (w: { lemma_fi: string; verb_fi?: string; governs_fi?: string }) => (w.verb_fi && w.governs_fi ? `${w.verb_fi} ${w.governs_fi}` : w.lemma_fi);
/** Place sets: the two decisions behind a word's key, or behind one of its other forms. */
const placeOf = (w: Partial<PlaceChoice> | undefined): PlaceChoice | null => (w?.relation && w.series ? { relation: w.relation, series: w.series } : null);
/** An object that keeps its dictionary form (Ota avain!) has nothing to point an arrow at. */
const Pair = ({ from, to }: { from: string; to: string }) => <span lang="fi" className="stem-pair">{from === to ? to : `${from} → ${to}`}</span>;

function Examples({ set }: { set: StemSet }) {
  return (
    <ol className="discovery-examples" aria-label="Приклади">
      {set.examples.map(e => {
        const at = e.text_fi.toLocaleLowerCase("fi-FI").indexOf(e.form_fi.toLocaleLowerCase("fi-FI"));
        return (
          <li key={e.form_fi}><p lang="fi"><Highlighted text={e.text_fi} target={e.text_fi.slice(at, at + e.form_fi.length)} /></p>
            <p className="muted"><Pair from={fromOf(e)} to={e.form_fi} /> · {e.gloss_uk}</p></li>
        );
      })}
    </ol>
  );
}
/** One word with its key: the sentence, the pair and what changed. `answer`: the learner's own first form, named when it was another one. */
function Keyed({ word, answer, picture }: { word: StemWord; answer?: StemAnswer; picture?: boolean }) {
  const [before = "", after = ""] = word.prompt_fi.split("___"), place = placeOf(word);
  return (
    <div className="input-answered">
      <p lang="fi" className="key-sentence">{before}<mark className="discovery-target">{word.answer_fi}</mark>{after}</p>
      <p>{word.translation_uk}</p>
      {answer && !answer.correct && <p>Твоя перша відповідь: <span lang="fi">{answer.answer}</span>.</p>}
      {answer?.correct && normalizeFinnish(answer.answer) !== normalizeFinnish(word.answer_fi) && <p>Твоя форма <span lang="fi">{answer.answer.trim()}</span> теж правильна.</p>}
      {answer?.place && !samePlace(answer.place, word) && <p>На схемі ти обрав(ла) інше: <PlaceWords place={answer.place} />.</p>}
      {place && picture && <PlaceFigure id="place-key" place={place}><span lang="fi">{word.verb_fi}</span> → <PlaceWords place={place} /></PlaceFigure>}
      <p className="muted"><Pair from={fromOf(word)} to={word.answer_fi} /> · <Uk text={word.why_uk} /></p>
    </div>
  );
}
/**
 * A place form that says something else: what it says, in the picture and in words, and which of the two decisions still
 * holds. The key itself is not named.
 */
function PlaceSlip({ set, word, answer }: { set: StemSet; word: StemWord; answer: string }) {
  const said = placeOf(stemOtherForm(word, answer))!, question = said.relation === word.relation;
  return (
    <div data-testid="stem-slip" data-slip="case">
      <PlaceFigure id="place-said" place={said}>Твоя форма каже: <PlaceWords place={said} />.</PlaceFigure>
      <p>{question ? <>Питання <span lang="fi">{relationFi(said.relation)}</span> правильне. <Uk text={set.cue_uk ?? ""} /></>
        : <>{said.series === word.series && "Тип місця правильний. "}Подумай, про що питає <span lang="fi">{word.verb_fi}</span>: уже там, звідти чи туди?</>}</p>
    </div>
  );
}
/** What can be told about a wrong form without giving the key away. */
function Slip({ set, word, answer }: { set: StemSet; word: StemWord; answer: string }) {
  const slip = stemSlip(word, answer, set.part), ending = `-${word.ending_fi}`;
  const same = normalizeFinnish(word.stem_fi) === normalizeFinnish(word.lemma_fi);
  const label = slip === "case" ? stemOtherForm(word, answer)!.case_uk : "", other = /^(форма|партитив|множина|словникова)/.test(label) ? label : `форма «${label}»`;
  if (slip === "case" && isPlace(set)) return <PlaceSlip set={set} word={word} answer={answer} />;
  const cue = isPlace(set) ? "Спершу питання дієслова, потім тип місця." : set.cue_uk ?? "", asked = set.part === "object" || isPlace(set) ? cue : `Потрібна така: ${word.ask_uk}.`;     // an object set asks its question again, never says the reason
  const text = stemTwin(set, word, answer) ? `Речення правильне, але каже інше: ти обираєш ${other.replace("форма", "форму").replace("множина", "множину")}. ${cue}`
    : slip === "case" && set.part === "object" ? `Слово правильне, але це ${other}. ${cue}`
    : slip === "case" ? `Слово правильне, але це ${other}. Після ${word.verb_fi} потрібна інша форма.`
    : slip === "spoken" ? "Так кажуть у розмові. У листі чи офіційному тексті потрібна інша форма."
    : slip === "dots" ? "Літери правильні, але крапки над ä чи ö змінюють слово."
    : slip === "lemma" ? set.part === "object" || isPlace(set) ? `Це словникова форма. ${cue}` : `Це словникова форма. Тут потрібна інша: ${word.ask_uk}.`
    : slip === "glued" ? `Закінчення ${ending} правильне, але перед ним саме слово теж змінюється.`
    : slip === "stem" ? same ? `Закінчення ${ending} правильне. Перевір те, що перед ним: чи справді це слово змінюється?` : `Закінчення ${ending} правильне. Інакшим має бути те, що перед ним.`
    : slip === "ending" ? `Початок правильний: ${word.stem_fi}-. Подивися на закінчення${set.part === "object" || isPlace(set) ? `. ${cue}` : `: ${word.ask_uk}.`}`
    : `Ще не та форма. ${asked}`;
  return <p data-testid="stem-slip" data-slip={slip}><Uk text={text} /></p>;
}

const kindUk = (set: StemSet) => ({ government: "дієслово й відмінок", object: "форма додатка", place: "форма місця", nominal: "основа слова", verb: "основа слова" })[set.part];

/** A set between its runs: the examples, the rule and the words already met; the words of the check only once it was answered. */
export function StemReread({ set, status, state, onExit, exitLabel = "До списку" }: { set: StemSet; status: DiscoveryStatus; state: LearnerState; onExit: () => void; exitLabel?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const o = stemOutcomes(set.id, state.attempts);
  const parts = [{ words: set.words, out: o.run, title: "Перший раз" }, ...(status.state === "done" ? [{ words: set.delayed_check.words, out: o.check, title: "Через тиждень" }] : [])];
  return (
    <section className="panel" aria-labelledby="stem-read-title">
      <p className="eyebrow">Навчання · {kindUk(set)}</p>
      <h1 id="stem-read-title" ref={heading} tabIndex={-1}><Uk text={set.title_uk} /></h1>
      <AgainNote status={status} />
      {status.state === "waiting" && !status.again && <p className="feedback" role="status">Перевірка на нових {choosesForm(set) ? "реченнях" : "словах"} — {whenUk(status.opens, localDate())}. Їх тут не показано.</p>}
      <p className="discovery-rule"><Uk text={set.rule_uk} /></p>
      <Examples set={set} />
      {parts.map(p => (
        <div key={p.title}>
          <h2>{p.title}</h2>
          {p.out && <p>Правильно з першої спроби: {p.out.right} з {p.out.of}.</p>}
          <ul className="skill-lines">{p.words.map((w, i) => <li key={i}><Keyed word={w} /></li>)}</ul>
        </div>
      ))}
      <div className="actions"><button type="button" className="btn" onClick={onExit}>{exitLabel}</button></div>
    </section>
  );
}

/** One run of a set (finnish-morph-contrast). In `preview` (reviewer) nothing is persisted; a learner run is saved at its end. */
export function StemRun({ set: whole, mode, preview, onExit, exitLabel = "До списку", saving }: { set: StemSet; mode: StemMode; preview: boolean; onExit: () => void; exitLabel?: string; saving?: R08Saving }) {
  const learner = !preview && !!saving;
  const reviews = saving?.snapshot.state.cards[whole.id]?.reviews ?? 0;
  // Fixed for the whole run: saving changes the record this is read from.
  const [set] = useState(() => (learner ? wordSetNow(whole, saving!.snapshot.state) : whole));
  const [kept] = useState(() => (learner ? restoreStemDraft(stemDrafts.read()[set.id], set, saving!.snapshot.state) : null));
  const [session, setSession] = useState<StemSession>(() => kept?.session ?? createStem(set, mode, { reviewerPreview: preview }));
  const [events, setEvents] = useState<StemEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [place, setPlace] = useState<Partial<PlaceChoice>>({});
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedDue, setSavedDue] = useState<string | null>(null);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { words, transfer_prompt_uk, places: back } = stemPart(set, session.mode);
  // A government set never lists its verbs while words are still to come: the list would answer them.
  const gov = isGovernment(set), object = set.part === "object", places = isPlace(set);
  const check = session.mode === "check", { phase } = session;
  const asked = phase === "word" || phase === "repair" || phase === "again", keyed = phase === "key" || phase === "again_key";
  const at = asked || keyed ? stemAt(session) : -1, word = words[at], answer = session.answers[at];
  const left = stemLeft(session), result = stemResult(session, set), cards = phase === "word" && placeCards(set, session.mode, at);
  useLayoutEffect(() => { startStep(heading.current); }, [phase, at]);
  useEffect(() => {
    if (!learner || saveState === "saved") return;
    try {
      const d = stemDraft(set, session.mode, reviews, events, input);
      if (d) stemDrafts.write(set.id, d); else stemDrafts.clear(set.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  const act = (ev: StemEvent) => {
    setError(null);
    try { setSession(advanceStem(session, set, ev)); setEvents(e => [...e, ev]); setInput(""); setPlace({}); }
    catch { setError(ev.type === "SUBMIT_EXPLAIN" ? "Спершу поясни своїми словами." : cards && !(place.relation && place.series) ? "Спершу обери питання й тип місця." : "Спершу впиши форму."); }
  };
  async function finish() {
    const ev: StemEvent = { type: "SUBMIT_TRANSFER", answer: input };
    let done: StemSession;
    try { done = advanceStem(session, set, ev); }
    catch { setError("Спершу напиши свій текст."); return; }
    if (!learner) { setSession(done); setInput(""); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    const { repository, snapshot, onSaved } = saving!;
    try {
      const next = completeStem(snapshot.state, done, set);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSavedDue(verified.state.cards[set.id]?.due ?? null);
      onSaved(verified); setSession(done); setEvents(e => [...e, ev]); setInput(""); setSaveState("saved");
      try { stemDrafts.clear(set.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твій текст залишився в полі. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (phase === "word") act({ type: "SUBMIT_WORD", answer: input, ...(cards && place.relation && place.series ? { place: { relation: place.relation, series: place.series } } : {}) });
    else if (phase === "explain") act({ type: "SUBMIT_EXPLAIN", answer: input });
    else if (phase === "repair") act(input.trim() ? { type: "SUBMIT_REPAIR", answer: input } : { type: "SKIP_REPAIR" });
    else if (phase === "again") act({ type: "SUBMIT_AGAIN", answer: input });
    else if (phase === "transfer") void finish();
  };
  const lastTry = phase === "again_key" ? session.again[session.again.length - 1]!.correct : null;
  const repaired = !!answer?.repair && "correct" in answer.repair && answer.repair.correct;
  const title = { word: `Слово ${at + 1} з ${words.length}`, repair: "Ще одна спроба", key: answer?.correct ? "Так" : repaired ? "Тепер так" : "Правильна форма",
    again: "Ще раз це слово", again_key: lastTry ? "Тепер так" : "Правильна форма", keys: "Що вийшло", explain: "Поясни сам(а)", transfer: "Твій текст", done: "Готово" }[phase];
  const goOn = phase === "key" && session.answers.length < words.length ? `Далі: слово ${session.answers.length + 1} з ${words.length}`
    : left.length > 0 ? "Далі: ще раз те, що не вийшло" : places ? "Далі: поясни сам(а)" : "Далі: твій текст";

  return (
    <section className="panel" aria-labelledby="stem-title">
      {preview && <p className="reviewer-banner" role="note">Перегляд для рецензента. Відповіді не зберігаються.</p>}
      <p className="eyebrow"><span>Навчання · {check ? "перевірка через тиждень" : <Uk text={set.title_uk} />}</span></p>
      <h1 id="stem-title" ref={heading} tabIndex={-1}>{title}</h1>
      {learner && kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; дані відповіді не змінюються.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}

      {asked && word && (
        <form onSubmit={submit} noValidate>
          {phase === "word" && at === 0 && (check
            ? <p data-testid="stem-start">{back ? `Лише те, що минулого разу не вийшло${back.length > 1 ? `: ${countUk(back.length, ["речення", "речення", "речень"])}` : ""}.` : gov ? "Ті самі шість дієслів у нових реченнях." : set.both_forms ? "Два нові речення, кожне двічі. Обидві форми правильні: обирай за перекладом." : object || places ? "Чотири нові речення." : "Чотири нові слова."} {back?.length === 1 ? "Спершу твоя відповідь, потім ключ і правило." : "Спершу всі твої відповіді, ключі й правило — у кінці."}</p>
            : <><p>{gov ? "Кожне дієслово ставить своє запитання, і відмінок залежить від нього. Подивися на три приклади, а далі буде шість інших дієслів."
              : set.both_forms ? "Кожне речення тут трапиться двічі, і граматично правильні обидві форми. Яку написати, каже переклад. Порівняй приклади, а далі вирішуй сам(а)."
              : places ? "Форма місця – це два рішення: про що питає дієслово й де це відбувається – усередині чи на поверхні. Подивися на приклади, а далі склади схему сам(а)."
              : object ? "Форму додатка вирішує те, що сказано в реченні. Порівняй три приклади, а далі вирішуй сам(а)." : "Подивися, що стається зі словом перед закінченням."}</p><Examples set={set} /><h2>Твоя черга</h2></>)}
          {places && !check && phase === "word" && at === PLACE_CARDS && <p>Далі без карток: обидва рішення – у думці.</p>}
          <p>{word.translation_uk}</p>
          <p className="prompt" lang="fi">{word.prompt_fi}</p>
          {cards && <PlaceBuilder key={at} verb={word.verb_fi!} lemma={word.lemma_fi} value={place} onChange={setPlace} />}
          {phase === "repair" && answer && (
            <div className="feedback warn" role="status">
              <p>Твоя відповідь: <span lang="fi">{answer.answer}</span>.</p>
              <Slip set={set} word={word} answer={answer.answer} />
              <details className="why"><summary>Приклади{at > 0 && !gov && !places && " й правило"}</summary><Examples set={set} />{at > 0 && !gov && !places && <p className="discovery-rule"><Uk text={set.rule_uk} /></p>}</details>
            </div>
          )}
          <label className="field" htmlFor="stem-form">{cards && "3. "}Впиши форму слова <span lang="fi">«{word.lemma_fi}»</span> ({word.meaning_uk}){object || places ? set.both_forms ? ", яка скаже саме це" : ", яка потрібна в цьому реченні" : <>: <Uk text={word.ask_uk} /></>}{phase === "repair" && " (необов'язково, не оцінюється)"}</label>
          <input id="stem-form" key={`${phase}:${at}`} className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={60} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="stem-form" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn">{phase === "word" && check ? "Далі" : phase !== "repair" ? "Перевірити" : input.trim() ? "Перевірити ще раз" : "Показати правильну форму"}</button></div>
        </form>
      )}

      {keyed && word && (
        <>
          <div className="feedback" role="status"><Keyed word={word} answer={answer} picture />
            {phase === "key" && repaired && <p>Самовиправлення вдалося. У підсумку рахується лише перша спроба.</p>}</div>
          {phase === "key" && at === 0 && !gov && !places && <><h2>Правило</h2><p className="discovery-rule"><Uk text={set.rule_uk} /></p></>}
          <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>{goOn}</button></div>
        </>
      )}

      {phase === "keys" && (
        <>
          <div className="feedback" role="status"><p><strong>Правильно з першої спроби:</strong> {result.right} з {result.of}.</p></div>
          <ul className="skill-lines">{words.map((w, i) => <li key={i}><Keyed word={w} answer={session.answers[i]} /></li>)}</ul>
          <h2>Правило</h2><p className="discovery-rule"><Uk text={set.rule_uk} /></p>
          <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: твій текст</button></div>
        </>
      )}

      {phase === "explain" && set.explain && (
        <form onSubmit={submit} noValidate>
          <p className="prompt"><Uk text={set.explain.prompt_uk} /></p>
          <label className="field" htmlFor="stem-explain">Твоє пояснення (одне-два речення, українською чи фінською, не оцінюється)</label>
          <textarea id="stem-explain" className="answer" rows={3} maxLength={1600} value={input} onChange={e => setInput(e.target.value)} />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn">Порівняти зі зразком</button></div>
        </form>
      )}

      {phase === "transfer" && (
        <form onSubmit={submit} noValidate>
          {session.explain && set.explain && <>
            <div className="feedback" role="status" data-testid="stem-explained">
              <p><strong>Твоє пояснення:</strong> {session.explain}</p>
              <p><strong>Зразок:</strong> <Uk text={set.explain.model_uk} /></p>
            </div>
            <h2>Правило</h2><p className="discovery-rule"><Uk text={set.rule_uk} /></p>
            <h2>Тепер твоє речення</h2>
          </>}
          <p className="prompt"><Uk text={transfer_prompt_uk} /></p>
          <p className="muted">{gov ? "Дієслова" : "Слова"} набору: <span lang="fi">{[...new Set(words.map(w => (places ? w.lemma_fi : w.verb_fi ?? w.lemma_fi)))].join(", ")}</span></p>
          {gov && <details className="why"><summary>Який відмінок після кожного</summary><p className="discovery-rule"><Uk text={set.rule_uk} /></p></details>}
          <label className="field" htmlFor="stem-transfer">Твій текст фінською (без зразка, не оцінюється автоматично)</label>
          <textarea id="stem-transfer" className="answer" lang="fi" rows={4} maxLength={1600} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="stem-transfer" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
        </form>
      )}

      {phase === "done" && <OwnTextLook id="stem-own" texts={[session.transfer?.answer ?? ""]} />}
      {phase === "done" && (
        <div className="feedback" role="status" data-testid="stem-done">
          <p>{preview ? "Перегляд завершено. Нічого не збережено." : "Збережено на цьому пристрої."}</p>
          <p>Правильно з першої спроби: {result.right} з {result.of}.{(result.cardsOf ?? 0) > 0 && ` Схему складено правильно: ${result.cards} з ${result.cardsOf}.`}{(result.case ?? 0) > 0 && ` Слово правильне, а ${object || places ? "форма інша" : "відмінок інший"}: ${result.case}.`}{result.stem > 0 && ` Закінчення правильне, а основа ще ні: ${result.stem}.`} Твій текст — без автоматичної оцінки.</p>
          <p>Твій текст: <span lang="fi">{session.transfer?.answer}</span></p>
          {gov && !check && <p className="discovery-rule"><Uk text={set.rule_uk} /></p>}
          {learner && !check && savedDue && <p>Перевірка — {whenUk(savedDue, localDate())}: {gov ? "ті самі дієслова в нових реченнях" : set.both_forms ? "два нові речення, кожне двічі" : object || places ? "чотири нові речення" : "чотири нові слова"}, правило після них.</p>}
          {learner && check && <AfterCheck id={set.id} state={saving?.snapshot.state} done="Цей набір завершено." only />}
          <div className="actions">
            {learner && saving!.onNext && <button type="button" className="btn" onClick={saving!.onNext}>Наступний набір</button>}
            <button type="button" className={learner && saving!.onNext ? "btn secondary" : "btn"} onClick={onExit}>{exitLabel}</button>
          </div>
        </div>
      )}
    </section>
  );
}
