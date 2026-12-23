import { writeFailureAdvice } from "../storage/browserStorageHealth.ts";

/** Why a word was not saved, in the learner's words. */
export function wordErrorUk(e: unknown): string {
  switch ((e as { code?: string })?.code) {
    case "EMPTY": return "Напиши фінське слово.";
    case "NOT_FINNISH": return "У полі для фінської стоїть кирилиця. Фінське слово — у перше поле, значення — у друге.";
    case "NOT_UKRAINIAN": return "Напиши значення словами.";
    case "DUPLICATE": return "Це слово вже є у словнику.";
    case "FULL": return "Словник заповнено: 3000 слів. Видали слова, які вже знаєш.";
    case "REVISION_CONFLICT": return "Це слово змінено в іншій вкладці. Відкрий його ще раз і повтори зміну.";
    default: return `Слово НЕ збережено. ${writeFailureAdvice(e)}`;
  }
}
