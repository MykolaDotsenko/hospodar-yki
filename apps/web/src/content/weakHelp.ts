/**
 * The words for a weak spot of a simulation (domain examReport.ts), what to do about it, and which kinds of exercise of
 * «Підготовка до YKI» train it. One source for the results of a simulation and for the preparation (weakPlaces.ts).
 */
import type { ExamSkill, NextMove, WeakFocus, WeakSpot } from "@hospodar/domain";

const FOCUS_UK: Record<ExamSkill, Partial<Record<WeakFocus, string>>> = {
  reading: { statement: "твердження: правда чи ні", reason: "питання «чому»", detail: "точні дані: коли, де, скільки", opinion: "що думає автор", content: "що сталося або що треба зробити" },
  listening: { statement: "твердження: правда чи ні", reason: "питання «чому»", detail: "точні дані: коли, де, скільки", opinion: "що думає людина", content: "що сталося або що треба зробити" },
  writing: { points: "прохання із завдання, яких немає в тексті", linked: "зв'язок між реченнями", reasons: "причини й пояснення", forms: "прості форми" },
  speaking: { points: "питання або прохання без відповіді", topic: "відповідь не на те питання", example: "надто короткі відповіді", clear: "незакінчені думки" },
};
/** What to do about a weak spot, and the kinds of exercise in «Підготовка до YKI» that train it, the best one first. */
export const HELP: Record<ExamSkill, Partial<Record<WeakFocus, { tip: string; kinds: readonly string[] }>>> = {
  reading: {
    statement: { tip: "Знайди в тексті речення про те саме й порівняй кожне слово: «kaikki» — це не «osa», а «jo» — не «vielä».", kinds: ["longread", "evidence"] },
    reason: { tip: "Причину шукай поруч зі словами «koska», «siksi», «sillä» або в сусідньому реченні.", kinds: ["longread", "evidence"] },
    detail: { tip: "Спершу прочитай питання, а тоді шукай у тексті тільки дату, місце чи число.", kinds: ["evidence", "longread"] },
    opinion: { tip: "Думку видають слова «mielestäni», «valitettavasti», «onneksi». Відрізняй її від фактів.", kinds: ["longread", "library"] },
    content: { tip: "Прочитай питання, знайди абзац, де про це йдеться, і лише його прочитай уважно.", kinds: ["library", "longread"] },
  },
  listening: {
    statement: { tip: "Першого разу слухай, про що йдеться. Другого — перевір саме ці твердження.", kinds: ["twice", "lessons"] },
    reason: { tip: "Чекай на слова «koska», «siksi», «sen takia»: причину кажуть поруч із ними.", kinds: ["lessons", "voices"] },
    detail: { tip: "Перед записом подивися, що треба почути: час, місце чи число. Запиши його одразу.", kinds: ["briefs", "lessons"] },
    opinion: { tip: "Слухай, як людина оцінює подію, а не лише що сталося.", kinds: ["lessons", "voices"] },
    content: { tip: "Перед записом прочитай питання: тоді знатимеш, на що чекати.", kinds: ["twice", "lessons"] },
  },
  writing: {
    points: { tip: "Перед письмом випиши всі прохання із завдання. Після письма знайди кожне у своєму тексті.", kinds: ["tasktext", "clinic"] },
    linked: { tip: "З'єднуй речення словами «kun», «jos», «vaikka», «joten», «joka».", kinds: ["links", "clinic"] },
    reasons: { tip: "До кожної думки чи прохання додай одне речення з причиною.", kinds: ["tasktext", "links"] },
    forms: { tip: "Залиш п'ять хвилин на перевірку: особа дієслова, час, закінчення.", kinds: ["clinic", "links"] },
  },
  speaking: {
    points: { tip: "За час підготовки назви подумки кожен пункт завдання й кажи їх по черзі.", kinds: ["taskspeak", "calls"] },
    topic: { tip: "Почни відповідь словами з питання — так легше втримати тему.", kinds: ["series", "calls"] },
    example: { tip: "Після першого речення додай «koska…» або «esimerkiksi…».", kinds: ["told", "opinion"] },
    clear: { tip: "Кажи короткими реченнями й кожне доводь до кінця. Пауза між реченнями — це нормально.", kinds: ["told", "calls"] },
  },
};
const EMPTY_KINDS: Record<ExamSkill, readonly string[]> = { reading: ["packs", "longread"], listening: ["twice", "briefs"], writing: ["timedtext", "tasktext"], speaking: ["timedtalk", "taskspeak"] };
export const moveKinds = (m: NextMove): readonly string[] => m.kind === "empty" ? EMPTY_KINDS[m.skill] : HELP[m.skill][m.focus]!.kinds;
export const focusUk = (w: Pick<WeakSpot, "skill" | "focus">): string => FOCUS_UK[w.skill][w.focus]!;
