import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { recordSkillCheck, skillCheckReducer, skillCheckReveal, skillCheckView, skillRetentionQueue, startSkillCheck, NORMAL_RATE, SKILL_CHECK_MAX_CHARS, SUPPORT_RATE,
  type LearnerState, type Skill, type SkillCheckEvent, type SkillCheckItem, type SkillCheckSession, type SkillRetentionStatus } from "@hospodar/domain";
import { listeningMediaFor, skillRetentionBank } from "../content/skillRetention.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { Icon } from "../ui/icons.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { TaskAudio } from "../ui/TaskAudio.tsx";
import { AudioNotesBack, AudioNotesBox, EMPTY_AUDIO_NOTES, type AudioNotesValue } from "../ui/AudioNotes.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { daysUk } from "../ui/formatUk.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { OwnTakeRecorder, useTakeUrl } from "../ui/OwnTake.tsx";
import { OwnSpeechText } from "../ui/OwnSpeechText.tsx";

type Snap = { state: LearnerState; revision: number };
const SKILL_UK: Record<Skill, string> = { reading: "Читання", listening: "Аудіювання", writing: "Письмо", speaking: "Говоріння" };
/** Longer than any of the three tasks needs; a take left running is cut off here. */
const OWN_TAKE_MAX_MS = 120_000;
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

/** GL-03: one delayed 7/14/30 check per skill, on a NEW withheld item; saved before anything is revealed. */
export function SkillChecks({ repository, snapshot, onSaved, onRunning, mainElsewhere = false }: { repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void;
  /** A check is open: the screen around it hides what is not this check (one task per screen). */
  onRunning?: (running: boolean) => void;
  /** The screen already shows its main action above (the grammar check's save): every check here is then secondary (UIO-01). */
  mainElsewhere?: boolean }) {
  const queue = skillRetentionQueue(snapshot.state, skillRetentionBank);
  // One main action per screen: the first open check is the filled button, the others are secondary.
  const firstDue = mainElsewhere ? null : queue.find(q => q.anchorDate && q.due)?.skill ?? null;
  const [open, setOpen] = useState<{ skill: Skill; day: 7 | 14 | 30; check: SkillCheckItem } | null>(null);
  useEffect(() => { onRunning?.(open !== null); }, [open, onRunning]);
  if (open) return <SkillCheckRun key={`${open.skill}-${open.day}`} {...open} repository={repository} snapshot={snapshot} onSaved={onSaved} onClose={() => setOpen(null)} />;
  return (
    <section aria-labelledby="sk-title">
      <h2 id="sk-title">Відкладені перевірки за навичками</h2>
      <p>Через 7, 14 і 30 днів після першого заняття з навички — <strong>нове</strong> завдання, якого ти ще не бачив(ла), без підказок. Відповідь зберігається до того, як з'являться ключі.</p>
      <ul className="skill-lines">
        {queue.filter(q => q.anchorDate).map(q => <li key={q.skill}><strong>{SKILL_UK[q.skill]}</strong><br />{line(q)}
          {q.due && <> <button type="button" className={q.skill === firstDue ? "btn" : "btn secondary"} data-main={q.skill === firstDue ? "true" : undefined}
            onClick={() => setOpen({ skill: q.skill, day: q.due!.day, check: q.due!.check })}>Пройти перевірку дня {q.due.day}</button></>}
        </li>)}
        {/* Untried skills share one line instead of four identical «Почнеться через 7 днів…». */}
        {queue.some(q => !q.anchorDate) && <li data-testid="skill-checks-untried">
          <strong>{queue.filter(q => !q.anchorDate).map((q, i) => i === 0 ? SKILL_UK[q.skill] : SKILL_UK[q.skill].toLowerCase()).join(", ")}</strong><br />
          {queue.every(q => !q.anchorDate) ? "Почнеться через 7 днів після першого заняття з навички." : "Ще не тренувалися: перевірка почнеться через 7 днів після першого заняття з навички."}</li>}
      </ul>
    </section>
  );
}

function line(q: SkillRetentionStatus): string {
  const parts = [`Виконано: ${q.completed.length ? q.completed.map(d => `день ${d}`).join(", ") : "ще нічого"}`];
  if (q.missed.length) parts.push(`пропущено: ${q.missed.map(d => `день ${d}`).join(", ")} (не зараховується заднім числом)`);
  if (q.unavailable) parts.push(q.skill === "listening"
    ? `вікно дня ${q.unavailable} відкрите, але нових записів, яких ти не чув(ла), більше немає — перевірку не підмінюємо знайомим`
    : `вікно дня ${q.unavailable} відкрите, але нового завдання для нього поки немає`);
  else if (!q.due && q.nextDay) parts.push(`наступна — через ${daysUk(q.nextDay - q.ageDays)}`);
  else if (!q.due && !q.nextDay && !q.unavailable) parts.push("усі три перевірки пройдено або їхні вікна минули");
  return parts.join(" · ");
}

function SkillCheckRun({ skill, day, check, repository, snapshot, onSaved, onClose }: {
  skill: Skill; day: 7 | 14 | 30; check: SkillCheckItem; repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onClose: () => void;
}) {
  const [s, setS] = useState<SkillCheckSession>(() => startSkillCheck(skill, day, check));
  const latest = useRef(s); latest.current = s;                      // read by the player's speed check between renders
  const audioRef = useRef<HTMLAudioElement>(null);
  const [rate, setRate] = useState(NORMAL_RATE);
  const [value, setValue] = useState("");
  const [notes, setNotes] = useState<AudioNotesValue>(EMPTY_AUDIO_NOTES);   // strategic-audio-notes: session only
  // A speaking check is spoken (GL-03, LEARN-10): the own take stays in this tab, or the learner says it without recording.
  const [consent, setConsent] = useState(false);
  const [take, setTake] = useTakeUrl();
  const [aloud, setAloud] = useState(false);
  const speaking = skill === "speaking" && check.kind === "production";
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const busy = useRef(false);
  const v = skillCheckView(s, check);
  const media = skill === "listening" ? listeningMediaFor(check.item.id) : null;
  // The next question is drawn into the same form: it takes the focus at its own start, or the focus stays on the
  // «Відповісти» of the question before — under the new options, with nothing said about a new question.
  const questionRef = useRef<HTMLSpanElement>(null);
  const asked = useRef(v.question?.id ?? null);
  useLayoutEffect(() => {
    const id = v.question?.id ?? null, before = asked.current;
    asked.current = id;
    if (id !== null && before !== null && id !== before) questionRef.current?.focus();
  }, [v.question?.id]);

  function step(e: SkillCheckEvent) {
    setError(null);
    try { const next = skillCheckReducer(latest.current, check, e); latest.current = next; setS(next); if (e.type === "ANSWER") setValue(""); }
    catch (err) {
      const c = code(err);
      setError(c === "AUDIO_NOT_STARTED" ? "Спершу ввімкни запис." : c === "EMPTY" ? "Спершу дай відповідь." : c === "INVALID" ? "Обери варіант." : "Цей крок зараз недоступний.");
    }
  }
  /** Media rules: a slower speed is help — recorded in the session first (so the attempt is ungraded), then applied. */
  function speed(next: typeof NORMAL_RATE | typeof SUPPORT_RATE) {
    if (next === SUPPORT_RATE && !latest.current.support.includes("slow")) {
      step({ type: "SLOWER" });
      if (!latest.current.support.includes("slow")) return;            // refused: stay at normal speed
    }
    setRate(next);
    if (audioRef.current) { audioRef.current.playbackRate = next; audioRef.current.preservesPitch = true; }
  }
  async function save(final: SkillCheckSession) {
    if (busy.current) return;
    busy.current = true; setSaving(true); setError(null);
    try {
      const next = recordSkillCheck(snapshot.state, skillRetentionBank, final);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                         // reveal only after an exact, fresh readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      onSaved(verified); setSaved(true);
    } catch (err) {
      setError(`Не збережено (${code(err)}). Ключі приховані, доки відповідь не збережено. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; setSaving(false); }
  }
  function submitText(e: FormEvent) {
    e.preventDefault();
    try { const next = skillCheckReducer(latest.current, check, { type: "SUBMIT_TEXT", text: value, voice: speaking && (aloud || take !== null) }); latest.current = next; setS(next); void save(next); }
    catch { setError(speaking ? "Спершу скажи відповідь уголос і познач це, запиши себе або напиши її." : "Спершу напиши відповідь."); }
  }

  const reveal = saved ? skillCheckReveal(s, check) : null;
  return (
    <section className="feedback" aria-labelledby="skc-title">
      <h2 id="skc-title">{SKILL_UK[skill]} · перевірка дня {day}</h2>
      <TrustNote of={check.item}>Не іспит YKI.</TrustNote>
      {check.kind === "objective" && <p lang="fi"><strong>{check.item.title_fi}</strong></p>}
      {v.showReadingText && check.kind === "objective" && <div className="prompt reading-text" lang="fi">{check.item.text_fi}</div>}
      {skill === "listening" && media && !saved && (
        <>
          {media.audio ? (
            <>
              <TaskAudio context="learn-task" src={media.audio} audioRef={audioRef}
                hint={!v.ready && !s.support.includes("transcript") ? "Зараз можна відкрити текст — кнопка «Показати текст» нижче; тоді відповідь збережеться без оцінки." : undefined}
                supportRecorded={() => latest.current.support.includes("slow")} onSlower={() => speed(SUPPORT_RATE)}
                onStarted={() => { if (latest.current.phase === "answer") step({ type: "AUDIO_STARTED" }); }} />
              {!v.ready && (
                <div className="actions" role="group" aria-label="Швидкість і текст">
                  <button type="button" className="btn secondary" aria-pressed={rate === NORMAL_RATE} onClick={() => speed(NORMAL_RATE)}>1×</button>
                  <button type="button" className="btn secondary" aria-pressed={rate === SUPPORT_RATE} onClick={() => speed(SUPPORT_RATE)}>0,75× (тоді без оцінки)</button>
                  {!s.support.includes("transcript") && <button type="button" className="btn secondary" onClick={() => step({ type: "SHOW_TEXT" })}>Показати текст (тоді без оцінки)</button>}
                </div>
              )}
              {s.supported && !v.ready && <p className="muted">З підтримкою відповіді зберігаються без оцінки — це не помилка.</p>}
            </>
          ) : <p className="feedback error" role="alert">Аудіофайл недоступний — перевірку не можна пройти чесно.</p>}
          {v.showTranscript && media.transcript && <div className="prompt transcript" lang="fi">{media.transcript}</div>}
          {!v.ready && <AudioNotesBox notes={notes} onChange={setNotes} idPrefix="skc-note" />}
        </>
      )}

      {!v.ready && v.question && (
        <form onSubmit={e => { e.preventDefault(); const qId = v.question!.id; const val = value;
          try { const next = skillCheckReducer(latest.current, check, { type: "ANSWER", questionId: qId, value: val }); latest.current = next; setS(next); setValue(""); if (next.phase === "ready") void save(next); }
          catch (err) { const c = code(err); setError(c === "AUDIO_NOT_STARTED" ? "Спершу ввімкни запис." : c === "EMPTY" ? "Спершу дай відповідь." : "Обери варіант."); } }} noValidate>
          {v.question.choices ? (
            <fieldset className="choices-set" disabled={!v.canAnswer}>
              <legend><span ref={questionRef} tabIndex={-1} className="question-focus"><span className="muted">Питання {v.question.n} з {v.question.of} · </span><span lang="fi">{v.question.prompt_fi}</span></span></legend>
              {v.question.choices.map(({ index, text_fi }) => {
                const val = v.question!.type === "true_false" ? (index === 0 ? "true" : "false") : String(index);
                return <label key={`${v.question!.id}-${index}`} className="radio"><input type="radio" name="skq" checked={value === val} onChange={() => setValue(val)} /> <span lang="fi">{text_fi}</span></label>;
              })}
            </fieldset>
          ) : (
            <>
              <label className="field" htmlFor="skq-open"><span ref={questionRef} tabIndex={-1} className="question-focus"><span className="muted">Питання {v.question.n} з {v.question.of} · </span><span lang="fi">{v.question.prompt_fi}</span></span></label>
              <input id="skq-open" className="answer" lang="fi" autoComplete="off" maxLength={600} value={value} onChange={e => setValue(e.target.value)} />
              <FinnishLetters target="skq-open" />
            </>
          )}
          {!v.canAnswer && <p className="muted">Спершу ввімкни запис — питання стануть активними.</p>}
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saving}>{saving ? "Зберігаю…" : "Відповісти"}</button></div>
          <p className="muted">Перша відповідь фіксується. Ключі — лише після збереження всієї перевірки.</p>
        </form>
      )}

      {!saved && check.kind === "production" && (
        <form onSubmit={submitText} noValidate>
          <p className="prompt" lang="fi">{check.item.prompt_fi}</p>
          {speaking && <>
            <p>Говори, а не пиши: у говорінні перевіряється саме голос. Одна спроба, без підказок і без оцінки.</p>
            {!v.ready && <OwnTakeRecorder consent={consent} onConsent={setConsent} url={take} onUrl={setTake} maxMs={OWN_TAKE_MAX_MS} audioLabel="Твій запис відповіді"
              hint="Пункти завдання побачиш після збереження: тоді й послухаєш себе ще раз." deniedHint="Скажи відповідь уголос без запису." />}
            <label className="radio"><input type="checkbox" checked={aloud} disabled={saving || v.ready} onChange={e => setAloud(e.target.checked)} /> <span>Відповідь сказано вголос, без запису</span></label>
          </>}
          <label className="field" htmlFor="skc-text">{speaking ? "Що сказано, фінською (якщо хочеш записати)" : "Твій текст фінською (без оцінки)"}</label>
          <textarea id="skc-text" className="answer" lang="fi" rows={4} maxLength={SKILL_CHECK_MAX_CHARS} disabled={saving || v.ready} value={value} onChange={e => setValue(e.target.value)} />
          <FinnishLetters target="skc-text" disabled={saving || v.ready} />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saving || v.ready}>{saving ? "Зберігаю…" : "Зберегти відповідь"}</button></div>
        </form>
      )}
      {v.ready && !saved && error && (
        <div className="actions"><button type="button" className="btn" disabled={saving} onClick={() => void save(s)}>Спробувати зберегти ще раз</button></div>
      )}

      {reveal && (
        <>
          <p role="status"><Icon name="ok" /> Перевірку збережено на цьому пристрої.</p>
          {reveal.kind === "objective" ? (
            <>
              {reveal.supported && <p className="muted">{s.support.includes("transcript") && s.support.includes("slow") ? "З показаним текстом і повільніше"
                : s.support.includes("transcript") ? "З показаним текстом" : "Повільніше"} — збережено без оцінки.</p>}
              {skill === "listening" && <AudioNotesBack notes={notes} />}
              <ol className="skill-lines">{reveal.results.map(r => (
                <li key={r.n}><span lang="fi">{r.prompt_fi}</span><br /><strong>Твоя відповідь:</strong> <span lang="fi">{r.answer}</span><br />
                  {/* the own answer is on the line above: a right one needs no repeat, a wrong one names the key as the key */}
                  {r.correct === null ? <><strong>Приклад:</strong> <span lang="fi">{r.key_fi}</span></>
                    : r.correct ? <strong>Правильно з першої спроби</strong>
                    : <><strong>Ще не так</strong> · ключ: <span lang="fi">{r.key_fi}</span></>}
                  {r.why_uk && <><br /><span className="muted"><UkWithFi text={r.why_uk} /></span></>}</li>
              ))}</ol>
              {skill === "listening" && media?.transcript && <details><summary>Текст запису</summary><div className="prompt transcript" lang="fi">{media.transcript}</div></details>}
            </>
          ) : (
            <>
              {take && <>
                <p>Послухай себе й порівняй із пунктами нижче.</p>
                <audio controls preload="none" src={take} aria-label="Твій запис відповіді" />
                <p className="muted">Запис зникне, щойно закриєш перевірку.</p>
                <OwnSpeechText id="check-speech" url={take} />
              </>}
              <p>Самоперевірка — чи є у твоїй відповіді ці пункти? Це не оцінка.</p>
              <ul>{reveal.points_fi.map(p => <li key={p} lang="fi">{p}</li>)}</ul>
            </>
          )}
        </>
      )}
      <div className="actions"><button type="button" className="btn secondary" disabled={saving} onClick={onClose}>{saved ? "Готово" : "Скасувати (нічого не збережено)"}</button></div>
    </section>
  );
}
