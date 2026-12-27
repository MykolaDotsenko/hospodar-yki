import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { pauseProfile, speechFacts, speechParts, type PauseProfile, type Stretch } from "@hospodar/domain";
import { FinnishLetters } from "./FinnishLetters.tsx";
import { PassageButton } from "./PassageButton.tsx";
import { TextCheck } from "./TextCheck.tsx";
import { dictationSupported, useDictation } from "./dictation.ts";
import { dropSound, soundOf, soundUrl } from "./OwnTake.tsx";
import { decodeSpeech, wavOf } from "./ownSpeech.ts";
import { countUk } from "./formatUk.ts";
import { Icon } from "./icons.tsx";

interface Cut { url: string; profile: PauseProfile; parts: Stretch[] }
const WORDS = ["слово", "слова", "слів"] as const, PAUSES = ["пауза", "паузи", "пауз"] as const, SECONDS = ["секунда", "секунди", "секунд"] as const;

/** The recording cut at its own silences; null while it is read, «whole» when it cannot be cut (too short, a loud room, no decoder). */
function useParts(url: string, on: boolean): Cut | "whole" | null {
  const [cut, setCut] = useState<Cut | "whole" | null>(null);
  useEffect(() => {
    const sound = soundOf(url);
    if (!on) return;
    if (!sound) { setCut("whole"); return; }
    let live = true, made: string | null = null;
    decodeSpeech(sound).then(speech => {
      if (!live) return;
      const profile = pauseProfile(speech.samples, speech.rate);
      if (typeof profile === "string") { setCut("whole"); return; }
      made = soundUrl(wavOf(speech));                                              // a take from MediaRecorder has no index to jump by
      setCut({ url: made, profile, parts: speechParts(profile) });
    }).catch(() => { if (live) setCut("whole"); });
    return () => { live = false; if (made) dropSound(made); setCut(null); };
  }, [url, on]);
  return cut;
}

export function Dictation({ onWords }: { onWords: (words: string) => void }) {
  const [consent, setConsent] = useState(false);
  const d = useDictation(onWords);
  return (
    <details className="why" data-testid="dictation">
      <summary>Не хочеш писати? Продиктуй</summary>
      <p>Скажи відповідь ще раз, а браузер запише слова. Учнів машина чує неточно: виправ те, чого ти не казав(ла).</p>
      <label className="radio"><input type="checkbox" checked={consent} onChange={e => { setConsent(e.target.checked); if (!e.target.checked) d.quit(); }} /> Дозволяю службі розпізнавання мого браузера почути мій голос. Зазвичай він іде на сервери виробника браузера (у Chrome — Google, у Safari — Apple). Застосунок запису не отримує.</label>
      <div className="actions">{d.state === "listening"
        ? <button type="button" className="btn secondary" onClick={d.stop}><Icon name="stop" /> Готово</button>
        : <button type="button" className="btn secondary" disabled={!consent} onClick={d.start}><Icon name="mic" /> Диктувати</button>}</div>
      <p role="status">{d.state === "listening" && <>Слухаю… {d.now && <span lang="fi">{d.now}</span>}</>}</p>
      {d.unsure.length > 0 && <div data-testid="unsure">
        <p>Тут браузер вагався. Це не помилка: залиш у тексті те, що було сказано насправді.</p>
        <ul>{d.unsure.map((u, i) => <li key={i}><span lang="fi">{u.word}</span>{u.others.length > 0 && <> або <span lang="fi">{u.others.join(", ")}</span></>}</li>)}</ul>
        <p className="muted">Решту слів теж перевір: машина часто плутає закінчення й довгі звуки, навіть коли не вагається.</p>
      </div>}
      {d.problem && <p className="feedback warn" role="alert">{d.problem} Можна записати слова самостійно.</p>}
    </details>
  );
}

/**
 * «Твоє мовлення текстом» (LEARN-10, R04; prompted-self-repair, uncertainty-aware-asr): nobody is there to hear the learner's
 * speech, and a program that judges it would only guess. So the learner writes down what was really said, hearing the own
 * recording part by part; that text then gets the same breakdown as any own text. Dictation is an extra on the learner's
 * own tick. Nothing here is stored, scored or called a level; only after an answer is over, never inside an exam attempt.
 */
export function OwnSpeechText({ id, url, level: H = "h3" }: { id: string; /** An own take that can still be heard. */ url: string; level?: "h2" | "h3" | "h4" }) {
  const uid = useId(), [open, setOpen] = useState(false), [at, setAt] = useState(0), [text, setText] = useState(""), [checked, setChecked] = useState<string | null>(null);
  const cut = useParts(url, open), title = useRef<HTMLHeadingElement>(null), result = useRef<HTMLDivElement>(null), parts = cut && cut !== "whole" ? cut.parts : [];
  const add = (words: string) => setText(t => t.trim() ? `${t.trimEnd()} ${words}` : words);
  useEffect(() => { setAt(0); setText(""); setChecked(null); }, [url]);                         // a new take: its own words
  useLayoutEffect(() => { if (open) title.current?.focus(); }, [open]);
  useLayoutEffect(() => { if (checked !== null) result.current?.focus(); }, [checked]);
  if (!open) return <div className="speech-text" data-testid="speech-text">
    <p>Помилок у власному мовленні майже не чути, а на письмі їх видно. Запиши, що ти сказав(ла), і отримай розбір.</p>
    <div className="actions"><button type="button" className="btn secondary" onClick={() => setOpen(true)}>Моє мовлення — текстом</button></div>
  </div>;
  const facts = checked !== null && cut && cut !== "whole" ? speechFacts(cut.profile, checked) : null;
  return (
    <section className="speech-text" aria-labelledby={`${uid}-t`} data-testid="speech-text" data-ready={cut ? "yes" : "no"}>
      <H id={`${uid}-t`} ref={title} tabIndex={-1}>Твоє мовлення текстом</H>
      {cut === null && <p role="status">Готую запис…</p>}
      {cut === "whole" && <audio controls preload="none" src={url} aria-label="Твій запис, щоб записати слова" />}
      {parts.length > 0 && cut && cut !== "whole" && <>
        <p>{parts.length === 1 ? "Послухай і запиши." : <>Слухай по частинах і записуй. Частина {at + 1} з {parts.length}.</>}</p>
        <div className="actions">
          <PassageButton key={at} src={cut.url} span={[parts[at]!.start, parts[at]!.end]} label="Послухати частину" about={`${at + 1} з ${parts.length}`} />
          {parts.length > 1 && <>
            <button type="button" className="btn secondary" disabled={at === 0} onClick={() => setAt(at - 1)}>Попередня</button>
            <button type="button" className="btn secondary" disabled={at === parts.length - 1} onClick={() => setAt(at + 1)}>Наступна</button>
          </>}
        </div>
      </>}
      <label className="field" htmlFor={`${uid}-f`}>Що ти сказав(ла)? Запиши саме так, як було, разом із помилками.</label>
      <textarea id={`${uid}-f`} className="answer" lang="fi" rows={5} value={text} onChange={e => setText(e.target.value)} />
      <FinnishLetters target={`${uid}-f`} />
      {dictationSupported() && <Dictation onWords={add} />}
      <div className="actions"><button type="button" className="btn" disabled={!/\p{L}/u.test(text) || text.trim() === checked} onClick={() => setChecked(text.trim())}>{checked === null ? "Розібрати" : "Розібрати ще раз"}</button></div>
      <p className="muted">Текст лишається тільки на цьому екрані.</p>
      {checked !== null && <div ref={result} tabIndex={-1} data-testid="speech-result">
        {facts && <p>Сказано {countUk(facts.words, WORDS)} за {countUk(Math.round(facts.seconds), SECONDS)}; {facts.pauses === 0 ? "пауз від пів секунди немає" : <>{countUk(facts.pauses, PAUSES)} від пів секунди, разом {countUk(Math.max(1, Math.round(facts.silence)), SECONDS)}</>}. Порівнюй лише зі своїми записами.</p>}
        <TextCheck key={checked} id={`${id}-speech`} testId="speech-check" level={H} title="Розбір твого мовлення" text={checked} spoken />
        <p>Тепер скажи відповідь ще раз уголос, уже з виправленнями.</p>
      </div>}
    </section>
  );
}
