import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { addedOn, DAILY_NEW, followedGuide, goalPlaces, localDate, newWordQueue, pickDone, pickReducer, repeatsADay, startPick, wordKey, wordsDue, WORD_SESSION_SIZE, type CoreRecord, type DailyNew } from "@hospodar/domain";
import { guideToday } from "../content/guide.ts";
import { dailyPool, entryInput, type LexiconEntry } from "../content/lexicon.ts";
import { wordsFrom } from "../content/wordLevels.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { readCoreWords, readDailyNew, saveCoreAnswer, saveDailyNew } from "../storage/coreWords.ts";
import { readGoals } from "../storage/goals.ts";
import { SayWord, useFinnishVoice } from "../ui/DeviceVoice.tsx";
import { countUk } from "../ui/formatUk.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { focusQuietly } from "../ui/stepStart.ts";
import { wordErrorUk } from "../ui/wordErrorUk.ts";
import { WordPicture } from "../ui/WordPicture.tsx";
import { FORMS_PAGE, TODAY_LEARN, TODAY_NEW, TODAY_PAGE } from "./wordPages.ts";
import { InSentence, SentenceRecording, WordForms, type StudyProps } from "./WordStudy.tsx";
import { useForms } from "./FormDrill.tsx";
import { useTaskOpen } from "../ui/taskOpen.ts";

const FORMS = ["слово", "слова", "слів"] as const, NEW = ["нове слово", "нові слова", "нових слів"] as const;
type Props = StudyProps & { go: (page: string | null) => void };
/** A list of the app's words to look through instead of the daily portion: one stage and type (screens/WordTypes.tsx). */
export interface NewFrom { title: string; entries: readonly LexiconEntry[]; want: number; back: string }
/** The words that could be new today, with what the learner said about them on other days. The guide begins with the words of its stage. */
const useQueue = ({ words, snapshot }: Pick<StudyProps, "words" | "snapshot">, record: CoreRecord, from?: NewFrom) => useMemo(() => {
  const goals = readGoals(), named = (e: LexiconEntry) => ({ ...e, id: e.ref, word_fi: e.fi }), mine = new Set(words.map(w => wordKey(w.fi)));
  const list = from ? from.entries : followedGuide(goals) ? wordsFrom(guideToday(snapshot.state, goals)!.at, goalPlaces(goals)) : null;
  if (list) return newWordQueue(list.map(named), [], record, mine);
  const pool = dailyPool(goalPlaces(goals));
  return newWordQueue(pool.core.map(named), pool.themed.map(named), record, mine);
}, [words, record]);

/** «Слова на сьогодні» (domain dailyWords.ts): first what came back, then a few new words. One main step at a time. */
export function DailyWords({ words, own, go, snapshot }: Props) {
  const today = localDate(), [portion, setPortion] = useState<DailyNew>(readDailyNew), [record] = useState(readCoreWords);
  const due = wordsDue(words, today).length, added = addedOn([...own.values()].map(w => w.word), today), queue = useQueue({ words, snapshot }, record), forms = useForms(words);
  const left = Math.min(Math.max(0, portion - added), queue.waiting.length + queue.fresh.length), done = due === 0 && left === 0, shapes = forms.next.length;
  return (
    <section className="panel" aria-labelledby="day-title" data-testid="daily-words">
      <Eyebrow accent="reading">Мій словник</Eyebrow>
      <h1 id="day-title" tabIndex={-1}>Слова на сьогодні</h1>
      <p>{done ? "На сьогодні все. Завтра повернуться слова, яким настав час." : "Спершу згадай ті, що повернулися, потім візьми кілька нових."}</p>
      <ul className="skill-lines">
        <li data-testid="day-due">Повторити: <strong>{due}</strong></li>
        <li data-testid="day-new">Нові: {added > 0 ? <>сьогодні додано <strong>{added}</strong>{left > 0 && `, ще ${left}`}</> : <strong>{left}</strong>}</li>
        {shapes > 0 && <li data-testid="day-forms">Форми слів, які ти вчиш: <strong>{shapes}</strong></li>}
      </ul>
      <div className="actions">
        {due > 0 && <button type="button" className="btn" onClick={() => go(TODAY_LEARN)}>Повторити: {countUk(Math.min(due, WORD_SESSION_SIZE), FORMS)}</button>}
        {left > 0 && <button type="button" className={due > 0 ? "btn secondary" : "btn"} onClick={() => go(TODAY_NEW)}>Знайти {countUk(left, NEW)}</button>}
        {shapes > 0 && <button type="button" className={done ? "btn" : "btn secondary"} onClick={() => go(FORMS_PAGE)}>Форми слів</button>}
        <button type="button" className={done && !shapes ? "btn" : "btn secondary"} onClick={() => go(null)}>До словника</button>
      </div>
      <fieldset className="choices-set"><legend>Скільки нових слів на день</legend>
        {DAILY_NEW.map(n => <label key={n} className="radio"><input type="radio" name="daily-new" checked={portion === n} onChange={() => { setPortion(n); saveDailyNew(n); }} /> <span>{n} <small className="muted">· згодом близько {repeatsADay(n)} повторень на день</small></span></label>)}
      </fieldset>
      <p className="muted">Кожне слово повертається через 1, 3, 7, 14 і 30 днів. Якщо повторень забагато, візьми менше нових. Пропущений день нічого не забирає.</p>
    </section>
  );
}

/** The search for new words: recall first, then the meaning; a known word is passed over, an unknown one is learned right after. */
export function FindNew({ words, own, store, onWords, go, snapshot, onLearn, from }: Props & { onLearn: (fi: readonly string[]) => void; from?: NewFrom }) {
  const [record] = useState(readCoreWords), q = useQueue({ words, snapshot }, record, from), heading = from?.title ?? "Слова на сьогодні";
  const [all] = useState(() => [...q.waiting, ...q.fresh]);                                          // the search keeps its order while answers are being saved
  const [pick, setPick] = useState(() => startPick(q, from?.want ?? Math.max(1, readDailyNew() - addedOn([...own.values()].map(w => w.word), localDate()))));
  const [error, setError] = useState<{ text: string; known: boolean | null } | null>(null), [saving, setSaving] = useState(false);
  const voice = useFinnishVoice(), title = useRef<HTMLHeadingElement>(null), first = useRef(true);
  const done = pickDone(pick), word = done ? undefined : all.find(w => w.id === pick.ids[pick.at]), found = pick.found.map(id => all.find(w => w.id === id)!);
  useLayoutEffect(() => { if (first.current) { first.current = false; return; } window.scrollTo(0, 0); if (title.current) focusQuietly(title.current); }, [pick.at, done]);
  const back = () => go(from?.back ?? TODAY_PAGE);
  useTaskOpen(!!word);
  async function learn() {
    setSaving(true); setError(null);
    try { await store.addMany(found.map(entryInput)); await onWords(); onLearn(found.map(w => w.fi)); }
    catch (e) { setError({ text: wordErrorUk(e), known: null }); setSaving(false); }
  }
  const answer = (known: boolean) => {
    try { saveCoreAnswer(word!.id, known, localDate()); setError(null); setPick(p => pickReducer(p, { type: "JUDGE", known })); }
    catch (e) { setError({ text: writeFailureAdvice(e), known }); }
  };
  if (!word) return (
    <section className="panel" aria-labelledby="new-title" data-testid="new-found">
      <Eyebrow accent="reading">{heading}</Eyebrow>
      <h1 id="new-title" ref={title} tabIndex={-1}>{found.length ? `Твої ${countUk(found.length, NEW)}` : "Нових слів більше немає"}</h1>
      {found.length > 0 ? <>
        <p>Прочитай їх у реченнях. Далі згадуй значення; що не згадалося, повернеться ще в цьому занятті.</p>
        <ul className="word-set" aria-label="Нові слова">
          {found.map(e => <li key={e.id}><div className="word-new"><span><strong lang="fi">{e.fi}</strong> — {e.uk}<br /><span lang="fi"><InSentence w={{ sentence_fi: e.sentence_fi, mark: e.mark ?? "" }} /></span><br /><small className="muted">{e.sentence_uk}</small></span>
            <WordPicture word={{ key: e.ref, photoId: e.photoId }} store={store} small /></div></li>)}
        </ul>
      </> : <p>{from ? "Усі слова цього списку ти вже знаєш або маєш у словнику." : "Усі слова застосунку ти вже знаєш або маєш у словнику. Далі додавай ті, що трапляються в текстах."}</p>}
      {error && <p className="feedback error" role="alert">{error.text}</p>}
      <div className="actions">{found.length > 0 && <button type="button" className="btn" disabled={saving} onClick={() => void learn()}>{saving ? "Зберігаю…" : "Вчити ці слова"}</button>}
        <button type="button" className={found.length ? "btn secondary" : "btn"} onClick={back}>Назад</button></div>
    </section>
  );
  return (
    <section className="panel word-study" aria-labelledby="new-word" data-testid="new-check">
      <Eyebrow accent="reading">{heading} · знайдено {found.length} з {pick.want}</Eyebrow>
      <h1 id="new-word" ref={title} tabIndex={-1}>{pick.shown ? "Звір значення" : "Знаєш це слово?"}</h1>
      <div className="prompt" lang="fi"><p className="word-big">{word.fi}</p></div>
      <SayWord key={word.id} text={word.fi} voice={voice} />
      {!pick.shown ? <>
        <p>Згадай, що воно означає, і лише тоді подивись.</p>
        <div className="actions"><button type="button" className="btn" onClick={() => setPick(p => pickReducer(p, { type: "SHOW" }))}>Показати значення</button></div>
      </> : <>
        <div className="word-answer">
          <p className="word-big" data-testid="word-meaning">{word.uk}</p>
          <p className="word-sentence" lang="fi"><InSentence w={{ sentence_fi: word.sentence_fi, mark: word.mark ?? "" }} /></p>
          <p className="muted">{word.sentence_uk}</p>
          <SentenceRecording key={word.id} sentence={word.sentence_fi} context="learn-after" />
          <WordForms fi={word.fi} />
        </div>
        {!error && <p className="muted">Чи згадалося саме це значення?</p>}
        <div className="actions"><button type="button" className="btn" onClick={() => answer(true)}>Знаю</button>
          <button type="button" className="btn secondary" onClick={() => answer(false)}>Ще ні</button></div>
      </>}
      {error && <div className="feedback error" role="alert"><p>Відповідь НЕ збережено. {error.text}</p>{error.known !== null && <button type="button" className="btn secondary" onClick={() => answer(error.known!)}>Повторити збереження</button>}</div>}
      <p className="word-leave"><button type="button" className="link-btn" onClick={found.length > 0 ? () => setPick(p => ({ ...p, want: p.found.length })) : back}>{found.length > 0 ? "Досить, вчити знайдені" : "Завершити зараз"}</button></p>
    </section>
  );
}
