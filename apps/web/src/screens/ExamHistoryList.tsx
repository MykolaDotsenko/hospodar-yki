/**
 * The finished-rehearsal history list, on its own so «Мій прогрес» can show it without loading the exam engine
 * (the exam screen is loaded only when opened).
 */
import { levelUk } from "./HumanReview.tsx";
import { repeatedSkills, type ExamItem, type ExamSkill } from "@hospodar/domain";
import { examBlueprints } from "../content/examSets.ts";
import type { ExamHistoryRecord } from "../storage/examRepository.ts";

export const SKILL_UK: Record<ExamItem["skill"], string> = { reading: "Читання", listening: "Аудіювання", writing: "Письмо", speaking: "Говоріння" };

/** Attempt history (EXAM-09): objective counts per skill, ungraded counted separately; never a grade or pass prediction. */
export function ExamHistoryList({ history }: { history: ExamHistoryRecord[] | null }) {
  const repeats = history ? repeatedSkills(history) : new Map<string, ExamSkill[]>();
  return (
    <>
      {history === null ? <p className="muted">Завантаження…</p> : history.length === 0 ? <p className="muted">Ще немає завершених симуляцій.</p> : (
        <ul className="skill-lines exam-history">
          {history.map(h => (
            <li key={h.sessionId}>
              <strong>{new Date(h.finishedAt).toLocaleDateString("uk-UA")}</strong> · {examBlueprints.find(b => b.id === h.blueprintId)?.title_uk ?? h.blueprintId}
              {h.skills ? ` · ${h.skills.map(k => SKILL_UK[k]).join(", ")}` : " · усі 4 навички"}
              {(repeats.get(h.sessionId) ?? []).length > 0 && <> · <em>повторення знайомого: {repeats.get(h.sessionId)!.map(k => SKILL_UK[k]).join(", ")}</em></>}<br />
              {/* every part of the attempt, skipped tasks included: «0/1 із ключем» alone hid 8 skipped tasks of 9 (EXAM-09) */}
              {(Object.keys(h.bySkill) as ExamSkill[]).filter(k => h.bySkill[k].objective || h.bySkill[k].ungraded || h.bySkill[k].unheard || h.bySkill[k].unanswered).map(k => {
                const b = h.bySkill[k];
                return `${SKILL_UK[k]}: ${[b.objective ? `${b.correct}/${b.objective} із ключем` : "", b.ungraded ? `${b.ungraded} без оцінки` : "",
                  b.unheard ? `${b.unheard} не враховано (запис не прозвучав)` : "", b.unanswered ? `${b.unanswered} без відповіді` : ""].filter(Boolean).join(", ")}`;
              }).join(" · ") || "без відповідей"}
              {h.raterReview && <details className="why" data-testid="history-review"><summary>Відгук людини{h.raterReview.rater && ` · ${h.raterReview.rater}`}</summary>
                <ul>{h.raterReview.items.map(n => <li key={n.id}>{[n.level && `рівень, на думку людини: ${levelUk(n.level)}`, n.fix && `виправити насамперед: ${n.fix}`, !n.fix && n.good && `вийшло добре: ${n.good}`].filter(Boolean).join("; ")}</li>)}</ul></details>}
              <br /><small className="muted">Версія завдань: {h.contentVersion}. Не прогноз складання YKI.</small>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

