import { useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { formFrame, formKey, formOf, formReducer, formSession, startForms, wordKey, type FormEvent, type FormSlot, type StudyWord } from "@hospodar/domain";
import { lookUp } from "../content/lexicon.ts";
import { drillWord } from "../content/wordLevels.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { readWordForms, saveWordForm } from "../storage/wordForms.ts";
import { SayWord, useFinnishVoice } from "../ui/DeviceVoice.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { countUk } from "../ui/formatUk.ts";
import { Icon } from "../ui/icons.tsx";
import { Eyebrow } from "../ui/MissionChrome.tsx";
import { focusQuietly } from "../ui/stepStart.ts";
import { useTaskOpen } from "../ui/taskOpen.ts";
import { InSentence, WordForms } from "./WordStudy.tsx";

/** The learner's words that have forms in the app, and what the next session would ask. */
export function useForms(words: readonly StudyWord[]) {
  return useMemo(() => { const own = words.flatMap(w => drillWord(w.fi) ?? []), record = readWordForms(); return { words: own, record, next: formSession(own, record) }; }, [words]);
}
const FORMS = ["форма", "форми", "форм"] as const;
/** What the form is called; the frame beside it shows when it is needed. */
const SLOT_UK: Record<FormSlot, string> = { now: "Теперішній час", past: "Минулий час", done: "Що вже зроблено", part: "Партитив", gen: "Генетив", plural: "Партитив множини" };
const Frame = ({ text, filled }: { text: string; filled?: string }) => { const [a, b] = text.split("___"); return <>{a}{filled ? <strong className="word-asked">{filled}</strong> : <span className="word-gap"><span aria-hidden="true">＿＿＿</span><span className="visually-hidden" lang="uk">пропуск</span></span>}{b}</>; };

/**
 * «Форми слова» (domain formDrill.ts): one form of a known word at a time, from memory and in a frame that calls for it.
 * The first answer is stored before the key is shown; after a miss the whole help stands there and the form comes once more.
 */
export function FormDrill({ words, back, onAgain }: { words: readonly StudyWord[]; back: { label: string; go: () => void }; onAgain: () => void }) {
  const all = useForms(words), [tasks] = useState(all.next), [before] = useState(all.record);         // the session stays the same while its answers are being saved
  const [s, send] = useReducer(formReducer, tasks, startForms), [text, setText] = useState(""), [error, setError] = useState<{ text: string; retry: FormEvent } | null>(null);
  const voice = useFinnishVoice(), title = useRef<HTMLHeadingElement>(null), first = useRef(true);
  const now = s.queue[0], task = now && tasks[now.at];
  useTaskOpen(!!task);
  useLayoutEffect(() => { if (first.current) { first.current = false; return; } window.scrollTo(0, 0); if (title.current) focusQuietly(title.current); }, [now, s.phase === "done"]);
  function act(e: FormEvent) {
    const next = formReducer(s, e);
    if (next === s || !task) return;
    if (next.first !== s.first) {
      const key = formKey(task.word.id, task.slot);
      try { saveWordForm(key, next.first[now!.at]!, before.forms[key]); setError(null); }               // nothing moves on until it is confirmed
      catch (err) { setError({ text: writeFailureAdvice(err), retry: e }); return; }
    }
    send(e); if (e.type === "NEXT") setText("");
  }
  if (!task) {
    const right = Object.values(s.first).filter(Boolean).length, missed = tasks.filter((_, i) => s.first[i] === false);
    return (
      <section className="panel" aria-labelledby="fd-title" data-testid="forms-done">
        <Eyebrow accent="reading">Форми слова</Eyebrow>
        <h1 id="fd-title" ref={title} tabIndex={-1}>{tasks.length ? "Готово на сьогодні" : "Форм на сьогодні немає"}</h1>
        {tasks.length ? <p role="status">З першого разу: {right} з {tasks.length}.</p> : <p>Тут форми слів із твого словника: дієслів, іменників і прикметників. Додай кілька, і вони з'являться.</p>}
        {missed.length > 0 && <><h2>Повернуться завтра</h2><ul className="skill-lines">{missed.map(t => <li key={formKey(t.word.id, t.slot)}><span lang="fi">{t.word.fi}: <strong>{formOf(t.word, t.slot)}</strong></span> — {t.word.uk}</li>)}</ul></>}
        <div className="actions"><button type="button" className="btn" onClick={back.go}>{back.label}</button>
          {tasks.length > 0 && all.next.length > 0 && <button type="button" className="btn secondary" onClick={onAgain}>Ще {countUk(all.next.length, FORMS)}</button>}</div>
      </section>
    );
  }
  const w = task.word, key = formOf(w, task.slot)!, frame = formFrame(w, task.slot), entry = lookUp(w.fi), other = w.other?.[task.slot], given = s.answer && wordKey(s.answer) !== wordKey(key) ? s.answer : "";
  return (
    <section className="panel word-study" aria-labelledby="fd-title" data-testid="form-drill">
      <Eyebrow accent="reading">Форми слова · {Math.min(tasks.length, Object.keys(s.first).length + (s.phase === "ask" && !now!.again ? 1 : 0)) || 1} з {tasks.length}</Eyebrow>
      <h1 id="fd-title" ref={title} tabIndex={-1}>{s.phase === "ask" ? SLOT_UK[task.slot] : s.right ? "Правильно" : s.answer ? "Ще не так" : "Ось ця форма"}</h1>
      {now!.again && s.phase === "ask" && <p className="muted">Ця форма щойно не вдалася, тому прийшла ще раз.</p>}
      <div className="prompt"><p className="word-big" lang="fi">{w.fi}</p><p className="muted">{w.uk}</p>
        <p className="word-sentence" lang="fi" data-testid="form-frame"><Frame text={frame} filled={s.phase === "key" ? key : undefined} /></p></div>
      {s.phase === "ask" ? (
        <form onSubmit={e => { e.preventDefault(); act({ type: "ANSWER", text }); }} autoComplete="off">
          <label className="field" htmlFor="fd-answer">Форма слова для цього речення</label>
          <input id="fd-answer" className="answer" lang="fi" maxLength={60} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={text} onChange={e => setText(e.target.value)} />
          <FinnishLetters target="fd-answer" />
          <div className="actions"><button type="submit" className="btn" disabled={!text.trim()}>Перевірити</button>
            <button type="button" className="btn secondary" onClick={() => act({ type: "SKIP" })}>Не пам'ятаю</button></div>
        </form>
      ) : <>
        <div className="feedback" role="status" data-testid="form-verdict" data-right={s.right ? "yes" : "no"}>
          <p className="word-big" lang="fi">{s.right && <Icon name="ok" />} {key}</p>
          {given && <p>Твоя відповідь: <span lang="fi">{given}</span></p>}
          {other && <p>Теж правильно: <span lang="fi">{other.join(", ")}</span></p>}
          {!s.right && !now!.again && <p className="muted">Форма повернеться наприкінці цього заняття.</p>}
        </div>
        <SayWord key={key} text={key} voice={voice} />
        <WordForms fi={w.fi} />
        {entry?.sentence_fi && <p className="word-sentence" lang="fi"><InSentence w={{ sentence_fi: entry.sentence_fi, mark: entry.mark ?? "" }} /></p>}
        {entry?.sentence_uk && <p className="muted">{entry.sentence_uk}</p>}
        <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "NEXT" })}>Далі</button>
          {!s.right && s.answer && <button type="button" className="btn secondary" onClick={() => act({ type: "MINE" })}>Моя форма теж правильна</button>}</div>
      </>}
      {error && <div className="feedback error" role="alert"><p>Відповідь НЕ збережено. {error.text}</p><button type="button" className="btn secondary" onClick={() => act(error.retry)}>Повторити збереження</button></div>}
      <p className="word-leave"><button type="button" className="link-btn" onClick={back.go}>Завершити зараз</button></p>
    </section>
  );
}
