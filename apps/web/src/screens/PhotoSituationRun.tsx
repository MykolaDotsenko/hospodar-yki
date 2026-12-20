import { useEffect, useRef, useState, type FormEvent } from "react";
import { advanceSituation, completeSituation, restoreSituationDraft, situationDraft, situationView, startSituation, SITUATION_MAX_CHARS,
  type LearnerState, type SituationEvent, type SituationSession } from "@hospodar/domain";
import type { PhotoSituationEntry } from "../content/photoSituations.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { situationDrafts } from "../storage/practiceDrafts.ts";
import { ThresholdRoute } from "../ui/MissionChrome.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";

type Snap = { state: LearnerState; revision: number };
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

/**
 * «Фото → ситуація YKI» (information-gap-decisions, task-based, yki-constructive-alignment): the photo holds the fact the
 * task needs. The first answer to the photo question is frozen, then where on the photo it is; the own message is
 * written with the photo in view and checked by the learner against the task's three points before the model appears;
 * then the situation changes and the reply is written without the photo or the model. Saved at the end, with readback.
 */
export function PhotoSituationRun({ entry, repository, snapshot, onSaved, onExit, onNext }: {
  entry: PhotoSituationEntry; repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onExit: () => void; onNext: (() => void) | null;
}) {
  const { item, picture } = entry;
  // COG-11: an unfinished run continues where it was left; the replay keeps the first answer as it was.
  const [kept] = useState(() => restoreSituationDraft(situationDrafts.read()[item.id], item, snapshot.state));
  const [s, setS] = useState<SituationSession>(() => kept?.session ?? startSituation(item));
  const [events, setEvents] = useState<SituationEvent[]>(() => kept?.draft.events ?? []);
  const [input, setInput] = useState(kept?.draft.value ?? "");
  const [covered, setCovered] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const v = situationView(s, item);
  useEffect(() => { heading.current?.focus(); }, [s.phase]);
  useEffect(() => {
    if (saveState === "saved") return;
    try {
      const d = situationDraft(item, events, input);
      if (d) situationDrafts.write(item.id, d); else situationDrafts.clear(item.id);
      setDraftError(null);
    } catch { setDraftError("Браузер не зберіг незавершене завдання: після перезавантаження воно почнеться заново."); }
  }, [events, input]);

  const act = (ev: SituationEvent, empty = "Спершу дай відповідь.") => {
    setError(null);
    try { setS(advanceSituation(s, item, ev)); setEvents(e => [...e, ev]); setInput(""); }
    catch (err) { setError((err as { code?: string }).code === "TOO_SHORT" ? "Напиши трохи більше — хоча б одне повне речення." : empty); }
  };
  async function finish() {
    const ev: SituationEvent = { type: "SUBMIT_REPLY", text: input };
    let done: SituationSession;
    try { done = advanceSituation(s, item, ev); }
    catch { setError("Спершу напиши відповідь."); return; }
    if (busy.current) return;
    busy.current = true; setSaveState("saving"); setError(null);
    try {
      const next = completeSituation(snapshot.state, done, item);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      onSaved(verified); setS(done); setEvents(e => [...e, ev]); setInput(""); setSaveState("saved");
      try { situationDrafts.clear(item.id); } catch { /* saved; a draft from before this record is refused on restore */ }
    } catch (err) {
      setSaveState("idle");
      setError(`Не збережено (${code(err)}). Твоя відповідь залишилася в полі. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (s.phase === "task") act({ type: "SUBMIT_TASK", text: input }, "Спершу напиши повідомлення.");
    else if (s.phase === "consequence") void finish();
  };
  const title = { notice: "Що видно на фото?", evidence: "Де це на фото", task: "Твоє повідомлення", check: "Що є у твоєму тексті?",
    model: "Зразок", consequence: "Ситуація змінилася", done: "Готово" }[s.phase];
  const step = { notice: 0, evidence: 0, task: 1, check: 1, model: 1, consequence: 2, done: 3 }[s.phase];
  const chosen = s.choice === null ? null : item.notice.options_fi[s.choice]!;
  const right = s.choice === item.notice.correct_index;
  const own = <p className="own-answer-text" lang="fi" data-testid="situation-own">{s.text}</p>;

  return (
    <section className="panel" data-accent="speaking" aria-labelledby="ps-title">
      <p className="eyebrow">Навчання · фото → ситуація YKI · {item.level}</p>
      <h1 id="ps-title" ref={heading} tabIndex={-1}>{title}</h1>
      <ThresholdRoute steps={["Факт із фото", "Повідомлення", "Нова ситуація"]} current={step} accent="speaking" />
      <TrustNote of={item}>Навчальна ситуація: фото справжнє, люди й відповіді вигадані. Тексти не оцінюються автоматично.</TrustNote>
      {kept && saveState !== "saved" && <p className="feedback" role="status" data-testid="lesson-restored">Незавершене завдання відновлено з цього пристрою — з того самого кроку; перша відповідь не змінюється.</p>}
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}
      <p><strong><UkWithFi text={item.title_uk} /></strong></p>
      <div className={v.showPhoto ? "split" : undefined} data-testid="situation-layout">
        {v.showPhoto && (
          <div className="split-source">
            <figure className="media-card picture-figure">
              <img src={picture.url} alt={picture.alt_fi} lang="fi" width={picture.width} height={picture.height} className="media-img" aria-describedby="ps-photo-text" />
              <figcaption className="credit">{picture.credit.credit} · {picture.credit.licenceUrl
                ? <a href={picture.credit.licenceUrl} target="_blank" rel="noopener noreferrer">{picture.credit.licence}</a> : picture.credit.licence}
                {picture.credit.source && <> · <a href={picture.credit.source} target="_blank" rel="noopener noreferrer">джерело</a></>}</figcaption>
            </figure>
            {/* WCAG 1.1.1: the signs the question needs, as text — read with the photo by a screen reader, open on demand for anyone */}
            <details className="photo-text" data-testid="situation-photo-text">
              <summary>Написи на фото — текстом</summary>
              <p id="ps-photo-text" lang="fi">{item.photo_text_fi}</p>
            </details>
          </div>
        )}
        <div className={v.showPhoto ? "split-task" : undefined}>
          {s.phase === "notice" && (
            <>
              <p><UkWithFi text={item.role_uk} /></p>
              <fieldset className="choices-set">
                <legend lang="fi">{item.notice.question_fi}</legend>
                {item.notice.options_fi.map((o, i) => (
                  <button key={o} type="button" className="choice" onClick={() => act({ type: "CHOOSE", index: i })}><span className="choice-plain" lang="fi">{o}</span></button>
                ))}
              </fieldset>
              <p className="muted">Відповідь шукай на фото. Її не можна буде змінити; де це на фото — покажемо одразу після неї.</p>
            </>
          )}

          {s.phase === "evidence" && (
            <>
              <div className={right ? "feedback" : "feedback warn"} role="status" data-testid="situation-evidence">
                <p><strong>Твоя відповідь:</strong> <span lang="fi">{chosen}</span> — {right ? "так, це видно на фото" : "на фото інше"}.</p>
                {!right && <p>Правильно: <strong lang="fi">{item.notice.options_fi[item.notice.correct_index]}</strong>.</p>}
                <p lang="fi">{item.notice.evidence_fi}</p>
                <p className="muted"><UkWithFi text={item.notice.evidence_uk} /></p>
              </div>
              <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: повідомлення</button></div>
            </>
          )}

          {s.phase === "task" && (
            <form onSubmit={submit} noValidate>
              <p className="prompt" lang="fi">{item.task.prompt_fi}</p>
              <label className="field" htmlFor="ps-text">Твоє повідомлення фінською (фото поруч; зразок — після твого тексту)</label>
              <textarea id="ps-text" className="answer" lang="fi" rows={5} maxLength={SITUATION_MAX_CHARS} value={input} onChange={e => setInput(e.target.value)} />
              <FinnishLetters target="ps-text" />
              {error && <p className="feedback error" role="alert">{error}</p>}
              <div className="actions"><button type="submit" className="btn">Готово — перевірити себе</button></div>
            </form>
          )}

          {s.phase === "check" && (
            <>
              <p>Твоє повідомлення (зафіксоване):</p>
              {own}
              <fieldset className="choices-set">
                <legend>Що з завдання є у твоєму тексті? <span className="muted">(самоперевірка — не оцінка)</span></legend>
                {item.task.points_uk.map((p, i) => (
                  <label key={p} className="radio"><input type="checkbox" checked={covered.includes(i)}
                    onChange={e => setCovered(c => e.target.checked ? [...c, i] : c.filter(x => x !== i))} /> <UkWithFi text={p} /></label>
                ))}
              </fieldset>
              <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CHECK", covered })}>Показати зразок</button></div>
            </>
          )}

          {s.phase === "model" && (
            <>
              <p>Твоє повідомлення:</p>
              {own}
              <p className="muted" data-testid="situation-covered">За твоєю самоперевіркою: {s.covered.length} з {item.task.points_uk.length} пунктів.{s.covered.length < item.task.points_uk.length
                ? ` Чого бракує: ${item.task.points_uk.filter((_, i) => !s.covered.includes(i)).map(p => p.charAt(0).toLowerCase() + p.slice(1)).join("; ")}.` : ""}</p>
              <h2>Зразок</h2>
              <p lang="fi" data-testid="situation-model">{item.task.model_fi}</p>
              <p className="muted">Зразок — один із можливих. Порівняй: чи є в обох текстах усі три пункти, чи зрозуміло, хто пише і чого просить.</p>
              <div className="actions"><button type="button" className="btn" onClick={() => act({ type: "CONTINUE" })}>Далі: ситуація змінюється</button></div>
            </>
          )}
        </div>
      </div>

      {s.phase === "consequence" && (
        <form onSubmit={submit} noValidate>
          <p lang="fi">{item.consequence.change_fi}</p>
          <p className="muted"><UkWithFi text={item.consequence.change_uk} /></p>
          <p className="prompt" lang="fi">{item.consequence.prompt_fi}</p>
          <label className="field" htmlFor="ps-reply">Твоя відповідь фінською (без фото й зразка; не оцінюється автоматично)</label>
          <textarea id="ps-reply" className="answer" lang="fi" rows={3} maxLength={SITUATION_MAX_CHARS} value={input} onChange={e => setInput(e.target.value)} />
          <FinnishLetters target="ps-reply" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saveState === "saving"}>{saveState === "saving" ? "Зберігаю…" : "Завершити"}</button></div>
        </form>
      )}

      {s.phase === "done" && (
        <div className="feedback" role="status" data-testid="situation-done">
          <p>Збережено на цьому пристрої. Факт із фото: {right ? "знайдено з першої спроби" : "з першої спроби — ще ні"}. Повідомлення: за твоєю самоперевіркою {s.covered.length} з {item.task.points_uk.length} пунктів. Відповідь на зміну ситуації — без автоматичної оцінки.</p>
          <p className="muted">У письмовій частині YKI теж пишуть керовані тексти — повідомлення, лист, скаргу — за описаною ситуацією. Ця вправа — тренування, не оцінка рівня.</p>
          <div className="actions">
            {onNext && <button type="button" className="btn" onClick={onNext}>Наступна ситуація</button>}
            <button type="button" className={onNext ? "btn secondary" : "btn"} onClick={onExit}>До списку</button>
          </div>
        </div>
      )}
    </section>
  );
}
