import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { guessMark, markAt, OWN_WORD_MAX, parseWordList, sentenceWords, wordKey, type OwnWordInput, type LookedItem, type PlaceId, type StudyWord } from "@hospodar/domain";
import { lookWords } from "../check/textCheck.ts";
import { itemsOf, lookedInput, meaningOf } from "../content/wordLook.ts";
import { entryInput, lookUp, suggest, themeWords, type LexiconEntry } from "../content/lexicon.ts";
import { photoOf } from "../content/media.ts";
import { places } from "../content/places.ts";
import { preparePicture, type StoredWord, type WordPicture as PreparedPicture, type WordStore } from "../storage/wordStore.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk } from "../ui/formatUk.ts";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { useOwnPicture } from "../ui/WordPicture.tsx";
import { wordErrorUk } from "../ui/wordErrorUk.ts";

const said = (words: readonly Pick<StudyWord, "fi">[], fi: string) => words.some(w => wordKey(w.fi) === wordKey(fi));

/** The dictionary words of one typed form, once typing has paused; nothing while it is a dictionary form itself or not known. */
function useBases(typed: string): LookedItem[] {
  const [bases, setBases] = useState<{ of: string; items: LookedItem[] }>({ of: "", items: [] }), word = typed.trim();
  useEffect(() => {
    if (!/^[a-zåäö]{3,}$/iu.test(word)) return;
    let live = true;
    const t = setTimeout(() => { lookWords([word]).then(([l]) => { if (live) setBases({ of: word, items: itemsOf(l!).some(i => wordKey(i.lemma) === wordKey(word)) ? [] : l!.items }); }, () => undefined); }, 500);
    return () => { live = false; clearTimeout(t); };
  }, [word]);
  return bases.of === word ? bases.items : [];
}

const EMPTY = { fi: "", uk: "", sentence_fi: "", mark: "", sentence_uk: "", cue: "", photoId: null as string | null, own_fi: "" };
type Fields = typeof EMPTY;

/**
 * Add a word or correct one. The word is enough; the app's own proofread words appear while typing and bring meaning,
 * sentence and photo with them. Everything stays the learner's to change. After a save the form is ready for the next word.
 */
export function WordForm({ store, words, word, onSaved, onOpen, onDone }: {
  store: WordStore; words: readonly StudyWord[]; word: StoredWord | null;
  onSaved: () => Promise<void>; onOpen: (key: string) => void; onDone: () => void;
}) {
  const id = useId();
  const w = word?.word;
  const [f, setF] = useState<Fields>(() => w ? { fi: w.fi, uk: w.uk, sentence_fi: w.sentence_fi, mark: w.mark, sentence_uk: w.sentence_uk, cue: w.cue, photoId: w.photoId, own_fi: w.own_fi } : EMPTY);
  const [picture, setPicture] = useState<PreparedPicture | null | undefined>(undefined);      // undefined = as stored
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "saved"; key: string; fi: string; uk: string } | { kind: "error"; text: string }>({ kind: "idle" });
  const set = (patch: Partial<Fields>) => { setF(o => ({ ...o, ...patch })); setState(s => s.kind === "saving" ? s : { kind: "idle" }); };
  const field = useRef<HTMLInputElement>(null);
  const found = w || state.kind === "saved" ? [] : suggest(f.fi);
  const bases = useBases(w || state.kind === "saved" ? "" : f.fi).filter(b => !found.some(e => wordKey(e.fi) === wordKey(b.lemma)));
  const at = f.sentence_fi && f.fi ? (markAt(f.sentence_fi, f.mark) ? f.mark : guessMark(f.fi, f.sentence_fi)) : null;

  async function save(input: OwnWordInput, own: PreparedPicture | null | undefined) {
    setState({ kind: "saving" });
    try {
      const saved = word ? await store.edit(word.word.id, word.revision, input, own) : await store.add(input, own ?? null);
      await onSaved();
      if (word) { onDone(); return; }
      setF(EMPTY); setPicture(undefined);
      setState({ kind: "saved", key: saved.word.id, fi: saved.word.fi, uk: saved.word.uk });
      field.current?.focus();
    } catch (e) { setState({ kind: "error", text: wordErrorUk(e) }); }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!w && said(words, f.fi)) { setState({ kind: "error", text: wordErrorUk({ code: "DUPLICATE" }) }); return; }
    const known = w ? null : lookUp(f.fi);
    // a word typed out in full is still the app's word: what the learner left empty is filled from it
    const base: OwnWordInput = known && wordKey(known.fi) === wordKey(f.fi) && !f.uk.trim() && !f.sentence_fi.trim() ? { ...entryInput(known), cue: f.cue, ...(f.photoId ? { photoId: f.photoId } : {}) } : { ...f, mark: at ?? "" };
    void save({ ...base, from: w ? w.from : base.from ?? "Додано вручну", ref: w ? w.ref : base.ref ?? null }, picture);
  }
  const pick = (e: LexiconEntry) => {
    if (said(words, e.fi)) { setState({ kind: "error", text: wordErrorUk({ code: "DUPLICATE" }) }); return; }
    void save({ ...entryInput(e), ...(f.cue ? { cue: f.cue } : {}) }, undefined);
  };

  const pickBase = (b: LookedItem) => {
    if (said(words, b.lemma)) { setState({ kind: "error", text: wordErrorUk({ code: "DUPLICATE" }) }); return; }
    void save({ ...lookedInput(b), ...(f.uk.trim() ? { uk: f.uk } : {}), ...(f.cue ? { cue: f.cue } : {}) }, undefined);
  };

  return (
    <section className="panel" aria-labelledby="wf-title">
      <Eyebrow accent="reading">Мій словник</Eyebrow>
      <h1 id="wf-title" tabIndex={-1}>{w ? <>Змінити: <span lang="fi">{w.fi}</span></> : "Додати слово"}</h1>
      <form onSubmit={submit} autoComplete="off">
        <label className="field" htmlFor={`${id}-fi`}>Фінське слово або фраза</label>
        <input ref={field} id={`${id}-fi`} className="answer" lang="fi" maxLength={OWN_WORD_MAX.fi} autoCapitalize="none" autoCorrect="off" spellCheck={false}
          value={f.fi} onChange={e => set({ fi: e.target.value })} aria-describedby={`${id}-fi-help`} />
        <FinnishLetters target={`${id}-fi`} />
        <p id={`${id}-fi-help`} className="muted">{w ? "Найкраще — словникова форма." : "Почни писати фінською або українською: слова, які вже є в застосунку, з'являться нижче зі значенням і реченням."}</p>
        {found.length > 0 && (
          <ul className="choices" aria-label="Слова із застосунку: додати одним дотиком">
            {found.map(e => <li key={e.ref}><button type="button" className="choice word-add" disabled={state.kind === "saving"} onClick={() => pick(e)}>
              <span><span lang="fi">{e.fi}</span> — {e.uk}</span><small lang="fi">{e.sentence_fi}</small></button></li>)}
          </ul>
        )}
        {bases.length > 0 && <>
          <p>Це форма слова. У словнику вчать його основну форму:</p>
          <ul className="choices" aria-label="Основна форма: додати одним дотиком">
            {bases.map(b => <li key={b.lemma}><button type="button" className="choice word-add" disabled={state.kind === "saving"} onClick={() => pickBase(b)}>
              <span><span lang="fi">{b.lemma}</span>{meaningOf(b.lemma) && ` — ${meaningOf(b.lemma)!.uk}`}</span></button></li>)}
          </ul></>}
        <div role="status" className="word-saved">{state.kind === "saved" && <p className="feedback">Додано: <strong lang="fi">{state.fi}</strong>{state.uk ? ` — ${state.uk}` : ". Значення можна дописати згодом"}.{" "}
          <button type="button" className="link-btn" onClick={() => onOpen(state.key)}>Відкрити слово</button></p>}</div>

        <label className="field" htmlFor={`${id}-uk`}>Значення українською</label>
        <input id={`${id}-uk`} className="answer" lang="uk" maxLength={OWN_WORD_MAX.uk} value={f.uk} onChange={e => set({ uk: e.target.value })} />

        <label className="field" htmlFor={`${id}-s`}>Речення з цим словом</label>
        <textarea id={`${id}-s`} className="answer" lang="fi" rows={2} maxLength={OWN_WORD_MAX.sentence} value={f.sentence_fi} onChange={e => set({ sentence_fi: e.target.value, mark: "" })} aria-describedby={`${id}-s-help`} />
        <FinnishLetters target={`${id}-s`} />
        <p id={`${id}-s-help`} className="muted">Слово з реченням запам'ятовується разом із формою, у якій воно вживається.</p>
        {f.sentence_fi.trim() && f.fi.trim() && (
          <fieldset className="choices-set word-mark">
            <legend>{at ? "Слово в реченні" : "Торкнись слова, яке вчиш"}</legend>
            <div className="word-pick">
              {sentenceWords(f.sentence_fi).filter(t => /\p{L}/u.test(t)).map(t => { const on = !!at && sentenceWords(at).includes(t);
                return <button key={t} type="button" className="word-token" aria-pressed={on} onClick={() => set({ mark: t })}><span lang="fi">{t}</span></button>; })}
            </div>
          </fieldset>
        )}

        <details className="word-more" open={!!w}>
          <summary>Переклад речення, фото, асоціація</summary>
          <label className="field" htmlFor={`${id}-su`}>Переклад речення</label>
          <input id={`${id}-su`} className="answer" lang="uk" maxLength={OWN_WORD_MAX.sentence} value={f.sentence_uk} onChange={e => set({ sentence_uk: e.target.value })} />
          <PicturePick store={store} word={word} photoId={f.photoId} picture={picture} onPhoto={photoId => { set({ photoId }); setPicture(null); }} onPicture={p => { setPicture(p); if (p) set({ photoId: null }); }} />
          <label className="field" htmlFor={`${id}-cue`}>Своя асоціація</label>
          <input id={`${id}-cue`} className="answer" lang="uk" maxLength={OWN_WORD_MAX.cue} value={f.cue} onChange={e => set({ cue: e.target.value })} aria-describedby={`${id}-cue-help`} />
          <p id={`${id}-cue-help`} className="muted">Що нагадує звучання або з чим пов'язано у твоєму житті.</p>
        </details>
        {state.kind === "error" && <p className="feedback error" role="alert">{state.text}</p>}
        <div className="actions">
          <button type="submit" className="btn" disabled={state.kind === "saving" || !f.fi.trim()}>{state.kind === "saving" ? "Зберігаю…" : w ? "Зберегти зміни" : "Додати в словник"}</button>
          <button type="button" className="btn secondary" onClick={onDone}>{w ? "Скасувати" : "До словника"}</button>
        </div>
      </form>
    </section>
  );
}

/** A photo of the app by theme, or the learner's own picture, made small on the device. */
function PicturePick({ store, word, photoId, picture, onPhoto, onPicture }: {
  store: WordStore; word: StoredWord | null; photoId: string | null; picture: PreparedPicture | null | undefined;
  onPhoto: (id: string | null) => void; onPicture: (p: PreparedPicture | null) => void;
}) {
  const id = useId();
  const [place, setPlace] = useState<PlaceId | "">("");
  const [error, setError] = useState(false);
  const kept = useOwnPicture(store, picture === undefined && word?.hasPicture ? word.word.id : null, word?.revision ?? 0);
  const [made, setMade] = useState<string | null>(null);
  useEffect(() => {
    if (!picture) { setMade(null); return; }
    const url = URL.createObjectURL(new Blob([picture.bytes], { type: picture.type }));
    setMade(url);
    return () => URL.revokeObjectURL(url);
  }, [picture]);
  const chosen = photoOf(photoId);
  const shown = made ?? kept ?? chosen?.url ?? null;
  const offered = place ? [...new Set(themeWords(place).flatMap(e => e.photoId ? [e.photoId] : []))].flatMap(x => photoOf(x) ?? []) : [];
  async function choose(file: File | undefined) {
    setError(false);
    if (!file) return;
    try { onPicture(await preparePicture(file)); } catch { setError(true); }
  }
  return (
    <div role="group" aria-labelledby={`${id}-t`} className="picture-pick">
      <p className="field" id={`${id}-t`}>Фото</p>
      {shown && <><img className="word-preview" src={shown} alt="Вибране фото" />
        <div className="actions"><button type="button" className="btn secondary" onClick={() => { onPhoto(null); onPicture(null); }}>Прибрати фото</button></div></>}
      <label className="field" htmlFor={`${id}-own`}>Своя картинка з пристрою</label>
      <input id={`${id}-own`} type="file" accept="image/*" onChange={e => void choose(e.target.files?.[0])} />
      <p className="muted">Картинка зменшується й лишається тільки на цьому пристрої. У копію даних вона не входить.</p>
      {error && <p className="feedback error" role="alert">Це зображення не вдалося відкрити. Спробуй JPEG або PNG.</p>}
      <div className="list-filter"><label htmlFor={`${id}-place`}>Або фото із застосунку</label>
        <select id={`${id}-place`} value={place} onChange={e => setPlace(e.target.value as PlaceId | "")}>
          <option value="">Обери тему</option>
          {places.map(p => <option key={p.id} value={p.id}>{p.title_uk}</option>)}
        </select></div>
      {place && offered.length === 0 && <p className="muted">У цій темі фото ще немає.</p>}
      {offered.length > 0 && <ul className="photo-pick" aria-label="Фото теми">
        {offered.map(p => <li key={p.id}><button type="button" aria-pressed={p.id === photoId} onClick={() => onPhoto(p.id)}><img src={p.url} alt={p.alt_uk} width={p.width} height={p.height} loading="lazy" /></button></li>)}
      </ul>}
    </div>
  );
}

/** A list pasted from a notebook, a table or Quizlet: one word per line. Known words get their sentence and photo from the app. */
export function WordListPaste({ store, words, onSaved, onDone }: { store: WordStore; words: readonly StudyWord[]; onSaved: () => Promise<void>; onDone: () => void }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "saved"; added: number; already: number } | { kind: "error"; text: string }>({ kind: "idle" });
  const { entries, skipped } = parseWordList(text);
  const fresh = entries.filter(e => !said(words, e.fi));
  async function add() {
    setState({ kind: "saving" });
    try {
      const r = await store.addMany(fresh.map(e => {
        const known = lookUp(e.fi);
        return known && wordKey(known.fi) === wordKey(e.fi) ? { ...entryInput(known), uk: e.uk || known.uk } : { ...e, from: "Додано списком" };
      }));
      await onSaved();
      setText(""); setState({ kind: "saved", added: r.added, already: r.already + entries.length - fresh.length });
    } catch (e) { setState({ kind: "error", text: wordErrorUk(e) }); }
  }
  return (
    <section className="panel" aria-labelledby="wl-title">
      <Eyebrow accent="reading">Мій словник</Eyebrow>
      <h1 id="wl-title" tabIndex={-1}>Додати списком</h1>
      <label className="field" htmlFor="word-list">По одному слову в рядку: <span lang="fi">lasku</span> - рахунок</label>
      <textarea id="word-list" className="answer" rows={8} value={text} onChange={e => { setText(e.target.value); setState({ kind: "idle" }); }} aria-describedby="word-list-help" />
      <FinnishLetters target="word-list" />
      <p id="word-list-help" className="muted">Підходить список із нотаток, таблиці або Quizlet. Значення можна пропустити.</p>
      <div role="status">
        {state.kind === "saved" ? <p className="feedback">Додано: {countUk(state.added, ["слово", "слова", "слів"])}.{state.already > 0 && ` Уже були у словнику: ${state.already}.`}</p>
          : entries.length > 0 && <p>Знайдено: {countUk(entries.length, ["слово", "слова", "слів"])}{entries.length > fresh.length && `, з них уже у словнику: ${entries.length - fresh.length}`}.</p>}
        {skipped.length > 0 && <p className="feedback warn">Рядки без фінського слова не буде додано: {skipped.slice(0, 5).map(s => `«${s.slice(0, 40)}»`).join(", ")}{skipped.length > 5 && ` і ще ${skipped.length - 5}`}.</p>}
      </div>
      {state.kind === "error" && <p className="feedback error" role="alert">{state.text}</p>}
      <div className="actions">
        <button type="button" className="btn" disabled={fresh.length === 0 || state.kind === "saving"} onClick={() => void add()}>{state.kind === "saving" ? "Зберігаю…" : fresh.length ? `Додати: ${fresh.length}` : "Додати"}</button>
        <button type="button" className="btn secondary" onClick={onDone}>До словника</button>
      </div>
    </section>
  );
}
