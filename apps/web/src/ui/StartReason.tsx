import type { StartAdvice } from "@hospodar/domain";

/** What the first step showed, in the learner's words. The stage is about the materials; the answers are named, not graded. */
const firstUk = (a: StartAdvice) => `У діагностиці правильно ${a.first.right} з ${a.first.of}${a.first.listening ? "" : ", лише за читанням"}. `;
function why(a: StartAdvice): string {
  if (a.second) {
    const s = `${a.pack === "lower" ? "Простіший" : "Складніший"} текст${a.second.listening ? " і запис" : ""}: правильно ${a.second.right} з ${a.second.of}. `;
    if (a.stage === "a13") return `${s}Почни з найкоротших текстів і базових фраз — так швидше з'явиться опора.`;
    if (a.stage === "a22") return `${s}Прості матеріали тобі вже зрозумілі, а B1 поки що заважкий.`;
    if (a.stage === "b21") return `${s}Складні матеріали тобі під силу, тож легші сходинки можна пропустити.`;
    return `${s}Простіше тобі вже зрозуміло, а B2.1 поки що заважкий.`;
  }
  if (a.stage === "a22") return `${firstUk(a)}Матеріали B1 поки що заважкі, тому краще почати простіше.`;
  if (a.stage === "b1plus") return `${firstUk(a)}Матеріали B1 тобі вже зрозумілі.`;
  return a.pack === "upper" ? `${firstUk(a)}Відповідей замало, щоб радити складніше.` : `${firstUk(a)}Частину матеріалів B1 ти вже розумієш, решта — саме те, чого варто вчитися.`;
}
/** One line about how much this advice may be trusted. */
export function StartReason({ advice }: { advice: StartAdvice }) {
  return (<>
    <p data-testid="start-why">{why(advice)}</p>
    <p className="muted">Порада спирається на кілька відповідей із читання{advice.first.listening ? " й аудіювання" : ""}. Це не твій рівень і не прогноз YKI: обирай будь-яку сходинку.</p>
  </>);
}
/** Is there something left in the second step that would make the advice more certain? */
export const startStepLeft = (a: StartAdvice): "none" | "whole" | "recording" => !a.pack ? "none" : !a.second ? "whole" : a.second.listening ? "none" : "recording";
export const startStepUk = (a: StartAdvice): string => startStepLeft(a) === "recording" ? "Дослухати запис і відповісти на три питання"
  : `Уточнити: ${a.pack === "lower" ? "простіший" : "складніший"} текст і запис · ≈ 5 хв`;
