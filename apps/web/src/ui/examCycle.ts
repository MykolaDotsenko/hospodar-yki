import type { HomeExamStatus } from "@hospodar/domain";
import { dateUk, daysBetween, daysUk } from "./formatUk.ts";

/**
 * The rehearsal cycle in words (TZ-EXAM-19, MOT-02): Home's «03» entry and the «Пробні іспити» tab of «Мій прогрес»
 * say the same thing — an open rehearsal, the re-check date or the re-check today — and never a grade.
 */
export function examCycleLine(s: HomeExamStatus, today: string): { text: string; cta: string } {
  switch (s.kind) {
    case "unfinished": return { text: "Репетицію не завершено — відповіді збережено на цьому пристрої.", cta: "Продовжити репетицію" };
    case "start": return { text: "Твоя мета — YKI: на екрані репетиції спершу подивись, як виглядає іспит, а потім спробуй одну навичку.", cta: "Почати репетицію" };
    case "planned": return { text: `Остання репетиція — ${dateUk(s.lastOn)}. Повторна перевірка на незнайомому наборі — з ${dateUk(s.retestOn)}.`, cta: "Почати репетицію" };
    case "due": return { text: `Сьогодні — повторна перевірка на незнайомому наборі: від репетиції ${dateUk(s.lastOn)} минуло ${daysUk(daysBetween(s.lastOn, today))}.`, cta: "Пройти повторну перевірку" };
    case "none_left": return { text: `Остання репетиція — ${dateUk(s.lastOn)}. Незнайомих наборів більше немає: повторна репетиція покаже знайомі завдання.`, cta: "Почати репетицію" };
  }
}
