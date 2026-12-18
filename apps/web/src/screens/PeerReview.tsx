import { useState } from "react";
import { peerReviewSheet } from "@hospodar/domain";
import { peerPrompts, peerPromptsDraft } from "../content/peerReview.ts";

interface Own { taskFi: string; requiredFi: readonly string[]; ownTextFi: string }

/**
 * peer-writing-with-prompts (P0 93; research/pedagogy/08: peerwrite25, surface-deep24). Once the own text is frozen,
 * the learner may send it with the partner's questions to a person they choose — the app sends nothing itself — and at
 * the rewrite read the partner's answer beside their own text, for this session only. The partner marks places and
 * asks; the author revises. LEARN writing clinic only (never EXAM); nothing is stored, scored or sent.
 */
export function PeerShare({ taskFi, requiredFi, ownTextFi, summary = "Попросити партнера чи викладача прочитати (необов'язково)" }: Own & { summary?: string }) {
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  // The sheet repeats the own text: built only while open, so a closed offer adds no second copy of it to the page.
  const [open, setOpen] = useState(false);
  if (!peerPrompts || !ownTextFi.trim()) return null;
  const prompts = peerPrompts;
  const sheet = open ? peerReviewSheet({ taskFi, requiredFi, ownTextFi, prompts, draft: peerPromptsDraft }) : "";
  const canShare = typeof navigator.share === "function";
  const canCopy = typeof navigator.clipboard?.writeText === "function";
  async function share() {
    try {
      await navigator.share({ title: prompts.sheet_uk.title_uk, text: sheet });
      setStatus({ kind: "ok", text: "Передано. Коли партнер відповість, повернися до цієї майстерні." });
    } catch (e) {
      if ((e as { name?: string } | null)?.name === "AbortError") return;           // the learner closed the share sheet
      setStatus({ kind: "error", text: "Не вдалося відкрити «Поділитися». Скопіюй текст або виділи його нижче." });
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(sheet);
      setStatus({ kind: "ok", text: "Скопійовано. Встав у лист чи повідомлення партнерові." });
    } catch { setStatus({ kind: "error", text: "Не вдалося скопіювати. Виділи текст нижче й скопіюй вручну." }); }
  }
  return (
    <details className="why peer-share" data-testid="peer-share" onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>{summary}</summary>
      {open && <>
        <p>Застосунок нічого не надсилає: ти сам(а) обираєш, кому й куди. У листі — завдання, твій зафіксований текст і питання для партнера; без імені, без зразка, без оцінки.</p>
        <p>Партнер позначає місця й відповідає на питання, а виправляєш ти сам(а) — на кроці «Перепиши свій текст». Щоб дочекатися відповіді, натисни «Зберегти та вийти»: майстерня чекатиме тут, а зразок не відкриється, доки не продовжиш.</p>
        <p>Партнера спитають:</p>
        <ol className="peer-questions">{prompts.questions.map(q => <li key={q.id}>{q.question_uk}</li>)}</ol>
        {peerPromptsDraft && <p className="muted">Питання — редакторська чернетка, ще не перевірена викладачем S2.</p>}
        {(canShare || canCopy) && (
          <div className="actions">
            {canShare && <button type="button" className="btn secondary" onClick={() => void share()}>Поділитися</button>}
            {canCopy && <button type="button" className="btn secondary" onClick={() => void copy()}>Скопіювати лист</button>}
          </div>
        )}
        {status && <p className={status.kind === "ok" ? "voice-status" : "feedback error"} role={status.kind === "ok" ? "status" : "alert"}>{status.text}</p>}
        <label className="field" htmlFor="peer-sheet">Увесь лист — його можна виділити й скопіювати</label>
        <textarea id="peer-sheet" className="plan-notes" rows={8} readOnly value={sheet} data-testid="peer-sheet" />
      </>}
    </details>
  );
}

/** At the rewrite: the partner's answer beside the own text while revising — typed or pasted, never stored. */
export function PeerFeedback(own: Own) {
  const [note, setNote] = useState("");
  if (!peerPrompts || !own.ownTextFi.trim()) return null;
  return (
    <details className="why" data-testid="peer-feedback">
      <summary>Відгук партнера (необов'язково)</summary>
      <label className="field" htmlFor="peer-note">Встав відповідь партнера, щоб бачити її, поки переписуєш</label>
      <textarea id="peer-note" className="plan-notes" rows={4} maxLength={4000} value={note} onChange={e => setNote(e.target.value)} />
      <p className="muted">Лише на цей раз: відповідь не зберігається й нікуди не йде. Партнер теж може помилятися — звір його поради зі зразком, перш ніж змінювати текст.</p>
      <PeerShare {...own} summary="Ще не надіслав(ла)? Лист для партнера" />
    </details>
  );
}
