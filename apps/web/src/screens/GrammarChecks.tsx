import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { GRAMMAR_ANSWER_MAX, GRAMMAR_CHECK_MIN_PRACTISED, grammarCheckReducer, grammarCheckResults, grammarOutcome, recordGrammarCheck, startGrammarCheck,
  type GrammarCheckDay, type GrammarCheckEvent, type GrammarCheckItem, type GrammarCheckSession, type GrammarRetentionStatus, type LearnerState } from "@hospodar/domain";
import { grammarCheckBank, grammarChecks } from "../content/grammarCheck.ts";
import { FAMILIES, familyInfo, workshopItems } from "../content/workshop.ts";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { FinnishLetters } from "../ui/FinnishLetters.tsx";
import { Icon } from "../ui/icons.tsx";
import { TrustNote } from "../ui/TrustNote.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { dateUk, daysUk } from "../ui/formatUk.ts";

type Snap = { state: LearnerState; revision: number };
type Due = { family: string; day: GrammarCheckDay; items: GrammarCheckItem[] };
const localDateOf = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/**
 * QL-04, R8-09: 14 and 30 days after a family of forms was practised, six new sentences that no exercise shows.
 * First answers only; the keys come after all six are saved. The result is a count of six, never a level.
 */
export function GrammarChecks({ repository, snapshot, onSaved, onRunning, onWorkshop, main }: {
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onRunning: (running: boolean) => void;
  onWorkshop?: (() => void) | undefined;
  /** Nothing above has the screen's main action: the first open check here takes it (UIO-01). */
  main: boolean }) {
  const queue = grammarChecks(snapshot.state).filter(q => q.anchorDate), results = grammarCheckResults(snapshot.state, FAMILIES);
  const [open, setOpen] = useState<Due | null>(null);
  useEffect(() => { onRunning(open !== null); }, [open, onRunning]);
  if (open) return <GrammarCheckRun key={`${open.family}-${open.day}`} {...open} repository={repository} snapshot={snapshot} onSaved={onSaved} onClose={() => setOpen(null)} onWorkshop={onWorkshop} />;
  const firstDue = main ? queue.find(q => q.due)?.family : undefined;
  const line = (q: GrammarRetentionStatus) => [
    ...results.filter(r => r.family === q.family).map(r => `день ${r.day}: ${r.correct} з ${r.of} (${dateUk(localDateOf(r.submittedAt))})`),
    ...q.missed.map(d => `день ${d} пропущено, заднім числом не зараховується`),
    ...(!q.due && q.nextDay ? [`наступна – через ${daysUk(q.nextDay - q.ageDays)}`] : []),
    ...(!q.due && !q.nextDay && !results.some(r => r.family === q.family) && !q.missed.length ? ["обидва вікна минули"] : []),
  ].join(" · ");
  return (
    <section aria-labelledby="gc-title">
      <h2 id="gc-title">Форми в нових реченнях</h2>
      <p>Через 14 і 30 днів — шість речень, яких немає в жодній вправі. Видно, чи тримається форма без підказок.</p>
      {queue.length === 0
        ? <p className="muted">Перевірка відкриється через 14 днів після того, як у родині форм буде щонайменше {GRAMMAR_CHECK_MIN_PRACTISED} різні граматичні місії.</p>
        : <ul className="skill-lines" data-testid="grammar-checks">{queue.map(q => <li key={q.family}><strong>{familyInfo(q.family).title_uk}</strong><br />{line(q)}{q.due && line(q) && <br />}
            {q.due && <><button type="button" className={q.family === firstDue ? "btn" : "btn secondary"} data-main={q.family === firstDue ? "true" : undefined}
              onClick={() => setOpen({ family: q.family, ...q.due! })}>Пройти перевірку дня {q.due.day}</button></>}</li>)}</ul>}
    </section>
  );
}

function GrammarCheckRun({ family, day, items, repository, snapshot, onSaved, onClose, onWorkshop }: Due & {
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void; onClose: () => void; onWorkshop?: (() => void) | undefined }) {
  const [s, setS] = useState<GrammarCheckSession>(() => startGrammarCheck(family, day));
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false), field = useRef<HTMLInputElement>(null), done = useRef<HTMLHeadingElement>(null), title = useRef<HTMLHeadingElement>(null);
  const item = s.phase === "answer" ? items[s.index]! : null;
  // The heading first; then every next sentence keeps the field in focus, so a phone keyboard stays open and the label is read out.
  useLayoutEffect(() => { (s.index === 0 ? title.current : field.current)?.focus(); }, [s.index]);
  useLayoutEffect(() => { if (status === "saved") done.current?.focus(); }, [status]);

  function step(e: GrammarCheckEvent) {
    if (busy.current) return;
    let next: GrammarCheckSession;
    try { next = grammarCheckReducer(s, items, e); }
    catch { setError("Спершу напиши форму або обери «Не знаю»."); return; }
    setError(null); setS(next); setValue("");
    if (next.phase === "ready") void save(next);
  }
  async function save(final: GrammarCheckSession) {
    if (busy.current) return;
    busy.current = true; setStatus("saving"); setError(null);
    try {
      const next = recordGrammarCheck(snapshot.state, grammarCheckBank, FAMILIES, workshopItems, final);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                         // the keys appear only after an exact, fresh readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      onSaved(verified); setStatus("saved");
    } catch (err) {
      setError(`Не збережено (${String((err as { code?: string })?.code ?? "SAVE_FAILED")}). Ключі приховані, доки відповіді не збережено. ${writeFailureAdvice(err)}`);
      setStatus("idle");
    } finally { busy.current = false; }
  }
  const rows = status === "saved" ? items.map(i => ({ item: i, answer: s.answers[i.id] ?? "", outcome: grammarOutcome(i, s.answers[i.id] ?? "") })) : [];
  const right = rows.filter(r => r.outcome === "correct").length;
  return (
    <section className="feedback" aria-labelledby="gcr-title">
      <h2 id="gcr-title" ref={title} tabIndex={-1}>{familyInfo(family).title_uk} · перевірка дня {day}</h2>
      <TrustNote many of={items}>Не іспит YKI.</TrustNote>
      {item && (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); step({ type: "ANSWER", itemId: item.id, value }); }} noValidate>
          <p className="prompt" id="gc-sentence" lang="fi">{item.prompt_fi}</p>
          <label className="field" htmlFor="gc-field">Речення {s.index + 1} з {items.length} · впиши пропущену форму</label>
          <input ref={field} id="gc-field" aria-describedby="gc-sentence" className="answer" lang="fi" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={GRAMMAR_ANSWER_MAX} value={value} onChange={e => setValue(e.target.value)} />
          <FinnishLetters target="gc-field" />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions">
            <button type="submit" className="btn">Відповісти</button>
            <button type="button" className="btn secondary" onClick={() => step({ type: "DONT_KNOW", itemId: item.id })}>Не знаю</button>
          </div>
          <p className="muted">Перша відповідь остаточна, ключі — після шостого речення.</p>
        </form>
      )}
      {!item && status !== "saved" && (error
        ? <><p className="feedback error" role="alert">{error}</p><div className="actions"><button type="button" className="btn" onClick={() => void save(s)}>Спробувати зберегти ще раз</button></div></>
        : <p role="status">Зберігаю…</p>)}
      {status === "saved" && (
        <>
          <h3 ref={done} tabIndex={-1}>Правильно {right} з {rows.length}</h3>
          <p role="status"><Icon name="ok" /> Перевірку збережено на цьому пристрої.</p>
          <ol className="skill-lines">{rows.map(({ item: i, answer, outcome }) => (
            <li key={i.id}><span lang="fi">{i.prompt_fi}</span><br />
              <strong>Твоя відповідь:</strong> {answer ? <span lang="fi">{answer}</span> : "«не знаю»"}<br />
              {outcome === "correct" ? <strong>Правильно</strong>
                : <><strong>{outcome === "spoken" ? "Так кажуть, а пишуть інакше" : outcome === "dots" ? "Форма та сама, бракує крапок над ä чи ö" : "Ще не так"}</strong> · ключ: <span lang="fi">{i.answer_fi}</span></>}
              <br /><span className="muted"><UkWithFi text={i.explanation_uk} /></span></li>
          ))}</ol>
          <p className="muted">Шість речень показують, чи тримаються ці форми зараз. Це не рівень і не прогноз іспиту.</p>
        </>
      )}
      <div className="actions">
        {status === "saved" && right < rows.length && onWorkshop && <button type="button" className="btn" onClick={onWorkshop}>До майстерні слабких місць</button>}
        <button type="button" className="btn secondary" disabled={status === "saving"} onClick={onClose}>{status === "saved" ? "Готово" : "Скасувати (нічого не збережено)"}</button>
      </div>
    </section>
  );
}
