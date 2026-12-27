import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { firstAnswer, gapSentence, hintsFor, inNewVoice, localDate, markAt, OWN_CUE_MAX_CHARS, OWN_WORD_MAX, pairWords, selfJudged, sessionWords, shuffled, spellingDiff, startWordSession, taskTarget, withOwnCue, wordsDue, wordKey, wordSessionReducer, WORD_RETRIES_MAX, WORD_SESSION_SIZE, writeTarget,
  type LearnerState, type Recall, type StudyWord, type WordEvent, type WordMode, type WordSession } from "@hospodar/domain";
import { lookUp, wordGrammar } from "../content/lexicon.ts";
import { livePhrase, type LivePhrase } from "../content/liveWords.ts";
import { isThingPhoto, photoOf } from "../content/media.ts";
import { reviewedMarked } from "../content/myWords.ts";
import { VOICE_CREDIT } from "../content/soundAudio.ts";
import { canHear, hearable, sentenceAudio, sentenceReader } from "../content/wordAudio.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import type { StoredWord, WordStore } from "../storage/wordStore.ts";
import { CreditLine } from "../ui/CreditLine.tsx";
import { SayWord, useFinnishVoice } from "../ui/DeviceVoice.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { Icon } from "../ui/icons.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { OwnTextLook } from "../ui/OwnTextLook.tsx";
import type { RecordingProblem } from "../ui/recording.ts";
import { focusQuietly } from "../ui/stepStart.ts";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { WordHints } from "../ui/WordHints.tsx";
import { WordPicture } from "../ui/WordPicture.tsx";

export type Snap = { state: LearnerState; revision: number };
export interface StudyProps {
  words: readonly StudyWord[]; own: ReadonlyMap<string, StoredWord>; store: WordStore; onWords: () => Promise<void>;
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void;
}
const FORMS = ["слово", "слова", "слів"] as const;

/** A photo can ask for its word when it shows only that thing: a thing of the app's sets, or the picture the learner chose. */
export const nameable = (w: StudyWord, own: ReadonlyMap<string, StoredWord>): boolean => !!own.get(w.key)?.hasPicture || isThingPhoto(w.photoId);

/** The sentence with the word emphasised in the form it has there. */
export function InSentence({ w }: { w: Pick<StudyWord, "sentence_fi" | "mark"> }): ReactNode {
  const m = markAt(w.sentence_fi, w.mark);
  return m ? <>{w.sentence_fi.slice(0, m.start)}<strong className="word-asked">{w.sentence_fi.slice(m.start, m.end)}</strong>{w.sentence_fi.slice(m.end)}</> : w.sentence_fi;
}

/** The forms a word is learned with and the question its verb asks (from the app's own words). Shown only beside the answer: they give the stem away. */
export function WordForms({ fi }: { fi: string }) {
  const g = wordGrammar(fi);
  return g && <p className="word-forms" data-testid="word-forms">{g.forms && <>Форми: <span lang="fi">{g.forms.split(" · ").map((f, i) => <Fragment key={f}>{i > 0 && " · "}<span className="nowrap">{f}</span></Fragment>)}</span></>}{g.forms && g.asks && <br />}{g.asks && <>Питання: <span lang="fi">{g.asks}</span></>}</p>;
}

/** The word as it stands in a phrase read by a native speaker; the entry itself when there is none. */
const spokenLive = (w: StudyWord): StudyWord => { const l = livePhrase(w.fi); return l ? { ...w, sentence_fi: l.fi, mark: l.mark, sentence_uk: l.uk } : w; };

/** Another sentence with the word for a hint: a phrase read by a native speaker, else the sentence of the app's own entry. */
function otherSentence(w: StudyWord): { fi: string; mark: string } | null {
  const l = livePhrase(w.fi), e = lookUp(w.fi);
  if (l && l.fi !== w.sentence_fi) return { fi: l.fi, mark: l.mark };
  return e?.sentence_fi && e.sentence_fi !== w.sentence_fi && wordKey(e.fi) === wordKey(w.fi) ? { fi: e.sentence_fi, mark: e.mark ?? "" } : null;
}

/** After the answer: the same word in another sentence, said by a living voice — and by a second one, when the corpus has it. */
export function LiveWord({ word }: { word: Pick<StudyWord, "fi"> }) {
  const live = livePhrase(word.fi);
  if (!live) return null;
  return (
    <div className="word-live" data-testid="word-live">
      <p><strong>Те саме слово читає носій фінської</strong></p>
      <p className="word-sentence" lang="fi"><InSentence w={{ sentence_fi: live.fi, mark: live.mark }} /></p>
      <p className="muted">{live.uk}</p>
      <div className="word-recording"><TaskAudio context="learn-after" src={live.src} label="Фраза зі словом, читає носій" /></div>
      {live.other && <div className="word-recording"><TaskAudio context="learn-after" src={live.other} label="Та сама фраза, інший голос" /></div>}
      <CreditLine c={VOICE_CREDIT} />
    </div>
  );
}

/** The word's sentence as a recording, when it has one: before the answer always at the usual speed, afterwards as the learner likes. */
export function SentenceRecording({ sentence, live, context, onStarted, onSlower, onProblem }: {
  sentence: string; live?: LivePhrase | null; context: "learn-task" | "learn-after"; onStarted?: () => void; onSlower?: () => void; onProblem?: (p: RecordingProblem | null) => void;
}) {
  const native = live && live.fi === sentence ? live.src : null, src = native ?? sentenceAudio(sentence);
  return src && <div className="word-recording">
    <TaskAudio context={context} src={src} label="Речення зі словом" onStarted={onStarted} onSlower={() => onSlower?.()} onProblem={onProblem}
      hint={context === "learn-task" ? "Це слово можна пропустити: до розкладу нічого не запишеться." : undefined} />
    {native ? <CreditLine c={VOICE_CREDIT} /> : <small className="muted">{sentenceReader(sentence) ? `Речення читає ${sentenceReader(sentence)} (CC BY 4.0).` : "Речення читає синтетичний голос."}</small>}
  </div>;
}

/**
 * One session (domain ownWords.ts): own recall first, the meaning or the spelling only after it; a word not recalled
 * comes back in the same session; the first answer of each word is saved at once — the rest never moves the schedule.
 * `only`: the words of the session just finished, taken once more by ear.
 */
export function WordStudy({ mode, words, own, store, onWords, repository, snapshot, onSaved, onList, onAgain, only, onHear, listLabel }: StudyProps & {
  mode: WordMode; onList: () => void; onAgain: () => void; only?: readonly string[] | null; onHear?: (keys: string[]) => void; listLabel?: string;
}) {
  const chosen = useMemo(() => {                                                                    // the set stays the same while its words are being saved
    const fit = mode === "photo" ? words.filter(w => nameable(w, own)) : mode === "hear" ? words.filter(canHear) : words, again = only && fit.filter(w => only.includes(w.key));
    return sessionWords(again?.length ? again : fit, mode === "learn");
  }, []);
  // by ear: a word met before is asked in a new sentence and a native voice; decided once, before any answer moves its schedule
  const inLive = useMemo(() => new Set(mode === "hear" ? chosen.filter(w => livePhrase(w.fi) && (inNewVoice(w) || !hearable(w))).map(w => w.key) : []), []);
  // by ear: which step's recording has sounded, was slowed down, or does not play here
  const [heard, setHeard] = useState(-1), [slowed, setSlowed] = useState(-1), [problem, setProblem] = useState<RecordingProblem | null>(null);
  const [s, setS] = useState<WordSession>(() => startWordSession(chosen, mode));
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ text: string; retry: WordEvent } | null>(null);
  const [text, setText] = useState("");
  const voice = useFinnishVoice();
  const title = useRef<HTMLHeadingElement>(null);
  const live = useMemo(() => new Map(words.map(w => [w.key, w])), [words]);
  const now = s.queue[0], entry = now ? live.get(now.key) ?? chosen.find(w => w.key === now.key)! : null;
  const word = entry && inLive.has(entry.key) ? spokenLive(entry) : entry;
  useLayoutEffect(() => { if (step > 0) { window.scrollTo(0, 0); if (title.current) focusQuietly(title.current); } }, [step]);

  /** The first answer of a word goes to where the word lives. Nothing moves on until it is confirmed. */
  async function keep(w: StudyWord, recall: Recall) {
    if (w.kind === "own") {
      const at = own.get(w.key);
      if (at) { await store.review(w.key, at.revision, recall); await onWords(); }
    } else onSaved(await repository.commit(reviewedMarked(snapshot.state, w.key, recall), snapshot.revision));
  }
  async function send(e: WordEvent) {
    if (!word || !now || saving) return;
    const next = wordSessionReducer(s, word, e);
    if (next === s) return;
    // known the moment the answer is given: by the letters in a written answer, by the learner's own judgement in «meaning»
    const settled = e.type === "JUDGE" ? e.recalled : next.phase === "shown" && !selfJudged(now.task) ? next.verdict === "exact" : null;
    const first = settled === null ? null : firstAnswer(s, settled);
    if (first !== null) {
      setSaving(true); setError(null);
      try { await keep(word, first); }
      catch (err) { if ((err as { code?: string }).code === "REVISION_CONFLICT") await onWords().catch(() => {}); setError({ text: writeFailureAdvice(err), retry: e }); setSaving(false); return; }
      setSaving(false);
    }
    setS(next); if (e.type !== "HINT") setText("");                                             // a hint keeps what is typed already
    if (next.queue !== s.queue || next.phase === "done") setStep(n => n + 1);
  }

  if (s.phase === "done" || !word || !now) return <Done {...{ s, chosen, live, own, store, onWords, onList, onAgain, title, words, listLabel }} onHear={mode === "hear" ? undefined : onHear} />;
  const left = s.queue.length, target = taskTarget(word, now.task), gap = gapSentence(word), known = own.get(word.key);
  const asked = selfJudged(now.task), naming = now.task === "name", byEar = now.task === "hear" || now.task === "dictate", quiet = byEar && s.phase === "ask" && heard !== step;
  const askTitle = { meaning: "Згадай значення", hear: "Що ти чуєш?", dictate: "Яке слово ти чуєш?", name: "Що на фото?", write: "Напиши фінською" }[now.task];
  const hints = s.phase === "ask" ? hintsFor(word, now.task, { photo: !!known?.hasPicture || !!photoOf(word.photoId), sentence: otherSentence(word) }) : [];
  const hintBox = <WordHints key={`h${step}`} {...{ word, hints, store }} own={known} open={s.hints} disabled={quiet || saving} onOpen={() => void send({ type: "HINT" })} sentence={w => <InSentence w={w} />} />;
  const recording = byEar && <>
    <SentenceRecording key={step} sentence={word.sentence_fi} live={inLive.has(word.key) ? livePhrase(word.fi) : null} context={s.phase === "ask" ? "learn-task" : "learn-after"} onStarted={() => setHeard(step)} onSlower={() => setSlowed(step)} onProblem={setProblem} />
    {s.phase === "ask" && slowed === step && <p className="muted" role="status">До відповіді запис звучить у звичайному темпі. Повільніше можна послухати після неї.</p>}
    {s.phase === "ask" && problem && <div className="actions"><button type="button" className="btn secondary" onClick={() => void send({ type: "SKIP" })}>Пропустити слово</button></div>}</>;
  return (
    <section className="panel word-study" aria-labelledby="ws-title" data-testid="word-study">
      <Eyebrow accent="reading">Мій словник · {left === 1 ? "останнє слово" : `залишилося ${countUk(left, FORMS)}`}</Eyebrow>
      <h1 id="ws-title" ref={title} tabIndex={-1}>{s.phase === "shown" ? (asked ? "Звір значення" : s.verdict === "exact" ? "Правильно" : s.answer ? "Ще не так" : "Ось це слово") : askTitle}</h1>
      {now.retry > 0 && s.phase === "ask" && <p className="muted">{s.first[now.key] === "hint" && now.retry === 1 ? "Це слово згадалося з підказкою, тому прийшло ще раз." : "Це слово щойно не вдалося згадати, тому воно повернулося."}</p>}

      {asked ? (
        <>
          {byEar && s.phase === "ask" ? <p>Послухай речення, скільки потрібно, і згадай, що воно означає. Тексту ще немає.</p>
            : <div className="prompt" lang="fi"><p className="word-big">{word.fi}</p>{word.sentence_fi && <p><InSentence w={word} /></p>}</div>}
          {byEar ? recording : <SayWord key={word.key} text={word.fi} voice={voice} />}
          {s.phase === "ask" ? <>{hintBox}<div className="actions"><button type="button" className="btn" disabled={quiet} onClick={() => void send({ type: "SHOW" })}>{byEar ? "Показати текст і значення" : "Показати значення"}</button></div></> : <>
            <Answer word={word} store={store} own={known} heard={byEar} />
            {error ? null : <p className="muted">{byEar ? <>Чи впізналося на слух саме слово <span lang="fi">{word.fi}</span>?</> : "Чи згадалося саме це значення?"}</p>}
            <div className="actions">
              <button type="button" className="btn" disabled={saving} onClick={() => void send({ type: "JUDGE", recalled: true })}>{byEar ? "Так" : "Пам'ятаю"}</button>
              <button type="button" className="btn secondary" disabled={saving} onClick={() => void send({ type: "JUDGE", recalled: false })}>Ще ні</button>
            </div>
            {s.hints > 0 && <CueNote word={word} own={known} {...{ store, onWords, repository, snapshot, onSaved }} />}
          </>}
        </>
      ) : s.phase === "ask" ? (
        <form onSubmit={e => { e.preventDefault(); void send({ type: "WRITE", text }); }} autoComplete="off">
          {naming ? <><WordPicture word={word} store={store} own={known} />
            <details key={`${step}`} className="word-more"><summary>Значення українською</summary><p>{word.uk}</p></details></> : byEar ? <>
            <p>Послухай речення й напиши те, чого в ньому бракує.</p>
            {recording}
            {gap && <div className="prompt"><p lang="fi"><GapSentence gap={gap} /></p></div>}</> : <><div className="prompt"><p className="word-big">{word.uk}</p>
            {gap ? <p lang="fi"><GapSentence gap={gap} /></p> : null}
            {word.sentence_uk && <p className="muted">{word.sentence_uk}</p>}</div>
          <WordPicture word={word} store={store} own={known} quiet /></>}
          {hintBox}
          <label className="field" htmlFor="ws-answer">{byEar ? "Пропущене слово — так, як воно звучить" : gap && !naming ? "Слово у формі, якої потребує речення" : "Фінське слово"}</label>
          <input id="ws-answer" className="answer" lang="fi" maxLength={OWN_WORD_MAX.fi} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={text} onChange={e => setText(e.target.value)} />
          <FinnishLetters target="ws-answer" />
          <div className="actions">
            <button type="submit" className="btn" disabled={saving || quiet || !text.trim()}>{saving ? "Зберігаю…" : "Перевірити"}</button>
            <button type="button" className="btn secondary" disabled={saving || quiet} onClick={() => void send({ type: "SHOW" })}>{byEar ? "Не розчути" : "Не пам'ятаю"}</button>
          </div>
        </form>
      ) : (
        <>
          <Verdict s={s} target={target} />
          {s.verdict === "exact" && s.hints > 0 && <p className="muted">Згадано з підказкою.{now.retry === 0 && " Слово прийде ще раз у цьому занятті."}</p>}
          {byEar ? recording : <SayWord key={word.key} text={target} voice={voice} />}
          <Answer word={word} store={store} own={known} full heard={byEar} />
          {(s.verdict !== "exact" || s.hints > 0) && <CueNote word={word} own={known} {...{ store, onWords, repository, snapshot, onSaved }} />}
          <div className="actions"><button type="button" className="btn" disabled={saving} onClick={() => void send({ type: "NEXT" })}>Далі</button></div>
        </>
      )}
      {error && <div className="feedback error" role="alert"><p>Відповідь НЕ збережено. {error.text}</p>
        <button type="button" className="btn secondary" onClick={() => void send(error.retry)}>Повторити збереження</button></div>}
      <p className="word-leave"><button type="button" className="link-btn" onClick={onList}>Завершити зараз</button></p>
    </section>
  );
}

/** The sentence with its word taken out. */
const GapSentence = ({ gap }: { gap: { before: string; after: string } }) => <>{gap.before}<span className="word-gap"><span aria-hidden="true">＿＿＿</span><span className="visually-hidden" lang="uk">пропуск</span></span>{gap.after}</>;

/** What the word means, after the own answer: meaning, sentence with its translation, picture, own association. */
function Answer({ word, store, own, full = false, heard = false }: { word: StudyWord; store: WordStore; own: StoredWord | undefined; full?: boolean; heard?: boolean }) {
  return (
    <div className="word-answer">
      {full ? <>{word.sentence_fi && <p className="word-sentence" lang="fi"><InSentence w={word} /></p>}
        <p>{word.fi !== writeTarget(word) && <>Словникова форма: <span lang="fi">{word.fi}</span> — </>}{word.uk}</p></> : <p className="word-big" data-testid="word-meaning">{word.uk}</p>}
      {word.sentence_uk && <p className="muted">{word.sentence_uk}</p>}
      {/* one recording beside the answer: the living voice when there is one, the synthetic reading of the sentence otherwise */}
      {!heard && !livePhrase(word.fi) && <SentenceRecording key={word.key} sentence={word.sentence_fi} context="learn-after" />}
      <WordForms fi={word.fi} />
      {word.cue && <p>Твоя асоціація: {word.cue}</p>}
      <WordPicture word={word} store={store} own={own} />
      {livePhrase(word.fi)?.fi !== word.sentence_fi && <LiveWord key={`live:${word.key}`} word={word} />}
    </div>
  );
}

const VERDICT: Record<Exclude<WordSession["verdict"], "exact" | null>, string> = {
  dots: "Літери ті самі, але крапки над ä чи ö змінюють слово.",
  base: "Це словникова форма. У реченні потрібна інша.",
  form: "Слово те саме, але у формі з речення. Назва предмета — у словниковій формі.",
  close: "Майже. Подивись на підкреслені літери.",
  different: "У словнику записано інше.",
};
/** The same verdicts for a word written by ear: what sounded, not what the dictionary holds. */
const HEARD: typeof VERDICT = { ...VERDICT, base: "Це словникова форма. У записі звучить інша.", form: "Це слово, але в іншій формі.",
  close: "Майже. Послухай підкреслені літери ще раз: у фінській довгий і короткий звук — різні слова.", different: "У записі звучить інше слово." };
/** The learner's spelling beside the saved one; letters that were missing are underlined and named for a screen reader. */
function Verdict({ s, target }: { s: WordSession; target: string }) {
  if (s.verdict === "exact") return <p className="feedback" role="status"><Icon name="ok" /> <strong lang="fi">{target}</strong></p>;
  const back = s.queue[0]!.retry >= WORD_RETRIES_MAX ? "Слово повернеться завтра." : s.queue.length === 1 ? "Далі напишеш його ще раз." : "Слово повернеться за кілька карток.";
  const diff = spellingDiff(s.answer, target), missed = diff.filter(d => !d.given && d.ch.trim());
  return (
    <div className="feedback" role="status" data-testid="word-verdict" data-verdict={s.verdict ?? ""}>
      {s.answer && <p>{s.queue[0]!.task === "dictate" ? HEARD[s.verdict as keyof typeof VERDICT] : VERDICT[s.verdict as keyof typeof VERDICT]}</p>}
      <p className="word-big" lang="fi">{s.answer && s.verdict !== "different" ? <><span aria-hidden="true">{diff.map((d, i) => d.given ? d.ch : <u key={i}>{d.ch}</u>)}</span><span className="visually-hidden">{target}</span></> : target}</p>
      {s.answer && <p>Твоя відповідь: <span lang="fi">{s.answer}</span>{s.verdict === "close" && missed.length > 0 && <span className="visually-hidden">. Не вистачає літер: {missed.map(d => d.ch).join(", ")}</span>}</p>}
      <p className="muted">{back}</p>
    </div>
  );
}

/** keyword-mnemonic-retrieval: only for a word that did not come back by itself (it is the first hint next time), and only if the learner wants it. */
function CueNote({ word, own, store, onWords, repository, snapshot, onSaved }: { word: StudyWord; own: StoredWord | undefined } & Pick<StudyProps, "store" | "onWords" | "repository" | "snapshot" | "onSaved">) {
  const id = useId();
  const [cue, setCue] = useState(word.cue);
  const [state, setState] = useState<"idle" | "saving" | "saved" | { error: string }>("idle");
  async function save() {
    setState("saving");
    try {
      if (own) { await store.edit(word.key, own.revision, { ...own.word, cue }); await onWords(); }
      else { const card = snapshot.state.cards[word.key]!; onSaved(await repository.commit({ ...snapshot.state, cards: { ...snapshot.state.cards, [word.key]: withOwnCue(card, cue) } }, snapshot.revision)); }
      setState("saved");
    } catch (e) { setState({ error: writeFailureAdvice(e) }); }
  }
  return (
    <details className="word-more">
      <summary>{word.cue ? "Змінити свою асоціацію" : "Додати свою асоціацію"}</summary>
      <label className="field" htmlFor={id}>Що допоможе згадати <span lang="fi">{word.fi}</span>?</label>
      <input id={id} className="answer" lang="uk" maxLength={own ? OWN_WORD_MAX.cue : OWN_CUE_MAX_CHARS} value={cue} onChange={e => { setCue(e.target.value); setState("idle"); }} />
      <div className="actions"><button type="button" className="btn secondary" disabled={state === "saving" || cue.trim() === word.cue} onClick={() => void save()}>Зберегти асоціацію</button></div>
      <p role="status">{state === "saved" && "Збережено."}</p>
      {typeof state === "object" && <p className="feedback error" role="alert">{state.error}</p>}
    </details>
  );
}

/** The end of a session: what was recalled at the first try and when each word returns. No score, no streak. */
function Done({ s, chosen, live, own, store, onWords, onList, onAgain, onHear, title, words, listLabel = "До словника" }: {
  listLabel?: string;
  s: WordSession; chosen: readonly StudyWord[]; live: ReadonlyMap<string, StudyWord>; title: React.RefObject<HTMLHeadingElement | null>; onList: () => void; onAgain: () => void; onHear?: (keys: string[]) => void;
} & Pick<StudyProps, "own" | "store" | "onWords" | "words">) {
  const today = localDate(), answered = chosen.filter(w => Object.hasOwn(s.first, w.key)), firstTry = answered.filter(w => s.first[w.key] !== "no").length, helped = answered.filter(w => s.first[w.key] === "hint").length;
  const more = wordsDue(words, today).length, toHear = answered.filter(canHear).map(w => w.key);
  // one new sentence with a word of this session — the one that was hardest, if it is the learner's own entry
  const forText = answered.find(w => s.first[w.key] === "no" && own.has(w.key)) ?? answered.find(w => s.first[w.key] === "hint" && own.has(w.key)) ?? answered.find(w => own.has(w.key));
  return (
    <section className="panel" aria-labelledby="ws-title" data-testid="word-done">
      <Eyebrow accent="reading">Мій словник</Eyebrow>
      <h1 id="ws-title" ref={title} tabIndex={-1}>{answered.length ? "Готово на зараз" : chosen.length ? "Відповідей не було" : "На сьогодні слів немає"}</h1>
      {answered.length === 0 && chosen.length > 0 && <p>До розкладу нічого не записано: слова чекають, як і раніше.</p>}
      {answered.length > 0 && <>
        <p>З першої спроби згадано {firstTry} з {countUk(answered.length, ["слова", "слів", "слів"])}{helped > 0 && <>, з них {helped} з підказкою</>}.</p>
        <ul className="skill-lines" aria-label="Слова цього заняття">
          {answered.map(w => { const at = live.get(w.key) ?? w; return (
            <li key={w.key}><strong lang="fi">{at.fi}</strong> — {at.uk}<br /><span className="muted">{{ own: "згадано", hint: "згадано з підказкою", no: "не з першої спроби" }[s.first[w.key]!]} · повернеться {at.card.due > today ? whenUk(at.card.due, today) : "сьогодні"}</span></li>); })}
        </ul>
      </>}
      {forText && <OwnSentence key={forText.key} word={live.get(forText.key) ?? forText} own={own.get(forText.key)!} store={store} onWords={onWords} />}
      <div className="actions">
        {more > 0 && <button type="button" className="btn" onClick={onAgain}>Далі: ще {countUk(Math.min(more, WORD_SESSION_SIZE), FORMS)}</button>}
        {onHear && toHear.length >= 3 && <button type="button" className={more > 0 ? "btn secondary" : "btn"} onClick={() => onHear(toHear)}>Ті самі слова на слух</button>}
        <button type="button" className={more > 0 || (onHear && toHear.length >= 3) ? "btn secondary" : "btn"} onClick={onList}>{listLabel}</button>
      </div>
    </section>
  );
}
/** chunk-learning, isolated-word-lists-only: a word is learned when it is used. Optional, ungraded, kept with the word. */
export function OwnSentence({ word, own, store, onWords }: { word: StudyWord; own: StoredWord; store: WordStore; onWords: () => Promise<void> }) {
  const id = useId();
  const [text, setText] = useState(own.word.own_fi);
  const [state, setState] = useState<"idle" | "saving" | "saved" | { error: string }>("idle");
  async function save() {
    setState("saving");
    try { await store.edit(own.word.id, own.revision, { ...own.word, own_fi: text }); await onWords(); setState("saved"); }
    catch (e) { setState({ error: writeFailureAdvice(e) }); }
  }
  return (
    <div className="word-own">
      <label className="field" htmlFor={id}>Своє речення зі словом <span lang="fi">{word.fi}</span> (за бажанням)</label>
      <textarea id={id} className="answer" lang="fi" rows={2} maxLength={OWN_WORD_MAX.sentence} value={text} onChange={e => { setText(e.target.value); setState("idle"); }} />
      <FinnishLetters target={id} />
      <div className="actions"><button type="button" className="btn secondary" disabled={state === "saving" || !text.trim() || text.trim() === own.word.own_fi} onClick={() => void save()}>Зберегти речення</button></div>
      <p role="status">{state === "saved" && "Збережено біля слова. Не оцінюється."}</p>
      {typeof state === "object" && <p className="feedback error" role="alert">{state.error}</p>}
      {state === "saved" && <OwnTextLook id="word-own" texts={[text]} />}
    </div>
  );
}

/** «Знайти пари»: recognition, a warm-up before recall. Nothing is saved and the schedule does not move. */
export function WordPairs({ words, onList, onLearn }: { words: readonly StudyWord[]; onList: () => void; onLearn: () => void }) {
  const [round, setRound] = useState(0);
  // every round starts from another place of the list, so all words get their turn
  const board = useMemo(() => pairWords([...words.slice((round * 5) % Math.max(1, words.length)), ...words.slice(0, (round * 5) % Math.max(1, words.length))]), [round]);
  const order = useMemo(() => board ? shuffled(board.length, n => Math.floor(Math.random() * n)) : [], [board]);
  const [left, setLeft] = useState<string | null>(null), [right, setRight] = useState<string | null>(null);
  const [found, setFound] = useState<readonly string[]>([]);
  const [note, setNote] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { setLeft(null); setRight(null); setFound([]); setNote(""); if (round > 0 && title.current) focusQuietly(title.current); }, [round]);
  if (!board) return (
    <section className="panel" aria-labelledby="wp-title"><Eyebrow accent="reading">Мій словник</Eyebrow><h1 id="wp-title" tabIndex={-1}>Знайти пари</h1>
      <p>Для пар потрібно щонайменше три слова з різними значеннями.</p>
      <div className="actions"><button type="button" className="btn" onClick={onList}>До словника</button></div></section>);
  const press = (side: "left" | "right", key: string) => {
    const l = side === "left" ? key : left, r = side === "right" ? key : right;
    if (!l || !r) { setLeft(l); setRight(r); setNote(""); return; }
    setLeft(null); setRight(null);
    if (l === r) { const all = [...found, l]; setFound(all); setNote(all.length === board.length ? "Усі пари знайдено." : "Пара."); }
    else setNote("Це не пара. Спробуй інше значення.");
  };
  const cell = (w: StudyWord, side: "left" | "right") => {
    const done = found.includes(w.key);
    return <li key={w.key}><button type="button" className="pair-cell" aria-pressed={(side === "left" ? left : right) === w.key} disabled={done} onClick={() => press(side, w.key)}>
      {done && <Icon name="ok" size={16} />}{side === "left" ? <span lang="fi">{w.fi}</span> : <span>{w.uk}</span>}</button></li>;
  };
  const all = found.length === board.length;
  return (
    <section className="panel" aria-labelledby="wp-title" data-testid="word-pairs">
      <Eyebrow accent="reading">Мій словник · розминка</Eyebrow>
      <h1 id="wp-title" ref={title} tabIndex={-1}>Знайти пари</h1>
      <p className="muted">Обери слово, потім його значення. На розклад повторень це не впливає.</p>
      <div className="pair-board"><ul aria-label="Фінські слова">{board.map(w => cell(w, "left"))}</ul><ul aria-label="Значення">{order.map(i => cell(board[i]!, "right"))}</ul></div>
      <p role="status" className="pair-note">{note}</p>
      <div className="actions">
        {all && <button type="button" className="btn" onClick={onLearn}>Тепер згадати самостійно</button>}
        {all && words.length > board.length && <button type="button" className="btn secondary" onClick={() => setRound(n => n + 1)}>Інші пари</button>}
        <button type="button" className="btn secondary" onClick={onList}>До словника</button>
      </div>
    </section>
  );
}
