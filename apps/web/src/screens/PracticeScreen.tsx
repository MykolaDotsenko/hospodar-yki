import { useEffect, useRef, useState, type FormEvent } from "react";
import { addDiagnostic, glossMarks, localDate, markedWord, myPhrases, myWords, argumentMapPlan, readArgumentMap, ARGUMENT_MAP_SLOTS, ARGUMENT_NODE_MAX_CHARS, type ArgumentMap, fluencyEvidence, fluencySecondsLeft, FLUENCY_ROUNDS_SECONDS, type FluencyFeel, completePractice, hasOwnCue, practiceSeenBefore, spacedOutcome, type SpacedOutcome, practiceDraft, restorePracticeDraft, isSpacedKind, nextPracticeCard, practiceDue, practiceReducer, practicePreview, practiceView, startPractice, stepUpFor, hasInterlocutorLadder, PRACTICE_MAX_CHARS, OWN_CUE_MAX_CHARS,
  type LearnerState, type PracticeCard, type PracticeEvent, type PracticeJudgement, type PracticeKind, type PracticeLine, type PracticeSession, knownTaskIds } from "@hospodar/domain";
import { PRACTICE_KINDS, groupLabel, groupName, groupNote, practiceCards } from "../content/practice.ts";
import { isMarkedKind, PHRASE_KIND, spacedCards, WORD_KIND } from "../content/words.ts";
import { PhraseList, PhrasesScheduled } from "../ui/PhraseList.tsx";
import { dateUk, daysUk } from "../ui/formatUk.ts";
import { illustrations } from "../content/media.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { clearPracticeDraft, readPracticeDrafts, writePracticeDraft } from "../storage/practiceDrafts.ts";
import { Eyebrow, ThresholdRoute } from "../ui/MissionChrome.tsx";
import { Icon } from "../ui/icons.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { SERIES_ID, seriesItems, seriesReady } from "../content/reactionSeries.ts";
import { seriesDrafts } from "../storage/practiceDrafts.ts";
import { SeriesRun } from "./SeriesRun.tsx";
import { InterlocutorShift } from "./InterlocutorShift.tsx";
import { StepUp } from "./StepUp.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { OwnTakeRecorder, useTakeUrl } from "../ui/OwnTake.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";

type Snap = { state: LearnerState; revision: number };
const JUDGE_UK: Record<PracticeJudgement, string> = { same: "Те саме за змістом", partly: "Частково", different: "Інакше" };
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");
/** An own spoken answer to a practice card: a short reaction or opinion, cut off after two minutes. */
const OWN_ANSWER_MAX_MS = 120_000;

/**
 * Practice without a hint (packages/domain/src/practice.ts). Own answer first, then the model,
 * then a new situation. Only the finished card is saved (verified readback); an unfinished card is
 * short and is NOT kept across reloads — the screen says so.
 */
export function PracticeScreen({ repository, snapshot, onSaved, onHome, initialCardId, back, run }: { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onHome: () => void; initialCardId?: string | null;
  /** Opened as a step of «Курс за темами»: `run` names the step's cards, taken one after another; leaving goes back to the unit. */
  back?: { label: string; go: () => void }; run?: readonly string[] }) {
  const start = spacedCards.find(c => c.id === initialCardId) ?? null;    // opened from a place or from the session plan
  const [kind, setKind] = useState<PracticeKind | null>(start?.kind ?? null);
  const [card, setCard] = useState<PracticeCard | null>(start);
  const [series, setSeries] = useState(initialCardId === SERIES_ID && seriesReady);   // «П'ять ситуацій поспіль»
  const done = knownTaskIds(snapshot.state);

  const due = practiceDue(snapshot.state, spacedCards);                    // practice banks and the learner's marked words
  const mine = myWords(snapshot.state, spacedCards);                       // words marked in texts (words.ts)
  const phrases = myPhrases(snapshot.state, spacedCards);                  // set phrases marked in situations (actPhrases.ts)
  const today = localDate();
  const dueWords = due.filter(c => c.kind === "word").length;
  const drafts = readPracticeDrafts();                                     // COG-11: unfinished cards on this device
  const [runId, setRunId] = useState(0);                                  // a due card may be the same card again
  const [theme, setTheme] = useState("");                                 // learner's own filter of a long list (by learner-facing theme name)
  const [onlyNew, setOnlyNew] = useState(false);
  const [voiceConsent, setVoiceConsent] = useState(false);              // own-voice consent: stays from card to card; takes do not
  const chooseKind = (k: PracticeKind | null) => { setKind(k); setTheme(""); setOnlyNew(false); };
  const open = (c: PracticeCard | null) => { setCard(c); setRunId(n => n + 1); };
  useSubScreen(series ? "series" : card ? `card:${card.id}` : kind ? `kind:${kind}` : "kinds", card || series ? runId : 0);   // a card starts at its top; the list returns to its row

  if (series) return <SeriesRun key={`series-${runId}`} repository={repository} snapshot={snapshot} onSaved={onSaved} onExit={() => setSeries(false)} onAgain={() => setRunId(n => n + 1)} />;
  const step = back && run && card ? run.flatMap(id => practiceCards.find(c => c.id === id) ?? []) : null;
  if (card && step) {
    const left = step.filter(c => c.id !== card.id && !done.has(`${c.id}-transfer`));
    const next = left.find(c => step.indexOf(c) > step.indexOf(card)) ?? left[0];
    return <PracticeRun key={`${card.id}-${runId}`} card={card} review={practiceSeenBefore(snapshot.state, card)} repository={repository} snapshot={snapshot} onSaved={onSaved}
      voiceConsent={voiceConsent} onVoiceConsent={setVoiceConsent} place={step.length > 1 ? { at: step.indexOf(card) + 1, of: step.length } : undefined}
      onNext={next ? () => open(next) : null} onList={back!.go} listLabel={back!.label} />;
  }
  if (card) return <PracticeRun key={`${card.id}-${runId}`} card={card} review={practiceSeenBefore(snapshot.state, card)} repository={repository} snapshot={snapshot} onSaved={onSaved}
    voiceConsent={voiceConsent} onVoiceConsent={setVoiceConsent}
    onNext={isMarkedKind(card.kind) && !due.some(c => c.id !== card.id) ? null                // a word not yet due is never pushed
      : () => open(due.find(c => c.id !== card.id) ?? nextPracticeCard(practiceCards, card, id => done.has(`${id}-transfer`)))}   // rektio: next case differs (interleaving-grammar)
    onList={() => open(null)} />;

  const meta = kind === "word" ? WORD_KIND : kind === "phrase" ? PHRASE_KIND : PRACTICE_KINDS.find(k => k.kind === kind);
  const pool = kind === "word" ? mine : kind === "phrase" ? phrases : practiceCards.filter(c => c.kind === kind);   // the draft note is about the cards this screen opens, not the whole bank
  const dueWhat = dueWords === 0 ? "фрази й завдання, які час згадати"
    : dueWords === due.length ? "слова, які ти позначив(ла)"
    : "фрази, завдання й позначені слова, які час згадати";
  return (
    <section className="panel" data-accent="grammar" aria-labelledby="pr-title">
      <Eyebrow accent="grammar">Навчання · практика без підказки</Eyebrow>
      <h1 id="pr-title">{meta ? <UkWithFi text={meta.title} /> : "Практика без підказки"}</h1>
      <p>Спершу твоя власна відповідь. Лише потім — зразок і пояснення. Наостанок — нова ситуація без зразка.</p>
      <TrustNote many of={meta ? pool : due}>Тексти не оцінюються автоматично.</TrustNote>
      {!meta && due.length > 0 && (
        <p className="feedback" role="status">Сьогодні на повторення: <strong>{due.length}</strong> — {dueWhat}.{" "}
          <button type="button" className="btn" onClick={() => open(due[0]!)}>Повторити</button></p>
      )}
      {!meta ? (
        <ul className="choices" aria-label="Види практики">
          {seriesReady && <li><button type="button" className="choice" data-opens="series" data-testid="to-series" onClick={() => setSeries(true)}>
            <span>П'ять ситуацій поспіль</span><small>Говоріння: відповідай уголос на п'ять ситуацій, потім подивись на себе й скажи ще раз · {seriesDrafts.has() ? "незавершена серія продовжиться" : `нових ситуацій ${seriesItems.filter(i => !done.has(i.id)).length} з ${seriesItems.length}`}</small>
          </button></li>}
          {PRACTICE_KINDS.map(k => {
            const pool = practiceCards.filter(c => c.kind === k.kind);
            const finished = pool.filter(c => done.has(`${c.id}-transfer`)).length;
            return <li key={k.kind}><button type="button" className="choice" data-opens={`kind:${k.kind}`} onClick={() => chooseKind(k.kind)}>
              <span><UkWithFi text={k.title} /></span><small><UkWithFi text={k.about} /> · пройдено {finished} з {pool.length}</small>
            </button></li>;
          })}
          {mine.length > 0 && <li><button type="button" className="choice" data-opens="kind:word" onClick={() => chooseKind("word")} data-testid="my-words">
            <span>{WORD_KIND.title}</span><small>{WORD_KIND.about} · позначено {mine.length}{dueWords ? `, сьогодні на повторення ${dueWords}` : ""}</small>
          </button></li>}
          {phrases.length > 0 && <li><button type="button" className="choice" data-opens="kind:phrase" onClick={() => chooseKind("phrase")} data-testid="my-phrases">
            <span>{PHRASE_KIND.title}</span><small>{PHRASE_KIND.about} · позначено {phrases.length}</small>
          </button></li>}
        </ul>
      ) : (
        <CardList title={meta.title} about={meta.about} pool={pool} theme={theme} onTheme={setTheme} onlyNew={onlyNew} onOnlyNew={setOnlyNew}
          status={c => c.id in drafts ? "незавершена — продовжиться з того самого місця"
            : isMarkedKind(c.kind) ? wordStatus(snapshot.state.cards[c.id]?.due, today)
            : done.has(`${c.id}-transfer`) ? "уже пройдено" : "ще не пройдено"}
          finished={c => !isMarkedKind(c.kind) && done.has(`${c.id}-transfer`)} onOpen={open} />
      )}
      <div className="actions">
        {meta && <button type="button" className="btn secondary" onClick={() => chooseKind(null)}>Інші види практики</button>}
        <button type="button" className="btn secondary" onClick={onHome}>На головну</button>
      </div>
    </section>
  );
}

/**
 * One kind's cards as ruled rows. Each row names what the card is about (its prompt — never the answer). A long list
 * (over 12 cards in more than one theme) gets the learner's own filters: theme and «лише ще не пройдені». Numbers stay
 * the card's place in the whole kind, so «Картка 7» is the same card whatever the filter.
 */
function CardList({ title, about, pool, theme, onTheme, onlyNew, onOnlyNew, status, finished, onOpen }: { title: string; about: string; pool: PracticeCard[]; theme: string; onTheme: (t: string) => void;
  onlyNew: boolean; onOnlyNew: (v: boolean) => void; status: (c: PracticeCard) => string; finished: (c: PracticeCard) => boolean; onOpen: (c: PracticeCard) => void }) {
  const themes = [...new Set(pool.map(c => groupLabel(c.group)))];
  const byText = pool.length > 0 && pool.every(c => c.kind === "word");       // a word's «theme» is the Finnish title of its text
  const byCase = pool.length > 0 && pool.every(namesTheCase);                  // the «theme» of these cards is their answer
  const filterable = themes.length > 1 && pool.length > 12;
  const numbered = pool.map((c, i) => ({ c, n: i + 1 }));
  const shown = numbered.filter(({ c }) => (!filterable || !theme || groupLabel(c.group) === theme) && (!onlyNew || !finished(c)));
  const filtered = shown.length !== pool.length;
  return (
    <>
      <p className="muted"><UkWithFi text={about} /></p>
      {(filterable || pool.some(finished)) && (
        <div className="list-filter" role="group" aria-label="Які картки показати">
          {filterable && <><label className="field" htmlFor="pr-theme">{byCase ? "Один відмінок (за бажанням; інакше — вперемішку)" : byText ? "Текст, у якому було слово" : "Тема карток"}</label>
            <select id="pr-theme" value={theme} onChange={e => onTheme(e.target.value)}>
              <option value="">{byCase ? "Усі вперемішку" : "Усі теми"} ({pool.length})</option>
              {themes.map(t => <option key={t} value={t} lang={byText ? "fi" : undefined}>{t} ({pool.filter(c => groupLabel(c.group) === t).length})</option>)}
            </select></>}
          <label className="radio"><input type="checkbox" checked={onlyNew} onChange={e => onOnlyNew(e.target.checked)} /> Лише ще не пройдені</label>
        </div>
      )}
      {filtered && <p className="muted" role="status" data-testid="card-count">Показано {shown.length} з {pool.length}.</p>}
      {shown.length === 0 ? <p data-testid="card-list-empty">Тут усі картки вже пройдено. Зніми позначку «Лише ще не пройдені», щоб повторити будь-яку.</p> : (
        <ul className="choices" aria-label={title}>
          {shown.map(({ c, n }) => {
            const preview = practicePreview(c);                                  // what the card is about — its prompt, never the answer
            return <li key={c.id}><button type="button" className="choice" data-opens={`card:${c.id}`} onClick={() => onOpen(c)}>
              {markedWord(c)                                                   // a learner's own word list: the word is its name, no number
                ? <span lang="fi">{markedWord(c)}</span>
                : <span>Картка {n}{preview && <> ·{"\u00a0"}<span className="card-preview" lang={preview.lang}>{preview.lang === "uk" ? <UkWithFi text={preview.text} /> : preview.text}</span></>}</span>}
              <small>{namesTheCase(c) ? status(c) : c.kind === "word" ? <><span lang="fi">{c.group}</span> · {status(c)}</> : `${groupLabel(c.group)} · ${status(c)}`}</small>
            </button></li>;
          })}
        </ul>
      )}
    </>
  );
}

/**
 * Rektio and corpus-form cards are grouped by their case, and the case is what the learner has to decide: it is named
 * only after the own answer — not in the heading, not beside the card in the list — or the first try is no longer
 * independent and interleaving (interleaving-grammar) has nothing left to discriminate. A learner may still choose to
 * practise one case on purpose with the filter.
 */
const namesTheCase = (c: PracticeCard) => c.kind === "rektio" || c.kind === "form";
/** A marked word's place in the schedule, in the learner's words: today, or the next date it comes back. */
const wordStatus = (due: string | undefined, today: string) => !due ? "не на повторенні" : due <= today ? "сьогодні на повторення" : `наступне повторення ${dateUk(due)}`;

/** The own plan back next to the model: drawn as the argument map when it is one, else as the learner wrote it. */
function PlanBack({ plan }: { plan: string }) {
  const nodes = readArgumentMap(plan);
  return (
    <div className="plan-back">
      <p><strong>{nodes ? "Твоя мапа аргументів" : "Твій план"}:</strong>{nodes ? null : <> {plan}</>}</p>
      {nodes && (
        <ol className="argument-map" data-testid="argument-map">
          {nodes.map((n, i) => (
            <li key={n.key}>{i > 0 && <span aria-hidden="true" className="muted">↓ </span>}<span className="muted">{n.label_uk}:</span> {n.text}</li>
          ))}
        </ol>
      )}
      <p className="muted">Порівняй: що з плану ти встиг(ла) сказати, а що можна додати?</p>
    </div>
  );
}

function Lines({ lines }: { lines: PracticeLine[] }) {
  return <dl className="skill-lines">{lines.map((l, i) => (
    <div key={i}><dt className="muted">{l.label_uk}</dt><dd className={l.lang === "fi" ? "prompt" : undefined} lang={l.lang}>{l.lang === "uk" ? <UkWithFi text={l.text} />
      : l.mark ? <WithMark text={l.text} mark={l.mark} /> : l.text}</dd></div>
  ))}</dl>;
}
/** A sentence with the word its card asks about emphasised (first whole-word occurrence): the item, never its meaning. */
function WithMark({ text, mark }: { text: string; mark: string }) {
  const m = glossMarks(text, [{ term_fi: mark, gloss_uk: "-" }])?.[0];
  if (!m) return <>{text}</>;
  return <>{text.slice(0, m.start)}<strong className="word-asked">{text.slice(m.start, m.end)}</strong>{text.slice(m.end)}</>;
}

function PracticeRun({ card, review, repository, snapshot, onSaved, onNext, onList, listLabel = "До списку карток", place, voiceConsent, onVoiceConsent }: { card: PracticeCard; review: boolean; listLabel?: string; place?: { at: number; of: number }; repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onNext: (() => void) | null; onList: () => void; voiceConsent: boolean; onVoiceConsent: (v: boolean) => void }) {
  const [take, setTake] = useTakeUrl();                                   // the own spoken answer, heard again beside the model
  const [transferTake, setTransferTake] = useTakeUrl();                   // …and in the new situation; both only in this tab
  // COG-11: an unfinished card continues where it was left (and a reload never gives a first answer back).
  const [kept] = useState(() => restorePracticeDraft(readPracticeDrafts()[card.id], card));
  const [s, setS] = useState<PracticeSession>(() => kept?.session ?? startPractice(card));
  const [value, setValue] = useState(kept?.value ?? "");
  const [draftError, setDraftError] = useState<string | null>(null);
  useEffect(() => {
    if (saved) return;
    const d = practiceDraft(s, value);
    try { if (d) writePracticeDraft(d); else if (s.phase !== "done") clearPracticeDraft(card.id); setDraftError(null); }
    catch { setDraftError("Браузер не зберіг незавершену картку: після перезавантаження вона почнеться заново."); }
  }, [s, value]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const busy = useRef(false);
  const v = practiceView(s, card);
  // keyword-mnemonic-retrieval: the learner's own cue stored with this problem phrase (if any).
  const storedCue = snapshot.state.cards[card.id]?.ownCue ?? null;
  const [cueNote, setCueNote] = useState<"saved" | "removed" | null>(null);
  const offerCue = hasOwnCue(card) && (review || s.judged === "partly" || s.judged === "different");
  const [outcome, setOutcome] = useState<SpacedOutcome | null>(null);     // what this save did to the 1/3/7/14/30 schedule
  const [map, setMap] = useState<ArgumentMap>({});                       // learner-concept-map: the own plan as an argument map

  function step(e: PracticeEvent) {
    setError(null);
    // Judging, opening or typing the own cue must not wipe the text the learner is writing.
    try { setS(practiceReducer(s, card, e)); if (e.type !== "JUDGE" && e.type !== "SHOW_CUE" && e.type !== "SET_CUE" && e.type !== "MARK_PHRASE") setValue(""); }
    catch (err) {
      const c = code(err);
      setError(c === "EMPTY" ? "Спершу напиши відповідь." : c === "INVALID" ? "Обери варіант." : c === "NOT_JUDGED" ? "Спершу порівняй свою відповідь зі зразком." : "Цей крок зараз недоступний.");
    }
  }
  async function finish(e: FormEvent) {
    e.preventDefault();
    if (busy.current || saved) return;
    let finished: PracticeSession;
    try { finished = practiceReducer(s, card, { type: "SUBMIT_TRANSFER", text: value }); }
    catch { setError("Спершу напиши відповідь."); return; }
    busy.current = true; setSaving(true); setError(null);
    try {
      const next = completePractice(snapshot.state, finished, card);
      const scheduled = spacedOutcome(snapshot.state, finished, card);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                        // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      onSaved(verified); setS(finished); setSaved(true); setValue(""); setOutcome(scheduled);
      try { clearPracticeDraft(card.id); } catch { /* the card is saved; a leftover draft is refused on restore (phase check) */ }
      const after = verified.state.cards[card.id]?.ownCue ?? null;
      setCueNote(finished.cue === undefined ? null : after ? "saved" : storedCue ? "removed" : null);
    } catch (err) {
      setError(`Не збережено (${code(err)}). Твій текст залишився в полі. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; setSaving(false); }
  }
  const meta = PRACTICE_KINDS.find(k => k.kind === card.kind) ?? (card.kind === "phrase" ? PHRASE_KIND : WORD_KIND);
  // A word marked in a text: the own answer is its meaning in Ukrainian; the gloss is the «model» (words.ts).
  const word = card.kind === "word";
  const asked = markedWord(card) ?? "";
  const planning = card.kind === "opinion";                                // pre-task planning only before a monologue
  const routeSteps = card.kind === "paraphrase" ? ["Твій вибір", "Пояснення", "Своїми словами", "Нова ситуація"]
    : card.kind === "time" ? ["Твій вибір", "Пояснення", "Нова ситуація"]
    : word ? ["Твоє значення", "Переклад", "Нове речення"]
    : planning ? ["План і відповідь", "Зразок", "Нова ситуація"] : ["Твоя відповідь", "Зразок", "Нова ситуація"];
  // The optional plan shares the first step with the answer, so a skipped plan is never announced as "done".
  const routeIndex = card.kind === "paraphrase" ? { plan: 0, attempt: 0, reveal: 1, recall: 2, transfer: 3, done: 4 }[s.phase]
    : { plan: 0, attempt: 0, reveal: 1, recall: 1, transfer: 2, done: 3 }[s.phase];
  const speaking = card.transferSkill === "speaking";
  const illustration = card.illustrationId ? illustrations.find(i => i.id === card.illustrationId) ?? null : null;

  return (
    <section className="panel" data-accent={card.attemptSkill} aria-labelledby="pr-run">
      <Eyebrow accent={card.attemptSkill}>Практика без підказки · <UkWithFi text={meta.title} />{place && ` · ${place.at} з ${place.of}`}</Eyebrow>
      <h1 id="pr-run">{word ? <span lang="fi">{card.group}</span> : !namesTheCase(card) ? groupLabel(card.group)
        : s.phase === "plan" || s.phase === "attempt"                         // the case IS the answer: named only after the own one
          ? (card.kind === "rektio" ? "Відмінок вирішуєш сам(а)" : "Форму вирішуєш сам(а)")
          : <><span lang="fi">{groupName(card.group)}</span>{groupNote(card.group) && ` (${groupNote(card.group)})`}</>}</h1>
      <ThresholdRoute steps={routeSteps} current={routeIndex} accent={card.attemptSkill} />
      <TrustNote of={card} />
      {kept && !saved && <p className="feedback" role="status" data-testid="practice-restored">Незавершену картку відновлено з цього пристрою{kept.session.phase !== "attempt" ? " — твоя перша відповідь лишилася такою, як була" : ""}.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}
      {review && s.phase === "attempt" && <p className="muted">{word ? "Згадай значення сам(а): переклад з'явиться після твоєї відповіді." : "Повторення: згадай без зразка."}</p>}
      {v.prompt.length > 0 && <Lines lines={v.prompt} />}

      {s.phase === "plan" && v.planFrame_uk && (
        <form className="plan-step" onSubmit={e => { e.preventDefault(); step({ type: "SUBMIT_PLAN", text: argumentMapPlan(map) }); }} noValidate>
          <p>Короткий план перед тим, як говорити. Без таймера й без оцінки. Коли почнеш відповідати, план сховається: говори з пам'яті, а не з нотаток.</p>
          <ol className="plan-frame">{v.planFrame_uk.map(q => <li key={q}>{q}</li>)}</ol>
          <fieldset className="choices-set argument-map-form">
            <legend>Твоя мапа аргументів — ключові слова будь-якою мовою, кожен вузол за бажанням</legend>
            {ARGUMENT_MAP_SLOTS.map(slot => (
              <div key={slot.key}>
                <label className="field" htmlFor={`pr-map-${slot.key}`}>{slot.label_uk}</label>
                <input id={`pr-map-${slot.key}`} className="plan-notes" autoComplete="off" maxLength={ARGUMENT_NODE_MAX_CHARS}
                  value={map[slot.key] ?? ""} onChange={e => setMap(m => ({ ...m, [slot.key]: e.target.value }))} />
              </div>
            ))}
          </fieldset>
          <div className="actions">
            <button type="submit" className="btn">План готовий — відповідати</button>
            <button type="button" className="btn secondary" onClick={() => step({ type: "SUBMIT_PLAN", text: "" })}>Без плану</button>
          </div>
        </form>
      )}

      {s.phase === "attempt" && v.canPlan && (
        <div className="actions">
          <button type="button" className="btn secondary" onClick={() => step({ type: "START_PLAN" })}>Скласти план (за бажанням)</button>
        </div>
      )}
      {s.phase === "attempt" && review && storedCue && (s.cueShown
        ? <p className="plan-back" role="status" data-testid="own-cue"><strong>Твоя зачіпка:</strong> {storedCue}</p>
        : <div className="actions">
            <button type="button" className="btn secondary" onClick={() => step({ type: "SHOW_CUE" })}>Показати мою зачіпку (за бажанням)</button>
            <span className="muted">Спершу спробуй згадати сам(а).</span>
          </div>)}
      {s.phase === "attempt" && v.planHidden && (
        <p className="muted" role="status">План сховано — говори з пам'яті. Після відповіді він повернеться поруч зі зразком.</p>
      )}

      {s.phase === "attempt" && (
        <form onSubmit={e => { e.preventDefault(); step({ type: "ANSWER", value }); }} noValidate>
          {v.choices ? (
            <fieldset className="choices-set">
              <legend>{card.kind === "time" ? "Обери варіант" : "Обери речення з тим самим значенням"}</legend>
              {v.choices.map(({ index, text_fi }) => (
                <label key={index} className="radio"><input type="radio" name="pr-choice" checked={value === String(index)} onChange={() => setValue(String(index))} /> <span lang="fi">{text_fi}</span></label>
              ))}
            </fieldset>
          ) : (
            <>
              <label className="field" htmlFor="pr-first">{word ? <>Що означає «<span lang="fi">{asked}</span>» у цьому реченні? Напиши українською, своїми словами (без оцінки)</>
                : card.kind === "phrase" ? "Скажи фразу вголос і запиши її фінською (без оцінки)" : card.attemptSkill === "speaking" ? "Скажи вголос і запиши свої репліки фінською (без оцінки)" : "Твоя відповідь фінською (без зразка, без оцінки)"}</label>
              <textarea id="pr-first" className="answer" lang={word ? "uk" : "fi"} rows={3} maxLength={PRACTICE_MAX_CHARS} value={value} onChange={e => setValue(e.target.value)} />
              {!word && <FinnishLetters target="pr-first" />}
              {card.attemptSkill === "speaking" && (
                <OwnTakeRecorder consent={voiceConsent} onConsent={onVoiceConsent} url={take} onUrl={setTake} maxMs={OWN_ANSWER_MAX_MS}
                  audioLabel="Твій запис відповіді" deniedHint="Скажи вголос без запису й запиши текстом."
                  hint={card.kind === "phrase" ? "Послухай себе, потім відповідай: фраза з'явиться поруч із записом." : "Послухай себе: чи сказав(ла) ти все, що треба в цій ситуації? Допиши або виправ текст, якщо хочеш. Після відповіді запис буде поруч зі зразком; він зникне, коли закриєш картку."} />
              )}
            </>
          )}
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn">Відповісти</button></div>
          <p className="muted">Перша відповідь фіксується. {word ? "Переклад" : "Зразок"} з'явиться після неї. Можна зробити перерву: незавершена картка збережеться на цьому пристрої й продовжиться з того самого місця{v.canPlan || s.plan !== undefined ? " (власний план не зберігається — картку з планом краще завершити за раз)" : ""}.</p>
        </form>
      )}

      {s.phase === "reveal" && v.reveal && (
        <>
          <p><strong>Твоя відповідь:</strong> <span lang={word ? "uk" : "fi"}>{v.first}</span></p>
          {v.plan && <PlanBack plan={v.plan} />}
          {v.key_fi !== null && <p className="feedback" role="status"><strong>{v.correct ? (review ? "Згадано на повторенні" : "Правильно з першої спроби") : "Ще не так"}</strong> · <span lang="fi">{v.key_fi}</span></p>}
          <Lines lines={v.reveal} />
          {card.phrases && <PhraseList phrases={card.phrases} marked={s.marked ?? []} onToggle={id => step({ type: "MARK_PHRASE", id })} />}
          {take && (                                                       // the own voice beside the model: hear the difference
            <div className="audio-box" data-testid="own-take-beside-model">
              <p className="muted">Твій запис — послухай його ще раз поруч зі зразком: що ти сказав(ла) так само, а що інакше? Що варто додати?</p>
              <audio controls preload="none" src={take} aria-label="Твій запис відповіді" />
            </div>
          )}
          {illustration && (                                               // shows the answer, so only after the first attempt
            <figure className="practice-figure">
              <img src={illustration.url} alt={illustration.alt_uk} width={240} height={240} />
              <figcaption className="muted">{illustration.credit.credit} · {illustration.credit.licence}</figcaption>
            </figure>
          )}
          {card.choice && isSpacedKind(card) && (() => {                     // what saving will do to the schedule, said before it
            const o = spacedOutcome(snapshot.state, s, card);
            const text = o.kind === "back_tomorrow" ? "Це завдання повернеться на повторення (1, 3, 7, 14, 30 днів), бо вибір не збігся з ключем."
              : o.kind === "not_scheduled" ? (review ? null : "Це завдання не піде на повторення: ти обрав(ла) правильно з першої спроби.")
              : o.kind === "not_due" ? "Це завдання ще не на черзі: розклад повторень не зміниться."
              : o.kind === "next_in" ? `Наступне повторення — через ${daysUk(o.days)}.` : null;
            return text && <p className="muted">{text}</p>;
          })()}
          {v.needsJudgement && (
            <fieldset className="choices-set judge-set">
              <legend>{word ? "Твоє пояснення передає те саме значення, що й переклад?" : "Твоя відповідь передає те саме, що й зразок?"} <span className="muted">(оцінюєш ти — це не бал)</span></legend>
              <div className="actions">
              {(Object.keys(JUDGE_UK) as PracticeJudgement[]).map(j => (
                <button key={j} type="button" className="btn secondary" aria-pressed={v.judged === j} onClick={() => step({ type: "JUDGE", judgement: j })}>{JUDGE_UK[j]}</button>
              ))}
            </div>
            </fieldset>
          )}
          {v.needsJudgement && <p className="muted">{word ? "Це самооцінка, не автоматична перевірка: те саме значення можна сказати різними словами."
            : "Це самооцінка, не автоматична перевірка: правильних варіантів фінською буває кілька."}{isSpacedKind(card) && ` Якщо «частково» чи «інакше» — ${word ? "слово повернеться завтра" : hasOwnCue(card) ? "фраза повернеться" : "завдання повернеться"} на повторення (1, 3, 7, 14, 30 днів).`}</p>}
          {offerCue && (
            <div className="own-cue-step">
              <label className="field" htmlFor="pr-cue">Своя зачіпка для пам'яті (за бажанням)</label>
              <p className="muted" id="pr-cue-help">Придумай власну асоціацію до {word ? "цього слова" : "цієї фрази"}: схоже за звучанням слово, образ чи ситуацію — будь-якою мовою.
                Вона збережеться разом {word ? "зі словом" : "із фразою"} і під час повторення з'явиться лише тоді, коли ти сам(а) попросиш. Не обов'язково й не для {word ? "кожного слова" : "кожної фрази"}.</p>
              <input id="pr-cue" className="plan-notes" autoComplete="off" maxLength={OWN_CUE_MAX_CHARS} aria-describedby="pr-cue-help"
                value={s.cue ?? storedCue ?? ""} onChange={e => step({ type: "SET_CUE", text: e.target.value })} />
            </div>
          )}
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="button" className="btn" onClick={() => step({ type: "CONTINUE" })}>Далі</button></div>
        </>
      )}

      {s.phase === "recall" && (
        <form onSubmit={e => { e.preventDefault(); step({ type: "SUBMIT_RECALL", text: value }); }} noValidate>
          <label className="field" htmlFor="pr-recall">{v.recall_uk}</label>
          <textarea id="pr-recall" className="answer" lang="fi" rows={3} maxLength={PRACTICE_MAX_CHARS} value={value} onChange={e => setValue(e.target.value)} />
          <FinnishLetters target="pr-recall" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn">Далі</button></div>
        </form>
      )}

      {s.phase === "transfer" && v.transfer && (
        <form onSubmit={e => void finish(e)} noValidate>
          <p className="muted">{v.transfer.label_uk}</p>
          <p className={v.transfer.lang === "fi" ? "prompt" : undefined} lang={v.transfer.lang}>{v.transfer.lang === "uk" ? <UkWithFi text={v.transfer.text} /> : v.transfer.text}</p>
          <label className="field" htmlFor="pr-transfer">{speaking ? "Твої репліки фінською (можна сказати вголос; без оцінки)" : "Твій текст фінською (без оцінки)"}</label>
          <textarea id="pr-transfer" className="answer" lang="fi" rows={3} maxLength={PRACTICE_MAX_CHARS} disabled={saving} value={value} onChange={e => setValue(e.target.value)} />
          <FinnishLetters target="pr-transfer" disabled={saving} />
          {speaking && (
            <OwnTakeRecorder consent={voiceConsent} onConsent={onVoiceConsent} url={transferTake} onUrl={setTransferTake} maxMs={OWN_ANSWER_MAX_MS}
              audioLabel="Твій запис у новій ситуації" deniedHint="Скажи вголос без запису й запиши текстом."
              hint="Послухай себе: чи зрозуміла б тебе людина в цій ситуації? Запис зникне, коли закриєш картку; зберігається лише текст." />
          )}
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saving}>{saving ? "Зберігаю…" : "Зберегти й завершити"}</button></div>
        </form>
      )}

      {saved && s.phase === "done" && <OwnTextLook id="practice-own" texts={[s.transfer]} spoken={card.transferSkill === "speaking"} />}
      {saved && card.kind === "opinion" && s.phase === "done" && <RepeatedTelling card={card} repository={repository} snapshot={snapshot} onSaved={onSaved} />}
      {saved && stepUpFor(card) && s.phase === "done" && <StepUp card={card} situation={card.transfer} repository={repository} snapshot={snapshot} onSaved={onSaved} />}
      {saved && hasInterlocutorLadder(card) && s.phase === "done" && card.prompt[0] && <InterlocutorShift card={card} situation={card.prompt[0]} repository={repository} snapshot={snapshot} onSaved={onSaved} />}

      {saved && <p className="feedback" role="status"><Icon name="ok" /> Картку збережено на цьому пристрої. Тексти — без оцінки.
        {outcome?.kind === "back_tomorrow" && (card.choice ? " Це завдання повторимо завтра: вибір не збігся з ключем."
          : word ? " Це слово повторимо завтра: ти позначив(ла), що значення ще не згадуєш точно."
          : hasOwnCue(card) ? " Цю фразу повторимо завтра: ти позначив(ла), що ще не згадуєш її точно."
          : " Це завдання повторимо завтра: ти позначив(ла), що твоя відповідь відрізняється.")}
        {outcome?.kind === "next_in" && ` Наступне повторення — через ${daysUk(outcome.days)}.`}
        {outcome?.kind === "not_due" && (word ? " Це слово ще не було на черзі, тож розклад повторень не змінився." : " Це завдання ще не було на черзі, тож розклад повторень не змінився.")}
        {cueNote === "saved" && (word ? " Твою зачіпку збережено разом зі словом." : " Твою зачіпку збережено разом із фразою.")}
        {cueNote === "removed" && " Зачіпку прибрано."}
        {!onNext && word && " Інших слів на повторення сьогодні немає."}{!onNext && card.kind === "phrase" && " Іншого на повторення сьогодні немає."}</p>}
      {saved && <PhrasesScheduled count={s.marked?.length ?? 0} />}
      <div className="actions">
        {saved && onNext && <button type="button" className="btn" onClick={onNext}>Наступна картка</button>}
        <button type="button" className={saved && !onNext && listLabel !== "До списку карток" ? "btn" : "btn secondary"} disabled={saving} onClick={onList}>{listLabel}</button>
      </div>
    </section>
  );
}

const FEEL_UK: Record<FluencyFeel, string> = { easier: "Легше", same: "Так само", harder: "Важче" };

/**
 * Repeated telling 4/3/2 (fluency-432): optional, after a saved opinion card. Tell the same opinion aloud three times
 * with less time each round (practice 120/90/60 s). Nothing is recorded; only the learner's report is saved, ungraded.
 */
function RepeatedTelling({ card, repository, snapshot, onSaved }: { card: PracticeCard; repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void }) {
  const [round, setRound] = useState<number | null>(null);         // null = not started
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [, tick] = useState(0);
  const [finishedRounds, setFinishedRounds] = useState(0);
  const [feel, setFeel] = useState<FluencyFeel | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (startedAt === null) return;
    const t = setInterval(() => tick(x => x + 1), 250);
    return () => clearInterval(t);
  }, [startedAt]);
  const left = round !== null && startedAt !== null ? fluencySecondsLeft(round, startedAt, Date.now()) : null;
  useEffect(() => { if (left === 0) { setStartedAt(null); setFinishedRounds(n => Math.max(n, (round ?? 0) + 1)); } }, [left, round]);
  const total = FLUENCY_ROUNDS_SECONDS.length;
  const mmss = (x: number) => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}`;

  async function save() {
    if (!feel) { setError("Познач, як було в останньому раунді."); return; }
    setError(null);
    try {
      const next = addDiagnostic(snapshot.state, fluencyEvidence(card.id, finishedRounds, feel, card.transferSkill === "writing" ? "writing" : "speaking"));
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      onSaved(verified); setSaved(true);
    } catch (err) { setError(`Не збережено (${code(err)}). ${writeFailureAdvice(err)}`); }
  }

  if (saved) return <p className="voice-status" role="status" data-testid="fluency-done">Збережено лише твою оцінку раундів. Мовлення не записувалося й не оцінювалося.</p>;
  if (round === null) return (
    <section className="stepup" aria-labelledby="fluency-title">
      <h2 id="fluency-title">Розповісти тричі, щоразу коротше (4/3/2)</h2>
      <p>За бажанням: скажи свою думку вголос ще раз — тричі, і щоразу часу менше ({FLUENCY_ROUNDS_SECONDS.join(" / ")} с; тренувальні значення). Без нотаток і без зразка. Нічого не записується.</p>
      <div className="actions"><button type="button" className="btn secondary" onClick={() => { setRound(0); setStartedAt(Date.now()); }}>Почати перший раунд</button></div>
    </section>
  );
  const running = startedAt !== null;
  return (
    <section className="stepup" aria-labelledby="fluency-title">
      <h2 id="fluency-title">Раунд {round + 1} з {total}</h2>
      {running && left !== null && <p className="voice-status" role="status" data-testid="fluency-timer">Говори вголос. Залишилось {mmss(left)}.</p>}
      {!running && finishedRounds === round + 1 && round + 1 < total && (
        <div className="actions"><button type="button" className="btn secondary" onClick={() => { setRound(round + 1); setStartedAt(Date.now()); }}>Наступний раунд ({FLUENCY_ROUNDS_SECONDS[round + 1]} с)</button></div>
      )}
      {running && <div className="actions"><button type="button" className="btn secondary" onClick={() => { setStartedAt(null); setFinishedRounds(round + 1); }}>Я закінчив(ла) раніше</button></div>}
      {!running && finishedRounds >= 1 && (
        <fieldset className="choices-set">
          <legend>Як тобі говорилося в останньому раунді порівняно з першим? <span className="muted">(самооцінка — не оцінка)</span></legend>
          {(Object.keys(FEEL_UK) as FluencyFeel[]).map(k => (
            <label key={k} className="radio"><input type="radio" name="fluency-feel" checked={feel === k} onChange={() => setFeel(k)} /> {FEEL_UK[k]}</label>
          ))}
          <div className="actions"><button type="button" className="btn" onClick={() => void save()}>{finishedRounds < total ? "Зберегти й зупинитися" : "Зберегти"}</button></div>
        </fieldset>
      )}
      {error && <p className="feedback error" role="alert">{error}</p>}
    </section>
  );
}
