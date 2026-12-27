import { useMemo, useRef, useState, type FormEvent } from "react";
import { OWN_CROSSWORD } from "./wordPages.ts";
import { Plant } from "../ui/WordField.tsx";
import {
  buildCrossword, CROSS_MIN_WORDS, crossable, crosswordOver, firstMeaning, hintsFor, isFull, lettersOf, localDate, mixed, newOwnWord, nextWord, OWN_WORD_MAX, playCrossword, seeded, sessionWords, startCrossword, studyWordOf,
  toWriteAgain, wordReady, wordsDue, type CrossEvent, type Crossword, type CrossPlay, type CrossWord, type PlaceId, type StudyWord,
} from "@hospodar/domain";
import { entryInput, themeWords } from "../content/lexicon.ts";
import { places } from "../content/places.ts";
import { canHear } from "../content/wordAudio.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { CrosswordGrid } from "../ui/CrosswordGrid.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk, whenUk } from "../ui/formatUk.ts";
import { Icon } from "../ui/icons.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { useSubScreen } from "../ui/useSubScreen.ts";
import { WordHints } from "../ui/WordHints.tsx";
import { wordErrorUk } from "../ui/wordErrorUk.ts";
import { keepRecall } from "./wordRecall.ts";
import { inDictionary } from "./WordSet.tsx";
import { InSentence, otherSentence, type StudyProps } from "./WordStudy.tsx";

const FORMS = ["слово", "слова", "слів"] as const, OF = ["слова", "слів", "слів"] as const, LETTERS = ["літера", "літери", "літер"] as const;
/** «Мій словник» → «Кросворд»: the page of the choice, and a crossword from the learner's own words or from the words of a theme. */
export const CROSSWORD_PAGE = "crossword";

/** The learner's words that can stand in a grid: those due first, then those whose day comes soonest. */
const ownPool = (words: readonly StudyWord[]) => sessionWords(words.filter(w => crossable(w.fi)), false, localDate(), 32);
/** The words of a theme in an order that changes with every crossword. */
const themePool = (place: PlaceId, seed: number): StudyWord[] => mixed(themeWords(place).filter(e => crossable(e.fi)), seeded(seed)).slice(0, 32)
  .map(e => ({ ...studyWordOf(newOwnWord(entryInput(e), [], "o-cross")), key: e.ref }));
const wayUk = (w: CrossWord) => `${w.n} ${w.down ? "вниз" : "праворуч"}`;

export function CrosswordPage({ page, go, onHear, ...p }: StudyProps & { page: string; go: (page: string | null) => void; onHear: (keys: string[]) => void }) {
  const [seed, setSeed] = useState(() => 1 + Math.floor(Math.random() * 2_000_000_000));
  const id = page.slice(CROSSWORD_PAGE.length + 1), place = places.find(x => x.id === id);
  useSubScreen(page, seed);
  if (id !== "own" && !place) return <Choice words={p.words} go={go} />;
  return <Game key={`${page}:${seed}`} {...p} place={place?.id ?? null} title={place?.title_uk ?? "Мої слова"} seed={seed} onNew={() => setSeed(s => s + 1)} onHear={onHear} go={go} />;
}

function Choice({ words, go }: { words: readonly StudyWord[]; go: (page: string | null) => void }) {
  const mine = words.filter(w => wordReady(w) && crossable(w.fi)), due = wordsDue(mine).length;
  return (
    <section className="panel" aria-labelledby="cross-title">
      <Eyebrow accent="reading">Мій словник</Eyebrow>
      <h1 id="cross-title" tabIndex={-1}>Кросворд</h1>
      <p>Згадай фінське слово за значенням і впиши його. Кожне вписане слово дає літеру для сусіднього.</p>
      <ul className="choices">
        <li><button type="button" className="choice" data-opens={OWN_CROSSWORD} disabled={mine.length < CROSS_MIN_WORDS} onClick={() => go(OWN_CROSSWORD)}><span>Мої слова</span>
          <small>{mine.length < CROSS_MIN_WORDS ? `Потрібно щонайменше ${CROSS_MIN_WORDS} окремі слова в словнику. Зараз ${mine.length}.`
            : due > 0 ? `На сьогодні ${countUk(due, FORMS)}. Перша відповідь іде в розклад повторень.` : "На сьогодні все, можна пограти зі словами наступних днів."}</small></button></li>
      </ul>
      <h2>Слова теми</h2>
      <p className="muted">Для розминки чи знайомства з темою. На розклад не впливає; нові слова можна потім додати в словник.</p>
      <ul className="choices">
        {places.filter(pl => themeWords(pl.id).filter(e => crossable(e.fi)).length >= CROSS_MIN_WORDS * 2).map(pl => <li key={pl.id}><button type="button" className="choice" data-opens={`${CROSSWORD_PAGE}:${pl.id}`} onClick={() => go(`${CROSSWORD_PAGE}:${pl.id}`)}><span>{pl.title_uk}</span></button></li>)}
      </ul>
      <div className="actions"><button type="button" className="btn secondary" onClick={() => go(null)}>До словника</button></div>
    </section>
  );
}

const WRONG: Record<string, string> = {
  dots: "Літери ті самі, але крапки над ä чи ö змінюють слово.", form: "Слово те саме, але тут потрібна словникова форма.", base: "Слово те саме, але тут потрібна словникова форма.",
  close: "Майже: одна-дві літери не ті.", different: "Тут інше слово.",
};
type Note = { kind: "right" | "shown"; word: StudyWord } | { kind: "wrong"; text: string; verdict: string } | null;

function Game({ place, title, seed, onNew, onHear, go, ...p }: StudyProps & { place: PlaceId | null; title: string; seed: number; onNew: () => void; onHear: (keys: string[]) => void; go: (page: string | null) => void }) {
  // the words of one crossword stay the same while their answers are being saved
  const { cross, set } = useMemo(() => { const pool = place ? themePool(place, seed) : ownPool(p.words); return { cross: buildCrossword(pool, seed), set: new Map(pool.map(w => [w.key, w])) }; }, []);
  const [play, setPlay] = useState<CrossPlay>(startCrossword), [chosen, setChosen] = useState<string | null>(() => cross && nextWord(cross, startCrossword()));
  const [text, setText] = useState(""), [note, setNote] = useState<Note>(null), [ended, setEnded] = useState(false);
  const [saving, setSaving] = useState(false), [error, setError] = useState<{ text: string; retry: CrossEvent } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const over = !!cross && (crosswordOver(cross, play) || ended);
  useSubScreen(over ? "over" : cross && isFull(cross, play) ? "full" : play.again ? "again" : "play");
  const back = () => go(CROSSWORD_PAGE);
  if (!cross) return (
    <section className="panel" aria-labelledby="cross-title"><Eyebrow accent="reading">Кросворд</Eyebrow><h1 id="cross-title" tabIndex={-1}>{title}</h1>
      <p>Із цих слів кросворд не складається: їм бракує спільних літер. Додай ще кілька окремих слів або обери тему.</p>
      <div className="actions"><button type="button" className="btn" onClick={back}>До вибору</button></div></section>);

  const word = chosen ? set.get(chosen)! : null, spot = cross.words.find(w => w.key === chosen) ?? null, opened = cross.words.filter(w => Object.hasOwn(play.open, w.key)).length;
  const label = `Кросворд: ${countUk(cross.words.length, FORMS)}, вписано ${opened}`;
  const pick = (key: string) => { if (Object.hasOwn(play.open, key)) return; if (key !== chosen) { setChosen(key); setText(""); setNote(null); } field.current?.focus(); };

  async function send(e: CrossEvent) {
    if (saving || !cross) return;
    const next = playCrossword(cross, play, word, e);
    if (next === play) return;
    const key = "key" in e ? e.key : null, first = key && !Object.hasOwn(play.first, key) ? next.first[key] : undefined;
    if (first && key && !place) {
      setSaving(true); setError(null);
      try { await keepRecall(p, set.get(key)!, first); }
      catch (err) { if ((err as { code?: string }).code === "REVISION_CONFLICT") await p.onWords().catch(() => {}); setError({ text: writeFailureAdvice(err), retry: e }); setSaving(false); return; }
      setSaving(false);
    }
    setPlay(next); setError(null);
    if (e.type === "HINT") return;
    if (e.type === "AGAIN") { setNote(null); setChosen(nextWord(cross, next)); setText(""); return; }
    if (Object.hasOwn(next.open, e.key)) { setNote({ kind: next.open[e.key] === "shown" ? "shown" : "right", word: set.get(e.key)! }); setChosen(nextWord(cross, next)); setText(""); field.current?.focus(); }
    else setNote({ kind: "wrong", text: next.missed[e.key]!.text, verdict: next.missed[e.key]!.verdict });
  }
  const said = note && <div className="feedback cross-note" role="status" data-testid="cross-note" data-note={note.kind}>
    {note.kind === "wrong" ? <p>{note.verdict === "size" ? `Не вміщується: тут ${countUk(spot!.letters.length, LETTERS)}, а в цьому слові ${[...note.text].length}.` : WRONG[note.verdict]} Твоя відповідь: <span lang="fi">{note.text}</span>. Спробуй ще або відкрий підказку.</p>
      : <p>{note.kind === "right" && <Icon name="ok" />} <strong lang="fi">{note.word.fi}</strong> — {note.word.uk}</p>}
  </div>;

  if (over) return <Over {...{ cross, play, set, place, title, label, onNew, onHear, go, back }} {...p} />;
  if (isFull(cross, play)) { const n = toWriteAgain(cross, play).length; return (
    <section className="panel cross" aria-labelledby="cross-title" data-testid="cross-full">
      <Eyebrow accent="reading">Кросворд · {title}</Eyebrow>
      <h1 id="cross-title" tabIndex={-1}>Сітку заповнено</h1>
      {said}
      <CrosswordGrid cross={cross} play={play} chosen={null} label={label} />
      <p>{countUk(n, FORMS)} не з першої спроби. Впиши {n === 1 ? "його" : "їх"} ще раз у порожні клітинки: так {n === 1 ? "воно запам'ятається" : "вони запам'ятаються"} краще.</p>
      <div className="actions"><button type="button" className="btn" onClick={() => void send({ type: "AGAIN" })}>Вписати ще раз: {n}</button><button type="button" className="btn secondary" onClick={() => setEnded(true)}>Завершити</button></div>
    </section>); }

  const letters = lettersOf(cross, play, chosen!), known = letters.filter(Boolean).length, stored = p.own.get(chosen!);
  const hints = hintsFor(word!, "name", { photo: false, sentence: otherSentence(word!) });
  return (
    <section className="panel cross" aria-labelledby="cross-title" data-testid="cross">
      <Eyebrow accent="reading">Кросворд · {title}</Eyebrow>
      <h1 id="cross-title" tabIndex={-1}>{play.again ? "Ще раз ці слова" : "Впиши слова"}</h1>
      <CrosswordGrid cross={cross} play={play} chosen={chosen} label={label} onPick={pick} />
      {said}
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); void send({ type: "WRITE", key: chosen!, text }); }} autoComplete="off" data-testid="cross-ask" data-key={chosen}>
        <label className="field cross-clue" htmlFor="cross-answer"><span className="muted">{wayUk(spot!)}, {countUk(letters.length, LETTERS)}</span> <strong>{word!.uk}</strong></label>
        <p className="cross-letters"><span aria-hidden="true" lang="fi">{letters.map(l => l ?? "_").join(" ")}</span>
          <span className="visually-hidden">{known ? <>Відомі літери: {letters.map((l, i) => l && <span key={i}>{i + 1} — <span lang="fi">{l}</span>; </span>)}</> : "Літер ще немає."}</span></p>
        <input ref={field} id="cross-answer" className="answer" lang="fi" maxLength={OWN_WORD_MAX.fi} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={text} onChange={e => setText(e.target.value)} />
        <FinnishLetters target="cross-answer" />
        <div className="actions">
          <button type="submit" className="btn" disabled={saving || !text.trim()}>{saving ? "Зберігаю…" : "Вписати"}</button>
          <button type="button" className="btn secondary" disabled={saving} onClick={() => void send({ type: "SHOW", key: chosen! })}>Показати слово</button>
        </div>
        <WordHints key={`${chosen}${play.again ? 2 : 1}`} word={word!} hints={hints} open={play.hints[chosen!] ?? 0} disabled={saving} store={p.store} own={stored} onOpen={() => void send({ type: "HINT", key: chosen! })} sentence={w => <InSentence w={w} />} />
      </form>
      {error && <div className="feedback error" role="alert"><p>Відповідь НЕ збережено. {error.text}</p>
        <button type="button" className="btn secondary" onClick={() => void send(error.retry)}>Повторити збереження</button></div>}
      <h2>Усі слова</h2>
      <ul className="choices cross-list">
        {cross.words.map(w => { const at = set.get(w.key)!, open = Object.hasOwn(play.open, w.key); return (
          <li key={w.key}><button type="button" className="choice" aria-pressed={w.key === chosen} disabled={open} onClick={() => pick(w.key)}>
            <span>{wayUk(w)}: {firstMeaning(at.uk) || at.uk}</span><small>{open ? <>вписано: <span lang="fi">{at.fi}</span></> : countUk(w.letters.length, LETTERS)}</small></button></li>); })}
      </ul>
      {!place && <p className="muted">Слово, вписане без жодної літери з сусідніх, рахується як згадане самостійно. З літерою чи підказкою воно повернеться раніше.</p>}
      <p className="word-leave"><button type="button" className="link-btn" onClick={back}>Завершити зараз</button></p>
    </section>
  );
}

/** The end: the grid, how each word came and when it returns, and each word in its sentence. */
function Over({ cross, play, set, place, title, label, onNew, onHear, go, back, words, store, onWords }: StudyProps & {
  cross: Crossword; play: CrossPlay; set: ReadonlyMap<string, StudyWord>; place: PlaceId | null; title: string; label: string; onNew: () => void; onHear: (keys: string[]) => void; go: (page: string | null) => void; back: () => void;
}) {
  const today = localDate(), all = cross.words.map(w => set.get(w.key)!), live = new Map(words.map(w => [w.key, w]));
  const alone = all.filter(w => play.first[w.key] === "own").length, helped = all.filter(w => play.first[w.key] === "hint").length;
  const have = inDictionary(words), fresh = place ? all.filter(w => play.first[w.key] !== "own" && !have(w.fi)) : [], toHear = place ? [] : all.filter(canHear).map(w => w.key);
  const [state, setState] = useState<"idle" | "saving" | number | { error: string }>("idle");
  async function add() {
    setState("saving");
    try { const r = await store.addMany(themeWords(place!).filter(e => fresh.some(w => w.key === e.ref)).map(entryInput)); await onWords(); setState(r.added); } catch (e) { setState({ error: wordErrorUk(e) }); }
  }
  const adding = fresh.length > 0 && typeof state !== "number";
  return (
    <section className="panel cross" aria-labelledby="cross-title" data-testid="cross-over">
      <Eyebrow accent="reading">Кросворд · {title}</Eyebrow>
      <h1 id="cross-title" tabIndex={-1}>Кросворд складено</h1>
      <CrosswordGrid cross={cross} play={{ open: Object.fromEntries(cross.words.map(w => [w.key, "written"])) }} chosen={null} label={label} />
      <p>Без жодної літери згадано {alone} з {countUk(all.length, OF)}{helped > 0 && <>, ще {helped} з літерами чи підказкою</>}.</p>
      <ul className="skill-lines" aria-label="Слова кросворда">
        {all.map(w => { const at = live.get(w.key); return (
          <li key={w.key} className={at && !place ? "with-plant" : undefined}>{at && !place && <Plant step={at.card.stage} />}<span><strong lang="fi">{w.fi}</strong> — {w.uk}{w.sentence_fi && <><br /><span lang="fi"><InSentence w={w} /></span></>}<br />
            <span className="muted">{{ own: "згадано", hint: "згадано з допомогою", no: "не з першої спроби" }[play.first[w.key]!]}{at && !place && <> · повернеться {at.card.due > today ? whenUk(at.card.due, today) : "сьогодні"}</>}</span></span></li>); })}
      </ul>
      <p role="status">{typeof state === "number" && `Додано в словник: ${countUk(state, FORMS)}. ${state === 1 ? "Воно чекає" : "Вони чекають"} на сьогодні.`}</p>
      {typeof state === "object" && <p className="feedback error" role="alert">{state.error}</p>}
      <div className="actions">
        {adding && <button type="button" className="btn" disabled={state === "saving"} onClick={() => void add()}>Додати в словник: {countUk(fresh.length, FORMS)}</button>}
        {toHear.length >= 3 && <button type="button" className="btn" onClick={() => onHear(toHear)}>Ті самі слова на слух</button>}
        <button type="button" className={adding || toHear.length >= 3 ? "btn secondary" : "btn"} onClick={onNew}>Ще один кросворд</button>
        <button type="button" className="btn secondary" onClick={place ? back : () => go(null)}>{place ? "До вибору" : "До словника"}</button>
      </div>
    </section>
  );
}
