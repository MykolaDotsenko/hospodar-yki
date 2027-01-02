import { useEffect, useMemo, useRef, useState } from "react";
import { FieldStrip, WordFieldPage } from "../ui/WordField.tsx";
import { localDate, PLACE_IDS, wordKey, wordReady, wordsDue, WORD_SESSION_SIZE, type LearnerState, type PlaceId, type StudyWord } from "@hospodar/domain";
import { entryInput, examDayWords, instructionWords, linkWords, lookUp, THEME_WORDS, themeVocabulary, themeWords, THINGS, type InstructionGroup, type LexiconEntry, type LinkGroup } from "../content/lexicon.ts";
import { meaningOf } from "../content/wordLook.ts";
import { withoutMarked } from "../content/myWords.ts";
import { freeTexts } from "../content/ownTextLabels.ts";
import { canHear } from "../content/wordAudio.ts";
import { places } from "../content/places.ts";
import { SayWord, useFinnishVoice } from "../ui/DeviceVoice.tsx";
import { countUk, dateUk, whenUk } from "../ui/formatUk.ts";
import { Icon } from "../ui/icons.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { WordPicture } from "../ui/WordPicture.tsx";
import { useUsedWords } from "../ui/WordsInText.tsx";
import { CORE_PAGE, CoreWords } from "./CoreWords.tsx";
import { CROSSWORD_PAGE, CrosswordPage } from "./CrosswordScreen.tsx";
import { DailyWords, FindNew } from "./DailyWords.tsx";
import { FIELD_PAGE, FORMS_PAGE, LOOK_PAGE, TODAY_LEARN, TODAY_NEW, TODAY_PAGE, TYPES_PAGE } from "./wordPages.ts";
import { WordLookScreen } from "./WordLookScreen.tsx";
import { FormDrill, useForms } from "./FormDrill.tsx";
import { WordTypes } from "./WordTypes.tsx";
import { WordForm, WordListPaste } from "./WordForm.tsx";
import { inDictionary, WordSet } from "./WordSet.tsx";
import { wordErrorUk } from "../ui/wordErrorUk.ts";
import { InSentence, nameable, OwnSentence, LiveWord, SentenceRecording, WordForms, WordPairs, WordStudy, type StudyProps } from "./WordStudy.tsx";

const FORMS = ["слово", "слова", "слів"] as const;
/** The dictionary's own pages; anything else in the address is the key of a word. */
const at = (part: string, id: string) => `${part}:${id}`;

/**
 * «Мій словник»: the words the learner wants to keep — added by hand, from the app's words, or caught in a text — and
 * the ways to learn them. One list for own entries and marked words. `page` comes from the app's history, so the phone's
 * Back returns from a word or a session to the list.
 */
export function WordsScreen({ page, go, onHome, onRule, unreadable, ...p }: StudyProps & { onRule: (id: string) => void; page: string | null; go: (page: string | null) => void; onHome: () => void; unreadable: number }) {
  const [run, setRun] = useState(0);
  const [only, setOnly] = useState<readonly string[] | null>(null);          // the words of the session just finished, once more by ear
  const [fresh, setFresh] = useState<readonly string[]>([]);                 // the words just found in «Слова на сьогодні»
  const study = (mode: string | null) => { setOnly(null); go(mode); };
  const list = () => go(null);
  const [part, id] = page ? [page.split(":")[0]!, page.slice(page.indexOf(":") + 1)] : ["", ""];
  const editing = part === "edit" ? p.own.get(id) : undefined;
  const word = page ? p.words.find(w => w.key === page) : undefined;
  if (page === "add") return <WordForm store={p.store} words={p.words} word={null} onSaved={p.onWords} onOpen={go} onDone={list} />;
  if (editing) return <WordForm key={id} store={p.store} words={p.words} word={editing} onSaved={p.onWords} onOpen={go} onDone={() => go(id)} />;
  if (page === "paste") return <WordListPaste store={p.store} words={p.words} onSaved={p.onWords} onDone={list} />;
  if (page === "sets") return <Sets words={p.words} open={x => go(at("set", x))} onList={list} />;
  if (page === INSTRUCTION_SET) return <WordSet key={id} title="Слова завдань та інструкцій" lead="Цими словами формулюють завдання. Коли вони знайомі, увага лишається на самій відповіді. Познач ті, яких іще не знаєш."
    groups={INSTRUCTION_GROUPS.map(g => ({ title: g.title, entries: instructionWords(g.id) }))} {...p} back={{ label: "Інші теми", go: () => go("sets") }} onLearn={() => go("learn")} />;
  if (page === DAY_SET) return <WordSet key={id} title="Слова дня іспиту" lead="Ці слова чутно й видно в день іспиту: у листі від місця проведення, на дверях, від наглядачів."
    groups={dayGroups()} {...p} back={{ label: "Інші теми", go: () => go("sets") }} onLearn={() => go("learn")} />;
  if (page === LINK_SET) return <WordSet key={id} title="Слова, що зв'язують думки" lead="Без цих слів речення стоять окремо. Познач кілька, а потім використай їх у своєму тексті чи розповіді."
    groups={LINK_GROUPS.map(g => ({ title: g.title, entries: linkWords(g.id) }))} {...p} back={{ label: "Інші теми", go: () => go("sets") }} onLearn={() => go("learn")} />;
  if (part === "set" && PLACE_IDS.some(x => x === id)) return <ThemeSet key={id} place={id as PlaceId} {...p} onSets={() => go("sets")} onLearn={() => go("learn")} />;
  if (page === TODAY_PAGE) return <DailyWords {...p} go={x => { setFresh([]); go(x); }} />;
  if (page === TODAY_NEW) return <FindNew key={run} {...p} go={go} onLearn={fi => { setFresh(fi); go(TODAY_LEARN); window.scrollTo(0, 0); }} />;
  if (page === TODAY_LEARN) return <WordStudy key={`${page}${run}`} mode="learn" {...p} onList={() => go(TODAY_PAGE)} listLabel="До слів на сьогодні" only={fresh.length ? p.words.filter(w => fresh.includes(w.fi)).map(w => w.key) : null}
    onAgain={() => { setFresh([]); setRun(n => n + 1); window.scrollTo(0, 0); }} onHear={keys => { setOnly(keys); go("hear"); window.scrollTo(0, 0); }} />;
  if (page === LOOK_PAGE) return <WordLookScreen words={p.words} store={p.store} onWords={p.onWords} onOpen={go} onRule={onRule} onList={list} />;
  if (page === FIELD_PAGE) return <WordFieldPage words={p.words} onWord={go} onLearn={() => go("learn")} onList={list} />;
  if (page === FORMS_PAGE) return <FormDrill key={`forms${run}`} words={p.words} back={{ label: "До слів на сьогодні", go: () => go(TODAY_PAGE) }} onAgain={() => { setRun(n => n + 1); window.scrollTo(0, 0); }} />;
  if (part === TYPES_PAGE) return <WordTypes page={page!} {...p} go={go} />;
  if (part === CORE_PAGE) return <CoreWords page={page!} {...p} go={go} />;
  if (part === CROSSWORD_PAGE) return <CrosswordPage page={page!} {...p} go={go} onHear={keys => { setOnly(keys); go("hear"); window.scrollTo(0, 0); }} />;
  if (page === "learn" || page === "cards" || page === "write" || page === "photo" || page === "hear") return <WordStudy key={`${page}${run}`} mode={page} {...p} onList={list} only={only}
    onAgain={() => { setOnly(null); setRun(n => n + 1); window.scrollTo(0, 0); }} onHear={keys => { setOnly(keys); go("hear"); window.scrollTo(0, 0); }} />;
  if (page === "pairs") return <WordPairs words={p.words.filter(wordReady)} onList={list} onLearn={() => go("cards")} />;
  if (word) return <WordPage key={word.key} word={word} {...p} onEdit={() => go(at("edit", word.key))} onList={list} />;
  return <WordList {...p} unreadable={unreadable} missing={!!page} go={study} onHome={onHome} />;
}

type Show = "all" | "due" | "hard" | "empty" | "used";
const PAGE = 60;

function WordList({ words, own, store, snapshot, go, onHome, unreadable, missing }: StudyProps & { go: (page: string | null) => void; onHome: () => void; unreadable: number; missing: boolean }) {
  const today = localDate();
  const [find, setFind] = useState(""), [show, setShow] = useState<Show>("all"), [limit, setLimit] = useState(PAGE);
  const due = wordsDue(words, today), ready = words.filter(wordReady), empty = words.length - ready.length, named = ready.filter(w => nameable(w, own)).length, voiced = ready.filter(canHear).length;
  const next = due.length === 0 ? ready.map(w => w.card.due).sort()[0] : undefined;
  const q = wordKey(find), qUk = find.trim().toLocaleLowerCase("uk");
  const hard = (w: StudyWord) => w.card.failures >= 2 && w.card.stage < 3;
  const mine = useMemo(() => show === "used" ? freeTexts(snapshot.state) : [], [show, snapshot.state]), read = useUsedWords(mine, show === "used" ? ready : []);
  const used = useMemo(() => new Set((read ?? []).flat().map(u => u.key)), [read]), reading = show === "used" && mine.length > 0 && ready.length > 0 && !read;
  const shown = words.filter(w => (show === "all" || (show === "used" ? used.has(w.key) : show === "due" ? due.includes(w) : show === "empty" ? !wordReady(w) : hard(w))) &&
    (!qUk || wordKey(w.fi).includes(q || "\u0000") || w.uk.toLocaleLowerCase("uk").includes(qUk)));
  const session = Math.min(due.length, WORD_SESSION_SIZE), shapes = useForms(ready).next.length;
  return (
    <section className="panel word-list-screen" aria-labelledby="wd-title">
      <Eyebrow accent="reading">Слова, які ти хочеш знати</Eyebrow>
      <h1 id="wd-title" tabIndex={-1}>Мій словник</h1>
      {missing && <p className="feedback warn" role="status">Цього слова в словнику вже немає.</p>}
      {unreadable > 0 && <p className="feedback warn" role="alert">{countUk(unreadable, FORMS)} не вдалося прочитати. {unreadable === 1 ? "Воно лишається" : "Вони лишаються"} на пристрої, але тут не показано.</p>}
      {words.length === 0 ? <>
        <p>Зберігай сюди слова, які зустрічаєш, і вчи їх картками та на письмі: разом із реченням і фото.</p>
        <div className="actions"><button type="button" className="btn" data-testid="to-today" onClick={() => go(TODAY_PAGE)}>Слова на сьогодні</button><button type="button" className="btn secondary" onClick={() => go("add")}>Додати перше слово</button></div>
        <ul className="choices">
          <li><button type="button" className="choice" data-testid="to-look" onClick={() => go(LOOK_PAGE)}><span>Знайти слово в будь-якій формі</span><small>Словникова форма, значення й що каже кожне закінчення</small></button></li>
          <li><button type="button" className="choice" data-testid="to-types" onClick={() => go(TYPES_PAGE)}><span>За типами й рівнями</span><small>Дієслова, іменники, прикметники… від A1.3 до B2.1</small></button></li>
          <li><button type="button" className="choice" onClick={() => go("sets")}><span>Готові набори за темами</span><small>Слова й фрази з реченнями та фото: обери, які потрібні</small></button></li>
          <li><button type="button" className="choice" onClick={() => go(CORE_PAGE)}><span>Базові слова</span><small>Найуживаніші слова фінської: перевір, які ти вже знаєш, і візьми решту</small></button></li>
          <li><button type="button" className="choice" onClick={() => go("paste")}><span>Додати списком</span><small>Із нотаток, таблиці або Quizlet</small></button></li>
        </ul>
        <CatchHint />
      </> : <>
        <p data-testid="word-count">У словнику {countUk(words.length, FORMS)}. {due.length ? <>На сьогодні: <strong>{due.length}</strong>.</> : ready.length === 0 ? "Допиши значення, щоб почати вчити." : <>На сьогодні все. Наступне повторення — {whenUk(next!, today)}.</>}{empty > 0 && ready.length > 0 && ` Ще без значення: ${empty}.`}</p>
        <div className="actions">
          {due.length > 0 && <button type="button" className="btn" onClick={() => go("learn")}>Вчити: {countUk(session, FORMS)}</button>}
          <button type="button" className={due.length ? "btn secondary" : "btn"} data-testid="to-today" onClick={() => go(TODAY_PAGE)}>Слова на сьогодні</button>
          <button type="button" className="btn secondary" onClick={() => go("add")}>Додати слово</button>
        </div>
        <ul className="choices"><li><button type="button" className="choice" data-testid="to-look" onClick={() => go(LOOK_PAGE)}><span>Знайти слово в будь-якій формі</span><small>Словникова форма, значення й що каже кожне закінчення</small></button></li></ul>
        {ready.length > 0 && <>
          <h2>Як вчити</h2>
          <ul className="choices">
            <li><button type="button" className="choice" onClick={() => go("cards")}><span>Картки</span><small>Слово в реченні: згадай значення, потім звір</small></button></li>
            <li><button type="button" className="choice" onClick={() => go("write")}><span>Написати слово</span><small>Значення, фото й речення з пропуском: напиши фінською</small></button></li>
            {shapes > 0 && <li><button type="button" className="choice" data-testid="to-forms" onClick={() => go(FORMS_PAGE)}><span>Форми слова</span><small>Згадай форму, якої потребує речення: <span lang="fi">haen, haki, hakenut</span>. Чекає: {shapes}</small></button></li>}
            {voiced >= 3 && <li><button type="button" className="choice" onClick={() => go("hear")}><span>На слух</span><small>Речення із запису: спершу зрозумій, згодом напиши почуте слово; частину читають носії</small></button></li>}
            {named >= 3 && <li><button type="button" className="choice" onClick={() => go("photo")}><span>Що на фото?</span><small>Лише фото предмета: напиши його назву фінською</small></button></li>}
            <li><button type="button" className="choice" onClick={() => go(CROSSWORD_PAGE)}><span>Кросворд</span><small>Згадай слово за значенням і впиши: його літери допоможуть із сусіднім</small></button></li>
            {ready.length >= 3 && <li><button type="button" className="choice" onClick={() => go("pairs")}><span>Знайти пари</span><small>Коротка розминка</small></button></li>}
          </ul>
        </>}
        {ready.length > 0 && <FieldStrip words={words} onOpen={() => go(FIELD_PAGE)} />}
        <h2>Поповнити</h2>
        <ul className="choices">
          <li><button type="button" className="choice" data-testid="to-types" onClick={() => go(TYPES_PAGE)}><span>За типами й рівнями</span><small>Дієслова, іменники, прикметники… від A1.3 до B2.1</small></button></li>
          <li><button type="button" className="choice" onClick={() => go("sets")}><span>Готові набори за темами</span><small>Слова й фрази з реченнями та фото</small></button></li>
          <li><button type="button" className="choice" onClick={() => go(CORE_PAGE)}><span>Базові слова</span><small>Найуживаніші слова фінської: перевір, які ти вже знаєш, і візьми решту</small></button></li>
          <li><button type="button" className="choice" onClick={() => go("paste")}><span>Додати списком</span><small>Із нотаток, таблиці або Quizlet</small></button></li>
        </ul>
        <CatchHint />
        <h2 id="wd-all">Усі слова</h2>
        <div className="list-filter" role="search">
          <label htmlFor="wd-find">Знайти серед своїх слів</label>
          <input id="wd-find" type="search" className="answer" value={find} onChange={e => { setFind(e.target.value); setLimit(PAGE); }} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          <label htmlFor="wd-show">Показати</label>
          <select id="wd-show" value={show} onChange={e => { setShow(e.target.value as Show); setLimit(PAGE); }}>
            <option value="all">усі слова ({words.length})</option><option value="due">на сьогодні ({due.length})</option>
            <option value="hard">важкі ({words.filter(hard).length})</option><option value="empty">без значення ({empty})</option>
            <option value="used">є в моїх останніх текстах</option>
          </select>
        </div>
        <p className="muted" role="status">{reading ? "Перечитую твої тексти…" : shown.length === words.length ? "" : shown.length ? `Знайдено: ${shown.length}.` : "Нічого не знайдено."}</p>
        <ul className="choices word-rows" aria-labelledby="wd-all">
          {shown.slice(0, limit).map(w => <li key={w.key}><button type="button" className="choice word-row" data-testid="word-row" onClick={() => go(w.key)}>
            <span className="word-row-text"><span lang="fi" className="word-row-fi">{w.fi}</span><span>{w.uk || "значення ще немає"}</span>
              <small>{!wordReady(w) ? "допиши значення" : w.card.due <= today ? "на сьогодні" : `повторення ${dateUk(w.card.due)}`}</small></span>
            <WordPicture word={w} store={store} own={own.get(w.key)} small /></button></li>)}
        </ul>
        {shown.length > limit && <div className="actions"><button type="button" className="btn secondary" onClick={() => setLimit(n => n + PAGE)}>Показати ще {Math.min(PAGE, shown.length - limit)}</button></div>}
      </>}
      <div className="actions"><button type="button" className="btn secondary" onClick={onHome}>На головну</button></div>
    </section>
  );
}
/** Where the learner has used the word in an own text of the recent history: the sentence as they wrote it, slips and all. */
const MINE_AT_ONCE = 2;
function InMyTexts({ word, state }: { word: StudyWord; state: LearnerState }) {
  const texts = useMemo(() => freeTexts(state), [state]), one = useMemo(() => wordReady(word) ? [word] : [], [word]);
  const found = [...new Set((useUsedWords(texts, one) ?? []).flat().map(u => u.sentence))].slice(0, MINE_AT_ONCE);
  if (found.length === 0) return null;
  return <div data-testid="word-in-my-texts"><h2>У твоїх текстах</h2><ul className="skill-lines">{found.map(s => <li key={s} lang="fi">{s}</li>)}</ul></div>;
}
const CatchHint = () => <p className="muted">У будь-якій вправі виділи фінське слово пальцем або мишею: унизу з'явиться «Додати в словник». Слово збережеться разом із реченням.</p>;

function WordPage({ word, own, store, onWords, repository, snapshot, onSaved, onEdit, onList }: StudyProps & { word: StudyWord; onEdit: () => void; onList: () => void }) {
  const today = localDate(), stored = own.get(word.key), known = stored && !wordReady(word) ? lookUp(word.fi) ?? meaningOf(word.fi) : null;
  const voice = useFinnishVoice();
  const [asking, setAsking] = useState(false), [error, setError] = useState<string | null>(null);
  const question = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (asking) question.current?.focus(); }, [asking]);
  async function remove() {
    try {
      if (stored) { await store.remove(word.key, stored.revision); await onWords(); }
      else onSaved(await repository.commit(withoutMarked(snapshot.state, word.key), snapshot.revision));
      onList();
    } catch (e) { setError(wordErrorUk(e)); }
  }
  async function fill() {
    try { await store.edit(word.key, stored!.revision, { ...stored!.word, uk: known!.uk }); await onWords(); } catch (e) { setError(wordErrorUk(e)); }
  }
  const outside = encodeURIComponent(word.fi.split(/[\s/(]/)[0]!);
  return (
    <section className="panel" aria-labelledby="wp-word" data-testid="word-page">
      <Eyebrow accent="reading">Мій словник</Eyebrow>
      <h1 id="wp-word" tabIndex={-1} lang="fi">{word.fi}</h1>
      {word.uk ? <p className="word-big">{word.uk}</p> : <p className="feedback warn">Значення ще немає, тому слово не потрапляє в картки.</p>}
      {known && <div className="actions"><button type="button" className="btn" onClick={() => void fill()}>Взяти значення із застосунку: {known.uk}</button></div>}
      <WordForms fi={word.fi} />
      <SayWord text={word.fi} voice={voice} />
      {word.sentence_fi && <p className="word-sentence" lang="fi"><InSentence w={word} /></p>}
      {word.sentence_uk && <p className="muted">{word.sentence_uk}</p>}
      <SentenceRecording sentence={word.sentence_fi} context="learn-after" />
      <LiveWord word={word} />
      {stored && wordReady(word) && !word.sentence_fi && <p className="muted">Речення ще немає. Додай його через «Змінити»: тоді слово повертатиметься разом із формою, у якій воно вживається.</p>}
      <WordPicture word={word} store={store} own={stored} />
      {word.cue && <p>Твоя асоціація: {word.cue}</p>}
      <p className="muted">{word.kind === "marked" ? <>Позначено тут: <span lang="fi">{word.from}</span></> : <>Звідки: {word.from}</>}. {word.card.reviews ? `Повторень: ${word.card.reviews}. ` : "Ще не повторювалося. "}
        {wordReady(word) && <>Наступне: {word.card.due <= today ? "сьогодні" : whenUk(word.card.due, today)}.</>}</p>
      {stored && wordReady(word) && <OwnSentence word={word} own={stored} store={store} onWords={onWords} />}
      <InMyTexts word={word} state={snapshot.state} />
      <h2>Перевірити в іншому словнику</h2>
      <p>Відкриється сайт в інтернеті; туди піде лише це слово.</p>
      <ul className="word-links">
        <li><a href={`https://www.kielitoimistonsanakirja.fi/#/${outside}`} target="_blank" rel="noopener noreferrer"><span lang="fi">Kielitoimiston sanakirja</span> ↗</a> — пояснення й приклади фінською</li>
        <li><a href={`https://fi.wiktionary.org/wiki/${outside}`} target="_blank" rel="noopener noreferrer"><span lang="fi">Wikisanakirja</span> ↗</a> — відмінювання й переклади</li>
      </ul>
      {error && <p className="feedback error" role="alert">{error}</p>}
      {asking ? <div className="discard-confirm"><p ref={question} tabIndex={-1}>{stored ? "Видалити слово з реченням, фото й розкладом повторень?" : "Прибрати слово з повторення? Текст і твої відповіді залишаться."}</p>
        <div className="actions"><button type="button" className="btn danger" onClick={() => void remove()}>{stored ? "Так, видалити" : "Так, прибрати"}</button>
          <button type="button" className="btn secondary" onClick={() => setAsking(false)}>Залишити</button></div></div>
        : <div className="actions">
          {stored && <button type="button" className={wordReady(word) || known ? "btn secondary" : "btn"} onClick={onEdit}>{wordReady(word) ? "Змінити" : "Дописати значення"}</button>}
          <button type="button" className="btn secondary" onClick={() => setAsking(true)}>{stored ? "Видалити" : "Більше не повторювати"}</button>
          <button type="button" className="btn secondary" onClick={onList}>До словника</button>
        </div>}
    </section>
  );
}

const INSTRUCTION_SET = "set:instructions", LINK_SET = "set:links", DAY_SET = "set:examday";
const dayGroups = () => { const { before, there } = examDayWords(); return [{ title: "Запис, документ, час", entries: before }, { title: "На місці й після іспиту", entries: there }]; };
const LINK_GROUPS: { id: LinkGroup; title: string }[] = [{ id: "because", title: "Причина, наслідок, мета" }, { id: "contrast", title: "Протиставлення й умова" }, { id: "add", title: "Доповнення й уточнення" }, { id: "time", title: "Порядок подій" }, { id: "attitude", title: "Ставлення й оцінка" }];
const INSTRUCTION_GROUPS: { id: InstructionGroup; title: string }[] = [{ id: "answer", title: "Що треба зробити" }, { id: "task", title: "З чого складається завдання" }, { id: "conditions", title: "Час, запис і порядок" }];

function Sets({ words, open, onList }: { words: readonly StudyWord[]; open: (id: PlaceId | "instructions" | "links" | "examday") => void; onList: () => void }) {
  const have = inDictionary(words), mineOf = (set: readonly LexiconEntry[]) => set.filter(e => have(e.fi)).length;
  const more = [{ id: "links", title: "Слова, що зв'язують думки", set: LINK_GROUPS.flatMap(g => linkWords(g.id)) }, { id: "instructions", title: "Слова завдань та інструкцій", set: INSTRUCTION_GROUPS.flatMap(g => instructionWords(g.id)) }, { id: "examday", title: "Слова дня іспиту", set: dayGroups().flatMap(g => g.entries) }] as const;
  return (
    <section className="panel" aria-labelledby="wset-title">
      <Eyebrow accent="reading">Мій словник</Eyebrow>
      <h1 id="wset-title" tabIndex={-1}>Готові набори за темами</h1>
      <p>Дев'ять тем іспиту: дієслова, іменники, прикметники, предмети з фото та фрази. Окремо — слова, що зв'язують думки, слова завдань і слова дня іспиту. Кожне має речення.</p>
      <ul className="choices">
        {places.map(pl => { const set = themeWords(pl.id), mine = mineOf(set);
          return set.length > 0 && <li key={pl.id}><button type="button" className="choice" onClick={() => open(pl.id)}><span>{pl.title_uk}</span>
            <small>{countUk(set.length, ["слово чи фраза", "слова й фрази", "слів і фраз"])}{mine > 0 && ` · у словнику: ${mine}`}</small></button></li>; })}
        {more.map(m => m.set.length > 0 && <li key={m.id}><button type="button" className="choice" onClick={() => open(m.id)}><span>{m.title}</span>
          <small>{countUk(m.set.length, FORMS)}{mineOf(m.set) > 0 && ` · у словнику: ${mineOf(m.set)}`}</small></button></li>)}
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={onList}>До словника</button></div>
    </section>
  );
}

function ThemeSet({ place, onSets, ...p }: StudyProps & { place: PlaceId; onSets: () => void; onLearn: () => void }) {
  const set = themeWords(place);
  return <WordSet title={places.find(x => x.id === place)!.title_uk} lead="Познач 5–8 слів, які тобі справді потрібні. Невеликий набір легше вивчити до кінця." {...p} back={{ label: "Інші теми", go: onSets }}
    groups={[{ title: "Дієслова", entries: themeVocabulary(place, ["verb"]) }, { title: "Іменники", entries: themeVocabulary(place, ["noun"]) },
      { title: "Прикметники й прислівники", entries: themeVocabulary(place, ["adjective", "adverb"]) }, { title: THINGS, entries: set.filter(e => e.from === THINGS) },
      { title: "Фрази й слова з фото", entries: set.filter(e => e.from !== THINGS && e.from !== THEME_WORDS) }]} />;
}
