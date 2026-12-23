import { examCountdown, planParts, wordsDue as dueWords, type StudyWord, courseMoves, courseUnitProgress, followedCourse, delayedTransferQueue, sameKindDue, dueCards, dueCheckDays, externalRecallsDue, focusSkill, homeExamStatus, missionsFinished, type DueCheckDay, goalPlaces, pictureRecallsDue, pictureRepeatsDue, hospodarHome, hospodarMoment, localDate, placeProgress, shouldWelcome, workshopStatus, practiceDue, skillPracticeCounts, skillRetentionQueue, todayPlan,
  type CourseMove, type GoalRecord, type LearnerState, type PlaceId, type Skill, type TodayAction, knownTaskIds, LIBRARY_LEVELS } from "@hospodar/domain";
import { courseTask, courseUnit, courseUnits, moveTasks } from "../content/course.ts";
import { COURSE_STEP_UK, unitName } from "./CourseScreen.tsx";
import { daysLeftUk, partsUk } from "./YkiPrepScreen.tsx";
import { formChecksDue, type FormCheck } from "../content/formChecks.ts";
import { placeIndex, places } from "../content/places.ts";
import { FAMILIES, workshopItems } from "../content/workshop.ts";
import { learnerR08Tasks } from "../content/r08.ts";
import { inputSets } from "../content/structuredInput.ts";
import { linkSets } from "../content/linkIdeas.ts";
import { partsSets } from "../content/wordParts.ts";
import { wordSets } from "../content/stemForms.ts";
import { soundSets } from "../content/soundLength.ts";
import { voiceSets } from "../content/voiceSentences.ts";
import { videoScenes } from "../content/videoScenes.ts";
import { longTexts } from "../content/longTexts.ts";
import { discoverySets } from "../content/corpusDiscovery.ts";
import { libraryTexts } from "../content/reading.ts";
import { PlaceGlyph } from "../ui/PlaceGlyph.tsx";
import { Hospodar } from "../ui/Hospodar.tsx";
import { exercises } from "../content/cloze.ts";
import { spacedCards } from "../content/words.ts";
import { skillRetentionBank } from "../content/skillRetention.ts";
import { transferBank } from "../content/transfer.ts";
import { externalMissions } from "../content/externalMissions.ts";
import { missionTitle, pictureBank, pictureMissions } from "../content/pictureMissions.ts";
import { Icon, type IconName } from "../ui/icons.tsx";
import { SKILL_FI, SKILL_UK } from "../ui/MissionChrome.tsx";
import { makeSession, PlanStart, SessionPlanPanel, type ActiveSession, type PlanTarget } from "./SessionPlanPanel.tsx";
import { MyGoals, Welcome } from "./Welcome.tsx";
import { StudyPlanBox } from "./StudyPlanBox.tsx";
import { UkWithFi } from "../ui/UkWithFi.tsx";
import { checkDaysUk, countUk, dateUk, daysUk, listUk } from "../ui/formatUk.ts";
import { examCycleLine } from "../ui/examCycle.ts";
import { examBlueprints } from "../content/exam.ts";
import { DIAGNOSTIC_SKILLS_UK, diagnosticFinished } from "../content/diagnostic.ts";
import type { ExamHistoryRecord } from "../storage/examRepository.ts";
import { contentStatusUk } from "../content/release.ts";

export type HomeTarget = "words" | "course" | "yki" | "library" | "meaning" | "discovery" | "sounds" | "voices" | "briefs" | "told" | "calls" | "tasktext" | "scenes" | "longread" | "workshop" | "mission" | "exam" | "reading" | "listening" | "writing" | "dialogue" | "practice" | "masterclass" | "external" | "pictures" | "media"
  | "diagnostic" | "retention" | "progress" | "import" | "data" | "offline";
const SKILL_VIEW: Record<Skill, HomeTarget> = { reading: "reading", listening: "listening", writing: "writing", speaking: "dialogue" };
const SKILL_WHAT: Record<Skill, string> = {
  reading: "Тексти з питаннями: спершу відповідь, потім доказ у тексті",
  listening: "Записи: спершу слухаєш і відповідаєш, потім текст",
  writing: "Майстерня письма: твій текст, розбір, нова ситуація",
  speaking: "Діалоги з уточненнями і зміною умов",
};
const ACCUSATIVE: Record<Skill, string> = { reading: "читання", listening: "аудіювання", writing: "письмо", speaking: "говоріння" };

/** A photo that comes back today in place of one described a week ago: its mission and the title of the earlier one. */
type NewPhoto = { id: string; title: string; earlier: string };
/** Later own recalls open today, by kind of mission; `first` is where the oldest one waits. */
type RecallsDue = { external: number; pictures: number; first: "external" | "pictures" };

/** What the learner reads for each recommended step: the action, why now, and the button. Never a level or a score. */
/** `checkDays`: the delayed checks open today by day (dueCheckDays), so «why now» names the day and what is checked. */
function describe(a: TodayAction, recalls: RecallsDue = { external: a.count, pictures: 0, first: "external" }, checkDays: readonly DueCheckDay[] = [],
  moves: { back?: CourseMove; step?: CourseMove; form?: FormCheck; photo?: NewPhoto } = {}, state: LearnerState | null = null): { title: string; titleFi?: string; why: string; cta: string; go: HomeTarget; move?: CourseMove; form?: FormCheck; photo?: NewPhoto } {
  switch (a.kind) {
    case "delayed_check": return { title: "Сьогодні є відкладена перевірка: нове завдання без підказки.", go: "retention", cta: "Пройти",
      why: `Чому зараз: ${checkDays.length ? checkDaysUk(checkDays) : "минуло 7, 14 або 30 днів після першої відповіді"}. Так видно, що справді залишилося в пам'яті.` };
    case "word_review": return { title: `Повтори слова зі свого словника: ${countUk(a.count, ["слово", "слова", "слів"])}.`, go: "words", cta: "Вчити слова",
      why: "Чому зараз: настав запланований день повторення саме цих слів." };
    case "phrase_review": return { title: `Повтори фрази, які минулого разу не вдалося згадати: ${a.count}.`, go: "practice", cta: "Повторити фрази",
      why: "Чому зараз: настав запланований день повторення саме цих фраз." };
    case "grammar_review": return { title: `Повтори граматичні завдання, заплановані на сьогодні: ${a.count}.`, go: "mission", cta: "Повторити граматику",
      why: "Чому зараз: настав запланований день повторення цих завдань." };
    case "form_check": if (moves.form!.view === "sounds") return { title: `Перевір слух на нових голосах: «${moves.form!.title_uk}».`, go: "sounds", cta: "Послухати нові голоси", form: moves.form,
      why: `Чому зараз: минув тиждень після цих звуків. Нові голоси показують, чи чуєш саме звук, а не знайомий запис.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "voices") return { title: `Послухай нові речення двома голосами: «${moves.form!.title_uk}».`, go: "voices", cta: "Послухати нові речення", form: moves.form,
        why: `Чому зараз: минув тиждень після цього набору. Нові речення показують, чи розумієш на слух, а не пам'ятаєш текст.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "briefs") return { title: `Послухай нові короткі записи: «${moves.form!.title_uk}».`, go: "briefs", cta: "Послухати нові записи", form: moves.form,
        why: `Чому зараз: минув тиждень після цього набору. Нові записи показують, чи чуєш зміст і точні дані без тексту.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "tasktext") return { title: `Нове завдання для письма: минув тиждень після «${moves.form!.title_uk}».`, go: "tasktext", cta: "Почати завдання", form: moves.form,
        why: `Чому зараз: інше завдання такого самого виду показує, чи ти вже сам(а) помічаєш усе, що просять.${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
      if (moves.form!.view === "calls") return { title: `Новий дзвінок: минув тиждень після «${moves.form!.title_uk}».`, go: "calls", cta: "Почати дзвінок", form: moves.form,
        why: `Чому зараз: нова розмова на ту саму тему, без плану й готових фраз, показує, що ти вже справляєшся сам(а).${a.count > 1 ? ` Таких перевірок зараз ${a.count}.` : ""}` };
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
    case "course_step": {
      const m = moves.step as Extract<CourseMove, { kind: "step" }>, step = m.unit.steps[m.step]!, many = step.kind === "phrases";
      const t = courseTask(((state && moveTasks(m, state)[0]) ?? step.tasks[0]!).id);       // the task the button opens
      return { title: `Курс · ${unitName(m.unit)}. ${COURSE_STEP_UK[step.kind]}${many ? `: ${countUk(step.tasks.length, ["картка", "картки", "карток"])}` : t.lang === "uk" ? `: ${t.title}` : ":"}`,
        ...(!many && t.lang === "fi" ? { titleFi: t.title } : {}), go: "course", cta: "Продовжити курс", move: m,
        why: `Чому це: наступний крок твого курсу, ${m.step + 1} з ${m.unit.steps.length} у цьому блоці. Змінити фокус можна в «Моя мета».` };
    }
    case "diagnostic": return { title: `Почни з короткого знайомства: по одному завданню на ${listUk(DIAGNOSTIC_SKILLS_UK)}.`, go: "diagnostic", cta: "Почати діагностику",
      why: "Чому з цього: так застосунок побачить твої перші відповіді. Рівень чи оцінку він не визначає." };
    case "skill_practice": return { title: `Потренуй ${ACCUSATIVE[a.skill!]}.`, go: SKILL_VIEW[a.skill!], cta: `Тренувати ${ACCUSATIVE[a.skill!]}`,
      why: a.reason === "chosen_focus" ? "Чому це: це твій фокус навчання. Змінити його можна в «Моя мета»."
        : a.reason === "never_practised" ? "Чому це: з цієї навички ще немає жодної твоєї відповіді."
        : `Чому це: тут найменше практики серед чотирьох навичок — збережено відповідей: ${a.count}.` };
  }
}

/** What the learner's rehearsals so far mean today (domain homeExamStatus), as the line and the action of the «02» entry. */
export function HomeScreen({ state, go, openPlace, guide = false, session = null, onSession = () => {}, start = () => {}, goals = null, onGoals = () => {}, examCycle = null, words = [] }: {
  state: LearnerState | null; go: (v: HomeTarget) => void; openPlace: (id: PlaceId) => void; guide?: boolean;
  /** «План заняття» (DEC-01 10/20/30): kept by App in memory only; when present it replaces the next-step card (one main action). */
  session?: ActiveSession | null; onSession?: (s: ActiveSession | null) => void; start?: (v: PlanTarget, id: string | null, course?: string | null) => void;
  /** The learner's own goals and the first-run mark (storage/goals.ts). */
  goals?: GoalRecord | null; onGoals?: (r: GoalRecord) => void;
  /** The rehearsal history and whether a rehearsal is open, read from the exam's own store (null: not read). */
  examCycle?: { history: ExamHistoryRecord[]; unfinished: boolean } | null;
  /** «Мій словник»: own entries and marked words (content/myWords.ts). */
  words?: readonly StudyWord[];
}) {
  const welcome = shouldWelcome(state, goals);
  // TZ-EXAM-19 + MOT-02: the re-check 14 days after a rehearsal, an open rehearsal, or — for the YKI goal — where to start.
  const examStatus = examCycle && !welcome ? homeExamStatus({ history: examCycle.history, blueprintIds: examBlueprints.map(b => b.id), today: localDate(),
    ykiGoal: !!goals && (goals.goals.includes("yki") || !!goals.exam), unfinished: examCycle.unfinished }) : null;
  const examLine = examStatus ? examCycleLine(examStatus, localDate()) : null;
  const goalPlaceIds = goalPlaces(goals);
  const focus = focusSkill(goals);                       // MODE-05 / LEARN-03: the learner's own skill focus, or null
  const done = state?.attempts.length ?? 0;
  // Grammar missions only, each counted once and past the bounded history (missionsFinished): photo, external and other
  // work is counted on its own tiles, so the line names what it counts instead of «Виконано місій: 0» after them.
  const finished = state ? missionsFinished(state, exercises.map(e => e.id)) : 0;
  const grammarDue = state ? dueCards(state).filter(c => exercises.some(e => e.id === c.id)).length : 0;
  const practiceDueNow = state ? practiceDue(state, spacedCards) : [];
  const phrasesDue = practiceDueNow.filter(c => c.kind !== "word").length;   // words marked in texts are the dictionary's
  const wordsToday = dueWords(words).length;
  const skillQueue = state ? skillRetentionQueue(state, skillRetentionBank) : [];
  const transferQueue = state ? delayedTransferQueue(state, transferBank) : [];
  const delayedDue = transferQueue.filter(q => q.due).length + skillQueue.filter(q => q.due).length;
  const checkDays = dueCheckDays(skillQueue, transferQueue);
  const practice = state ? skillPracticeCounts(state) : { reading: 0, listening: 0, writing: 0, speaking: 0 };
  const externalDue = state ? externalRecallsDue(externalMissions, state) : [];
  const pictureDue = state ? pictureRecallsDue(pictureMissions.map(m => m.lesson), state) : [];
  const recallsDue = externalDue.length + pictureDue.length;
  const recalls: RecallsDue = { external: externalDue.length, pictures: pictureDue.length,
    first: pictureDue.length > 0 && (externalDue.length === 0 || pictureDue[0]!.opens < externalDue[0]!.opens) ? "pictures" : "external" };
  const photosBack = state ? pictureRepeatsDue(pictureBank(state), state) : [];
  const titleOf = (id: string) => missionTitle(pictureMissions.find(m => m.lesson.lesson_id === id)!);
  const photo = photosBack[0] && { id: photosBack[0].next.lesson_id, title: titleOf(photosBack[0].next.lesson_id), earlier: titleOf(photosBack[0].earlier.lesson_id) };
  // «Курс за темами» while the learner follows it: its open return and its next step lead the new tasks.
  const exam = examCountdown(goals?.exam, localDate()), parts = planParts(goals?.exam, localDate());   // the learner's own exam day and parts
  const led = followedCourse(goals), kept = courseUnit(goals?.course?.at);
  const moves = state && led ? courseMoves(courseUnits, state, { at: led.at, goals: goalPlaceIds }) : [];
  const back = moves.find(m => m.kind === "return"), step = moves.find(m => m.kind === "step");
  const openMove = (m: CourseMove) => { const t = courseTask(moveTasks(m, state!)[0]!.id); start(t.view, t.id, m.unit.id); };
  const formChecks = state ? formChecksDue(state) : [];
  const plan = state ? todayPlan({ delayedDue, wordsDue: wordsToday, phrasesDue, grammarDue, formChecksDue: formChecks.length, recallsDue, photoRepeatsDue: photosBack.length, practice, focus, course: led ? { returnsDue: moves.filter(m => m.kind === "return").length, hasStep: !!step } : null, ...(parts ? { parts } : {}),
    hasAnyEvidence: state.attempts.length > 0 || knownTaskIds(state).size > 0 }) : [];
  const [first, ...rest] = plan.map(a => describe(a, recalls, checkDays, { back, step, form: formChecks[0], photo }, state));
  const act = (d: NonNullable<typeof first>) => d.move ? openMove(d.move) : d.form ? start(d.form.view, d.form.id) : d.photo ? start("pictures", d.photo.id) : go(d.go);
  const tileState = (skill: Skill) => {
    const q = skillQueue.find(x => x.skill === skill);
    const saved = practice[skill] ? `Збережено відповідей: ${practice[skill]}` : "Ще не тренувалося";
    const later = q?.due ? " · відкладена перевірка сьогодні" : q?.anchorDate && q.nextDay ? ` · перевірка через ${daysUk(q.nextDay - q.ageDays)}` : "";
    return (skill === focus ? "Твій фокус · " : "") + saved + later;
  };
  const estate = state ? placeProgress(state, placeIndex) : [];
  const doors = estate.filter(p => p.doorOpen).length, keys = estate.reduce((n, p) => n + p.keys, 0);
  const workshop = state ? workshopStatus(state, FAMILIES, workshopItems, localDate()) : [];
  const weakSpots = workshop.filter(w => w.isBottleneck).length, retestToday = workshop.some(w => w.retestDue);
  const r08Due = state ? dueCards(state).filter(c => learnerR08Tasks.some(t => t.id === c.id)).length : 0;
  const inputDue = formChecks.filter(f => f.view === "meaning").length, discoveryDue = formChecks.filter(f => f.view === "discovery").length, soundDue = formChecks.filter(f => f.view === "sounds").length, voiceDue = formChecks.filter(f => f.view === "voices").length, sceneDue = formChecks.filter(f => f.view === "scenes").length;
  const libraryReturn = state ? sameKindDue(libraryTexts, state).length > 0 : false;
  const more: { id: string; icon: IconName; label: string; note: string; to: HomeTarget }[] = [
    ...(libraryTexts.length > 0 ? [{ id: "library", icon: "reading" as IconName, label: `Бібліотека для читання${libraryReturn ? " · новий текст того ж типу, що тиждень тому" : ""}`,
      note: `${countUk(libraryTexts.length, ["текст", "тексти", "текстів"])} ${LIBRARY_LEVELS[0]}–${LIBRARY_LEVELS[LIBRARY_LEVELS.length - 1]}: обери один із трьох і читай заради змісту`, to: "library" as HomeTarget }] : []),
    ...(longTexts.length > 0 ? [{ id: "longread", icon: "reading" as IconName, label: "Довгі тексти",
      note: `${countUk(longTexts.length, ["текст", "тексти", "текстів"])}, як у житті: оголошення, лист, новина, думка — шість питань і розбір кожної помилки`, to: "longread" as HomeTarget }] : []),
    { id: "workshop", icon: "grammar", label: `Майстерня слабких місць${retestToday ? " · перевірка сьогодні" : weakSpots ? ` · слабких місць: ${weakSpots}` : ""}`,
      note: "Нові завдання впереміш на твої повторювані помилки", to: "workshop" },
    ...(learnerR08Tasks.length + inputSets.length + wordSets.length + linkSets.length + partsSets.length > 0 ? [{ id: "meaning", icon: "grammar" as IconName, label: `Форма і значення${r08Due + inputDue > 0 ? ` · на сьогодні: ${r08Due + inputDue}` : ""}`,
      note: "Що змінює закінчення, як змінюється саме слово, який відмінок вибирає дієслово, з чого складене довге слово і як зв'язати дві думки", to: "meaning" as HomeTarget }] : []),
    ...(discoverySets.length > 0 ? [{ id: "discovery", icon: "grammar" as IconName, label: `Відкрий правило сам(а)${discoveryDue > 0 ? ` · перевірка сьогодні: ${discoveryDue}` : ""}`,
      note: "Справжні фінські речення: форми слів, сталі звороти, розмовна мова — спершу твоя здогадка, потім правило", to: "discovery" as HomeTarget }] : []),
    ...(soundSets.length > 0 ? [{ id: "sounds", icon: "listening" as IconName, label: `Довгі й короткі звуки${soundDue > 0 ? ` · перевірка сьогодні: ${soundDue}` : ""}`,
      note: "Живі голоси: auton чи autoon? Одна довга літера змінює слово", to: "sounds" as HomeTarget }] : []),
    ...(voiceSets.length > 0 ? [{ id: "voices", icon: "listening" as IconName, label: `Речення двома голосами${voiceDue > 0 ? ` · перевірка сьогодні: ${voiceDue}` : ""}`,
      note: "Те саме речення читають двоє людей: спершу зміст, потім пропущені слова", to: "voices" as HomeTarget }] : []),
    ...(videoScenes.length > 0 ? [{ id: "scenes", icon: "dialogue" as IconName, label: `Живі сцени${sceneDue > 0 ? ` · з пам'яті сьогодні: ${sceneDue}` : ""}`,
      note: `${countUk(videoScenes.length, ["сцена", "сцени", "сцен"])} у ресторані на YouTube: зрозумій розмову, а тоді скажи те саме сам(а)`, to: "scenes" as HomeTarget }] : []),
    { id: "practice", icon: "practice", label: `Практика без підказки${practiceDueNow.length > 0 ? ` · повторити ${practiceDueNow.length}` : ""}`, note: "П'ять ситуацій поспіль, фрази, власна думка", to: "practice" },
    { id: "masterclass", icon: "steps", label: "Майстер-класи", note: "Урок на 25 хвилин: текст, виправлення, своя відповідь", to: "masterclass" },
    { id: "external", icon: "listening", label: `Місії із зовнішніми джерелами${externalDue.length > 0 ? ` · з пам'яті сьогодні: ${externalDue.length}` : ""}`, note: "Записи OPH і Kielibuusti на сайтах видавців", to: "external" },
    { id: "pictures", icon: "photo", label: `Фото-місії${pictureDue.length > 0 ? ` · з пам'яті сьогодні: ${pictureDue.length}` : ""}${photosBack.length > 0 ? ` · нове фото сьогодні: ${photosBack.length}` : ""}`, note: "Справжні місця у Фінляндії, деякі — з живим голосом", to: "pictures" },
    { id: "media", icon: "media", label: "Медіатека", note: "Живі голоси й відео з джерелами", to: "media" },
    { id: "diagnostic", icon: "start", label: state && diagnosticFinished(state) ? "Стартова діагностика (ще раз)" : "Стартова діагностика", note: "Короткі завдання без оцінки рівня", to: "diagnostic" },
  ];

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
            <ul className="today-rest" aria-label="Також на сьогодні">
              {rest.map(r => <li key={r.cta}><span><UkWithFi text={r.title} />{r.titleFi && <> <span lang="fi">{r.titleFi}</span></>}</span> <button type="button" className="btn secondary" onClick={() => act(r)}>{r.cta}</button></li>)}
            </ul>
          )}
          {state && <PlanStart onPick={minutes => onSession(makeSession(state, { minutes, goals: goalPlaceIds, skill: focus, parts }, led))} />}
          {exercises.length > 0 && <p className="muted today-count" aria-live="polite" data-testid="grammar-count">Граматичні місії: пройдено <strong>{finished}</strong> з {exercises.length} · на повторення сьогодні: <strong>{grammarDue}</strong></p>}
        </section>
      )}

      <div className="mode-gateway">
        <button type="button" className="mode-entry mode-entry-learn" onClick={() => go("mission")}>
          <span className="mode-number">01</span>
          <strong>Навчання</strong>
          <small>Граматика в контексті: спершу власна відповідь, потім підказка й самовиправлення.</small>
          <span className="mode-cta">{done ? "Продовжити" : "Почати місію"} →</span>
        </button>
        <button type="button" className="mode-entry mode-entry-exam" onClick={() => go("exam")} aria-describedby="exam-note">
          <span className="mode-number">02</span>
          <strong>Симуляція YKI</strong>
          <small id="exam-note">Тренувальна репетиція з 4 навичок, без підказок. Не офіційний YKI: правила цифрового іспиту 2027 ще не підтверджено.</small>
          {examLine && <small className="mode-status" data-testid="exam-cycle">{examLine.text}</small>}
          <span className="mode-cta">{examLine?.cta ?? "Почати репетицію"} →</span>
        </button>
      </div>

      {state && (
        <button type="button" className="more-tile course-entry" data-testid="nav-yki" onClick={() => go("yki")}>
          <Icon name="key" size={22} /><span><strong>Підготовка до YKI{exam ? ` · ${daysLeftUk(exam.daysLeft).toLowerCase()}` : ""}</strong>
            <small>{exam && exam.daysLeft < 0 ? "Обери наступний день або прибери дату" : exam ? `${dateUk(goals!.exam!.date!)} · ${partsUk(goals!.exam!.parts)}` : "Чотири частини іспиту окремо: що просять, що робити й репетиція лише цієї частини"}</small></span>
        </button>
      )}
      {state && (
        <button type="button" className="more-tile course-entry" data-testid="nav-words" onClick={() => go("words")}>
          <Icon name="words" size={22} /><span><strong>Мій словник{wordsToday > 0 ? ` · на сьогодні: ${wordsToday}` : ""}</strong>
            <small>{words.length ? `${countUk(words.length, ["слово", "слова", "слів"])}: картки, написання, пари` : "Зберігай слова з текстів або свої та вчи їх картками, з реченням і фото"}</small></span>
        </button>
      )}
      {courseUnits.length > 0 && state && (
        <button type="button" className="more-tile course-entry" data-testid="nav-course" onClick={() => go("course")}>
          <Icon name="steps" size={22} /><span><strong>Курс за темами: A2.2 → B1 → B1+</strong>
            <small>{(() => {
              const u = step?.unit ?? back?.unit ?? kept;
              if (!u) return "Дев'ять тем іспиту, у кожній — усі чотири навички; через тиждень тема повертається";
              const p = courseUnitProgress(u, state);
              return `${led ? "Ти тут" : "Курс зупинено"}: ${unitName(u)} · кроків зроблено: ${p.complete} з ${p.steps.length}`;
            })()}</small></span>
        </button>
      )}

      {/* «Моє господарство»: the name made visible — life in Finland as nine places. Game elements only where research
          allows them: free choice, never locked, a key only for a correct first independent answer, nothing decays (R08-MOT). */}
      <nav className="estate" aria-labelledby="estate-title">
        <h2 id="estate-title">Моє господарство у Фінляндії</h2>
        {guide && state && <Hospodar says={hospodarHome(hospodarMoment(state, new Date()), new Date())} />}
        <p className="estate-about">Господар — той, хто сам дає раду своїм справам. Обери місце: двері відчиняються після твоєї першої спроби,
          ключ — за кожну правильну першу відповідь без підказки. Нічого не замкнено.</p>
        {!!state?.archivedDiagnosticIds?.length && <p className="muted">Давні спроби залишають двері відчиненими. Ключі й спроби зберігаються за відомими першими результатами. Якщо результат давньої спроби невідомий, він не додається до лічильника.</p>}
        {!welcome && state && <MyGoals record={goals} onSaved={onGoals} />}
        {!welcome && state && <StudyPlanBox onStart={skill => go(SKILL_VIEW[skill])} />}
        <ul className="estate-grid">
          {places.map(pl => {
            const p = estate.find(x => x.place === pl.id);
            return (
              <li key={pl.id}><button type="button" className="place-tile" data-testid={`place-${pl.id}`} data-door={p?.doorOpen ? "open" : "closed"} onClick={() => openPlace(pl.id)}>
                <PlaceGlyph open={Boolean(p?.doorOpen)} />
                <span className="place-tile-text"><strong>{pl.title_uk}</strong><span lang="fi" className="place-tile-fi">{pl.title_fi}</span>
                  <small>{p?.doorOpen ? <><Icon name="key" size={15} /> ключів: {p.keys} · спроб фінською: {p.practice}</> : "Двері ще зачинені"}{goalPlaceIds.includes(pl.id) && " · твоя мета"}</small></span>
              </button></li>
            );
          })}
        </ul>
        <p className="muted estate-count">Відчинено дверей: <strong>{doors}</strong> з {places.length} · ключів: <strong>{keys}</strong></p>
      </nav>

      <nav aria-labelledby="skills-title">
        <h2 id="skills-title">Чотири навички</h2>
        <ul className="skill-grid">
          {(Object.keys(SKILL_VIEW) as Skill[]).map(skill => (
            <li key={skill}>
              <button type="button" className="skill-tile" data-accent={skill} data-testid={`nav-${skill}`} onClick={() => go(SKILL_VIEW[skill])}>
                <span className="skill-tile-head"><Icon name={skill} size={24} /><strong>{SKILL_UK[skill]}</strong><span lang="fi" className="skill-tile-fi">{SKILL_FI[skill]}</span></span>
                <span className="skill-tile-what">{SKILL_WHAT[skill]}</span>
                <small>{tileState(skill)}</small>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <nav aria-labelledby="more-title">
        <h2 id="more-title">Ще вправи</h2>
        <ul className="more-grid">
          {more.map(m => (
            <li key={m.id}><button type="button" className="more-tile" data-testid={`nav-${m.id}`} onClick={() => go(m.to)}>
              <Icon name={m.icon} size={22} /><span><strong>{m.label}</strong><small>{m.note}</small></span>
            </button></li>
          ))}
        </ul>
      </nav>

      <nav className="utility" aria-label="Прогрес і дані">
        <button type="button" className="link-btn" onClick={() => go("progress")}><Icon name="steps" size={18} /> Мій прогрес</button>
        <button type="button" className="link-btn" onClick={() => go("data")}>Мої дані: копія й видалення</button>
        <button type="button" className="link-btn" onClick={() => go("offline")}>Офлайн-доступ</button>
        <button type="button" className="link-btn" onClick={() => go("import")}>Перенести прогрес з попередньої версії</button>
      </nav>
      <p className="qualification">Навчання дозволяє підказки після твоєї відповіді — симуляція їх приховує. {contentStatusUk()}</p>
    </section>
  );
}
