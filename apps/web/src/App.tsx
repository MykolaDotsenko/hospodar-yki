import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { addedOn, examParts as partsOf, localDate, partProgress, shouldWelcome, YKI_SKILLS, type GoalRecord, type LearnerState, type OwnWordInput } from "@hospodar/domain";
import { LearnScreen } from "./screens/LearnScreen.tsx";
import { HomeScreen } from "./screens/HomeScreen.tsx";
import type { ActiveSession } from "./screens/SessionPlanPanel.tsx";
import { onGoalsChanged, readGoals } from "./storage/goals.ts";
import type { LearnerRepository } from "./storage/learnerRepository.ts";
import type { ExamHistoryRecord, ExamRepository } from "./storage/examRepository.ts";
import type { VoiceStore } from "./storage/voiceStore.ts";
import type { WordStore } from "./storage/wordStore.ts";
import { studyWords } from "./content/myWords.ts";
import { useWords } from "./ui/useWords.ts";
import { lazyPart } from "./ui/lazyPart.ts";
import { NotLoaded, NotRead, Opening } from "./ui/Opening.tsx";
import { OwnTextsContext, OwnWordsContext } from "./ui/ownTextsContext.ts";
import { WordSaverContext } from "./ui/wordSaver.ts";
import { MissionScreen } from "./screens/MissionScreen.tsx";
import { ImportScreen } from "./screens/ImportScreen.tsx";
import { RetentionScreen } from "./screens/RetentionScreen.tsx";
import { ProgressScreen } from "./screens/ProgressScreen.tsx";
import { ListeningScreen } from "./screens/ListeningScreen.tsx";
import { DiagnosticScreen } from "./screens/DiagnosticScreen.tsx";
import { WritingClinicScreen } from "./screens/WritingClinicScreen.tsx";
import { DialogueScreen } from "./screens/DialogueScreen.tsx";
import { PictureMissionScreen } from "./screens/PictureMissionScreen.tsx";
import { ReadingScreen } from "./screens/ReadingScreen.tsx";
import { PracticeScreen } from "./screens/PracticeScreen.tsx";
import { places } from "./content/places.ts";
import { MasterclassScreen } from "./screens/MasterclassScreen.tsx";
import { ExternalMissionScreen } from "./screens/ExternalMissionScreen.tsx";
import { R08Screen } from "./screens/R08MissionScreen.tsx";
import { learnerR08Tasks } from "./content/r08.ts";
import { inputSets } from "./content/structuredInput.ts";
import { linkSets } from "./content/linkIdeas.ts";
import { partsSets } from "./content/wordParts.ts";
import { wordSets } from "./content/stemForms.ts";
import { soundSets } from "./content/soundLength.ts";
import { voiceSets } from "./content/voiceSentences.ts";
import { briefSets } from "./content/briefs.ts";
import { toldSets } from "./content/toldStories.ts";
import { callSets } from "./content/phoneCalls.ts";
import { dealSets } from "./content/deals.ts";
import { matters } from "./content/matters.ts";
import { writingTasks } from "./content/examTasks.ts";
import { letterSets } from "./content/letterPhrases.ts";
import { generalSets } from "./content/ownToGeneral.ts";
import { speakingTasks } from "./content/speakingTasks.ts";
import { twiceSets } from "./content/listenTwice.ts";
import { packSets } from "./content/severalTexts.ts";
import { fastSets } from "./content/fastSpeech.ts";
import { stanceSets } from "./content/stance.ts";
import { listenerSets } from "./content/twoListeners.ts";
import { timedSets } from "./content/timedTraining.ts";
import { viewSets } from "./content/twoViews.ts";
import { thoughtSets } from "./content/thoughtLine.ts";
import { realThemes } from "./content/realFinnish.ts";
import { videoScenes } from "./content/videoScenes.ts";
import { longTexts } from "./content/longTexts.ts";
import { DiscoveryScreen } from "./screens/DiscoveryScreen.tsx";
import { LibraryScreen } from "./screens/LibraryScreen.tsx";
import { discoverySets } from "./content/corpusDiscovery.ts";
import { DataScreen } from "./screens/DataScreen.tsx";
import { OfflineScreen } from "./screens/OfflineScreen.tsx";
import { aboutSeen, markAboutSeen } from "./content/aboutFacts.ts";
import { applyUpdate, onUpdateReady } from "./pwa/offline.ts";
import { PlaceScreen } from "./screens/PlaceScreen.tsx";
import { StartCheckScreen } from "./screens/StartCheckScreen.tsx";
import { startPacks } from "./content/startPacks.ts";
import { CourseScreen, COURSE_STEP_UK, unitName } from "./screens/CourseScreen.tsx";
import { SKILL_UK } from "./ui/MissionChrome.tsx";
import { YkiPrepScreen } from "./screens/YkiPrepScreen.tsx";
import { DAY_MARK, DAY_PAGE, isPart, partMark, partOfMark, partSteps, partTarget, PLAN_MARK } from "./content/ykiParts.ts";
import { taskById, courseUnit, courseUnits } from "./content/course.ts";
import { NotReviewedYet } from "./screens/NotReviewedYet.tsx";
import { IN_RELEASE } from "./content/release.ts";
import { exercises } from "./content/cloze.ts";
import { practiceCards } from "./content/practice.ts";
import { masterclasses } from "./content/masterclasses.ts";
import { externalMissions } from "./content/externalMissions.ts";
import { dialogues } from "./content/dialogues.ts";
import { libraryTexts, readingItems } from "./content/reading.ts";
import { ruleNames } from "./content/grammarRules.ts";
import { sentenceSetNames } from "./content/sentenceSets.ts";
import { gameNames } from "./content/gameNames.ts";
import { clinicItems } from "./content/writingClinic.ts";
import { listeningLessons } from "./content/listening.ts";
import { pictureMissions } from "./content/pictureMissions.ts";
import { diagnosticAvailable } from "./content/diagnostic.ts";
import { examBlueprints } from "./content/examSets.ts";
import { WorkshopScreen } from "./screens/WorkshopScreen.tsx";
import { PLACE_IDS, type PlaceId } from "@hospodar/domain";
import type { StudyArea } from "@hospodar/domain";
import { Icon } from "./ui/icons.tsx";
import { unfinishedLesson, type Unfinished } from "./screens/unfinished.ts";
import { SkillPage, type SkillNav } from "./ui/SkillPage.tsx";
import { useStudyMeter } from "./ui/useStudyMeter.ts";
import { screenKey, useAppHistory, type Nav } from "./ui/useAppHistory.ts";
import { scrollBack } from "./ui/scrollBack.ts";
import { readDailyNew } from "./storage/coreWords.ts";
import { updateProgressLog } from "./storage/progressLog.ts";
import { BASE_PAGE, OWN_CROSSWORD } from "./screens/wordPages.ts";
import { flushOnLeave, savesSettled } from "./ui/leaveFlush.ts";
import { onWaitingLine, watchSteps } from "./ui/stepStart.ts";
import { applyAppearance, applyContrast, applyFont, applyGuide, applyLetters, applyTheme, readAppearance, readContrast, readFont, readGuide, readLetters, readTheme, type Appearance, type Contrast, type FontChoice, type Theme } from "./appearance.ts";

type View = "about" | "learn" | "guide" | "grammar" | "rules" | "sentences" | "games" | "words" | "course" | "yki" | "library" | "meaning" | "discovery" | "sounds" | "voices" | "briefs" | "told" | "calls" | "deals" | "matters" | "tasktext" | "letter" | "general" | "taskspeak" | "twice" | "packs" | "views" | "thought" | "real" | "fast" | "stance" | "listeners" | "timed" | "scenes" | "longread" | "workshop" | "place" | "home" | "mission" | "review" | "import" | "retention" | "progress" | "listening" | "diagnostic" | "startcheck" | "writing" | "dialogue" | "media" | "pictures" | "reading" | "practice" | "masterclass" | "external" | "exam" | "data" | "offline" | "check";
/**
 * Screens most learners do not open on every visit load on demand, so the first screen starts faster: the exam engine
 * (XState, exam screens), the media library (with its link catalog) and the reviewer workspace (beta only). The
 * offline app shell still precaches every chunk, so they open offline too (WEB-05). A file that does not arrive before
 * that leaves the app standing: the screen says so and offers to try again (ui/Opening.tsx).
 */
const AboutScreen = lazyPart(() => import("./screens/AboutScreen.tsx").then(m => m.AboutScreen), NotLoaded);
const ExamScreen = lazyPart(() => import("./screens/ExamScreen.tsx").then(m => m.ExamScreen), NotLoaded);
const MediaScreen = lazyPart(() => import("./screens/MediaScreen.tsx").then(m => m.MediaScreen), NotLoaded);
const SoundScreen = lazyPart(() => import("./screens/SoundRun.tsx").then(m => m.SoundScreen), NotLoaded);
const LongReadingScreen = lazyPart(() => import("./screens/LongReadingScreen.tsx").then(m => m.LongReadingScreen), NotLoaded);
const SceneScreen = lazyPart(() => import("./screens/SceneRun.tsx").then(m => m.SceneScreen), NotLoaded);
const VoiceScreen = lazyPart(() => import("./screens/VoiceRun.tsx").then(m => m.VoiceScreen), NotLoaded);
const BriefScreen = lazyPart(() => import("./screens/BriefRun.tsx").then(m => m.BriefScreen), NotLoaded);
const ToldScreen = lazyPart(() => import("./screens/ToldRun.tsx").then(m => m.ToldScreen), NotLoaded);
const CallScreen = lazyPart(() => import("./screens/CallRun.tsx").then(m => m.CallScreen), NotLoaded);
const DealScreen = lazyPart(() => import("./screens/DealRun.tsx").then(m => m.DealScreen), NotLoaded);
const MatterScreen = lazyPart(() => import("./screens/MatterRun.tsx").then(m => m.MatterScreen), NotLoaded);
const PacksScreen = lazyPart(() => import("./screens/PacksScreen.tsx").then(m => m.PacksScreen), NotLoaded);
const TwiceScreen = lazyPart(() => import("./screens/TwiceRun.tsx").then(m => m.TwiceScreen), NotLoaded);
const ListenersScreen = lazyPart(() => import("./screens/TwoListenersRun.tsx").then(m => m.ListenersScreen), NotLoaded);
const TimedScreen = lazyPart(() => import("./screens/TimedRun.tsx").then(m => m.TimedScreen), NotLoaded);
const TaskSpeakScreen = lazyPart(() => import("./screens/TaskSpeakRun.tsx").then(m => m.TaskSpeakScreen), NotLoaded);
const TaskTextScreen = lazyPart(() => import("./screens/TaskTextRun.tsx").then(m => m.TaskTextScreen), NotLoaded);
const LetterPhraseScreen = lazyPart(() => import("./screens/LetterPhraseRun.tsx").then(m => m.LetterPhraseScreen), NotLoaded);
const ViewsScreen = lazyPart(() => import("./screens/ViewsRun.tsx").then(m => m.ViewsScreen), NotLoaded);
const ThoughtScreen = lazyPart(() => import("./screens/ThoughtRun.tsx").then(m => m.ThoughtScreen), NotLoaded);
const RealScreen = lazyPart(() => import("./screens/RealRun.tsx").then(m => m.RealScreen), NotLoaded);
const FastScreen = lazyPart(() => import("./screens/FastRun.tsx").then(m => m.FastScreen), NotLoaded);
const StanceScreen = lazyPart(() => import("./screens/StanceRun.tsx").then(m => m.StanceScreen), NotLoaded);
const GeneralScreen = lazyPart(() => import("./screens/GeneralRun.tsx").then(m => m.GeneralScreen), NotLoaded);
const GrammarPathScreen = lazyPart(() => import("./screens/GrammarPathScreen.tsx").then(m => m.GrammarPathScreen), NotLoaded);
const GamesScreen = lazyPart(() => import("./screens/GamesScreen.tsx").then(m => m.GamesScreen), NotLoaded);
const SentencesScreen = lazyPart(() => import("./screens/SentencesScreen.tsx").then(m => m.SentencesScreen), NotLoaded);
const WordsScreen = lazyPart(() => import("./screens/WordsScreen.tsx").then(m => m.WordsScreen), NotLoaded);
const ReviewerScreen = lazyPart(() => import("./screens/ReviewerScreen.tsx").then(m => m.ReviewerScreen), NotLoaded);
const WordCatcher = lazyPart(() => import("./ui/WordCatcher.tsx").then(m => m.WordCatcher), () => null);
const GuideScreen = lazyPart(() => import("./screens/GuideScreen.tsx").then(m => m.GuideScreen), NotLoaded);
const ProgressCheckScreen = lazyPart(() => import("./screens/ProgressCheckScreen.tsx").then(m => m.ProgressCheckScreen), NotLoaded);
const loadingScreen = <Opening />;
/** Screens that open without the learning progress: the simulation has a store of its own. */
const NO_PROGRESS: readonly View[] = ["about", "exam", "offline", "review"];

/** The reviewer workspace exists only in beta builds. */
const initialView = (): View => (location.hash === "#review" && !IN_RELEASE ? "review" : "home");
/** Leaving the reviewer: a new entry without #review (a reload stays on Home; Back returns to the workspace). */
const leaveReview = () => { try { history.pushState(null, "", location.pathname + location.search); } catch { /* stays one entry */ } };
/** Release build: a learner screen whose pool is empty (everything withheld by the editor) shows «Тут ще порожньо» instead. */
const EMPTY_IN_RELEASE: Partial<Record<View, boolean>> = IN_RELEASE ? {
  rules: ruleNames.length === 0, sentences: sentenceSetNames.length === 0, games: gameNames.length === 0, course: courseUnits.length === 0, yki: YKI_SKILLS.every(s => partSteps(s).length === 0), library: libraryTexts.length === 0, mission: exercises.length === 0, meaning: learnerR08Tasks.length + inputSets.length + wordSets.length + linkSets.length + partsSets.length === 0, discovery: discoverySets.length === 0, sounds: soundSets.length === 0, voices: voiceSets.length === 0, briefs: briefSets.length === 0, told: toldSets.length === 0, calls: callSets.length === 0, deals: dealSets.length === 0, matters: matters.length === 0, tasktext: writingTasks.length === 0, letter: letterSets.length === 0, general: generalSets.length === 0, taskspeak: speakingTasks.length === 0, twice: twiceSets.length === 0, packs: packSets.length === 0, views: viewSets.length === 0, thought: thoughtSets.length === 0, real: realThemes.length === 0, fast: fastSets.length === 0, stance: stanceSets.length === 0, listeners: listenerSets.length === 0, timed: timedSets.length === 0, scenes: videoScenes.length === 0, longread: longTexts.length === 0, workshop: exercises.length === 0, practice: practiceCards.length === 0, masterclass: masterclasses.length === 0, external: externalMissions.length === 0, dialogue: dialogues.length === 0,
  reading: readingItems.length === 0, writing: clinicItems.length === 0, listening: listeningLessons.length === 0,
  pictures: pictureMissions.length === 0, diagnostic: !diagnosticAvailable, startcheck: startPacks.length === 0 || courseUnits.length === 0, exam: examBlueprints.length === 0,
} : {};
/** Release build: what a skill with no task left already offers — licensed human recordings, nothing to grade. */
const MEANWHILE: Partial<Record<View, { label: string; note: string }>> = {
  dialogue: { label: "Вимова: повторювати за живим голосом — фраза за фразою", note: "Справжні записи з медіатеки · нічого не оцінюється" },
  listening: { label: "Живі голоси в медіатеці", note: "Справжні записи з автором і ліцензією · нотатки без оцінки" },
};
/** Research mode: the study-time area of each LEARN/EXAM screen. Home, places, progress, data and the reviewer are not study time. */
const STUDY_AREA: Partial<Record<View, StudyArea>> = {
  words: "practice", library: "reading", rules: "grammar", sentences: "grammar", games: "practice", mission: "grammar", meaning: "grammar", discovery: "grammar", sounds: "listening", voices: "listening", briefs: "listening", told: "dialogue", calls: "dialogue", deals: "dialogue", matters: "dialogue", tasktext: "writing", letter: "writing", general: "writing", taskspeak: "dialogue", twice: "listening", packs: "reading", views: "reading", thought: "reading", real: "reading", fast: "listening", stance: "listening", listeners: "dialogue", timed: "writing", scenes: "listening", longread: "reading", workshop: "grammar", practice: "practice", reading: "reading", listening: "listening", writing: "writing", dialogue: "dialogue",
  pictures: "pictures", masterclass: "masterclass", external: "external", media: "media", diagnostic: "diagnostic", startcheck: "diagnostic", check: "diagnostic", retention: "checks", exam: "exam",
};
/**
 * WCAG 2.4.2 Page Titled (A10-12): each screen names itself in the tab title, which a screen reader announces and the
 * browser history lists — not «Hospodar YKI» for every screen. A place adds its own name.
 */
const VIEW_TITLE: Record<View, string> = {
  home: "Головна", about: "Про застосунок", learn: "Вивчення фінської", guide: "Путівник", grammar: "Граматика", rules: "Граматика крок за кроком", sentences: "Цілі речення", games: "Ігри", words: "Мій словник", course: "Курс за темами", yki: "Підготовка до YKI", mission: "Граматика в контексті", meaning: "Форма і значення", discovery: "Відкрий правило сам(а)", sounds: "Довгі й короткі звуки", voices: "Речення двома голосами", briefs: "Коротко на слух", told: "Розкажи, як було", calls: "Розмова телефоном", deals: "Домовитися", matters: "Справа на 20 хвилин", tasktext: "Від завдання до тексту", letter: "Фрази для листа", general: "Від свого до загального", taskspeak: "Від завдання до відповіді", twice: "Послухати двічі", packs: "Кілька текстів разом", views: "Дві думки про одне", thought: "Хід думки", real: "Справжня фінська", fast: "Швидка розмовна фінська", stance: "Ставлення й натяк", listeners: "Двом слухачам", timed: "На час", scenes: "Живі сцени", longread: "Довгі тексти", library: "Бібліотека для читання", workshop: "Майстерня слабких місць", place: "Моє господарство",
  review: "Робоче місце рецензента", import: "Перенесення прогресу", retention: "Відкладені перевірки", progress: "Мій прогрес", check: "Перевірка прогресу",
  listening: "Аудіювання", diagnostic: "Стартова діагностика", startcheck: "Звідки почати", writing: "Письмо", dialogue: "Говоріння", media: "Медіатека",
  pictures: "Фото-місії", reading: "Читання", practice: "Практика з пам'яті", masterclass: "Майстер-класи",
  external: "Місії із зовнішніми джерелами", exam: "Симуляція YKI", data: "Мої дані", offline: "Офлайн-доступ",
};
const VIEWS = Object.keys(VIEW_TITLE) as View[];
/** Where a selected Finnish word can be saved: LEARN tasks and texts. Not in the exam, the delayed checks, the diagnostic or the reviewer's keys. */
const CATCH_VIEWS: readonly View[] = ["rules", "sentences", "games", "course", "library", "mission", "meaning", "discovery", "sounds", "voices", "briefs", "told", "calls", "deals", "matters", "tasktext", "letter", "general", "taskspeak", "twice", "packs", "views", "thought", "real", "fast", "stance", "listeners", "timed", "scenes", "longread", "workshop", "place", "reading", "listening", "writing", "dialogue", "practice", "masterclass", "external", "pictures", "media"];
/** The three doors of Home, on every screen after the way to Home itself (owner requests 23.12 and 25.12.2026). An exercise opened from «Підготовка до YKI» stays there. */
const SECTIONS = [{ view: "learn", name: "Вивчення", of: "фінської" }, { view: "yki", name: "Підготовка", of: "до YKI" }, { view: "exam", name: "Симуляція", of: "YKI" }] as const;
/** The page of a skill (or of grammar) and the exercises that have screens of their own; the first parent named is the usual one. */
const SKILL_PAGES: readonly View[] = ["reading", "listening", "writing", "dialogue", "grammar"];
const PARENTS: Partial<Record<View, readonly View[]>> = {
  library: ["reading"], longread: ["reading"], packs: ["reading"], views: ["reading"], thought: ["reading"], real: ["reading", "listening"],
  twice: ["listening"], briefs: ["listening"], fast: ["listening"], stance: ["listening"], scenes: ["listening"], sounds: ["listening"], voices: ["listening"], media: ["listening", "dialogue"], external: ["listening"],
  tasktext: ["writing"], letter: ["writing"], general: ["writing"], timed: ["writing", "dialogue"],
  told: ["dialogue"], calls: ["dialogue"], deals: ["dialogue"], matters: ["dialogue"], taskspeak: ["dialogue"], listeners: ["dialogue"], practice: ["dialogue"], pictures: ["dialogue"],
  mission: ["grammar"], meaning: ["grammar", "writing"], discovery: ["grammar"], workshop: ["grammar"],
  rules: ["grammar"], sentences: ["learn", "progress"], games: ["learn"], guide: ["learn"], words: ["learn"], course: ["learn"], masterclass: ["learn"], diagnostic: ["learn", "progress"], startcheck: ["guide", "course"], retention: ["learn"], place: ["learn"], check: ["progress"],
};
/** `last`: the page with rows the learner was on most lately, for an exercise that stands on two of them. */
function upFrom(view: View, startId: string | null, last: View | null): View | null {
  if (SKILL_PAGES.includes(view)) return startId ? view : "learn";
  if (startId && (view === "yki" || view === "course" || view === "words")) return view;
  const of = PARENTS[view];
  return of ? of.find(p => p === last) ?? of[0]! : null;
}
const NO_SECTION: readonly View[] = ["home", "about", "progress", "check", "data", "offline", "import", "review"];
const HOME: Nav<View, PlaceId> = { view: "home", place: null, startId: null, workshop: false, note: null, course: null };
const screenTitle = (view: View, placeTitle?: string | null) =>
  `${view === "place" && placeTitle ? `${placeTitle} · ${VIEW_TITLE.place}` : VIEW_TITLE[view]} — Hospodar YKI`;
/** Release build: how many learner tasks this build carries — shown on Home, so an empty build says so. */
const RELEASED_TASKS = exercises.length + learnerR08Tasks.length + inputSets.length + wordSets.length + linkSets.length + partsSets.length + discoverySets.length + soundSets.length + voiceSets.length + briefSets.length + toldSets.length + callSets.length + dealSets.length + matters.length + writingTasks.length + letterSets.length + generalSets.length + speakingTasks.length + twiceSets.length + packSets.length + viewSets.length + thoughtSets.length + realThemes.length + fastSets.length + stanceSets.length + listenerSets.length + timedSets.length + videoScenes.length + longTexts.length + practiceCards.length + dialogues.length + readingItems.length + clinicItems.length + listeningLessons.length + pictureMissions.length + masterclasses.length + externalMissions.length;

export function App({ repository, examRepository, voiceStore, wordStore, markUrl }: { repository: LearnerRepository; examRepository: ExamRepository; voiceStore: VoiceStore; wordStore: WordStore; markUrl: string }) {
  const [view, setView] = useState<View>(initialView);
  // The first page (R12, MVP): shown in Home's place to a person this device has not seen, until they step on from it.
  const [firstVisit, setFirstVisit] = useState(false);
  // Focused mode (TZ-EXAM-17): while an EXAM attempt is open the app hides its own navigation and settings.
  const [examFocus, setExamFocus] = useState(false);
  const onExamFocus = useCallback((on: boolean) => setExamFocus(on), []);
  const focused = view === "exam" && examFocus;
  // «Моє господарство»: the open place, and one item a place asked a screen to open directly.
  const [place, setPlace] = useState<PlaceId | null>(null);
  const [startId, setStartId] = useState<string | null>(null);
  // A mission opened from «Майстерня слабких місць» returns there, not to Home.
  const [fromWorkshop, setFromWorkshop] = useState(false);
  // task-based: the condition of the «Ціла справа» step the learner opened from a place, shown above that task's screen.
  const [scenarioNote, setScenarioNote] = useState<{ place: string; text: string } | null>(null);
  // «Курс за темами»: the unit a task was opened from. The task's screen says so and leads back to the unit.
  const [courseFrom, setCourseFrom] = useState<string | null>(null);
  const goTo = (v: View, id: string | null = null, workshop = false, note: { place: string; text: string } | null = null, course: string | null = null) => {
    flushOnLeave();                                                    // what was typed in the last pause is saved first
    appHistory.remember();
    if (view === "about") { markAboutSeen(); if (firstVisit) appHistory.replaceNext(); setFirstVisit(false); }   // the visitor's own step on: Home opens from now on, and Back does not lead into the introduction
    setStartId(id); setFromWorkshop(workshop); setScenarioNote(note); setCourseFrom(course); setView(v);
  };
  // A «Ціла справа» step returns to its place when the learner leaves the task (done, save and exit, discard), where the
  // self-check of the step and the next step's changed condition wait — not to the general list of that skill or Home.
  const scenarioBack = scenarioNote ? { label: "Назад до справи", go: () => { setPlace(place); goTo("place"); } } : undefined;
  const unit = courseUnit(courseFrom), unitStep = unit && startId ? unit.steps.findIndex(s => s.tasks.some(t => t.id === startId)) : -1;
  // «Підготовка до YKI»: the same mark names the exam part a task or a rehearsal was opened from.
  const prep = partOfMark(courseFrom), fromDay = courseFrom === DAY_MARK;
  const section = view === "exam" || view === "yki" ? view : NO_SECTION.includes(view) ? null : prep || fromDay ? "yki" : "learn";
  const courseBack = unit ? { label: "Назад до блоку", go: () => goTo("course", unit.id) } : prep ? { label: "Назад до підготовки", go: () => goTo("yki", prep) } : fromDay ? { label: "Назад до дня іспиту", go: () => goTo("yki", DAY_PAGE) } : undefined;
  const taskBack = scenarioBack ?? courseBack;
  /** The skill pages of «Вивчення фінської»: where a row leads, and which screens hold something in this build. */
  const skillNav: SkillNav = { open: (v, id) => goTo(v, id ?? null), has: v => !EMPTY_IN_RELEASE[v] };
  // One step up, in the same place on every screen of the two sections; a task opened from a unit, a case or the preparation has its own way back.
  const lastSkill = useRef<View | null>(null);
  if (SKILL_PAGES.includes(view) || view === "learn" || view === "progress" || view === "guide" || view === "course") lastSkill.current = view;
  const up = scenarioNote || unit && startId && view !== "course" || (prep || fromDay) && startId && view !== "yki" ? null : upFrom(view, startId, lastSkill.current);
  // Research mode only (opt-in): active time on study screens, counted on this device (domain research.ts).
  useStudyMeter(EMPTY_IN_RELEASE[view] ? null : STUDY_AREA[view] ?? null);
  // Back and Forward (the phone's Back gesture) move between the app's own screens; inside an exam attempt Back stays and
  // says where the way out is. Before the title effect: each history entry keeps its own screen's title.
  const nav: Nav<View, PlaceId> = { view, place, startId, workshop: fromWorkshop, note: scenarioNote, course: courseFrom };
  const [backBlocked, setBackBlocked] = useState(false);
  useEffect(() => { if (!focused) setBackBlocked(false); }, [focused]);
  const appHistory = useAppHistory<View, PlaceId>(nav, {
    views: VIEWS, places: PLACE_IDS, home: HOME, locked: focused, onLocked: () => setBackBlocked(true),
    apply: n => { flushOnLeave(); setPlace(n.place); setStartId(n.startId); setFromWorkshop(n.workshop); setScenarioNote(n.note); setCourseFrom(n.course); setView(n.view); },
  });
  // A task's waiting save also runs when the page is hidden (another app, the phone locks) or closed.
  useEffect(() => {
    const hidden = () => { if (document.visibilityState === "hidden") flushOnLeave(); };
    document.addEventListener("visibilitychange", hidden); addEventListener("pagehide", flushOnLeave);
    return () => { document.removeEventListener("visibilitychange", hidden); removeEventListener("pagehide", flushOnLeave); };
  }, []);
  // #review opens the reviewer workspace (beta). Any other #fragment is not a route: the «Перейти до змісту» skip link
  // (#main) used to send the learner Home from any screen, mid-task included. Leaving #review is a history step (popstate).
  useEffect(() => {
    const f = () => { if (initialView() === "review") setView("review"); };
    addEventListener("hashchange", f); return () => removeEventListener("hashchange", f);
  }, []);
  useEffect(() => { document.title = screenTitle(view, view === "place" ? places.find(p => p.id === place)?.title_uk : null); }, [view, place]);
  // A new screen starts at its top. The page used to keep the scroll offset of the screen it came from, so a place, the
  // external missions, «Мій прогрес» or «Мої дані» opened from low on Home showed their middle, heading off-screen, focus
  // on <body>. The heading also takes the focus (screen readers announce the new screen) unless the screen already put
  // it somewhere inside <main> itself (its own heading or field). Not on the first render: a reload keeps its place.
  const shownScreen = useRef<string | null>(null);
  // A screen that first loads its content has no heading yet when this looks for it: the step watcher gives it the focus
  // when it arrives. The watcher also keeps the focus with what an action brought, on every screen (ui/stepStart.ts).
  const awaitingHeading = useRef(false);
  useEffect(() => { const main = document.getElementById("main"); return main ? watchSteps(main, awaitingHeading) : undefined; }, []);
  useLayoutEffect(() => {
    const key = `${view}|${place ?? ""}|${startId ?? ""}`;
    if (shownScreen.current === null || shownScreen.current === key) { shownScreen.current = key; return; }
    shownScreen.current = key;
    const stopWaiting = scrollBack(appHistory.startY(screenKey(nav)));    // after Back/Forward: where the learner left it
    awaitingHeading.current = true;
    const frame = requestAnimationFrame(() => {
      const main = document.getElementById("main"), active = document.activeElement;
      const heading = main?.querySelector<HTMLElement>("h1");
      if (!main || !heading) return;                                      // not there yet: the watcher waits for it
      awaitingHeading.current = false;
      if (active && active !== document.body && active !== main && main.contains(active) && !onWaitingLine(active)) return;
      if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    });
    return () => { cancelAnimationFrame(frame); stopWaiting(); };
  }, [view, place, startId]);
  const latestView = useRef(view); latestView.current = view;
  const [snapshot, setSnapshot] = useState<{ state: LearnerState; revision: number } | null>(null);
  // «Мій словник»: own words live in their own store; the words marked in texts live in the learner's progress.
  const words = useWords(wordStore);
  const allWords = useMemo(() => studyWords(words.list, snapshot?.state ?? null), [words.list, snapshot]);
  // An explained word kept with one tap (dialogues, scenes): the same store, only on LEARN screens where words are caught.
  const canKeep = CATCH_VIEWS.includes(view) && snapshot !== null, { reload: reloadWords } = words;
  /** New words still open today: the daily portion less what was added today, wherever it came from. */
  const newWords = EMPTY_IN_RELEASE.words || !words.loaded ? 0 : Math.max(0, readDailyNew() - addedOn([...words.byId.values()].map(w => w.word), localDate()));
  const wordSaver = useMemo(() => (canKeep ? { words: allWords, add: async (input: OwnWordInput) => { await wordStore.add({ ...input, from: VIEW_TITLE[view] }); await reloadWords(); } } : null),
    [canKeep, allWords, wordStore, view, reloadWords]);
  // «План заняття»: memory only for this page visit — never written to storage (MOT-11), so a reload forgets it.
  const [session, setSession] = useState<ActiveSession | null>(null);
  // The learner's goals and the first-run mark: on this device, written only by the learner's own action.
  const [goals, setGoals] = useState<GoalRecord | null>(readGoals);
  const examParts = prep ? [prep] : courseFrom === PLAN_MARK ? partsOf(goals?.exam) : undefined;
  useEffect(() => onGoalsChanged(() => setGoals(readGoals())), []);
  const [notRead, setNotRead] = useState(false);
  const [appearance, setAppearance] = useState<Appearance>(readAppearance);
  useEffect(() => { applyAppearance(appearance); }, [appearance]);
  const [theme, setTheme] = useState<Theme>(readTheme);
  useEffect(() => { applyTheme(theme); }, [theme]);
  const [contrast, setContrast] = useState<Contrast>(readContrast);
  useEffect(() => applyContrast(contrast), [contrast]);
  const [font, setFont] = useState<FontChoice>(readFont);
  useEffect(() => { applyFont(font); }, [font]);
  const [guide, setGuide] = useState<boolean>(readGuide);
  useEffect(() => { applyGuide(guide); }, [guide]);
  const [letters, setLetters] = useState<boolean>(readLetters);
  useLayoutEffect(() => { applyLetters(letters); }, [letters]);   // before paint: a hidden row never flashes
  const showGuide = guide && appearance !== "calm";            // never in EXAM or inside a task: only Home and place screens receive it
  // DESIGN-12: the exam has its own neutral skin; LEARN keeps the expressive one. Presentation only.
  useEffect(() => { document.documentElement.dataset.mode = view === "exam" ? "exam" : "learn"; }, [view]);
  const [updateReady, setUpdateReady] = useState(false);
  useEffect(() => onUpdateReady(setUpdateReady), []);

  useEffect(() => {
    repository.read().then(s => {
      setSnapshot(s);
      if (aboutSeen()) return;
      if (!shouldWelcome(s.state, readGoals())) { markAboutSeen(); return; }   // someone who already learns here is no new visitor, not even after erasing the progress
      if (latestView.current !== "home") return;
      appHistory.replaceNext(); setFirstVisit(true); setView("about");
    }, () => setNotRead(true));
  }, [repository]);
  // «Мій прогрес»: the days and first results of new answers, noted in quiet moments after a save (never while the app opens).
  const noteFrom = useRef<number | null>(null);
  useEffect(() => {
    if (!snapshot) return;
    if (noteFrom.current === null) { noteFrom.current = snapshot.revision; return; }
    if (noteFrom.current === snapshot.revision) return;
    noteFrom.current = snapshot.revision;
    let live = true;
    const timer = setTimeout(() => {
      // Only what is still stored: progress erased a moment ago is not written down again.
      Promise.all([import("./content/progress.ts"), repository.read()]).then(([p, stored]) => { if (live && stored.revision === snapshot.revision) updateProgressLog(log => p.noted(log, snapshot.state)); })
        .catch(() => undefined);                                                 // noted next time, or when the page opens
    }, 3000);
    return () => { live = false; clearTimeout(timer); };
  }, [snapshot, repository]);
  // Home, «03 · Симуляція YKI» (TZ-EXAM-19): the rehearsal history and an open rehearsal, read from the exam's own store
  // (never LEARN storage) each time Home or «Підготовка до YKI» opens. The first Home waits for it briefly so the entry does not grow under the
  // learner's finger; a store that does not answer in time leaves the entry without the line (undefined → null).
  const [examCycle, setExamCycle] = useState<{ history: ExamHistoryRecord[]; unfinished: boolean } | null | undefined>(undefined);
  useEffect(() => {
    if (view !== "home" && view !== "yki") return;
    let live = true, late = false;
    const timer = setTimeout(() => { late = true; setExamCycle(c => c === undefined ? null : c); }, 800);
    Promise.all([examRepository.history(), examRepository.read()]).then(
      ([history, current]) => { if (live && !late) setExamCycle({ history, unfinished: !!current && !current.session.finishedAt }); },
      () => { if (live && !late) setExamCycle(c => c ?? null); },
    ).finally(() => clearTimeout(timer));
    return () => { live = false; clearTimeout(timer); };
  }, [view, examRepository]);
  // The lesson left in the middle (COG-11), read each time Home, the learning page or the guide opens and waited for in the same way. Forgotten
  // when it closes: the learner may finish it before coming back, and it must not be offered for a moment. Kept with the
  // page it was read for: what Home knew drew the learning page at once, then it went back to «Відкриваю…» and came a
  // second time, and the focus that its heading already had was lost (WebKit in CI, 02.01.2027).
  const [left, setLeft] = useState<{ view: View; lesson: Unfinished | null } | null>(null);
  const leftOver = left?.view === view ? left.lesson : undefined;
  useEffect(() => {
    if (view !== "home" && view !== "learn" && view !== "guide") return;
    let live = true;
    const timer = setTimeout(() => { if (live) setLeft(l => l ?? { view, lesson: null }); }, 800);
    savesSettled().then(() => unfinishedLesson(repository)).then(lesson => { if (live) setLeft({ view, lesson }); }, () => { if (live) setLeft({ view, lesson: null }); }).finally(() => clearTimeout(timer));
    return () => { live = false; clearTimeout(timer); setLeft(null); };
  }, [view, repository]);

  return (
    <>
      <header className="topbar">
        <div className={view === "about" ? "wrap topbar-inner about-top" : "wrap topbar-inner"}>
          {focused ? (
            <span className="brand" data-testid="focus-brand">                {/* no way out but the exam's own buttons */}
              <img className="brand-mark" src={markUrl} alt="" width={46} height={46} />
              <span><strong>Hospodar YKI</strong><small>Зосереджений режим симуляції</small></span>
            </span>
          ) : (
            <a className="brand" href="./" onClick={e => { e.preventDefault(); goTo("home"); }}>
              <img className="brand-mark" src={markUrl} alt="" width={46} height={46} />
              <span><strong>Hospodar YKI</strong><small>Фінська для життя. Впевненість для YKI.</small></span>
            </a>
          )}
          {!focused && <button type="button" className="pill toggle" aria-pressed={appearance === "calm"}
            onClick={() => setAppearance(a => (a === "calm" ? "standard" : "calm"))}>Спокійний режим</button>}
          {(focused || view === "review") && <span className="pill">{focused ? `03 · ${VIEW_TITLE.exam}` : "Рецензент"}</span>}
        </div>
        {!focused && view !== "about" && (
          <nav className="wrap sections" aria-label="Розділи">
            <button type="button" className="section-home" aria-current={view === "home" ? "page" : undefined} data-testid="section-home" onClick={() => goTo("home")}><Icon name="home" size={22} /><span>Головна</span></button>
            {SECTIONS.map(x => <button key={x.view} type="button" aria-current={section === x.view ? "page" : undefined} data-testid={`section-${x.view}`} onClick={() => goTo(x.view)}>{x.name}<span className="section-of"> {x.of}</span></button>)}
          </nav>
        )}
        {up && <nav className="wrap up" aria-label="На рівень вище"><button type="button" className="link-btn" data-testid="up" onClick={() => goTo(up)}>{VIEW_TITLE[up]}</button></nav>}
      </header>
      <OwnTextsContext value={snapshot?.state ?? null}><OwnWordsContext value={allWords}><WordSaverContext value={wordSaver}>
      <main id="main" className={view === "about" ? "about-main" : "wrap"} tabIndex={-1}>
        {updateReady && view !== "exam" && (                                   // WEB-06 update guard: never offered inside the exam
          <div className="feedback" role="status"><p>Доступна нова версія застосунку. Прогрес збережено на пристрої й не зміниться.</p>
            <button type="button" className="btn secondary" onClick={applyUpdate}>Оновити зараз</button></div>
        )}
        {focused && backBlocked && (
          <p className="exam-resumed" role="status" lang="uk" data-system-notice data-testid="exam-back-notice">Кнопка «Назад» не виходить зі спроби.
            Вийти можна кнопкою «<span lang="fi">Keskeytä ja jatka myöhemmin</span>»: спробу буде збережено, і її можна продовжити пізніше.</p>
        )}
        {EMPTY_IN_RELEASE[view] && <NotReviewedYet onHome={() => goTo("home")} meanwhile={MEANWHILE[view] && { ...MEANWHILE[view], go: () => goTo("media", view === "dialogue" ? "echo" : null) }} />}
        {scenarioNote && view !== "home" && view !== "place" && view !== "exam" && (
          <p className="plan-back scenario-banner" role="note" data-testid="scenario-banner"><strong>Ціла справа · {scenarioNote.place}.</strong> {scenarioNote.text}{" "}
            <button type="button" className="link-btn" onClick={() => { setPlace(place); goTo("place"); }}>Назад до справи</button></p>
        )}
        {unit && startId && view !== "home" && view !== "course" && view !== "exam" && (
          <p className="plan-back scenario-banner" role="note" data-testid="course-banner"><strong>Курс · {unitName(unit)}.</strong>{" "}
            {unitStep >= 0 ? `Крок ${unitStep + 1} з ${unit.steps.length}: ${COURSE_STEP_UK[unit.steps[unitStep]!.kind].toLowerCase()}.` : startId === unit.back?.id ? "Нова ситуація після блоку." : "Ще одне на те саме."}{" "}
            <button type="button" className="link-btn" onClick={courseBack!.go}>Назад до блоку</button></p>
        )}
        {prep && startId && view !== "home" && view !== "yki" && view !== "exam" && (
          <p className="plan-back scenario-banner" role="note" data-testid="yki-banner"><strong>Підготовка до YKI · {SKILL_UK[prep]}.</strong>{" "}
            <button type="button" className="link-btn" onClick={courseBack!.go}>Назад до частини</button></p>
        )}
        {fromDay && startId && view !== "home" && view !== "yki" && (
          <p className="plan-back scenario-banner" role="note" data-testid="yki-banner"><strong>Підготовка до YKI · День іспиту.</strong>{" "}
            <button type="button" className="link-btn" onClick={courseBack!.go}>Назад до сторінки</button></p>
        )}
        {notRead && !NO_PROGRESS.includes(view) && <NotRead />}
        {view === "home" && IN_RELEASE && (
          <p className="feedback" role="status" data-testid="release-notice">Збірка випуску: завдань у ній зараз {RELEASED_TASKS}.
            {RELEASED_TASKS === 0 && " Поки що жодного — розділи покажуть «Тут ще порожньо»."}</p>
        )}
        {/* Home appears whole once the progress is read: drawn before, its tiles slid down under the learner's finger as the
            plan, the guide and the goal arrived above them (a tap meant for one tile hit another, or nothing). */}
        {view === "home" && !notRead && (snapshot && examCycle !== undefined && leftOver !== undefined && (words.loaded || words.failed) ? <HomeScreen state={snapshot.state} go={v => goTo(v)}
          session={session} onSession={setSession} start={(v, id, course) => goTo(v, id, false, null, course ?? null)} goals={goals} onGoals={setGoals} examCycle={examCycle} words={allWords} newWords={newWords} unfinished={leftOver ?? null} /> : loadingScreen)}
        {view === "about" && <Suspense fallback={loadingScreen}><AboutScreen first={firstVisit} onStart={() => goTo("home")} onOpen={to => goTo(to)} /></Suspense>}
        {view === "learn" && !notRead && (snapshot && leftOver !== undefined && (words.loaded || words.failed) ? <LearnScreen state={snapshot.state} guide={showGuide} go={(v, id) => goTo(v, id)} openPlace={id => { setPlace(id); goTo("place"); }}
          start={(v, id, course) => goTo(v, id, false, null, course ?? null)} has={skillNav.has} goals={goals} words={allWords} newWords={newWords} unfinished={leftOver ?? null} /> : loadingScreen)}
        {view === "guide" && !notRead && (snapshot && leftOver !== undefined && (words.loaded || words.failed) ? <Suspense fallback={loadingScreen}><GuideScreen state={snapshot.state} goals={goals} onGoals={setGoals} words={allWords} own={words.byId} newWords={newWords} unfinished={leftOver ?? null}
          go={(v, id) => goTo(v, id ?? null)} start={(v, id, course) => goTo(v, id, false, null, course ?? null)} /></Suspense> : loadingScreen)}
        {view === "place" && place && snapshot && <PlaceScreen id={place} state={snapshot.state} guide={showGuide} onHome={() => goTo("home")}
          words={EMPTY_IN_RELEASE.words || !words.loaded ? null : { list: allWords, open: () => goTo("words", `set:${place}`) }}
          open={(v, id, note) => goTo(v, id, false,
            note ? { place: places.find(p => p.id === place)?.title_uk ?? "", text: note } : null)} />}
        {view === "course" && !EMPTY_IN_RELEASE.course && snapshot && <CourseScreen unitId={startId} state={snapshot.state} goals={goals} onGoals={setGoals} onHome={() => goTo("home")}
          onStartCheck={() => goTo("startcheck")} onDiagnostic={() => goTo("diagnostic")}
          onUnit={id => goTo("course", id)} onTask={(t, id) => goTo(t.view, t.id, false, null, id)} />}
        {view === "yki" && !EMPTY_IN_RELEASE.yki && snapshot && <YkiPrepScreen part={isPart(startId) ? startId : null} day={startId === DAY_PAGE} state={snapshot.state} goals={goals} onGoals={setGoals} history={examCycle?.history ?? null} onHome={() => goTo("home")}
          onPart={part => goTo("yki", part)} onTask={(t, part) => goTo(t.view, t.id, false, null, partMark(part))}
          onRehearse={part => goTo("exam", null, false, null, part ? partMark(part) : PLAN_MARK)}
          core={EMPTY_IN_RELEASE.words || !words.loaded ? null : { words: allWords, open: () => goTo("words", "core") }}
          onDay={() => goTo("yki", DAY_PAGE)} onDayBriefs={id => goTo("briefs", id, false, null, DAY_MARK)} onDayWords={EMPTY_IN_RELEASE.words ? null : () => goTo("words", "set:examday", false, null, DAY_MARK)} />}
        {view === "words" && snapshot && (words.failed ? <p className="feedback error" role="alert">Словник не вдалося прочитати. Нічого не змінено. <button type="button" className="btn secondary" onClick={() => void words.reload()}>Спробувати ще раз</button></p>
          : words.loaded ? <Suspense fallback={loadingScreen}><WordsScreen page={startId} go={id => goTo("words", id)} words={allWords} own={words.byId} unreadable={words.unreadable} store={wordStore} onWords={words.reload}
            repository={repository} snapshot={snapshot} onSaved={setSnapshot} onRule={id => goTo("rules", id)} onHome={() => goTo("home")} /></Suspense> : loadingScreen)}
        {CATCH_VIEWS.includes(view) && !EMPTY_IN_RELEASE[view] && snapshot && <Suspense fallback={null}><WordCatcher key={view} store={wordStore} words={allWords} from={VIEW_TITLE[view]} onAdded={words.reload} /></Suspense>}
        {view === "offline" && <OfflineScreen onHome={() => goTo("home")} />}
        {view === "data" && snapshot && <DataScreen repository={repository} examRepository={examRepository} voiceStore={voiceStore} wordStore={wordStore} onWords={words.reload} snapshot={snapshot} onErased={s => { setSnapshot(s); setSession(null); setGoals(readGoals()); }} onHome={() => goTo("home")} />}
        {view === "exam" && !EMPTY_IN_RELEASE.exam && <Suspense fallback={loadingScreen}><ExamScreen repository={examRepository} voiceStore={voiceStore} onHome={() => goTo("home")} onFocus={onExamFocus}
          instructions={startId === "ohjeet"} onInstructions={open => goTo("exam", open ? "ohjeet" : null, false, null, courseFrom)}
          preset={examParts} onPrep={examParts ? () => goTo("yki", prep) : undefined} onWords={EMPTY_IN_RELEASE.words ? undefined : () => goTo("words", "set:instructions")}
          onImprove={(skill, kinds) => {                                        // the first of these kinds this build has: its next task, else the part's own page
            const steps = partSteps(skill), step = kinds.map(k => steps.find(s => s.id === k)).find(Boolean);
            if (!step || !snapshot) return goTo("yki", skill);
            const t = partTarget(step.id, partProgress([step], snapshot.state)[0]!.next ?? step.tasks[0]!.id);
            goTo(t.view, t.id, false, null, partMark(skill));
          }} /></Suspense>}
        {view === "reading" && !EMPTY_IN_RELEASE.reading && snapshot && <ReadingScreen key={startId} repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId} back={taskBack} nav={skillNav} />}
        {view === "grammar" && snapshot && <SkillPage strand="grammar" state={snapshot.state} nav={skillNav} />}
        {view === "practice" && !EMPTY_IN_RELEASE.practice && snapshot && <PracticeScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialCardId={startId}
          back={courseBack} run={unitStep >= 0 ? unit!.steps[unitStep]!.tasks.map(t => t.id) : unit?.back && unit.back.id === startId ? [unit.back.id] : undefined} />}
        {view === "masterclass" && !EMPTY_IN_RELEASE.masterclass && snapshot && <MasterclassScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} onListening={id => goTo("listening", id)} />}
        {view === "meaning" && !EMPTY_IN_RELEASE.meaning && snapshot && <R08Screen key={startId ?? "list"} repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          workshop={fromWorkshop ? { label: "До майстерні слабких місць", onBack: () => goTo("workshop") } : courseBack ? { label: courseBack.label, onBack: courseBack.go } : undefined} />}
        {view === "library" && !EMPTY_IN_RELEASE.library && snapshot && <LibraryScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId} />}
        {view === "games" && !EMPTY_IN_RELEASE.games && snapshot && <Suspense fallback={loadingScreen}><GamesScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} words={allWords} onCrossword={own => goTo("words", own ? OWN_CROSSWORD : "crossword")} initialId={startId} /></Suspense>}
        {view === "sentences" && !EMPTY_IN_RELEASE.sentences && snapshot && <Suspense fallback={loadingScreen}><SentencesScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId} onRule={id => goTo("rules", id ?? null)} onYki={() => goTo("yki")} /></Suspense>}
        {view === "rules" && !EMPTY_IN_RELEASE.rules && snapshot && <Suspense fallback={loadingScreen}><GrammarPathScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} relatedOf={r => (r.more ?? []).flatMap(id => { const t = taskById(id); return t && !EMPTY_IN_RELEASE[t.view] ? [{ view: t.view, id, title: t.title }] : []; })} onTask={t => goTo(t.view as View, t.id)} /></Suspense>}
        {view === "discovery" && !EMPTY_IN_RELEASE.discovery && snapshot && <DiscoveryScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} onMission={EMPTY_IN_RELEASE.pictures ? undefined : id => goTo("pictures", id)} />}
        {view === "sounds" && !EMPTY_IN_RELEASE.sounds && snapshot && <Suspense fallback={loadingScreen}><SoundScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "voices" && !EMPTY_IN_RELEASE.voices && snapshot && <Suspense fallback={loadingScreen}><VoiceScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "calls" && !EMPTY_IN_RELEASE.calls && snapshot && <Suspense fallback={loadingScreen}><CallScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "deals" && !EMPTY_IN_RELEASE.deals && snapshot && <Suspense fallback={loadingScreen}><DealScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "matters" && !EMPTY_IN_RELEASE.matters && snapshot && <Suspense fallback={loadingScreen}><MatterScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "tasktext" && !EMPTY_IN_RELEASE.tasktext && snapshot && <Suspense fallback={loadingScreen}><TaskTextScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "letter" && !EMPTY_IN_RELEASE.letter && snapshot && <Suspense fallback={loadingScreen}><LetterPhraseScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "general" && !EMPTY_IN_RELEASE.general && snapshot && <Suspense fallback={loadingScreen}><GeneralScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "twice" && !EMPTY_IN_RELEASE.twice && snapshot && <Suspense fallback={loadingScreen}><TwiceScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "packs" && !EMPTY_IN_RELEASE.packs && snapshot && <Suspense fallback={loadingScreen}><PacksScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "views" && !EMPTY_IN_RELEASE.views && snapshot && <Suspense fallback={loadingScreen}><ViewsScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "thought" && !EMPTY_IN_RELEASE.thought && snapshot && <Suspense fallback={loadingScreen}><ThoughtScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "real" && !EMPTY_IN_RELEASE.real && snapshot && <Suspense fallback={loadingScreen}><RealScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "fast" && !EMPTY_IN_RELEASE.fast && snapshot && <Suspense fallback={loadingScreen}><FastScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "stance" && !EMPTY_IN_RELEASE.stance && snapshot && <Suspense fallback={loadingScreen}><StanceScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "listeners" && !EMPTY_IN_RELEASE.listeners && snapshot && <Suspense fallback={loadingScreen}><ListenersScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "timed" && !EMPTY_IN_RELEASE.timed && snapshot && <Suspense fallback={loadingScreen}><TimedScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "taskspeak" && !EMPTY_IN_RELEASE.taskspeak && snapshot && <Suspense fallback={loadingScreen}><TaskSpeakScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "told" && !EMPTY_IN_RELEASE.told && snapshot && <Suspense fallback={loadingScreen}><ToldScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "briefs" && !EMPTY_IN_RELEASE.briefs && snapshot && <Suspense fallback={loadingScreen}><BriefScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          back={courseBack} /></Suspense>}
        {view === "longread" && !EMPTY_IN_RELEASE.longread && snapshot && <Suspense fallback={loadingScreen}><LongReadingScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId} back={taskBack}
          onWordParts={EMPTY_IN_RELEASE.meaning ? undefined : id => goTo("meaning", id)} /></Suspense>}
        {view === "scenes" && !EMPTY_IN_RELEASE.scenes && snapshot && <Suspense fallback={loadingScreen}><SceneScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId}
          onListen={EMPTY_IN_RELEASE.listening ? undefined : id => goTo("listening", id)} /></Suspense>}
        {view === "external" && !EMPTY_IN_RELEASE.external && snapshot && <ExternalMissionScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId} />}
        {view === "pictures" && !EMPTY_IN_RELEASE.pictures && snapshot && <PictureMissionScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId} back={courseBack} />}
        {view === "media" && snapshot && <Suspense fallback={loadingScreen}><MediaScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")}
          onLesson={EMPTY_IN_RELEASE.listening ? undefined : id => goTo("listening", id)}
          focus={startId === "echo" ? "echo" : null}
          back={startId === "echo" ? { label: EMPTY_IN_RELEASE.dialogue ? "Назад до говоріння" : "Назад до діалогів", go: () => goTo("dialogue") } : undefined} /></Suspense>}
        {view === "dialogue" && !EMPTY_IN_RELEASE.dialogue && snapshot && <DialogueScreen key={startId} repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId} back={taskBack} nav={skillNav} />}
        {view === "writing" && !EMPTY_IN_RELEASE.writing && snapshot && <WritingClinicScreen key={startId} repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId} back={taskBack} nav={skillNav} onPractice={EMPTY_IN_RELEASE.workshop ? undefined : id => goTo("mission", id, true)}
          onLink={EMPTY_IN_RELEASE.meaning ? undefined : id => goTo("meaning", id)} />}
        {view === "diagnostic" && !EMPTY_IN_RELEASE.diagnostic && snapshot && <DiagnosticScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} onOpen={to => goTo(to)} />}
        {view === "listening" && !EMPTY_IN_RELEASE.listening && snapshot && <ListeningScreen key={startId} repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} initialId={startId} back={taskBack} nav={skillNav} />}
        {view === "startcheck" && !EMPTY_IN_RELEASE.startcheck && snapshot && <StartCheckScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onCourse={() => goTo("guide")} onDiagnostic={() => goTo("diagnostic")} />}
        {view === "retention" && snapshot && <RetentionScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")} onWorkshop={EMPTY_IN_RELEASE.workshop ? undefined : () => goTo("workshop")} />}
        {view === "check" && snapshot && <Suspense fallback={loadingScreen}><ProgressCheckScreen repository={repository} snapshot={snapshot} onSaved={setSnapshot} onProgress={() => goTo("progress")} /></Suspense>}
        {view === "progress" && snapshot && <ProgressScreen state={snapshot.state} onCheck={() => goTo("check")} onBase={() => goTo("sentences", BASE_PAGE)} onDiagnostic={EMPTY_IN_RELEASE.diagnostic ? undefined : () => goTo("diagnostic")} onTask={t => goTo(t.view, t.id)} examRepository={examRepository} onHome={() => goTo("home")} onLearn={() => goTo("mission")} onPractice={() => goTo("practice")} onRetention={() => goTo("retention")} onExternal={() => goTo("external")} onPictures={() => goTo("pictures")} onExam={() => goTo("exam")} onPlace={id => { setPlace(id); goTo("place"); }} />}
        {view === "import" && snapshot && <ImportScreen repository={repository} current={snapshot} onImported={s => { setSnapshot(s); setSession(null); }} onHome={() => goTo("home")} />}
        {view === "review" && !IN_RELEASE && <Suspense fallback={loadingScreen}><ReviewerScreen onHome={() => { leaveReview(); goTo("home"); }} /></Suspense>}
        {view === "workshop" && !EMPTY_IN_RELEASE.workshop && snapshot && <WorkshopScreen state={snapshot.state} guide={showGuide} onHome={() => goTo("home")} open={id => goTo("mission", id, true)}
          onMeaning={EMPTY_IN_RELEASE.meaning ? undefined : id => goTo("meaning", id, true)} />}
        {view === "mission" && !EMPTY_IN_RELEASE.mission && snapshot && (
          <MissionScreen key={startId ?? "ranked"} repository={repository} snapshot={snapshot} onSaved={setSnapshot} onHome={() => goTo("home")}
            initialTaskId={startId} workshop={fromWorkshop ? { label: "До майстерні слабких місць", onBack: () => goTo("workshop") } : unit ? { label: courseBack!.label, onBack: courseBack!.go, course: true } : undefined} />
        )}
      </main>
      </WordSaverContext></OwnWordsContext></OwnTextsContext>
      <footer className="wrap footer">
        <p>Незалежний навчальний застосунок, не пов'язаний з OPH/JYU. Не є офіційним YKI. Прогрес зберігається лише на цьому пристрої.</p>
        {!focused && <>
        <details className="settings" data-testid="settings"><summary>Вигляд і налаштування</summary>
        <p className="theme-choice"><label htmlFor="theme">Тема</label>{" "}
          <select id="theme" value={theme} onChange={e => setTheme(e.target.value as Theme)}>
            <option value="system">Як у системі</option><option value="light">Світла</option><option value="dark">Темна</option>
          </select></p>
        <p className="theme-choice"><label htmlFor="contrast">Контраст</label>{" "}
          <select id="contrast" value={contrast} onChange={e => setContrast(e.target.value as Contrast)}>
            <option value="system">Як у системі</option><option value="normal">Звичайний</option><option value="high">Високий</option>
          </select></p>
        <p className="font-choice"><label htmlFor="font">Шрифт</label>{" "}
          <select id="font" value={font} onChange={e => setFont(e.target.value as FontChoice)}>
            <option value="brand">Фірмові: Arsenal і Finlandica</option><option value="system">Звичний шрифт пристрою</option>
          </select></p>
        <p className="guide-choice"><label><input type="checkbox" checked={guide} onChange={e => setGuide(e.target.checked)} /> Показувати Господаря</label></p>
        <p className="guide-choice"><label><input type="checkbox" checked={letters} onChange={e => setLetters(e.target.checked)} /> <span>Кнопки <span lang="fi">ä ö</span> під полями для фінської</span></label></p>
        </details>
        {view !== "about" && <p><button type="button" className="link-btn" data-testid="open-about" onClick={() => goTo("about")}>Про Hospodar YKI</button></p>}
        {IN_RELEASE
          ? <p data-channel="release">Збірка випуску.</p>
          : <p><a href="#review">Режим рецензента (для редакторів і викладачів)</a></p>}
        </>}
      </footer>
    </>
  );
}
