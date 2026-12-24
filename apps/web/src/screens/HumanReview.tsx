import { useId, useLayoutEffect, useRef, useState } from "react";
import { raterPackage, raterPackageHtml, readRaterReview, voiceEvidenceOf, type ExamItem, type ExamSession, type RaterNote, type RaterReview, type RaterReviewProblem } from "@hospodar/domain";
import { RATER_FORM_SCRIPT } from "../content/raterForm.ts";
import { examBlueprints } from "../content/examSets.ts";
import type { VoiceStore } from "../storage/voiceStore.ts";
import { countUk } from "../ui/formatUk.ts";

const LEVEL_UK: Readonly<Record<string, string>> = { "alle 3": "нижче 3", "3": "3", "4": "4", "ei arvioitavissa": "оцінити не можна" };
export const levelUk = (level: string) => LEVEL_UK[level] ?? level;
const TASK_UK = { yes: "завдання виконано", partly: "завдання виконано частково", no: "завдання не виконано" } as const;
const PROBLEM_UK: Readonly<Record<RaterReviewProblem, string>> = {
  NOT_A_REVIEW: "Це не файл відгуку. Потрібен той, який зберегла людина у формі.",
  OTHER_ATTEMPT: "Це відгук на іншу симуляцію.",
  EMPTY_REVIEW: "У відгуку немає жодної відповіді.",
};
const day = (d: string) => d.split("-").reverse().join(".");
const from = (r: RaterReview) => [r.rater, r.created && day(r.created)].filter(Boolean).join(", ");

/** What the person wrote about one answer, beside that answer. Plain text of another person: never read as the app's own mark. */
export function RaterNoteView({ note, review }: { note: RaterNote; review: RaterReview }) {
  const facts = [note.task && TASK_UK[note.task], note.level && `рівень, на думку цієї людини: ${levelUk(note.level)}`].filter(Boolean).join("; ");
  return (
    <div className="feedback" data-testid="rater-note">
      <p><strong>Відгук людини</strong>{from(review) && ` · ${from(review)}`}</p>
      {facts && <p>{facts[0]!.toUpperCase() + facts.slice(1)}.</p>}
      {note.good && <p className="own-answer-text"><strong>Вийшло добре:</strong> {note.good}</p>}
      {note.fix && <p className="own-answer-text"><strong>Виправити насамперед:</strong> {note.fix}</p>}
    </div>
  );
}

async function dataUrl(bytes: ArrayBuffer, type: string): Promise<string> {
  return new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => fail(r.error); r.readAsDataURL(new Blob([bytes], { type })); });
}

/**
 * «Оцінка людини» (TZ-EXAM-16, R04): the level of writing and speech is a person's judgement, so after a finished simulation
 * the learner makes one file for that person — tasks, own answers, the names of the OPH criteria, a form, and the recordings
 * only when ticked — and loads the answer back. The app sends nothing, fills nothing in, and shows whose opinion it is.
 */
export function HumanReview({ items, session, voiceStore, review, onReview }: { items: ExamItem[]; session: ExamSession; voiceStore: VoiceStore;
  review: RaterReview | null; onReview: (r: RaterReview | null) => Promise<void> }) {
  const uid = useId(), [error, setError] = useState<string | null>(null), [voice, setVoice] = useState(false), [busy, setBusy] = useState(false), [pasted, setPasted] = useState("");
  // The focus goes to the line together with the line itself: on a slow device a frame can come before it.
  const status = useRef<HTMLParagraphElement>(null), justLoaded = useRef(false);
  useLayoutEffect(() => { if (review && justLoaded.current) { justLoaded.current = false; status.current?.focus(); } }, [review]);
  const voiceIds = new Set(items.filter(i => voiceEvidenceOf(session, i.id)).map(i => i.id));
  const stored = items.flatMap(i => voiceEvidenceOf(session, i.id) === "stored" && session.voiceReceipts[i.id] ? [session.voiceReceipts[i.id]!] : []);
  let ready = true;
  try { raterPackage(items, session.answers, voiceIds, "", "2000-01-01"); } catch { ready = false; }
  if (!ready) return null;
  async function download() {
    setBusy(true); setError(null);
    try {
      const voices: Record<string, string> = {};
      if (voice) for (const r of stored) { const clip = await voiceStore.verifyClip(r); if (clip.verified && clip.data) voices[r.taskId] = await dataUrl(clip.data, clip.mimeType ?? r.mimeType); }
      const title = examBlueprints.find(b => b.id === session.blueprintId)?.title_uk ?? session.blueprintId, today = new Date().toISOString().slice(0, 10);
      const url = URL.createObjectURL(new Blob([raterPackageHtml(raterPackage(items, session.answers, voiceIds, title, today, session.sessionId), voices, RATER_FORM_SCRIPT)], { type: "text/html;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url; a.download = `hospodar-yki-rater-package-${today}.html`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setError("Не вдалося створити файл."); } finally { setBusy(false); }
  }
  async function load(text: string) {
    setError(null);
    let read: RaterReview;
    try { read = readRaterReview(text, session.sessionId, items.map(i => i.id)); }
    catch (e) { setError(PROBLEM_UK[(e as Error).message as RaterReviewProblem] ?? "Відгук не вдалося прочитати."); return; }
    justLoaded.current = true;
    try { await onReview(read); setPasted(""); } catch (e) { justLoaded.current = false; setError(`Відгук не збережено (${(e as { code?: string }).code ?? "SAVE_FAILED"}). Спробуй ще раз.`); }
  }
  return (
    <section className="rater-package" data-testid="rater-package" aria-labelledby={`${uid}-t`}>
      <h2 id={`${uid}-t`}>Оцінка людини</h2>
      <p>Письмо й говоріння застосунок не оцінює: оцінку ставить лише людина. Надішли свої відповіді викладачеві або тому, хто добре знає фінську. У файлі — завдання, твої відповіді, критерії OPH і форма; він відкривається в будь-якому браузері.</p>
      {stored.length > 0 && <label className="radio"><input type="checkbox" checked={voice} onChange={e => setVoice(e.target.checked)} /> Додати {countUk(stored.length, ["запис мого голосу", "записи мого голосу", "записів мого голосу"])}, {new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 1 }).format(Math.max(0.1, stored.reduce((n, r) => n + r.bytes, 0) * 4 / 3 / 1_048_576))} МБ. Без них людина зможе оцінити лише написане.</label>}
      <div className="actions"><button type="button" className="btn secondary" disabled={busy} onClick={() => void download()}>Завантажити файл для оцінювання</button></div>
      <p className="muted">Файл створюється на цьому пристрої. Застосунок нікуди його не надсилає: це робиш ти.</p>
      {review
        ? <>
          <p className="voice-status" role="status" tabIndex={-1} ref={status} data-testid="rater-loaded">Відгук збережено{from(review) && `: ${from(review)}`}. Він стоїть біля твоїх відповідей вище. Це думка людини, а не результат YKI.</p>
          <div className="actions"><button type="button" className="link-btn" onClick={() => void onReview(null).catch(() => setError("Відгук не вдалося прибрати."))}>Прибрати відгук</button></div>
        </>
        : <>
          <label className="field" htmlFor={`${uid}-f`}>Отримав(ла) відгук? Відкрий файл</label>
          <input id={`${uid}-f`} type="file" accept=".json,application/json,text/plain" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void f.text().then(load, () => setError("Файл не вдалося прочитати.")); }} />
          <details className="why"><summary>Відгук прийшов текстом</summary>
            <label className="field" htmlFor={`${uid}-p`}>Встав його сюди повністю</label>
            <textarea id={`${uid}-p`} className="plan-notes" rows={4} value={pasted} onChange={e => setPasted(e.target.value)} />
            <div className="actions"><button type="button" className="btn secondary" disabled={!pasted.trim()} onClick={() => void load(pasted)}>Прочитати відгук</button></div>
          </details>
        </>}
      {error && <p className="feedback error" role="alert">{error}</p>}
    </section>
  );
}
