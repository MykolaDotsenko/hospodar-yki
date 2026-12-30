import { checkWaits, examCountdown, planParts, wordsDue as dueWords, type StudyWord, courseMoves, courseUnitProgress, followedCourse, delayedTransferQueue, dueCards, dueCheckDays, externalRecallsDue, focusMix, focusSkill, homeExamStatus, missionsFinished, type DueCheckDay, goalPlaces, pictureRecallsDue, pictureRepeatsDue, localDate, shouldWelcome, practiceDue, skillPracticeCounts, skillTurns, skillRetentionQueue, todayPlan,
  type CourseMove, type GoalRecord, type GuideMove, type GuideNow, type LearnerState, type PlaceId, type Skill, type TodayAction, knownTaskIds } from "@hospodar/domain";
import { courseStage, courseTask, courseUnit, courseUnits, moveTasks } from "../content/course.ts";
import { courseKit } from "../content/courseMore.ts";
import { guideTitle, guideToday } from "../content/guide.ts";
import { TODAY_NEW } from "./wordPages.ts";
import { COURSE_STEP_UK, firstTryUk, unitName } from "./CourseScreen.tsx";
import { daysLeftUk, partsUk, weekLine } from "./YkiPrepScreen.tsx";
import { partMark, partSteps, stepText } from "../content/ykiParts.ts";
import { prepMove, type PrepMove } from "../content/ykiToday.ts";
import type { Unfinished } from "./unfinished.ts";
import { SKILL_UK } from "../ui/MissionChrome.tsx";
import { formChecksDue, type FormCheck } from "../content/formChecks.ts";
import { exercises } from "../content/cloze.ts";
import { spacedCards } from "../content/words.ts";
import { grammarChecks } from "../content/grammarCheck.ts";
import { skillRetentionBank } from "../content/skillRetention.ts";
import { transferBank } from "../content/transfer.ts";
import { externalMissions } from "../content/externalMissions.ts";
import { missionTitle, pictureBank, pictureMissions } from "../content/pictureMissions.ts";
import { makeSession, PlanStart, SessionPlanPanel, type ActiveSession, type PlanTarget } from "./SessionPlanPanel.tsx";
import { MyGoals, Welcome } from "./Welcome.tsx";
import { ReminderBox } from "./ReminderBox.tsx";
import { StudyPlanBox } from "./StudyPlanBox.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { weakWhyUk } from "../ui/WeakPlaces.tsx";
import { checkDaysUk, countUk, dateUk, listUk, turnUk } from "../ui/formatUk.ts";
import { examCycleLine } from "../ui/examCycle.ts";
import { examBlueprints } from "../content/examSets.ts";
import { DIAGNOSTIC_SKILLS_UK } from "../content/diagnostic.ts";
import type { ExamHistoryRecord } from "../storage/examRepository.ts";
import { readProgressLog } from "../storage/progressLog.ts";
import { contentStatusUk } from "../content/release.ts";

export type HomeTarget = "learn" | "guide" | "grammar" | "rules" | "sentences" | "games" | "words" | "course" | "yki" | "library" | "meaning" | "discovery" | "sounds" | "voices" | "briefs" | "told" | "calls" | "deals" | "matters" | "tasktext" | "letter" | "general" | "taskspeak" | "twice" | "packs" | "views" | "thought" | "real" | "fast" | "stance" | "listeners" | "timed" | "scenes" | "longread" | "workshop" | "mission" | "exam" | "reading" | "listening" | "writing" | "dialogue" | "practice" | "masterclass" | "external" | "pictures" | "media"
  | "diagnostic" | "startcheck" | "retention" | "progress" | "check" | "import" | "data" | "offline";
export const SKILL_VIEW: Record<Skill, HomeTarget> = { reading: "reading", listening: "listening", writing: "writing", speaking: "dialogue" };
const ACCUSATIVE: Record<Skill, string> = { reading: "читання", listening: "аудіювання", writing: "письмо", speaking: "говоріння" };

/** A photo that comes back today in place of one described a week ago: its mission and the title of the earlier one. */
type NewPhoto = { id: string; title: string; earlier: string };
/** Later own recalls open today, by kind of mission; `first` is where the oldest one waits. */
type RecallsDue = { external: number; pictures: number; first: "external" | "pictures" };

/** One recommended step: what the learner reads and where its button leads. `task`: the task it opens, when it is one. */
interface Step { title: string; titleFi?: string; why: string; cta: string; go: HomeTarget; task?: string | null; move?: CourseMove; form?: FormCheck; photo?: NewPhoto; open?: Unfinished; prep?: PrepMove; /** The page or task of `go` it opens. */ page?: string; /** The next thing on the road of «Путівник». */ guide?: true }
/** A check that was missed a week ago is the same one again: Home must not promise new sentences or an unknown recording. */
const returning = (a: TodayAction, s: Step): Step => a.kind !== "form_check" || !s.form?.again ? s : { ...s, title: `Ще раз: «${s.form.title_uk}».`, cta: "Спробувати ще раз",
  why: `Чому зараз: минулого разу тут вийшло не все. Згадай ще раз сам(а), а тоді подивись відповіді.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
/** The next step inside a theme of the course, for the course and for «Путівник». */
function themeStep(m: Extract<CourseMove, { kind: "step" }>, name: string, cta: string, why: (at: number, of: number) => string, state: LearnerState | null): Step {
  const step = m.unit.steps[m.step]!, many = step.kind === "phrases", more = m.more;
  const t = courseTask(((state && moveTasks(m, state)[0]) ?? step.tasks[0]!).id);       // the task the button opens
  return { title: `${name} · ${unitName(m.unit)}. ${more ? "Ще одне на те саме" : COURSE_STEP_UK[step.kind]}${many ? `: ${countUk(step.tasks.length, ["картка", "картки", "карток"])}` : t.lang === "uk" ? `: ${t.title}` : ":"}`,
    ...(!many && t.lang === "fi" ? { titleFi: t.title } : {}), go: "course", cta, move: m, task: t.id,
    why: more ? `Чому це: у попередньому завданні цієї теми ${firstTryUk(more.score)}. Можна взяти ще одне такого ж виду${more.easier ? ", трохи легше," : ""} або одразу піти далі зі сторінки блоку.`
      : why(m.step + 1, m.unit.steps.length) };
}
/** Where the guide stands, in one line for a row: the stage and how much of it is behind. */
export const guideLine = (g: GuideNow): string => { const s = g.stages.find(x => x.stage === g.at)!;
  return `Сходинка ${courseStage(g.at).title} · правила: ${s.rules.done} з ${s.rules.of}, теми: ${s.themes.done} з ${s.themes.of}`; };
/** What the learner reads for each recommended step: the action, why now, and the button. Never a level or a score. */
/** `checkDays`: the delayed checks open today by day (dueCheckDays), so «why now» names the day and what is checked. */
function describe(a: TodayAction, recalls: RecallsDue = { external: a.count, pictures: 0, first: "external" }, checkDays: readonly DueCheckDay[] = [],
  moves: { back?: CourseMove; step?: CourseMove; form?: FormCheck; photo?: NewPhoto; open?: Unfinished | null; prep?: PrepMove | null; prepWhy?: string; guide?: GuideMove | null } = {}, state: LearnerState | null = null): Step {
  switch (a.kind) {
    case "delayed_check": return { title: "Сьогодні є відкладена перевірка: нове завдання без підказки.", go: "retention", cta: "Пройти",
      why: `Чому зараз: ${checkDays.length ? checkDaysUk(checkDays) : "минуло 7, 14 або 30 днів після початку практики"}. Так видно, що справді залишилося в пам'яті.` };
    case "word_review": return { title: `Повтори слова зі свого словника: ${countUk(a.count, ["слово", "слова", "слів"])}.`, go: "words", cta: "Вчити слова",
      why: "Чому зараз: настав запланований день повторення саме цих слів." };
    case "phrase_review": return { title: `Повтори фрази, які минулого разу не вдалося згадати: ${a.count}.`, go: "practice", cta: "Повторити фрази",
      why: "Чому зараз: настав запланований день повторення саме цих фраз." };
    case "grammar_review": return { title: `Повтори граматичні завдання, заплановані на сьогодні: ${a.count}.`, go: "mission", cta: "Повторити граматику",
      why: "Чому зараз: настав запланований день повторення цих завдань." };
    case "form_check": if (moves.form!.view === "rules") return { title: `П'ять нових речень без правила: «${moves.form!.title_uk}».`, go: "rules", cta: "Почати перевірку", form: moves.form,
      why: `Чому зараз: настав день перевірки цього правила. Нові речення показують, чи тримається воно без підказки.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "sentences") return moves.form!.fresh ? { title: `Вісім нових речень: «${moves.form!.title_uk}».`, go: "sentences", cta: "До нових речень", form: moves.form,
      why: `Чому зараз: минуло два тижні, відколи набір двічі вийшов майже без помилок. Нові речення показують, чи тримаються самі правила.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` } : { title: `Ще раз цілі речення: «${moves.form!.title_uk}».`, go: "sentences", cta: "Згадати речення", form: moves.form,
      why: `Чому зараз: набір повертається наступного дня, поки двічі поспіль не вийде майже без помилок.${a.count > 1 ? ` Таких повернень зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "sounds") return { title: `Перевір слух на нових голосах: «${moves.form!.title_uk}».`, go: "sounds", cta: "Послухати нові голоси", form: moves.form,
      why: `Чому зараз: минув тиждень після цих звуків. Нові голоси показують, чи чуєш саме звук, а не знайомий запис.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "voices") return { title: `Послухай нові речення двома голосами: «${moves.form!.title_uk}».`, go: "voices", cta: "Послухати нові речення", form: moves.form,
        why: `Чому зараз: минув тиждень після цього набору. Нові речення показують, чи розумієш на слух, а не пам'ятаєш текст.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "briefs") return { title: `Послухай нові короткі записи: «${moves.form!.title_uk}».`, go: "briefs", cta: "Послухати нові записи", form: moves.form,
        why: `Чому зараз: минув тиждень після цього набору. Нові записи показують, чи чуєш зміст і точні дані без тексту.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "tasktext") return { title: `Нове завдання для письма: минув тиждень після «${moves.form!.title_uk}».`, go: "tasktext", cta: "Почати завдання", form: moves.form,
        why: `Чому зараз: інше завдання такого самого виду показує, чи ти вже сам(а) помічаєш усе, що просять.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "letter") return { title: `Згадай фрази для листа: «${moves.form!.title_uk}».`, go: "letter", cta: "Згадати фрази", form: moves.form,
        why: `Чому зараз: минув тиждень. Фрази з пам'яті й новий лист показують, що вже твоє.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "general") return { title: `Скажи не лише про себе. Набір: ${moves.form!.title_uk}.`, go: "general", cta: "До речень", form: moves.form,
        why: `Чому зараз: минув щонайменше тиждень. Нові речення й нове питання допоможуть побачити, що запам'яталося.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "twice") return { title: `Новий запис, який звучить двічі: минув тиждень після «${moves.form!.title_uk}».`, go: "twice", cta: "Слухати новий запис", form: moves.form,
        why: `Чому зараз: незнайомий запис показує, скільки ти розумієш на слух сам(а).${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "fast") return { title: `Новий уривок живої розмови: минув тиждень після «${moves.form!.title_uk}».`, go: "fast", cta: "Слухати новий уривок", form: moves.form,
        why: `Чому зараз: схожі розмовні форми звучать у незнайомому записі. Побачиш, скільки слів ти вже впізнаєш.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "stance") return { title: `Інша людина й новий запис: минув тиждень після «${moves.form!.title_uk}».`, go: "stance", cta: "Слухати новий запис", form: moves.form,
        why: `Чому зараз: інший голос покаже, чи ти чуєш ставлення мовця й без підказок.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "listeners") return { title: `Нова справа для двох слухачів: минув тиждень після вправи «${moves.form!.title_uk}».`, go: "listeners", cta: "Почати нову справу", form: moves.form,
        why: `Чому зараз: інші слухачі й інша справа показують, чи ти вже й без підказок зважаєш на того, з ким говориш.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "timed") return { title: `На час, нове завдання: минув тиждень після тренування «${moves.form!.title_uk}».`, go: "timed", cta: "Почати тренування", form: moves.form,
        why: `Чому зараз: інші завдання того самого виду показують, чи встигаєш усе й без підказок.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "real") return { title: `Новий текст і новий запис: минув тиждень після «${moves.form!.title_uk}».`, go: "real", cta: "Прочитати й послухати", form: moves.form,
        why: `Чому зараз: незнайомі текст і запис покажуть, чи тема справді стала зрозумілою.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "thought") return { title: `Новий текст: минув тиждень після «${moves.form!.title_uk}».`, go: "thought", cta: "Читати новий текст", form: moves.form,
        why: `Чому зараз: незнайомий текст покаже, чи ти простежиш думку автора й без схеми.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "views") return { title: `Двоє інших авторів, нове питання: минув тиждень після «${moves.form!.title_uk}».`, go: "views", cta: "Читати нові тексти", form: moves.form,
        why: `Чому зараз: ті самі маленькі слова стоять у нових реченнях. Побачиш, чи чуєш тон у незнайомому тексті.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "packs") return { title: `Три нові тексти разом: минув тиждень після «${moves.form!.title_uk}».`, go: "packs", cta: "Читати нові тексти", form: moves.form,
        why: `Чому зараз: незнайомі тексти показують, що ти встигаєш прочитати й зрозуміти сам(а).${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "taskspeak") return { title: `Нове завдання для говоріння: минув тиждень після «${moves.form!.title_uk}».`, go: "taskspeak", cta: "Почати завдання", form: moves.form,
        why: `Чому зараз: інша ситуація такого самого виду показує, чи ти вже сам(а) кажеш усе, що просять.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "calls") return { title: `Новий дзвінок: минув тиждень після «${moves.form!.title_uk}».`, go: "calls", cta: "Почати дзвінок", form: moves.form,
        why: `Чому зараз: нова розмова на ту саму тему, без плану й готових фраз, показує, що ти вже справляєшся сам(а).${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "deals") return { title: `Домовся ще раз, з іншою карткою: минув тиждень після «${moves.form!.title_uk}».`, go: "deals", cta: "Почати розмову", form: moves.form,
        why: `Чому зараз: інші умови й інший співрозмовник, а готових фраз уже немає. Побачиш, чи помічаєш сам(а), що тобі не підходить.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "matters") return { title: `Розкажи з пам'яті: минув тиждень після справи «${moves.form!.title_uk}».`, go: "matters", cta: "Розповісти", form: moves.form,
        why: `Чому зараз: переказати справу людині, яка нічого не знає, – це вже твої слова, без тексту перед очима.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "told") return { title: `Розкажи нову історію: минув тиждень після «${moves.form!.title_uk}».`, go: "told", cta: "Розказати нову історію", form: moves.form,
        why: `Чому зараз: нова тема без плану й готових фраз показує, що ти вже розповідаєш сам(а).${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "scenes") return { title: `Скажи з пам'яті репліки зі сцени «${moves.form!.title_uk}».`, go: "scenes", cta: "Згадати репліки", form: moves.form,
        why: `Чому зараз: минув тиждень після цієї сцени. Без відео й тексту видно, що з розмови вже твоє.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      return { title: `Перевір на нових реченнях, без правила: «${moves.form!.title_uk}».`, go: moves.form!.view, cta: "Перевірити форму", form: moves.form,
      why: `Чому зараз: минув тиждень, відколи ти розбирав(ла) цю форму.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
    case "own_recall": return { go: recalls.first, cta: "Відповісти з пам'яті",
      title: recalls.pictures === 0 ? `Відповідай з пам'яті, без джерела й зразка: ${countUk(a.count, ["місія", "місії", "місій"])} із зовнішнім джерелом.`
        : recalls.external === 0 ? `Відповідай з пам'яті, без фото, запису й зразка: ${countUk(a.count, ["фото-місія", "фото-місії", "фото-місій"])} з живим голосом.`
        : `Відповідай з пам'яті, без джерела й зразка: ${countUk(a.count, ["місія", "місії", "місій"])} — ${recalls.external} із зовнішнім джерелом і ${recalls.pictures} з живим голосом.`,
      why: "Чому зараз: наприкінці місії завдання саме назвало цей день. Відповідь через кілька днів без підказок показує, що справді залишилося в пам'яті." };
    case "photo_repeat": return { title: `Опиши нове фото: «${moves.photo!.title}».`, go: "pictures", cta: "Відкрити нове фото", photo: moves.photo,
      why: `Чому зараз: минув тиждень після фото «${moves.photo!.earlier}». Та сама тема, але це фото ти ще не описував(ла), тож видно, що вже скажеш без прикладів.${a.count > 1 ? ` Таких фото зараз ${a.count}.` : ""}` };
    case "course_return": return { title: `Курс · ${unitName(moves.back!.unit)}: нова ситуація.`, go: "course", cta: "Відкрити нову ситуацію", move: moves.back,
      why: `Чому зараз: минув тиждень після блоку. Та сама тема, але без його текстів, — так видно, що залишилося в пам'яті.${a.count > 1 ? ` Таких тем зараз ${a.count}.` : ""}` };
    case "resume": { const o = moves.open!;
      return { title: `Продовж незакінчене: ${o.lang === "uk" ? `«${o.title}».` : ""}`.trim(), ...(o.lang === "fi" ? { titleFi: o.title } : {}), go: o.view, cta: "Продовжити вправу", open: o, task: o.id,
        why: `Чому це: вправу розпочато, але не завершено (${dateUk(localDate(new Date(o.savedAt)))}). Твої відповіді збережено на цьому пристрої.` }; }
    case "prep_step": { const p = moves.prep!;
      return { title: `Підготовка до YKI · ${SKILL_UK[p.skill]}: ${stepText(p.skill, p.step).title_uk}.`, go: "yki", cta: "Почати вправу",
        prep: p, task: p.target.id, why: moves.prepWhy! }; }
    case "guide_words": return { title: `Нові слова на сьогодні: ${a.count}.`, go: "words", page: TODAY_NEW, cta: "До нових слів",
      why: "Чому це: щоденна порція твого путівника. Кожне слово спершу згадуєш сам(а), а потім бачиш у реченні." };
    case "guide_step": if (moves.guide!.strand !== "themes") { const m = moves.guide!, rule = m.strand === "rules";
      return { title: `${rule ? "Нове правило" : "Цілі речення"}: «${guideTitle(m)}».`, go: rule ? "rules" : "sentences", page: m.id, cta: rule ? "До правила" : "До речень", task: m.id, guide: true,
        why: rule ? "Чому це: наступне правило путівника. За ним прийдуть речення й тема, де воно потрібне." : "Чому це: усі правила для цих речень уже пройдено, тепер вони працюють разом." }; }
      return { guide: true, ...themeStep(moves.step as Extract<CourseMove, { kind: "step" }>, "Тема", "До теми", (at, of) => `Чому це: тема твого путівника, крок ${at} з ${of}. Тут правила й слова працюють у справжній справі.`, state) };
    case "course_step": return themeStep(moves.step as Extract<CourseMove, { kind: "step" }>, "Курс", "Продовжити курс", (at, of) => `Чому це: наступний крок твого курсу, ${at} з ${of} у цьому блоці. Змінити фокус можна в «Моя мета».`, state);
    case "diagnostic": return { title: `Почни з короткого знайомства: по одному завданню на ${listUk(DIAGNOSTIC_SKILLS_UK)}.`, go: "diagnostic", cta: "Почати діагностику",
      why: "Чому з цього: так застосунок побачить твої перші відповіді. Рівень чи оцінку він не визначає." };
    case "skill_practice": return { title: `Потренуй ${ACCUSATIVE[a.skill!]}.`, go: SKILL_VIEW[a.skill!], cta: `Тренувати ${ACCUSATIVE[a.skill!]}`,
      why: a.reason === "chosen_focus" ? "Чому це: це твій фокус навчання. Змінити його можна в «Моя мета»."
        : `Чому це: ${a.turn ? turnUk(a.turn) : ""}.` };
  }
}

/**
 * What today's work is, in order, for Home and for «Вивчення фінської»: one reading, so the two pages never name different
 * next steps. The learning page asks for it without the exam preparation, which has its own page.
 */
export function daySteps({ state, goals, words, newWords = 0, unfinished, history = null, withPrep, go, start }: {
  state: LearnerState | null; goals: GoalRecord | null; words: readonly StudyWord[]; /** New words still open today (App). */ newWords?: number; unfinished: Unfinished | null; history?: ExamHistoryRecord[] | null; withPrep: boolean;
  go: (v: HomeTarget) => void; start: (v: PlanTarget | HomeTarget, id: string | null, course?: string | null) => void;
}) {
  const goalPlaceIds = goalPlaces(goals);
  const focus = focusSkill(goals);                       // MODE-05 / LEARN-03: the learner's own skill focus, or null
  const mix = focusMix(goals);                           // MODE-02: two or three skills of their choice, or null
  const grammarDue = state ? dueCards(state).filter(c => exercises.some(e => e.id === c.id)).length : 0;
  const practiceDueNow = state ? practiceDue(state, spacedCards) : [];
  const phrasesDue = practiceDueNow.filter(c => c.kind !== "word").length;   // words marked in texts are the dictionary's
  const wordsToday = dueWords(words).length;
  const skillQueue = state ? skillRetentionQueue(state, skillRetentionBank) : [];
  const transferQueue = state ? [...delayedTransferQueue(state, transferBank), ...grammarChecks(state)] : [];
  const delayedDue = transferQueue.filter(q => q.due).length + skillQueue.filter(q => q.due).length;
  const checkDays = dueCheckDays(skillQueue, transferQueue);
  const externalDue = state ? externalRecallsDue(externalMissions, state) : [];
  const pictureDue = state ? pictureRecallsDue(pictureMissions.map(m => m.lesson), state) : [];
  const recallsDue = externalDue.length + pictureDue.length;
  const recalls: RecallsDue = { external: externalDue.length, pictures: pictureDue.length,
    first: pictureDue.length > 0 && (externalDue.length === 0 || pictureDue[0]!.opens < externalDue[0]!.opens) ? "pictures" : "external" };
  const photosBack = state ? pictureRepeatsDue(pictureBank(state), state) : [];
  const titleOf = (id: string) => missionTitle(pictureMissions.find(m => m.lesson.lesson_id === id)!);
  const photo = photosBack[0] && { id: photosBack[0].next.lesson_id, title: titleOf(photosBack[0].next.lesson_id), earlier: titleOf(photosBack[0].earlier.lesson_id) };
  // «Курс за темами» while the learner follows it: its open return and its next step lead the new tasks.
  const exam = examCountdown(goals?.exam, localDate()), parts = mix ?? planParts(goals?.exam, localDate());   // the learner's own exam day and parts
  const week = state ? weekLine(goals?.exam, state, localDate()) : null;
  const led = followedCourse(goals), kept = courseUnit(goals?.course?.at);
  // «Путівник» takes the course's place: its themes are units of the course, so their returns and «one more of the same» stay.
  const guide = state ? guideToday(state, goals) : null, theme = guide?.stages.find(s => s.stage === guide.at)!.next.themes;
  const lead = guide ? { at: theme?.strand === "themes" ? theme.move.unit.id : kept?.id ?? null } : led;
  const moves = state && lead ? courseMoves(courseUnits, state, { at: lead.at, goals: goalPlaceIds }, undefined, courseKit) : [];
  const back = moves.find(m => m.kind === "return"), step = moves.find(m => m.kind === "step");
  const openMove = (m: CourseMove) => { const t = courseTask(moveTasks(m, state!)[0]!.id); start(t.view, t.id, m.unit.id); };
  const formChecks = state ? formChecksDue(state) : [];
  // The learner's own exam preparation is a step of the day like the course: the same part «Підготовка до YKI» would name.
  const prep = state && withPrep ? prepMove(state, goals, localDate(), history) : null;
  const small = (t: string) => t.replace(/^./, c => c.toLowerCase());
  const prepWhy = `Чому це: ${[exam && exam.daysLeft >= 0 ? small(daysLeftUk(exam.daysLeft)) : goals?.exam?.pace ? null : "твоя мета — скласти YKI", week && small(week)].filter(Boolean).join(", ")}. ${
    prep?.because === "back" ? "Сьогодні повернулася вправа цієї частини." : prep?.weak ? weakWhyUk(prep.weak) : prep?.because === "last" ? "В останні дні — лише знайоме." : "Обрано частину, з якої зроблено найменше."}`;
  const plan = state ? todayPlan({ unfinished: unfinished && { diagnostic: unfinished.view === "diagnostic" }, prep: prep && { leads: prep.leads }, delayedDue, wordsDue: wordsToday, phrasesDue, grammarDue, formChecksDue: formChecks.length, recallsDue, photoRepeatsDue: photosBack.length, turns: skillTurns(state, localDate()), focus, mix, course: lead ? { returnsDue: moves.filter(m => m.kind === "return").length, hasStep: !guide && !!step } : null, guide: guide && { newWords, hasStep: !!guide.move }, ...(parts ? { parts } : {}),
    hasAnyEvidence: state.attempts.length > 0 || knownTaskIds(state).size > 0 }) : [];
  // The unfinished lesson may be the very task the course or the preparation offers next: then it is said once.
  const steps = plan.map(a => returning(a, describe(a, recalls, checkDays, { back, step, form: formChecks[0], photo, open: unfinished, prep, prepWhy, guide: guide?.move ?? null }, state))).filter((d, _, all) => d.open || !d.task || !all.some(x => x.open && x.task === d.task));
  /** Where an unfinished lesson belongs, so its screen leads back there: the unit of the course or the part of the exam. */
  const markOf = (id: string | null) => !id ? null : step?.kind === "step" && step.unit.steps[step.step]!.tasks.some(t => t.id === id) ? step.unit.id
    : prep && partSteps(prep.skill).some(s => s.tasks.some(t => t.id === id)) ? partMark(prep.skill) : null;
  const act = (d: Step) => d.open ? start(d.open.view, d.open.id, markOf(d.open.id)) : d.prep ? start(d.prep.target.view, d.prep.target.id, partMark(d.prep.skill)) : d.move ? openMove(d.move) : d.form ? start(d.form.view, d.form.id) : d.photo ? start("pictures", d.photo.id) : d.page ? start(d.go, d.page) : go(d.go);
  /** Everything that came back today, whatever kind it is. */
  const due = delayedDue + wordsToday + phrasesDue + grammarDue + formChecks.length + recallsDue + photosBack.length + moves.filter(m => m.kind === "return").length;
  return { steps, plan, act, step, back, led, lead, kept, guide, due, exam, week, parts, focus, goalPlaceIds, wordsToday };
}

/** What the learner's rehearsals so far mean today (domain homeExamStatus), as the line and the action of the «03» entry. */
export function HomeScreen({ state, go, session = null, onSession = () => {}, start = () => {}, goals = null, onGoals = () => {}, examCycle = null, words = [], newWords = 0, unfinished = null }: {
  state: LearnerState | null; go: (v: HomeTarget) => void;
  /** «План заняття» (DEC-01 10/20/30): kept by App in memory only; when present it replaces the next-step card (one main action). */
  session?: ActiveSession | null; onSession?: (s: ActiveSession | null) => void; start?: (v: PlanTarget | HomeTarget, id: string | null, course?: string | null) => void;
  /** The learner's own goals and the first-run mark (storage/goals.ts). */
  goals?: GoalRecord | null; onGoals?: (r: GoalRecord) => void;
  /** The rehearsal history and whether a rehearsal is open, read from the exam's own store (null: not read). */
  examCycle?: { history: ExamHistoryRecord[]; unfinished: boolean } | null;
  /** «Мій словник»: own entries and marked words (content/myWords.ts). */
  words?: readonly StudyWord[]; /** New words still open today. */ newWords?: number;
  /** The lesson left in the middle lately (screens/unfinished.ts), or null. */
  unfinished?: Unfinished | null;
}) {
  const welcome = shouldWelcome(state, goals);
  // TZ-EXAM-19 + MOT-02: the re-check 14 days after a rehearsal, an open rehearsal, or — for the YKI goal — where to start.
  const examStatus = examCycle && !welcome ? homeExamStatus({ history: examCycle.history, blueprintIds: examBlueprints.map(b => b.id), today: localDate(),
    ykiGoal: !!goals && (goals.goals.includes("yki") || !!goals.exam), unfinished: examCycle.unfinished }) : null;
  const examLine = examStatus ? examCycleLine(examStatus, localDate()) : null;
  const { steps, act, step, back, led, lead, kept, guide, exam, week, parts, focus, goalPlaceIds, wordsToday } = daySteps({ state, goals, words, newWords, unfinished, history: examCycle?.history ?? null, withPrep: !welcome, go, start });
  const [first, ...rest] = steps;
  // Grammar missions only, each counted once and past the bounded history (missionsFinished): photo, external and other
  // work is counted on its own tiles, so the line names what it counts instead of «Виконано місій: 0» after them.
  const finished = state ? missionsFinished(state, exercises.map(e => e.id)) : 0;
  const practice = state ? skillPracticeCounts(state) : { reading: 0, listening: 0, writing: 0, speaking: 0 };
  const progressWaits = checkWaits(readProgressLog());
  const answers = Object.values(practice).reduce((n, x) => n + x, 0);
  const at = step?.unit ?? back?.unit ?? (led ? kept : undefined);
  const learnLine = guide ? guideLine(guide) : at ? `Курс: ${unitName(at)} · кроків зроблено: ${courseUnitProgress(at, state!).complete} з ${at.steps.length}`
    : wordsToday > 0 ? `У словнику на сьогодні: ${countUk(wordsToday, ["слово", "слова", "слів"])}` : null;
  return (
    <section aria-labelledby="home-title">
      <h1 id="home-title">Що сьогодні робимо?</h1>

      {welcome && <Welcome onDone={(r, next) => { onGoals(r); if (next === "diagnostic") go("diagnostic"); }} />}
      {!welcome && session && state && <SessionPlanPanel state={state} session={session} onSession={onSession} go={start} />}
      {!welcome && !session && first && (
        <section className="today" aria-labelledby="today-title">
          <h2 id="today-title" className="today-kicker">Твій наступний крок</h2>
          <p className="today-title"><UkWithFi text={first.title} />{first.titleFi && <> <span lang="fi">{first.titleFi}</span></>}</p>
          <p className="today-why">{first.why}</p>
          <div className="actions"><button type="button" className="btn" onClick={() => act(first)}>{first.cta}</button></div>
          {rest.length > 0 && (
            <ul className="choices today-rest" aria-label="Також на сьогодні">
              {rest.map(r => <li key={r.cta}><button type="button" className="choice" onClick={() => act(r)}><span><UkWithFi text={r.title} />{r.titleFi && <> <span lang="fi">{r.titleFi}</span></>}</span></button></li>)}
            </ul>
          )}
          {state && <PlanStart onPick={minutes => onSession(makeSession(state, { minutes, goals: goalPlaceIds, skill: focus, parts }, lead))} />}
        </section>
      )}

      {/* Three doors, one question each (owner request 23.12.2026). Two modes stay underneath: 01 and 02 teach (help comes
          after the own answer), 03 only tests (EXAM, no help). */}
      <h2 id="doors-title" className="doors-title">{welcome ? "Три розділи" : "Обери розділ"}</h2>
      <nav className="mode-gateway" aria-labelledby="doors-title">
        <button type="button" className="mode-entry mode-entry-learn" data-testid="door-learn" onClick={() => go("learn")}>
          <span className="mode-number">01</span>
          <strong>Вивчення фінської</strong>
          <small>На щодень: путівник, що вчити за чим, слова, граматика й чотири навички.</small>
          {learnLine && <small className="mode-status">{learnLine}</small>}
          <span className="mode-cta">Вчити фінську →</span>
        </button>
        <button type="button" className="mode-entry mode-entry-prep" data-testid="nav-yki" onClick={() => go("yki")}>
          <span className="mode-number">02</span>
          <strong>Підготовка до YKI</strong>
          <small>Перед іспитом: що просить кожна з чотирьох частин і вправи саме для неї.</small>
          {exam && <small className="mode-status">{daysLeftUk(exam.daysLeft)} · {exam.daysLeft < 0 ? "обери наступний день або прибери дату" : `${dateUk(goals!.exam!.date!)}, ${partsUk(goals!.exam!.parts)}`}</small>}
          {week && <small className="mode-status" data-testid="yki-week">{week}</small>}
          <span className="mode-cta">Готуватися →</span>
        </button>
        <button type="button" className="mode-entry mode-entry-exam" data-testid="door-exam" onClick={() => go("exam")} aria-describedby="exam-note">
          <span className="mode-number">03</span>
          <strong>Симуляція YKI</strong>
          <small>Щоб перевірити себе: як на іспиті, без підказок. Наприкінці — бали й слабкі місця.</small>
          <small id="exam-note">Не офіційний YKI: правила цифрового іспиту 2027 ще не підтверджено.</small>
          {examLine && <small className="mode-status" data-testid="exam-cycle">{examLine.text}</small>}
          <span className="mode-cta">{examLine?.cta ?? "Почати симуляцію"} →</span>
        </button>
      </nav>

      {!welcome && state && (
        <section aria-labelledby="own-title" className="own-plan">
          <h2 id="own-title">Моя мета й мій прогрес</h2>
          <ul className="choices"><li><button type="button" className="choice" onClick={() => go("progress")}><span>Мій прогрес{progressWaits && " · час перевірити себе"}</span>
            <small>Збережено відповідей: {answers}{exercises.length > 0 && <span data-testid="grammar-count"> · Граматичні місії: пройдено {finished} з {exercises.length}</span>}</small></button></li></ul>
          <MyGoals record={goals} onSaved={onGoals} />
          <StudyPlanBox onStart={skill => go(SKILL_VIEW[skill])} />
          <ReminderBox exam={goals?.exam?.date} />
        </section>
      )}

      <nav className="utility" aria-label="Дані й офлайн-доступ">
        <button type="button" className="link-btn" onClick={() => go("data")}>Мої дані: копія й видалення</button>
        <button type="button" className="link-btn" onClick={() => go("offline")}>Офлайн-доступ</button>
        <button type="button" className="link-btn" onClick={() => go("import")}>Перенести прогрес з попередньої версії</button>
      </nav>
      <p className="qualification">Навчання дозволяє підказки після твоєї відповіді — симуляція їх приховує. {contentStatusUk()}</p>
    </section>
  );
}
