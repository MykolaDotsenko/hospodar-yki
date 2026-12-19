import { useEffect, useRef, useState, type FormEvent } from "react";
import { addDiagnostic, localDate, type Diagnostic, type LearnerState, type LocalDate, type MissionRecall, type Skill } from "@hospodar/domain";
import type { LearnerRepository } from "../storage/learnerRepository.ts";
import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";
import { Eyebrow } from "./MissionChrome.tsx";
import { Icon } from "./icons.tsx";
import { TrustNote } from "./TrustNote.tsx";
import { FinnishLetters } from "./FinnishLetters.tsx";
import { countUk, dateUk, daysBetween } from "./formatUk.ts";

type Snap = { state: LearnerState; revision: number };
type RecallEvidence = { skill: Skill; taskId: string; status: "ungraded"; response: string };
/** The text being typed, kept on this device until it is saved (keyed by mission id). */
export interface RecallTextDrafts { read: (id: string) => string; write: (id: string, text: string) => void; clear: (id: string) => void }
const code = (e: unknown) => String((e as { code?: string })?.code ?? "SAVE_FAILED");

/**
 * The later own recall of a finished mission (packages/domain/src/laterRecall.ts): on the day its task named, the learner
 * answers from memory — no source, photo, recording, model or earlier answer on screen. Ungraded, saved once; only after
 * saving is the earlier text shown beside it, for the learner's own comparison. External-source and live-voice missions
 * share it, so both behave the same.
 */
export function LaterRecallRun({ of, id, testId, kind, skill, title, titleLang, subtitle, laterFi, away, earlierAfter, recallOf, evidence, earlier,
  drafts, maxChars, listLabel, onList, repository, snapshot, onSaved }: {
  /** The stored mission this recall belongs to: its draft note follows that unit. */
  of?: unknown;
  /** Mission id: the draft key. */ id: string;
  /** Prefix of the screen's test ids and element ids («ext», «voice»). */ testId: string;
  /** What kind of mission, for the eyebrow («Місія із зовнішнім джерелом»). */ kind: string;
  skill: Extract<Skill, "writing" | "speaking">;
  title: string; titleLang?: "fi"; subtitle?: string | null; laterFi: string;
  /** What stays away now, after «Тепер …» («без джерела, без зразка і без своєї тодішньої відповіді»). */ away: string;
  /** When the earlier answer was written, after «… у новій ситуації <дата>,» («одразу після джерела»). */ earlierAfter: string;
  recallOf: (state: LearnerState, today: LocalDate) => MissionRecall;
  /** The ungraded record; throws (code EMPTY) on an empty text and when the recall is not open today. */
  evidence: (state: LearnerState, answer: string, today: LocalDate) => RecallEvidence;
  earlier: (diagnostics: readonly Diagnostic[]) => string | null;
  drafts: RecallTextDrafts; maxChars: number; listLabel: string; onList: () => void;
  repository: LearnerRepository; snapshot: Snap; onSaved: (s: Snap) => void;
}) {
  const [value, setValue] = useState(() => drafts.read(id));
  const [restored] = useState(() => drafts.read(id) !== "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ now: string; earlier: string | null; finished: string } | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const busy = useRef(false);
  const today = localDate();
  const r = recallOf(snapshot.state, today);
  useEffect(() => {
    if (saved) return;
    try { if (value.trim()) drafts.write(id, value.slice(0, maxChars)); else drafts.clear(id); setDraftError(null); }
    catch { setDraftError("Браузер не зберіг текст, який ти пишеш: після перезавантаження поле буде порожнім."); }
  }, [value]);
  const writing = skill === "writing";

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy.current || saved) return;
    let ev: RecallEvidence;
    try { ev = evidence(snapshot.state, value, today); }
    catch (err) { setError(code(err) === "EMPTY" ? "Спершу напиши відповідь." : "Це повернення зараз недоступне."); return; }
    busy.current = true; setSaving(true); setError(null);
    try {
      const finished = r.state === "due" ? r.finished : today;
      const next = addDiagnostic(snapshot.state, ev);
      const committed = await repository.commit(next, snapshot.revision);
      const verified = await repository.read();                          // success only after a fresh, exact readback
      if (verified.revision !== committed.revision || JSON.stringify(verified.state) !== JSON.stringify(next))
        throw Object.assign(new Error("Stored progress differs"), { code: "READBACK_MISMATCH" });
      setSaved({ now: value.trim(), earlier: earlier(verified.state.diagnostics), finished });
      onSaved(verified);
      try { drafts.clear(id); } catch { /* saved; the leftover text is never shown for an answered recall */ }
    } catch (err) {
      setError(`Не збережено (${code(err)}). Твій текст залишився в полі. ${writeFailureAdvice(err)}`);
    } finally { busy.current = false; setSaving(false); }
  }

  return (
    <section className="panel" data-accent={skill} aria-labelledby={`${testId}-recall-run`}>
      <Eyebrow accent={skill}>{kind} · з пам'яті · {writing ? "Письмо" : "Говоріння"}</Eyebrow>
      <h1 id={`${testId}-recall-run`} lang={titleLang}>{title}</h1>
      {subtitle && <p className="muted">{subtitle}</p>}
      <TrustNote of={of} />
      {draftError && <p className="feedback warn" role="alert">{draftError}</p>}
      {!saved && r.state === "due" && (
        <form onSubmit={e => void save(e)} noValidate>
          <p data-testid={`${testId}-recall-when`}>Місію пройдено {dateUk(r.finished)} — {countUk(daysBetween(r.finished, today), ["день", "дні", "днів"])} тому.
            Тепер {away}:</p>
          <p className="prompt" lang="fi">{laterFi}</p>
          {restored && <p className="muted" data-testid={`${testId}-recall-restored`}>Твій незавершений текст відновлено з цього пристрою.</p>}
          <label className="field" htmlFor={`${testId}-recall-answer`}>{writing ? "Напиши фінською (без оцінки)" : "Скажи вголос і запиши свої репліки фінською (без оцінки)"}</label>
          <textarea id={`${testId}-recall-answer`} className="answer" lang="fi" rows={4} maxLength={maxChars} disabled={saving} value={value} onChange={e => setValue(e.target.value)} />
          <FinnishLetters target={`${testId}-recall-answer`} disabled={saving} />
          {error && <p className="feedback error" role="alert">{error}</p>}
          <div className="actions"><button type="submit" className="btn" disabled={saving}>{saving ? "Зберігаю…" : "Зберегти"}</button></div>
          <p className="muted">Можна зробити перерву: текст збережеться на цьому пристрої. Завдання не зникне, поки ти не відповіси.</p>
        </form>
      )}
      {!saved && r.state !== "due" && (
        <p className="feedback" role="status" data-testid={`${testId}-recall-closed`}>{r.state === "answered" ? "На це завдання ти вже відповів(ла) з пам'яті." : "Це завдання ще не відкрите."}</p>
      )}
      {saved && <>
        <p className="feedback" role="status" data-testid={`${testId}-recall-saved`}><Icon name="ok" /> Збережено на цьому пристрої — без оцінки.</p>
        <p>Твоя відповідь сьогодні, з пам'яті:</p>
        <p className="prompt" lang="fi" data-testid={`${testId}-recall-now`}>{saved.now}</p>
        {saved.earlier && <>
          <p>Для порівняння — твоя відповідь у новій ситуації {dateUk(saved.finished)}, {earlierAfter}:</p>
          <p className="prompt" lang="fi" data-testid={`${testId}-recall-earlier`}>{saved.earlier}</p>
          <p className="muted">Що тепер вийшло інакше: інші слова, повніші речення? Що з тодішнього забулося? Це помічаєш лише ти — застосунок не оцінює.</p>
        </>}
      </>}
      <div className="actions"><button type="button" className="btn secondary" disabled={saving} onClick={onList}>{listLabel}</button></div>
    </section>
  );
}
