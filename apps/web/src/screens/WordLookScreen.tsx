import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { lineWords, LOOK_LENGTH, wordKey, type FormReading, type LookedItem, type LookedWord, type StudyWord } from "@hospodar/domain";
import { lookWords, readyCheck } from "../check/textCheck.ts";
import { pathBank } from "../content/grammarPath.ts";
import { itemsOf, lookedInput, markMeaning, meaningOf, phrasesWith, wordsFor } from "../content/wordLook.ts";
import type { WordStore } from "../storage/wordStore.ts";
import { SayWord, useFinnishVoice } from "../ui/DeviceVoice.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { wordErrorUk } from "../ui/wordErrorUk.ts";
import { WordPicture } from "../ui/WordPicture.tsx";
import { Uk } from "./DiscoveryScreen.tsx";

interface Props { words: readonly StudyWord[]; store: WordStore; onWords: () => Promise<void>; onOpen: (key: string) => void; onRule: (id: string) => void; onList: () => void }
type Found = { kind: "fi"; line: string; words: LookedWord[] } | { kind: "uk"; line: string; hits: { fi: string; uk: string }[] };

/** «мій», «минулий час, я»: the endings of a reading in one line, in the order they stand. */
const inShort = (r: FormReading) => r.marks.map(m => markMeaning(m.id)?.label_uk).filter(Boolean).join(" + ");

/** The form taken apart: each piece, then what it says. A change inside the word has no piece of its own. */
function Pieces({ word, reading, lemma, onRule }: { word: string; reading: FormReading; lemma: string; onRule: (id: string) => void }) {
  const told = reading.marks.flatMap(m => { const f = markMeaning(m.id); return f ? [{ m, f }] : []; });
  const rules = [...new Map(told.flatMap(t => { const r = t.f.rule && pathBank.get(t.f.rule); return r ? [[r.id, r] as const] : []; })).values()];
  const shown = told.filter(t => t.f.example_fi), changed = reading.stem !== null && !wordKey(lemma).startsWith(reading.stem);
  return <>
    <ul className="word-parts look-parts" aria-label="З чого складається форма" data-testid="look-parts">
      {reading.stem && <li><span lang="fi">{reading.stem}</span><span>{changed ? <>основа слова <span lang="fi">{lemma}</span>: перед закінченням вона змінюється</> : "основа слова"}</span></li>}
      {told.map(({ m, f }) => <li key={m.id}>{m.text ? <span lang="fi">-{m.text}</span> : reading.stem ? <span aria-hidden="true">—</span> : <span lang="fi">{word}</span>}<span><strong>{f.label_uk}</strong>{f.more_uk && <><br />{f.more_uk}</>}</span></li>)}
    </ul>
    {reading.also && <p className="muted">Ця сама форма буває і в інших ролях: належність («чого?») та множина. Що саме, видно з речення.</p>}
    {(shown.length > 0 || rules.length > 0) && <details className="part-rest"><summary><span>Приклади й правило</span></summary>
      {shown.length > 0 && <ul className="skill-lines">{shown.map(({ f }) => <li key={f.id}><span lang="fi">{f.example_fi}</span> — {f.example_uk}</li>)}</ul>}
      {rules.length > 0 && <ul className="choices">{rules.map(r => <li key={r.id}><button type="button" className="choice" onClick={() => onRule(r.id)}><span><Uk text={r.title_uk} /></span><small>Граматика крок за кроком</small></button></li>)}</ul>}
    </details>}
  </>;
}

/** One dictionary word the form can belong to. */
function Item({ found, item, line, ...p }: Props & { found: LookedWord; item: LookedItem; line: string }) {
  const [state, setState] = useState<"idle" | "saving" | "saved" | string>("idle");
  const voice = useFinnishVoice(), m = meaningOf(item.lemma), word = found.written ?? found.word, phrases = phrasesWith(item.lemma);
  const mine = p.words.find(w => wordKey(w.fi) === wordKey(item.lemma)), [first, ...others] = item.readings, plain = first!.marks[0]!.id === "base";
  async function add() {
    setState("saving");
    const sentence = line.trim(), at = lineWords(line).length > 2 ? sentence.match(new RegExp(`(?<!\\p{L})${found.word}(?!\\p{L})`, "iu"))?.[0] : undefined;
    try { await p.store.add(lookedInput(item, at ? { sentence, form: at } : undefined)); await p.onWords(); setState("saved"); }
    catch (e) { setState(wordErrorUk(e)); }
  }
  return (
    <div className="look-item" data-testid="look-item">
      <p className="word-big"><span lang="fi">{item.lemma}</span>{m && <> — {m.uk}</>}</p>
      {!m && <p className="muted">Перекладу цього слова в застосунку ще немає{item.parts.length > 0 && ", але його видно з частин"}. Додай слово у словник і допиши своє значення.</p>}
      <SayWord text={item.lemma} voice={voice} />
      {item.parts.length > 0 && <p>Складене слово: {item.parts.map((x, i) => <span key={i}>{i > 0 && " + "}<span lang="fi">{x}</span>{meaningOf(x) && ` (${meaningOf(x)!.uk.split(/[;,]/)[0]!.trim()})`}</span>)}.</p>}
      {plain ? item.cls !== "word" && <p className="muted">{markMeaning("base")?.more_uk}</p> : <Pieces word={word} reading={first!} lemma={item.lemma} onRule={p.onRule} />}
      {others.length > 0 && <p data-testid="look-others">Ця форма може означати й інше: {others.map(inShort).filter(Boolean).join("; ")}. Підкаже речення.</p>}
      {m?.entry?.sentence_fi && <div className="look-example"><p><span lang="fi">{m.entry.sentence_fi}</span>{m.entry.sentence_uk && <><br /><span className="muted">{m.entry.sentence_uk}</span></>}</p>
        <WordPicture word={{ key: m.entry.ref, photoId: m.entry.photoId }} store={p.store} small /></div>}
      {(item.forms.length > 0 || phrases.length > 0) && <details className="part-rest"><summary><span>Інші форми{phrases.length > 0 && " та звороти"}</span></summary>
        {item.forms.length > 0 && <p lang="fi" className="word-forms" data-testid="look-forms">{item.forms.map(([, f], i) => <span key={i}>{i > 0 && " · "}<span className="nowrap">{f}</span></span>)}</p>}
        {phrases.length > 0 && <ul className="skill-lines">{phrases.map(e => <li key={e.ref}><span lang="fi">{e.fi}</span> — {e.uk}</li>)}</ul>}
      </details>}
      <div className="actions">
        {mine ? <><p role="status">{state === "saved" ? "Додано у твій словник." : "Це слово вже у твоєму словнику."}</p><button type="button" className="btn secondary" onClick={() => p.onOpen(mine.key)}>Відкрити</button></>
          : <button type="button" className="btn" disabled={state === "saving"} onClick={() => void add()}>Додати в словник</button>}
      </div>
      {!["idle", "saving", "saved"].includes(state) && <p className="feedback error" role="alert">{state}</p>}
    </div>
  );
}

/** All a form can be; or an honest «not known» with the nearest existing words. */
function Word({ found, onAsk, ...p }: Props & { found: LookedWord; line: string; onAsk: (w: string) => void }) {
  const all = itemsOf(found), told = all.filter(i => meaningOf(i.lemma)), items = told.length ? told : all, seldom = told.length ? all.filter(i => !told.includes(i)) : [];
  return <>
    {found.written && <p>Так кажуть у розмові. На письмі: <strong lang="fi">{found.written}</strong>.</p>}
    {items.length > 1 && <p>Ця форма належить кільком словам. Котре саме, видно з речення.</p>}
    {items.map(i => <Item key={`${i.lemma}${i.cls}`} found={found} item={i} {...p} />)}
    {seldom.length > 0 && <p className="muted">Зрідка це форма іншого слова: {seldom.map((i, n) => <span key={i.lemma}>{n > 0 && ", "}<span lang="fi">{i.lemma}</span></span>)}.</p>}
    {found.name && <p>Схоже на ім'я людини.</p>}
    {all.length === 0 && !found.name && <p>Такої форми застосунок не знає. Це може бути назва, рідкісне слово або описка.</p>}
    {found.near.length > 0 && <><p>Можливо, це:</p>
      <ul className="choices">{found.near.map(n => <li key={n}><button type="button" className="choice" onClick={() => onAsk(n)}><span lang="fi">{n}</span></button></li>)}</ul></>}
  </>;
}
/** A word of a pasted line, closed: what it is at a glance. */
const glance = (w: LookedWord) => { const all = itemsOf(w), i = all.find(x => meaningOf(x.lemma)) ?? all[0]; if (!i) return w.name ? "ім'я" : "невідома форма"; const m = meaningOf(i.lemma); return <>{i.lemma !== w.word && <><span lang="fi">{i.lemma}</span>{m && " — "}</>}{m?.uk}</>; };

/**
 * «Знайти слово»: a Finnish word exactly as it stands in a text, a whole sentence, or a Ukrainian meaning. Reads the form on
 * the device and says its dictionary form, meaning and endings. A reference page: nothing is asked, scored or scheduled.
 */
export function WordLookScreen(p: Props) {
  const id = useId(), field = useRef<HTMLInputElement>(null), result = useRef<HTMLHeadingElement>(null);
  const [text, setText] = useState(""), [found, setFound] = useState<Found | null>(null), [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const turn = useRef(0);
  useEffect(() => { readyCheck(); }, []);
  useEffect(() => { if (found) result.current?.focus(); }, [found]);
  async function ask(line: string) {
    const now = ++turn.current, words = lineWords(line);
    if (words.length === 0) { field.current?.focus(); return; }
    setText(line);
    if (/\p{Script=Cyrillic}/u.test(line)) { setState("idle"); setFound({ kind: "uk", line, hits: wordsFor(line) }); return; }
    setState("busy");
    try { const r = await lookWords(words); if (now === turn.current) { setFound({ kind: "fi", line, words: r }); setState("idle"); } }
    catch { if (now === turn.current) { setFound(null); setState("failed"); } }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); void ask(text); };
  const one = found?.kind === "fi" && found.words.length === 1 ? found.words[0]! : null, q = { ...p, onAsk: (w: string) => void ask(w) };
  return (
    <section className="panel" aria-labelledby="wk-title">
      <Eyebrow accent="reading">Мій словник</Eyebrow>
      <h1 id="wk-title" tabIndex={-1}>Знайти слово</h1>
      <form onSubmit={submit} autoComplete="off" role="search">
        <label className="field" htmlFor={id}>Слово так, як воно стоїть у тексті</label>
        <input ref={field} id={id} className="answer" maxLength={LOOK_LENGTH} autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="search" value={text} onChange={e => setText(e.target.value)} aria-describedby={`${id}-help`} />
        <FinnishLetters target={id} />
        <p id={`${id}-help`} className="muted">Наприклад, <span lang="fi">taloissani</span>. Можна вставити ціле речення або написати українською.</p>
        <div className="actions"><button type="submit" className={found ? "btn secondary" : "btn"} disabled={state === "busy" || !text.trim()}>{state === "busy" ? "Шукаю…" : "Знайти"}</button></div>
      </form>
      {state === "failed" && <p className="feedback error" role="alert">Список слів не завантажився. Перевір з'єднання і спробуй ще раз.</p>}
      {found && <div className="look-result" data-testid="look-result">
        <h2 ref={result} tabIndex={-1}>{one ? <span lang="fi">{one.word}</span> : found.kind === "uk" ? `«${found.line.trim()}» фінською` : "Слова цього речення"}</h2>
        {one && <Word key={one.word} found={one} line={found.line} {...q} />}
        {found.kind === "fi" && !one && found.words.map(w => <details key={w.word} className="part-rest" data-testid="look-word"><summary><span><strong lang="fi">{w.word}</strong> <small>{glance(w)}</small></span></summary><Word found={w} line={found.line} {...q} /></details>)}
        {found.kind === "uk" && (found.hits.length ? <ul className="choices">{found.hits.map(h => <li key={h.fi}><button type="button" className="choice" onClick={() => void ask(h.fi)}><span lang="fi">{h.fi}</span><small>{h.uk}</small></button></li>)}</ul>
          : <p>Такого значення в застосунку немає. Спробуй інше слово або коротшу форму.</p>)}
      </div>}
      <div className="actions"><button type="button" className="btn secondary" onClick={p.onList}>До словника</button></div>
    </section>
  );
}
